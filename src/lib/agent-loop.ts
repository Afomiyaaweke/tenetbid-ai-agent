/**
 * Agent tools and the ReAct-style agent loop.
 *
 * The agent classifies the user's intent, then runs a multi-step loop:
 *   1. Thinking (visible reasoning, like Claude's thinking blocks)
 *   2. Tool calls (search, extract, generate — visible cards)
 *   3. Synthesis (final streamed answer)
 *
 * Each step emits structured events so the UI can render a rich,
 * Claude-like experience rather than just streaming tokens.
 */

import { chat, streamChat, extractJson, ChatMessage, SYSTEM_PROMPT } from './ai'
import { buildDocContext } from './document'
import {
  runFullExtraction,
  ExtractionResult,
  AgentDocRef,
  normalizePrice,
  normalizeScore,
} from './extraction'
import {
  exportTenderAnalysisToExcel,
  generateApplicationDocument,
  artifactPath,
  artifactPublicUrl,
} from './agent'
import { tenderAnalysisToSheets, generateExcel, ExcelSheet } from './excel'

// ============================================================================
// EVENT TYPES — streamed to the frontend
// ============================================================================

export type AgentEvent =
  | { type: 'intent'; intent: Intent; confidence: number; reasoning: string }
  | { type: 'thinking_start' }
  | { type: 'thinking_delta'; content: string }
  | { type: 'thinking_end' }
  | { type: 'plan'; steps: PlanStep[] }
  | { type: 'tool_call_start'; callId: string; tool: string; args: Record<string, any> }
  | { type: 'tool_progress'; callId: string; message: string }
  | { type: 'tool_result'; callId: string; tool: string; summary: string; data?: any; artifact?: { type: string; filename: string; url: string } }
  | { type: 'tool_call_end'; callId: string; status: 'success' | 'error'; error?: string }
  | { type: 'answer_start' }
  | { type: 'answer_delta'; content: string }
  | { type: 'answer_end' }
  | { type: 'citations'; citations: { docId: string; filename: string; page: string }[] }
  | { type: 'confidence'; value: number; note?: string }
  | { type: 'error'; message: string }
  | { type: 'done'; intent: Intent }

export type Intent = 'chat' | 'analyze' | 'extract' | 'generate' | 'compare'

export interface PlanStep {
  id: string
  description: string
  tool?: string
}

// ============================================================================
// AGENT CONTEXT
// ============================================================================

export interface AgentContext {
  sessionId: string
  docs: AgentDocRef[]
  history: ChatMessage[]
  userMessage: string
  emit: (event: AgentEvent) => void
}

// ============================================================================
// TOOL DEFINITIONS
// ============================================================================

interface ToolDef {
  name: string
  description: string
  execute: (args: any, ctx: AgentContext, callId: string) => Promise<{ summary: string; data?: any; artifact?: { type: string; filename: string; url: string } }>
}

