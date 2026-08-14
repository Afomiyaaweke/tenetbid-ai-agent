import { chat, extractJson } from './ai'
import { buildDocContext, PageText } from './document'
import { TenderAnalysisResult, tenderAnalysisToSheets, generateExcel } from './excel'
import { generateApplicationDoc, ApplicationDocData, DocSection } from './docgen'
import path from 'path'

export interface AgentDocRef {
  id: string
  filename: string
  pageTexts: PageText[]
  category: string
}

/**
 * Analyze tender result documents and extract structured submission data.
 */
export async function analyzeTender(
  docs: AgentDocRef[]
): Promise<TenderAnalysisResult> {
  const docContext = buildDocContext(docs.map((d) => ({ id: d.id, filename: d.filename, pageTexts: d.pageTexts })))

  const prompt = `You are analyzing tender result document(s). Extract ALL bidder submissions and tender metadata.

Documents provided:
${docContext}

Return ONLY a JSON object with this exact schema (no markdown, no commentary):
{
  "tenderTitle": "string - title of the tender",
  "tenderInfo": {
    "title": "string",
    "tenderNumber": "string",
    "issuingAuthority": "string",
    "publicationDate": "string",
    "closingDate": "string",
    "estimatedValue": "string",
    "currency": "string",
    "scope": "string - brief scope of work"
  },
  "submissions": [
    {
      "bidderName": "string - name of the bidder",
      "fields": {
        "bidPrice": "string",
        "technicalScore": "string",
        "commercialScore": "string",
        "totalScore": "string",
        "rank": "string",
        "complianceStatus": "string",
        "qualification": "string",
        "projectDuration": "string",
        "validityPeriod": "string"
      },
      "sourcePage": "string - page number(s) where this bidder's info is found, e.g. '3' or '5-7'",
      "notes": "string - any notable observations about this bidder"
    }
  ],
  "keyTerms": [
    {
      "term": "string - the requirement/term name",
      "detail": "string - the detail/value",
      "sourcePage": "string - page number"
    }
  ],
  "overallSummary": "string - 2-3 sentence executive summary of the tender results"
}

Rules:
- Extract EVERY bidder mentioned in the document, even if some fields are unknown (use empty string "").
- ALWAYS cite the source page number from the document.
- If you cannot find a particular field, use empty string "".
- Do NOT fabricate data. Only extract what is actually in the document.
- If the document is not a tender result, still attempt to extract any structured data with page references.`

  const response = await chat(
    [
      { role: 'system', content: 'You are a precise tender document analyzer. You return ONLY valid JSON, no markdown fences, no commentary.' },
      { role: 'user', content: prompt },
    ],
    { thinking: true }
  )

  const parsed = extractJson<TenderAnalysisResult>(response)
  if (!parsed) {
    // Fallback: return minimal structure
    return {
      tenderTitle: docs[0]?.filename || 'Unknown',
      submissions: [],
      keyTerms: [],
      overallSummary: 'Could not parse structured analysis from document. The document may be scanned images or too complex. Try asking specific questions in the chat instead.',
    }
  }
  return parsed
}

/**
 * Generate an Excel file from a tender analysis.
 */
export function exportTenderAnalysisToExcel(
  analysis: TenderAnalysisResult,
  outputPath: string,
  tenderTitle: string
): string {
  const sheets = tenderAnalysisToSheets(analysis)
  return generateExcel(sheets, outputPath, { title: tenderTitle || 'Tender Analysis' })
}

/**
 * Generate an application/bid document based on tender analysis + supporting user docs.
 */
