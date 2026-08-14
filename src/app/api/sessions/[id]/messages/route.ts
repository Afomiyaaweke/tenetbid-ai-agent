import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { streamChat, SYSTEM_PROMPT, chat } from '@/lib/ai'
import { buildDocContext } from '@/lib/document'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const { sessionId, message } = body as { sessionId?: string; message?: string }
  if (!sessionId || !message) {
    return new Response(JSON.stringify({ error: 'sessionId and message required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const session = await db.session.findUnique({
    where: { id: sessionId },
    include: {
      documents: { where: { status: 'indexed' }, orderBy: { createdAt: 'asc' } },
      messages: { orderBy: { createdAt: 'asc' }, take: 20 },
    },
  })
  if (!session) {
    return new Response(JSON.stringify({ error: 'Session not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  // Save user message first
  await db.message.create({
    data: {
      sessionId,
      role: 'user',
      content: message,
    },
  })

  // Build doc context
  const docs = session.documents.map((d) => ({
    id: d.id,
    filename: d.filename,
    pageTexts: JSON.parse(d.pageTexts || '[]') as { page: number; text: string }[],
  }))
  const docContext = buildDocContext(docs)

  // Build history for LLM
  const history = session.messages
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    }))

  const messages = [
    { role: 'system' as const, content: SYSTEM_PROMPT },
    { role: 'system' as const, content: `Available documents in this session:\n${docContext}` },
    ...history,
    { role: 'user' as const, content: message },
  ]

  // Stream the response
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      let fullResponse = ''
      try {
        // Send a "start" event
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'start' })}\n\n`))

        for await (const chunk of streamChat(messages, { thinking: false })) {
          fullResponse += chunk
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ type: 'delta', content: chunk })}\n\n`)
          )
        }

        // Save assistant message
        await db.message.create({
          data: {
            sessionId,
            role: 'assistant',
            content: fullResponse,
          },
        })

        // Auto-update session summary if empty
        if (!session.summary) {
          const summary = fullResponse.slice(0, 200).replace(/\n/g, ' ')
          await db.session.update({
            where: { id: sessionId },
            data: { summary },
            })
        }

        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`)
        )
      } catch (e: any) {
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: 'error', error: e?.message || 'Unknown error' })}\n\n`
          )
        )
        // Save partial response if any
        if (fullResponse) {
          await db.message.create({
            data: {
              sessionId,
              role: 'assistant',
              content: fullResponse + '\n\n[Error: generation interrupted]',
            },
          })
        }
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  })
}