const tools: Record<string, ToolDef> = {
  search_documents: {
    name: 'search_documents',
    description: 'Search uploaded documents for keywords and return matching passages with page citations.',
    async execute(args, ctx, callId) {
      const query = args.query as string
      ctx.emit({ type: 'tool_progress', callId, message: `Searching for "${query}"...` })
      const results: { docId: string; filename: string; page: number; snippet: string; score: number }[] = []
      const q = query.toLowerCase()
      const terms = q.split(/\s+/).filter((t) => t.length > 2)
      for (const doc of ctx.docs) {
        for (const pt of doc.pageTexts) {
          const lower = pt.text.toLowerCase()
          let score = 0
          for (const t of terms) {
            if (lower.includes(t)) score++
          }
          if (score > 0) {
            // Find a relevant snippet around the first match
            const idx = lower.indexOf(terms[0])
            const start = Math.max(0, idx - 100)
            const end = Math.min(pt.text.length, idx + 200)
            results.push({
              docId: doc.id,
              filename: doc.filename,
              page: pt.page,
              snippet: pt.text.slice(start, end).replace(/\s+/g, ' ').trim(),
              score,
            })
          }
        }
      }
      results.sort((a, b) => b.score - a.score)
      const top = results.slice(0, 8)
      ctx.emit({ type: 'tool_progress', callId, message: `Found ${results.length} match(es) across ${new Set(top.map((r) => r.docId)).size} document(s).` })
      return {
        summary: `${results.length} passage(s) matched. Top: ${top[0]?.filename || 'none'} p.${top[0]?.page}.`,
        data: { results: top },
      }
    },
  },

  read_page: {
    name: 'read_page',
    description: 'Read a specific page of a document in full.',
    async execute(args, ctx, callId) {
      const { docId, page } = args
      ctx.emit({ type: 'tool_progress', callId, message: `Reading page ${page} of document...` })
      const doc = ctx.docs.find((d) => d.id === docId)
      if (!doc) return { summary: 'Document not found.' }
      const pt = doc.pageTexts.find((p) => p.page === Number(page))
      if (!pt) return { summary: 'Page not found.' }
      ctx.emit({ type: 'tool_progress', callId, message: `Read ${pt.text.length} characters from p.${page}.` })
      return {
        summary: `Read page ${page} (${pt.text.length} chars).`,
        data: { docId, filename: doc.filename, page: pt.page, text: pt.text },
      }
    },
  },

  extract_tender_analysis: {
    name: 'extract_tender_analysis',
    description: 'Run the full multi-pass tender extraction: bidders, metadata, key terms with confidence scoring.',
    async execute(args, ctx, callId) {
      const categories = (args.categories as string[]) || ['tender', 'submission', 'reference']
      const docsToAnalyze = ctx.docs.filter((d) => categories.includes(d.category))
      if (!docsToAnalyze.length) {
        return { summary: 'No documents in the selected categories to analyze.' }
      }
      ctx.emit({ type: 'tool_progress', callId, message: `Running multi-pass extraction on ${docsToAnalyze.length} document(s)...` })

      const result = await runFullExtraction(docsToAnalyze, (msg) => {
        ctx.emit({ type: 'tool_progress', callId, message: msg })
      })

      // Generate Excel artifact
      ctx.emit({ type: 'tool_progress', callId, message: 'Generating Excel workbook with 4 sheets...' })
      const excelFilename = `tender_analysis_${Date.now()}.xlsx`
      const excelPath = artifactPath(ctx.sessionId, excelFilename)
      const legacyResult = convertExtractionToLegacy(result)
      exportTenderAnalysisToExcel(legacyResult, excelPath, result.tenderTitle)
      const excelUrl = artifactPublicUrl(ctx.sessionId, excelFilename)

      ctx.emit({ type: 'tool_progress', callId, message: `Excel ready. ${result.submissions.length} bidders × ${result.keyTerms.length} terms.` })
      ctx.emit({ type: 'confidence', value: result.extractionMeta.averageConfidence, note: `${result.extractionMeta.gapsDetected.length} gap(s) detected` })

      return {
        summary: `Extracted ${result.submissions.length} bidder(s), ${result.keyTerms.length} key term(s). Avg confidence: ${Math.round(result.extractionMeta.averageConfidence * 100)}%. Excel generated.`,
        data: result,
        artifact: { type: 'excel', filename: excelFilename, url: excelUrl },
      }
    },
  },

  generate_excel: {
    name: 'generate_excel',
    description: 'Generate a custom Excel workbook from extracted data.',
    async execute(args, ctx, callId) {
      const { sheets, filename, title } = args
      // If no sheets provided, skip (extraction already generates one)
      if (!sheets || !Array.isArray(sheets) || sheets.length === 0) {
        ctx.emit({ type: 'tool_progress', callId, message: 'Skipped — Excel already generated by the extraction step.' })
        return { summary: 'Skipped (Excel already generated by extraction).' }
      }
      ctx.emit({ type: 'tool_progress', callId, message: 'Building Excel workbook...' })
      const realFilename = filename || `report_${Date.now()}.xlsx`
      const path = artifactPath(ctx.sessionId, realFilename)
      generateExcel(sheets as ExcelSheet[], path, { title: title || 'TenderMind Report' })
      const url = artifactPublicUrl(ctx.sessionId, realFilename)
      return {
        summary: `Excel generated with ${sheets.length} sheet(s).`,
        artifact: { type: 'excel', filename: realFilename, url },
      }
    },
  },

  generate_application_doc: {
    name: 'generate_application_doc',
    description: 'Generate a formal application/bid document from tender analysis + supporting docs.',
    async execute(args, ctx, callId) {
      const { applicantName, applicantAddress, applicantContact, extraInstructions } = args
      ctx.emit({ type: 'tool_progress', callId, message: 'Loading tender analysis & support docs...' })

      // Find tender docs and support docs
      const tenderDocs = ctx.docs.filter((d) => ['tender', 'submission'].includes(d.category))
      const supportDocs = ctx.docs.filter((d) => !['tender', 'submission'].includes(d.category))

      if (!tenderDocs.length) {
        return { summary: 'No tender documents found to base the application on.' }
      }

      ctx.emit({ type: 'tool_progress', callId, message: 'Running tender extraction for the application...' })
      const extraction = await runFullExtraction(tenderDocs, (msg) => {
        ctx.emit({ type: 'tool_progress', callId, message: msg })
      })

      ctx.emit({ type: 'tool_progress', callId, message: `Drafting application document for ${applicantName}...` })
      const legacyResult = convertExtractionToLegacy(extraction)
      const docFilename = `application_doc_${Date.now()}.docx`
      const docPath = artifactPath(ctx.sessionId, docFilename)
      await generateApplicationDocument(
        legacyResult,
        supportDocs,
        {
          applicantName,
          applicantAddress,
          applicantContact,
          tenderTitle: extraction.tenderInfo.title?.value || extraction.tenderTitle || 'Tender',
          tenderNumber: extraction.tenderInfo.tenderNumber?.value || '',
          extraInstructions,
        },
        docPath
      )
      const url = artifactPublicUrl(ctx.sessionId, docFilename)
      ctx.emit({ type: 'tool_progress', callId, message: 'Application document ready.' })
      return {
        summary: `Application document generated for ${applicantName}.`,
        data: { applicantName, tenderTitle: extraction.tenderTitle },
        artifact: { type: 'docx', filename: docFilename, url },
      }
    },
  },
}