export async function generateApplicationDocument(
  tender: TenderAnalysisResult,
  supportDocs: AgentDocRef[],
  options: {
    applicantName: string
    applicantAddress?: string
    applicantContact?: string
    tenderTitle: string
    tenderNumber: string
    extraInstructions?: string
  },
  outputPath: string
): Promise<string> {
  const supportContext = buildDocContext(
    supportDocs.map((d) => ({ id: d.id, filename: d.filename, pageTexts: d.pageTexts }))
  )

  const prompt = `You are preparing a formal application/bid document for a tender.

TENDER INFORMATION:
${JSON.stringify(tender.tenderInfo || { title: options.tenderTitle, tenderNumber: options.tenderNumber }, null, 2)}

TENDER REQUIREMENTS / KEY TERMS:
${tender.keyTerms.map((t, i) => `${i + 1}. ${t.term}: ${t.detail} (p.${t.sourcePage})`).join('\n') || '(Not extracted)'}

APPLICANT INFORMATION:
- Name: ${options.applicantName}
- Address: ${options.applicantAddress || '(not provided)'}
- Contact: ${options.applicantContact || '(not provided)'}

APPLICANT'S SUPPORTING DOCUMENTS (company profile, certificates, past projects):
${supportContext}

EXTRA INSTRUCTIONS:
${options.extraInstructions || '(none)'}

Return ONLY a JSON object with this exact schema (no markdown, no commentary):
{
  "title": "string - the title of the application document, e.g. 'Bid Application — [Tender Name]'",
  "subtitle": "string - optional subtitle",
  "sections": [
    {
      "heading": "string - section heading",
      "level": "HEADING_1" | "HEADING_2",
      "paragraphs": ["string", ...],
      "bullets": ["string", ...],
      "table": { "headers": [...], "rows": [[...], ...] }
    }
  ]
}

Required sections (in order):
1. "Introduction" - introduce the applicant and the tender being applied for
2. "Company Profile" - based on supporting docs, describe the applicant's background. Include bullets for capabilities.
3. "Understanding of Requirements" - demonstrate understanding of the tender scope. Include a table of key requirements and how the applicant meets each.
4. "Technical Proposal" - outline the technical approach. Use bullets.
5. "Project Plan & Timeline" - paragraphs describing milestones.
6. "Compliance Statement" - bullets confirming compliance with each key term.
7. "Past Experience" - based on supporting docs, table of relevant past projects.
8. "Financial Proposal Summary" - table summarizing cost breakdown.
9. "Declaration & Signatures" - paragraphs with declaration text.

Always ground content in the supporting documents. Use professional formal language. Do NOT fabricate past projects that are not in the supporting docs — if no past projects are available, write a generic statement.`

  const response = await chat(
    [
      { role: 'system', content: 'You are a professional bid writer. You return ONLY valid JSON, no markdown fences, no commentary.' },
      { role: 'user', content: prompt },
    ],
    { thinking: true }
  )

  const parsed = extractJson<{ title: string; subtitle?: string; sections: DocSection[] }>(response)
  if (!parsed || !parsed.sections) {
    throw new Error('Failed to parse application document structure from LLM response.')
  }

  const docData: ApplicationDocData = {
    title: parsed.title,
    subtitle: parsed.subtitle,
    applicantName: options.applicantName,
    applicantAddress: options.applicantAddress,
    applicantContact: options.applicantContact,
    tenderTitle: options.tenderTitle,
    tenderNumber: options.tenderNumber,
    date: new Date().toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric' }),
    sections: parsed.sections,
  }

  return generateApplicationDoc(docData, outputPath)
}

/**
 * Answer a user question about the uploaded documents, grounded in the text with page citations.
 */
export async function answerWithCitations(
  question: string,
  docs: AgentDocRef[],
  history: { role: 'user' | 'assistant'; content: string }[]
): Promise<{ answer: string; citations: { docId: string; filename: string; page: string; snippet: string }[] }> {
  const docContext = buildDocContext(docs.map((d) => ({ id: d.id, filename: d.filename, pageTexts: d.pageTexts })))

  const historyStr = history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n\n')

  const response = await chat([
    {
      role: 'system',
      content: `You are TenderMind AI. Answer the user's question based ONLY on the provided document context. Always cite page numbers in the format [docId p.X] next to factual claims. If the answer is not in the documents, say "I couldn't find this information in the uploaded documents." Be concise and structured (use markdown).`,
    },
    {
      role: 'user',
      content: `Conversation so far:\n${historyStr}\n\nDocuments:\n${docContext}\n\nQuestion: ${question}`,
    },
  ])

  // Extract citations from the answer
  const citations: { docId: string; filename: string; page: string; snippet: string }[] = []
  const citationRegex = /\[([a-z0-9]+)\s*p\.?\s*([\d,\-\s]+)\]/gi
  let match
  const docMap = new Map(docs.map((d) => [d.id, d.filename]))
  while ((match = citationRegex.exec(response)) !== null) {
    const docId = match[1]
    const page = match[2].trim()
    const filename = docMap.get(docId) || docId
    // Find a snippet near this citation
    const start = Math.max(0, match.index - 80)
    const snippet = response.slice(start, match.index).slice(-80)
    citations.push({ docId, filename, page, snippet })
  }

  return { answer: response, citations }
}

export function artifactPath(sessionId: string, filename: string): string {
  return path.join(process.cwd(), 'public', 'generated', sessionId, filename)
}

export function artifactPublicUrl(sessionId: string, filename: string): string {
  return `/generated/${sessionId}/${encodeURIComponent(filename)}`
}
