import ZAI from 'z-ai-web-dev-sdk'

let zaiInstance: any = null

export async function getZAI() {
  if (!zaiInstance) {
    zaiInstance = await ZAI.create()
  }
  return zaiInstance
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

/**
 * Stream a chat completion from the LLM.
 * Yields content chunks as they arrive.
 * The z-ai SDK returns a ReadableStream of raw SSE bytes; we parse it.
 */
export async function* streamChat(
  messages: ChatMessage[],
  options: { thinking?: boolean } = {}
): AsyncGenerator<string> {
  const zai = await getZAI()
  const completion: any = await zai.chat.completions.create({
    messages: messages as any,
    thinking: { type: options.thinking ? 'enabled' : 'disabled' },
    stream: true,
  })

  // The SDK returns a ReadableStream of raw SSE bytes
  const reader = completion.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    // value can be bytes (Uint8Array) or already-decoded string
    let chunk: string
    if (value instanceof Uint8Array) {
      chunk = decoder.decode(value, { stream: true })
    } else if (typeof value === 'string') {
      chunk = value
    } else if (value && typeof value === 'object') {
      // Some SDK versions return parsed chunk objects directly
      const delta = value?.choices?.[0]?.delta?.content
      if (delta) yield delta as string
      continue
    } else {
      continue
    }
    buffer += chunk
    // Split on double newline (SSE event boundary)
    const events = buffer.split('\n\n')
    buffer = events.pop() || '' // keep the last incomplete event
    for (const evt of events) {
      const lines = evt.split('\n')
      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed.startsWith('data:')) continue
        const dataStr = trimmed.slice(5).trim()
        if (dataStr === '[DONE]') return
        if (!dataStr) continue
        try {
          const parsed = JSON.parse(dataStr)
          const delta = parsed?.choices?.[0]?.delta?.content
          if (delta) yield delta as string
        } catch {
          // skip non-JSON lines
        }
      }
    }
  }

  // Flush remaining buffer
  if (buffer.trim()) {
    const lines = buffer.split('\n')
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed.startsWith('data:')) continue
      const dataStr = trimmed.slice(5).trim()
      if (dataStr === '[DONE]') return
      if (!dataStr) continue
      try {
        const parsed = JSON.parse(dataStr)
        const delta = parsed?.choices?.[0]?.delta?.content
        if (delta) yield delta as string
      } catch {}
    }
  }
}

/**
 * Non-streaming chat completion.
 */
export async function chat(
  messages: ChatMessage[],
  options: { thinking?: boolean; json?: boolean } = {}
): Promise<string> {
  const zai = await getZAI()
  const completion = await zai.chat.completions.create({
    messages: messages as any,
    thinking: { type: options.thinking ? 'enabled' : 'disabled' },
  })
  return completion.choices[0]?.message?.content ?? ''
}

/**
 * Vision chat for image/document understanding.
 */
export async function visionChat(
  prompt: string,
  imageUrls: string[]
): Promise<string> {
  const zai = await getZAI()
  const content: any[] = [{ type: 'text', text: prompt }]
  for (const url of imageUrls) {
    content.push({ type: 'image_url', image_url: { url } })
  }
  const response = await zai.chat.completions.createVision({
    messages: [{ role: 'user', content }] as any,
    thinking: { type: 'disabled' },
  })
  return response.choices[0]?.message?.content ?? ''
}

/**
 * Try to extract a JSON object from an LLM response.
 * Handles ```json fenced blocks and raw JSON.
 */
export function extractJson<T = any>(text: string): T | null {
  // Try fenced code block first
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenced ? fenced[1] : text
  try {
    // Find the first { ... } or [ ... ] block
    const start = candidate.search(/[[{]/)
    if (start === -1) return null
    const open = candidate[start]
    const close = open === '{' ? '}' : ']'
    let depth = 0
    let inStr = false
    let esc = false
    for (let i = start; i < candidate.length; i++) {
      const c = candidate[i]
      if (esc) { esc = false; continue }
      if (c === '\\') { esc = true; continue }
      if (c === '"') { inStr = !inStr; continue }
      if (inStr) continue
      if (c === open) depth++
      else if (c === close) {
        depth--
        if (depth === 0) {
          const jsonStr = candidate.slice(start, i + 1)
          try {
            return JSON.parse(jsonStr) as T
          } catch {
            return null
          }
        }
      }
    }
  } catch {
    return null
  }
  return null
}

export const SYSTEM_PROMPT = `You are TenderMind AI, an expert procurement and tender review agent. You help users review, analyze tender results, extract submission data, and prepare application documents.

Your capabilities:
1. **Tender Review & Analysis** - When a tender result document is uploaded, extract every bidder/submission with their scores, prices, qualifications, and key terms. Always cite the source page number from the document.
2. **Excel Extraction** - Convert each submission into structured rows for easy analysis. Each row = one bidder with all extracted fields.
3. **Information Extraction** - Answer user questions by extracting specific info from uploaded docs. ALWAYS include page number references like [p.3] or [p.12-15] next to extracted facts.
4. **Application Document Generation** - Based on extracted tender info + the user's other supporting documents (company profile, certificates, past projects), prepare a tailored application/bid document.

When answering:
- Be precise, structured, and cite page numbers in the format [p.X] for every factual claim from documents.
- When the user asks to "analyze", "extract to excel", "review tender", respond with a summary AND mention that the structured analysis is being prepared in the side panel.
- Use Markdown formatting with tables, bullet lists, and clear sections.
- For tables of bidders, include columns: Bidder Name, Bid Price, Technical Score, Commercial Score, Total Score, Rank, Key Notes, Source Page.
- If information is missing from documents, say so explicitly rather than fabricating.
- Be helpful, concise but thorough. Like Kimi, you maintain context across the conversation and proactively suggest next steps (e.g., "Would you like me to generate the application document based on Company A's profile?").

Available document context will be provided in the user messages. Always ground your answers in the provided document excerpts.`