// ============================================================================
// HELPERS
// ============================================================================

function convertExtractionToLegacy(result: ExtractionResult) {
  return {
    tenderTitle: result.tenderTitle,
    tenderInfo: Object.fromEntries(
      Object.entries(result.tenderInfo)
        .filter(([_, v]) => v && typeof v === 'object' && 'value' in v)
        .map(([k, v]: [string, any]) => [k, v.value])
    ),
    submissions: result.submissions.map((b) => ({
      bidderName: b.bidderName.value,
      fields: Object.fromEntries(
        Object.entries(b.fields)
          .filter(([_, v]) => v && typeof v === 'object' && 'raw' in v)
          .map(([k, v]: [string, any]) => [k, v.raw])
      ),
      sourcePage: b.sourcePage,
      notes: b.notes,
    })),
    keyTerms: result.keyTerms.map((t) => ({
      term: t.term,
      detail: t.detail,
      sourcePage: t.sourcePage,
    })),
    overallSummary: result.overallSummary,
  }
}

// ============================================================================
// INTENT CLASSIFICATION (fast, non-streaming)
// ============================================================================

async function classifyIntent(
  message: string,
  docs: AgentDocRef[],
  history: ChatMessage[]
): Promise<{ intent: Intent; confidence: number; reasoning: string }> {
  // Fast heuristics first
  const lower = message.toLowerCase()
  const hasDocs = docs.length > 0

  if (!hasDocs) {
    return { intent: 'chat', confidence: 0.95, reasoning: 'No documents uploaded yet — treating as general chat.' }
  }

  if (/analy[sz]e|review|extract.*bidder|extract.*submission|tender.*result|who won|rank/.test(lower)) {
    return {
      intent: 'analyze',
      confidence: 0.9,
      reasoning: 'User is asking for tender analysis or bidder extraction — will run the multi-pass extraction pipeline.',
    }
  }

  if (/generate.*doc|application.*doc|bid.*doc|prepare.*application|write.*proposal/.test(lower)) {
    return {
      intent: 'generate',
      confidence: 0.9,
      reasoning: 'User wants to generate an application/bid document — will run extraction + DOCX generation.',
    }
  }

  if (/compare|difference|vs\.?|versus|contrast/.test(lower)) {
    return {
      intent: 'compare',
      confidence: 0.8,
      reasoning: 'User wants to compare — will search and cross-reference documents.',
    }
  }

  if (/extract|find|what.*price|what.*score|list.*bidder|show.*table/.test(lower)) {
    return {
      intent: 'extract',
      confidence: 0.8,
      reasoning: 'User wants specific information extracted from the documents.',
    }
  }

  // Default: chat
  return {
    intent: 'chat',
    confidence: 0.7,
    reasoning: 'Treating as a conversational question — will answer grounded in documents.',
  }
}

