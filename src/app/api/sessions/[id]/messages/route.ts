import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { runAgent, AgentEvent } from '@/lib/agent-loop'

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
      messages: { orderBy: { createdAt: 'asc' }, take: 12 },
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
    data: { sessionId, role: 'user', content: message },
  })

  // Build agent context
  const docs = session.documents.map((d) => ({
    id: d.id,
    filename: d.filename,
    pageTexts: JSON.parse(d.pageTexts || '[]') as { page: number; text: string }[],
    category: d.category,
  }))

  const history = session.messages
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))

  // Collect events for persistence
  const collectedEvents: AgentEvent[] = []
  let thinkingText = ''
  let answerText = ''
  let intentValue = 'chat'
  let confidenceValue: number | undefined
  const collectedCitations: { docId: string; filename: string; page: string }[] = []

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (event: AgentEvent) => {
        // Track for persistence
        collectedEvents.push(event)
        if (event.type === 'thinking_delta') thinkingText += event.content
        if (event.type === 'answer_delta') answerText += event.content
        if (event.type === 'intent') intentValue = event.intent
        if (event.type === 'confidence') confidenceValue = event.value
        if (event.type === 'citations') collectedCitations.push(...event.citations)
        // Send to client
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`))
        } catch {
          // controller may be closed
        }
      }

      try {
        await runAgent({
          sessionId,
          docs,
          history,
          userMessage: message,
          emit,
        })

        // Persist the assistant message with structured events
        await db.message.create({
          data: {
            sessionId,
            role: 'assistant',
            content: answerText || '(no response)',
            thinking: thinkingText,
            events: JSON.stringify(
              collectedEvents.filter((e) =>
                ['intent', 'plan', 'tool_call_start', 'tool_result', 'tool_call_end', 'confidence', 'citations'].includes(
                  e.type
                )
              )
            ),
            citations: JSON.stringify(collectedCitations),
            intent: intentValue,
            confidence: JSON.stringify({ value: confidenceValue }),
          },
        })

        // Update session summary if empty
        if (!session.summary && answerText) {
          await db.session.update({
            where: { id: sessionId },
            data: { summary: answerText.slice(0, 300).replace(/\n/g, ' ') },
          })
        }
      } catch (e: any) {
        try {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: 'error', message: e?.message || 'Agent failed' })}\n\n`
            )
          )
        } catch {}
        // Save partial
        if (answerText || thinkingText) {
          await db.message.create({
            data: {
              sessionId,
              role: 'assistant',
              content: answerText || '[generation interrupted]',
              thinking: thinkingText,
              events: JSON.stringify(collectedEvents),
              intent: intentValue,
            },
          })
        }
      } finally {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`))
        } catch {}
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