// ============================================================================
// PLANNING (visible thinking)
// ============================================================================

async function generatePlan(
  intent: Intent,
  userMessage: string,
  docs: AgentDocRef[]
): Promise<{ thinking: string; steps: PlanStep[] }> {
  const docSummary = docs
    .map((d) => `- ${d.filename} (${d.category}, ${d.pageTexts.length} pages)`)
    .join('\n')

  const prompt = `You are TenderMind AI planning your approach to handle a user request.

Intent: ${intent}
User request: "${userMessage}"

Available documents:
${docSummary}

Available tools:
- search_documents(query): keyword search across docs, returns passages with page refs
- read_page(docId, page): read a full page
- extract_tender_analysis(categories): multi-pass extraction of bidders, metadata, terms with confidence
- generate_excel(sheets, filename, title): custom Excel generation
- generate_application_doc(applicantName, address, contact, extraInstructions): formal bid document

Think step by step about the best approach. Then output a plan.

Return ONLY JSON:
{
  "thinking": "your internal reasoning (2-4 sentences) — what you'll do and why",
  "steps": [
    {"id":"s1","description":"human readable step","tool":"tool_name"}
  ]
}`

  const response = await chat(
    [
      { role: 'system', content: 'You are a planning agent. Return ONLY valid JSON.' },
      { role: 'user', content: prompt },
    ],
    { thinking: true }
  )

  const parsed = extractJson<any>(response)
  return {
    thinking: parsed?.thinking || 'Planning approach...',
    steps: Array.isArray(parsed?.steps) ? parsed.steps : [],
  }
}

// ============================================================================
// MAIN AGENT LOOP
// ============================================================================

export async function runAgent(ctx: AgentContext): Promise<void> {
  const { docs, userMessage, emit } = ctx

  try {
    // 1. Classify intent
    emit({ type: 'thinking_start' })
    emit({ type: 'thinking_delta', content: 'Understanding your request...\n' })
    const intentResult = await classifyIntent(userMessage, docs, ctx.history)
    emit({
      type: 'thinking_delta',
      content: `Intent: ${intentResult.intent} (confidence ${Math.round(intentResult.confidence * 100)}%)\n${intentResult.reasoning}\n`,
    })
    emit({ type: 'thinking_end' })
    emit({ type: 'intent', intent: intentResult.intent, confidence: intentResult.confidence, reasoning: intentResult.reasoning })

    // 2. For simple chat, skip planning and stream the answer directly
    if (intentResult.intent === 'chat') {
      await runChatAnswer(ctx)
      emit({ type: 'done', intent: 'chat' })
      return
    }

    // 3. For complex intents: plan with visible thinking
    emit({ type: 'thinking_start' })
    emit({ type: 'thinking_delta', content: 'Planning approach...\n\n' })
    const plan = await generatePlan(intentResult.intent, userMessage, docs)
    emit({ type: 'thinking_delta', content: plan.thinking + '\n' })
    emit({ type: 'thinking_end' })

    // Emit the plan
    if (plan.steps.length > 0) {
      emit({ type: 'plan', steps: plan.steps })
    }

    // 4. Execute each step (tool call)
    const toolResults: { tool: string; summary: string; data?: any; artifact?: any }[] = []
    for (const step of plan.steps) {
      if (!step.tool || !tools[step.tool]) {
        // Non-tool step — just a description
        continue
      }
      const callId = `${step.id}_${Date.now()}`
      const tool = tools[step.tool]

      // Derive args based on tool + intent
      const args = deriveArgs(step.tool, step.description, userMessage, docs, intentResult.intent)

      emit({ type: 'tool_call_start', callId, tool: step.tool, args })
      emit({ type: 'tool_progress', callId, message: step.description })

      try {
        const result = await tool.execute(args, ctx, callId)
        emit({
          type: 'tool_result',
          callId,
          tool: step.tool,
          summary: result.summary,
          data: result.data,
          artifact: result.artifact,
        })
        emit({ type: 'tool_call_end', callId, status: 'success' })
        toolResults.push({ tool: step.tool, ...result })
      } catch (e: any) {
        emit({ type: 'tool_call_end', callId, status: 'error', error: e?.message || 'Tool failed' })
        emit({ type: 'tool_progress', callId, message: `Error: ${e?.message}` })
      }
    }

    // 5. Synthesize final answer with streamed markdown
    emit({ type: 'answer_start' })
    await runSynthesis(ctx, intentResult.intent, toolResults, plan)
    emit({ type: 'answer_end' })

    emit({ type: 'done', intent: intentResult.intent })
  } catch (e: any) {
    emit({ type: 'error', message: e?.message || 'Agent failed' })
    emit({ type: 'done', intent: 'chat' })
  }
}

/**
 * Derive tool arguments from the plan step + user message.
 */
function deriveArgs(
  toolName: string,
  stepDescription: string,
  userMessage: string,
  docs: AgentDocRef[],
  intent: Intent
): Record<string, any> {
  switch (toolName) {
    case 'search_documents':
      // Extract likely query terms from the user message
      const stopWords = new Set(['the', 'a', 'an', 'is', 'are', 'what', 'who', 'how', 'show', 'list', 'find', 'please', 'me', 'all', 'and', 'or', 'of', 'in', 'on', 'for', 'to', 'with', 'about', 'tell', 'give'])
      const query = userMessage
        .replace(/[^\w\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2 && !stopWords.has(w.toLowerCase()))
        .slice(0, 5)
        .join(' ')
      return { query: query || userMessage.slice(0, 50) }

    case 'extract_tender_analysis':
      return { categories: ['tender', 'submission', 'reference'] }

    case 'generate_application_doc':
      // Try to extract applicant name from the message
      const nameMatch = userMessage.match(/(?:for|applicant[:\s]+|company[:\s]+)["']?([A-Z][a-zA-Z\s&.,]+?)(?:["']?[\n.,]|$)/)
      return {
        applicantName: nameMatch?.[1]?.trim() || 'Applicant',
        applicantAddress: '',
        applicantContact: '',
        extraInstructions: userMessage,
      }

    case 'read_page':
      return { docId: docs[0]?.id || '', page: 1 }

    default:
      return {}
  }
}

/**
 * Stream a conversational answer (for chat intent).
 */
async function runChatAnswer(ctx: AgentContext) {
  const { docs, history, userMessage, emit } = ctx
  const docContext = buildDocContext(docs.map((d) => ({ id: d.id, filename: d.filename, pageTexts: d.pageTexts })))

  const messages: ChatMessage[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'system', content: `Available documents:\n${docContext}` },
    ...history.slice(-10),
    { role: 'user', content: userMessage },
  ]

  emit({ type: 'answer_start' })
  let full = ''
  try {
    for await (const chunk of streamChat(messages, { thinking: false })) {
      full += chunk
      emit({ type: 'answer_delta', content: chunk })
    }
  } catch (e: any) {
    emit({ type: 'answer_delta', content: `\n\n*[Error during generation: ${e?.message}]*` })
  }
  emit({ type: 'answer_end' })

  // Extract citations
  const citations = extractCitations(full, docs)
  if (citations.length) {
    emit({ type: 'citations', citations })
  }
}

/**
 * Synthesize the final answer based on tool results.
 * Streams a rich markdown answer summarizing what was found/done.
 */
async function runSynthesis(
  ctx: AgentContext,
  intent: Intent,
  toolResults: { tool: string; summary: string; data?: any; artifact?: any }[],
  plan: { thinking: string; steps: PlanStep[] }
) {
  const { docs, history, userMessage, emit } = ctx

  // Build a synthesis prompt from the tool results
  const toolSummary = toolResults
    .map((r, i) => `Tool ${i + 1} (${r.tool}):\n  Summary: ${r.summary}\n  Data: ${JSON.stringify(r.data || {}).slice(0, 2000)}`)
    .join('\n\n')

  const artifacts = toolResults
    .filter((r) => r.artifact)
    .map((r) => `- ${r.artifact.type.toUpperCase()}: ${r.artifact.filename} (${r.artifact.url})`)
    .join('\n')

  // For analyze intent with extraction data, build a rich summary directly from the data
  const extractionResult = toolResults.find((r) => r.tool === 'extract_tender_analysis')?.data as ExtractionResult | undefined

  if (extractionResult) {
    // Synthesize directly from structured data — more reliable than re-asking the LLM
    const md = buildExtractionMarkdown(extractionResult, artifacts)
    // Stream it in chunks to simulate streaming
    const chunks = md.match(/.{1,40}/gs) || [md]
    for (const c of chunks) {
      emit({ type: 'answer_delta', content: c })
      await new Promise((r) => setTimeout(r, 8))
    }
    return
  }

  // For other intents, ask the LLM to synthesize
  const docContext = buildDocContext(docs.map((d) => ({ id: d.id, filename: d.filename, pageTexts: d.pageTexts })))
  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: `You are TenderMind AI. You just executed a multi-step plan with tool calls. Now synthesize a final answer for the user.

Use Markdown. Be structured: use headings, tables, bullet lists. Always cite page numbers like [p.X] for facts from documents.

If artifacts (Excel/DOCX) were generated, mention them and where to find them.

Tool results:
${toolSummary || '(no tool calls)'}

${artifacts ? `Generated artifacts:\n${artifacts}` : ''}`,
    },
    {
      role: 'user',
      content: `Original question: ${userMessage}\n\nDocument context for citation:\n${docContext.slice(0, 6000)}`,
    },
  ]

  let full = ''
  try {
    for await (const chunk of streamChat(messages, { thinking: false })) {
      full += chunk
      emit({ type: 'answer_delta', content: chunk })
    }
  } catch (e: any) {
    emit({ type: 'answer_delta', content: `\n\n*[Error during synthesis: ${e?.message}]*` })
  }
}

/**
 * Build a rich markdown summary directly from the extraction result.
 * This is more reliable than re-asking the LLM.
 */
function buildExtractionMarkdown(result: ExtractionResult, artifacts: string): string {
  const md: string[] = []
  const meta = result.tenderInfo

  md.push(`## 📊 Tender Analysis Complete\n`)
  md.push(`**${result.tenderTitle || meta.title?.value || 'Untitled Tender'}**\n`)

  // Tender info table
  md.push(`### Tender Information\n`)
  md.push(`| Field | Value | Source |\n|---|---|---|\n`)
  if (meta.tenderNumber?.value) md.push(`| Tender Number | ${meta.tenderNumber.value} | — |\n`)
  if (meta.issuingAuthority?.value) md.push(`| Issuing Authority | ${meta.issuingAuthority.value} | — |\n`)
  if (meta.publicationDate?.value) md.push(`| Publication Date | ${meta.publicationDate.value} | — |\n`)
  if (meta.closingDate?.value) md.push(`| Closing Date | ${meta.closingDate.value} | — |\n`)
  if (meta.estimatedValue?.amount) {
    md.push(`| Estimated Value | ${meta.estimatedValue.currency} ${meta.estimatedValue.amount.toLocaleString()} | — |\n`)
  }
  if (meta.scope?.value) md.push(`| Scope | ${meta.scope.value} | — |\n`)
  md.push(`\n`)

  // Bidders table
  if (result.submissions.length > 0) {
    md.push(`### Bidder Submissions (${result.submissions.length})\n`)
    md.push(`| # | Bidder | Bid Price | Tech Score | Comm Score | Total | Rank | Compliance | Page | Conf. |\n`)
    md.push(`|---|---|---|---|---|---|---|---|---|---|\n`)
    result.submissions.forEach((b, i) => {
      const f = b.fields
      const price = f.bidPrice?.amount ? `${f.bidPrice.currency} ${f.bidPrice.amount.toLocaleString()}` : '—'
      const tech = f.technicalScore?.value !== null && f.technicalScore?.value !== undefined ? `${f.technicalScore.value}${f.technicalScore.max ? '/' + f.technicalScore.max : ''}` : '—'
      const comm = f.commercialScore?.value !== null && f.commercialScore?.value !== undefined ? `${f.commercialScore.value}${f.commercialScore.max ? '/' + f.commercialScore.max : ''}` : '—'
      const total = f.totalScore?.value !== null && f.totalScore?.value !== undefined ? `${f.totalScore.value}` : '—'
      const rank = f.rank?.value ?? '—'
      const compliance = f.complianceStatus?.value || '—'
      const conf = `${Math.round(b.overallConfidence * 100)}%`
      md.push(`| ${i + 1} | **${b.bidderName.value}** | ${price} | ${tech} | ${comm} | ${total} | ${rank} | ${compliance} | p.${b.sourcePage} | ${conf} |\n`)
    })
    md.push(`\n`)
  }

  // Key terms
  if (result.keyTerms.length > 0) {
    md.push(`### Key Terms & Requirements (${result.keyTerms.length})\n`)
    md.push(`| Term | Detail | Category | Page | Conf. |\n|---|---|---|---|---|\n`)
    result.keyTerms.forEach((t) => {
      md.push(`| ${t.term} | ${t.detail} | ${t.category} | p.${t.sourcePage} | ${Math.round(t.confidence * 100)}% |\n`)
    })
    md.push(`\n`)
  }

  // Executive summary
  md.push(`### Executive Summary\n`)
  md.push(`${result.overallSummary}\n\n`)

  // Extraction quality
  md.push(`### Extraction Quality\n`)
  md.push(`- **Average confidence:** ${Math.round(result.extractionMeta.averageConfidence * 100)}%\n`)
  md.push(`- **Method:** ${result.extractionMeta.method} (${result.extractionMeta.passesCompleted} passes)\n`)
  md.push(`- **Time:** ${(result.extractionMeta.extractionTimeMs / 1000).toFixed(1)}s\n`)
  md.push(`- **Cross-references resolved:** ${result.extractionMeta.crossReferencesResolved}\n`)
  if (result.extractionMeta.gapsDetected.length > 0) {
    md.push(`- **Gaps detected:**\n`)
    result.extractionMeta.gapsDetected.slice(0, 8).forEach((g) => md.push(`  - ⚠️ ${g}\n`))
  }
  md.push(`\n`)

  // Artifacts
  if (artifacts) {
    md.push(`### 📎 Generated Files\n`)
    md.push(artifacts + '\n')
    md.push(`Open the **Files** tab on the right to download.\n\n`)
  }

  md.push(`---\n*Ask me anything about this tender, or request a comparison with another document.*`)

  return md.join('')
}

function extractCitations(text: string, docs: AgentDocRef[]) {
  const citations: { docId: string; filename: string; page: string }[] = []
  const regex = /\[([a-z0-9]+)\s*p\.?\s*([\d,\-\s]+)\]/gi
  const docMap = new Map(docs.map((d) => [d.id, d.filename]))
  let match
  while ((match = regex.exec(text)) !== null) {
    const docId = match[1]
    const page = match[2].trim()
    citations.push({ docId, filename: docMap.get(docId) || docId, page })
  }
  // Also match [p.X] style (no docId)
  const simple = /\[p\.?\s*([\d,\-\s]+)\]/gi
  while ((match = simple.exec(text)) !== null) {
    if (docs[0]) {
      citations.push({ docId: docs[0].id, filename: docs[0].filename, page: match[1].trim() })
    }
  }
  return citations
}
