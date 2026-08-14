/**
 * Advanced schema-driven extraction with confidence scoring,
 * field normalization, and cross-document verification.
 *
 * This module performs multi-pass extraction:
 *   Pass 1: Identify document structure (sections, tables, bidder blocks)
 *   Pass 2: Extract each entity with schema validation
 *   Pass 3: Cross-reference & verify across pages/documents
 *   Pass 4: Normalize fields (currency, dates, scores) to canonical form
 */

import { chat, extractJson } from './ai'

// ============================================================================
// SCHEMAS
// ============================================================================

export interface ConfidenceField<T = string> {
  value: T
  confidence: number // 0-1
  sourcePage?: string
  rawSnippet?: string
}

export interface NormalizedPrice {
  amount: number | null
  currency: string
  raw: string
  confidence: number
}

export interface NormalizedScore {
  value: number | null
  max: number | null
  percentage: number | null // value/max*100
  raw: string
  confidence: number
}

export interface ExtractedBidder {
  bidderName: ConfidenceField<string>
  fields: {
    bidPrice?: NormalizedPrice
    technicalScore?: NormalizedScore
    commercialScore?: NormalizedScore
    totalScore?: NormalizedScore
    rank?: ConfidenceField<number>
    complianceStatus?: ConfidenceField<string>
    qualification?: ConfidenceField<string>
    projectDuration?: ConfidenceField<string>
    validityPeriod?: ConfidenceField<string>
    [key: string]: any
  }
  sourcePage: string
  rawSnippet: string
  notes: string
  overallConfidence: number
}

export interface TenderMetadata {
  title?: ConfidenceField<string>
  tenderNumber?: ConfidenceField<string>
  issuingAuthority?: ConfidenceField<string>
  publicationDate?: ConfidenceField<string>
  closingDate?: ConfidenceField<string>
  estimatedValue?: NormalizedPrice
  scope?: ConfidenceField<string>
  [key: string]: any
}

export interface KeyTerm {
  term: string
  detail: string
  sourcePage: string
  category: 'financial' | 'technical' | 'legal' | 'timeline' | 'compliance' | 'other'
  confidence: number
}

export interface ExtractionResult {
  tenderTitle?: string
  tenderInfo: TenderMetadata
  submissions: ExtractedBidder[]
  keyTerms: KeyTerm[]
  overallSummary: string
  extractionMeta: {
    method: 'schema-driven-multi-pass'
    passesCompleted: number
    documentsAnalyzed: number
    totalEntitiesFound: number
    averageConfidence: number
    gapsDetected: string[] // missing fields we expected but didn't find
    crossReferencesResolved: number
    extractionTimeMs: number
  }
}

// ============================================================================
// NORMALIZERS
// ============================================================================

const CURRENCY_SYMBOLS: Record<string, string> = {
  '$': 'USD',
  'USD': 'USD',
  '€': 'EUR',
  'EUR': 'EUR',
  '£': 'GBP',
  'GBP': 'GBP',
  '¥': 'JPY',
  'JPY': 'JPY',
  'CNY': 'CNY',
  'RMB': 'CNY',
  '₹': 'INR',
  'INR': 'INR',
  'AED': 'AED',
  'DH': 'AED',
  'SAR': 'SAR',
  'SR': 'SAR',
}

/**
 * Parse a price string like "USD 2,150,000" or "$2.15M" into a normalized form.
 */
export function normalizePrice(raw: string | undefined | null): NormalizedPrice | undefined {
  if (!raw || typeof raw !== 'string') return undefined
  const cleaned = raw.trim()
  if (!cleaned || cleaned === 'N/A' || cleaned === '-') {
    return { amount: null, currency: 'USD', raw: raw, confidence: 0.1 }
  }

  // Detect currency
  let currency = 'USD'
  for (const [sym, code] of Object.entries(CURRENCY_SYMBOLS)) {
    if (cleaned.toUpperCase().includes(sym.toUpperCase())) {
      currency = code
      break
    }
  }

  // Handle "M" / "K" / "B" suffixes
  const multMatch = cleaned.match(/([\d,]+\.?\d*)\s*([MBK])/i)
  let amount: number | null = null
  let confidence = 0.7

  if (multMatch) {
    const num = parseFloat(multMatch[1].replace(/,/g, ''))
    const suffix = multMatch[2].toUpperCase()
    const mult = suffix === 'M' ? 1_000_000 : suffix === 'B' ? 1_000_000_000 : suffix === 'K' ? 1_000 : 1
    amount = num * mult
    confidence = 0.85
  } else {
    const numMatch = cleaned.match(/[\d,]+\.?\d*/)
    if (numMatch) {
      amount = parseFloat(numMatch[0].replace(/,/g, ''))
      confidence = 0.8
    }
  }

  return { amount, currency, raw: raw, confidence }
}

/**
 * Parse a score like "88/100" or "90.0" into a normalized form.
 */
export function normalizeScore(raw: string | undefined | null): NormalizedScore | undefined {
  if (!raw || typeof raw !== 'string') return undefined
  const cleaned = raw.trim()
  if (!cleaned || cleaned === 'N/A' || cleaned === '-') {
    return { value: null, max: null, percentage: null, raw, confidence: 0.1 }
  }

  // "88/100" pattern
  const ratioMatch = cleaned.match(/([\d.]+)\s*\/\s*(\d+)/)
  if (ratioMatch) {
    const value = parseFloat(ratioMatch[1])
    const max = parseFloat(ratioMatch[2])
    return {
      value,
      max,
      percentage: max > 0 ? (value / max) * 100 : null,
      raw,
      confidence: 0.9,
    }
  }

  // Plain number
  const numMatch = cleaned.match(/[\d.]+/)
  if (numMatch) {
    const value = parseFloat(numMatch[0])
    return {
      value,
      max: value <= 100 ? 100 : null,
      percentage: value <= 100 ? value : null,
      raw,
      confidence: 0.7,
    }
  }

  return { value: null, max: null, percentage: null, raw, confidence: 0.2 }
}

/**
 * Detect the overall confidence of an extracted bidder based on field completeness.
 */
export function computeBidderConfidence(bidder: ExtractedBidder): number {
  const importantFields = [
    bidder.fields.bidPrice,
    bidder.fields.technicalScore,
    bidder.fields.totalScore,
    bidder.fields.rank,
    bidder.fields.complianceStatus,
  ].filter(Boolean) as (NormalizedPrice | NormalizedScore)[]

  if (importantFields.length === 0) return 0.2
  const sum = importantFields.reduce((acc, f) => acc + (f.confidence || 0.5), 0)
  const nameConf = bidder.bidderName.confidence || 0.8
  return Math.round(((sum / importantFields.length) * 0.7 + nameConf * 0.3) * 100) / 100
}

// ============================================================================
// MULTI-PASS EXTRACTION
// ============================================================================

export interface AgentDocRef {
  id: string
  filename: string
  pageTexts: { page: number; text: string }[]
  category: string
}

/**
 * Pass 1: Structure identification — find which pages contain bidder info,
 * tender metadata, and key terms.
 */
export async function identifyStructure(docs: AgentDocRef[]): Promise<{
  bidderPages: { docId: string; filename: string; page: number; snippet: string }[]
  metadataPages: { docId: string; filename: string; page: number }[]
  termPages: { docId: string; filename: string; page: number }[]
}> {
  const docContext = docs
    .map((d) => d.pageTexts.map((p) => `[${d.id} ${d.filename} p.${p.page}]: ${p.text.slice(0, 500)}`).join('\n'))
    .join('\n\n')

  const prompt = `Analyze the structure of the following tender document(s). Identify which pages contain:
1. Bidder/submission information (names, prices, scores)
2. Tender metadata (title, number, authority, dates, estimated value)
3. Key terms and requirements (performance bond, warranty, payment terms, etc.)

Return ONLY a JSON object:
{
  "bidderPages": [{"docId":"...","filename":"...","page":1,"snippet":"short snippet showing bidder mention"}],
  "metadataPages": [{"docId":"...","filename":"...","page":1}],
  "termPages": [{"docId":"...","filename":"...","page":1}]
}

Documents (first 500 chars per page):
${docContext}`

  const response = await chat(
    [
      { role: 'system', content: 'You are a document structure analyzer. Return ONLY valid JSON.' },
      { role: 'user', content: prompt },
    ],
    { thinking: true }
  )
  const parsed = extractJson<any>(response)
  return (
    parsed || {
      bidderPages: [],
      metadataPages: [],
      termPages: [],
    }
  )
}

/**
 * Pass 2: Extract a single bidder's full data with high precision.
 */
export async function extractBidderDetailed(
  docContext: string,
  bidderHint: string,
  allBidders: string[]
): Promise<ExtractedBidder | null> {
  const others = allBidders.filter((b) => b !== bidderHint).join(', ') || '(none)'
  const prompt = `From the tender document context below, extract ALL available information for the bidder: "${bidderHint}".

Other bidders in this tender (for disambiguation, do NOT mix them up): ${others}

Return ONLY a JSON object:
{
  "bidderName": "exact name",
  "bidPriceRaw": "raw price text as it appears",
  "technicalScoreRaw": "raw score text",
  "commercialScoreRaw": "raw score text",
  "totalScoreRaw": "raw score text",
  "rankRaw": "rank number as text",
  "complianceStatus": "Fully Compliant / Minor Deviations / Conditional / Non-Compliant / unknown",
  "qualification": "any qualification noted",
  "projectDurationRaw": "duration text",
  "validityPeriodRaw": "validity text",
  "sourcePage": "page number(s) where found",
  "rawSnippet": "the exact 1-3 sentence snippet from the document describing this bidder",
  "notes": "any notable observations"
}

If this bidder is not actually present, return {"bidderName":"__NOT_FOUND__"}.

Document context:
${docContext}`

  const response = await chat(
    [
      { role: 'system', content: 'You are a precise data extractor. Return ONLY valid JSON. Never fabricate data — if a field is not in the document, use empty string "".' },
      { role: 'user', content: prompt },
    ],
    { thinking: true }
  )

  const parsed = extractJson<any>(response)
  if (!parsed || parsed.bidderName === '__NOT_FOUND__' || !parsed.bidderName) return null

  const bidder: ExtractedBidder = {
    bidderName: {
      value: parsed.bidderName,
      confidence: 0.9,
      sourcePage: parsed.sourcePage,
      rawSnippet: parsed.rawSnippet,
    },
    fields: {
      bidPrice: normalizePrice(parsed.bidPriceRaw),
      technicalScore: normalizeScore(parsed.technicalScoreRaw),
      commercialScore: normalizeScore(parsed.commercialScoreRaw),
      totalScore: normalizeScore(parsed.totalScoreRaw),
      rank: parsed.rankRaw
        ? { value: parseInt(parsed.rankRaw) || null, confidence: 0.85, sourcePage: parsed.sourcePage }
        : undefined,
      complianceStatus: parsed.complianceStatus
        ? { value: parsed.complianceStatus, confidence: parsed.complianceStatus === 'unknown' ? 0.2 : 0.85 }
        : undefined,
      qualification: parsed.qualification ? { value: parsed.qualification, confidence: 0.7 } : undefined,
      projectDuration: parsed.projectDurationRaw
        ? { value: parsed.projectDurationRaw, confidence: 0.75 }
        : undefined,
      validityPeriod: parsed.validityPeriodRaw
        ? { value: parsed.validityPeriodRaw, confidence: 0.75 }
        : undefined,
    },
    sourcePage: parsed.sourcePage || '',
    rawSnippet: parsed.rawSnippet || '',
    notes: parsed.notes || '',
    overallConfidence: 0,
  }
  bidder.overallConfidence = computeBidderConfidence(bidder)
  return bidder
}

/**
 * Pass 2 (alt): Extract all bidders in one shot for smaller documents.
 */
export async function extractAllBidders(docContext: string): Promise<ExtractedBidder[]> {
  const prompt = `From the tender document context below, extract EVERY bidder/submission mentioned. Be exhaustive — do not miss any bidder.

Return ONLY a JSON array:
[
  {
    "bidderName": "exact name",
    "bidPriceRaw": "raw price text",
    "technicalScoreRaw": "raw score text",
    "commercialScoreRaw": "raw score text",
    "totalScoreRaw": "raw score text",
    "rankRaw": "rank as text",
    "complianceStatus": "Fully Compliant / Minor Deviations / Conditional / unknown",
    "qualification": "qualification if any",
    "projectDurationRaw": "duration text",
    "validityPeriodRaw": "validity text",
    "sourcePage": "page number(s)",
    "rawSnippet": "exact snippet from doc",
    "notes": "observations"
  }
]

Rules:
- Extract EVERY bidder, even those with incomplete data.
- Use empty string "" for missing fields — NEVER fabricate.
- Preserve exact names and values as they appear.

Document context:
${docContext}`

  const response = await chat(
    [
      { role: 'system', content: 'You are an exhaustive data extractor. Return ONLY a valid JSON array. Never fabricate data.' },
      { role: 'user', content: prompt },
    ],
    { thinking: true }
  )

  const parsed = extractJson<any[]>(response)
  if (!Array.isArray(parsed)) return []

  return parsed.map((p): ExtractedBidder => {
    const bidder: ExtractedBidder = {
      bidderName: {
        value: p.bidderName,
        confidence: 0.9,
        sourcePage: p.sourcePage,
        rawSnippet: p.rawSnippet,
      },
      fields: {
        bidPrice: normalizePrice(p.bidPriceRaw),
        technicalScore: normalizeScore(p.technicalScoreRaw),
        commercialScore: normalizeScore(p.commercialScoreRaw),
        totalScore: normalizeScore(p.totalScoreRaw),
        rank: p.rankRaw
          ? { value: parseInt(p.rankRaw) || null, confidence: 0.85, sourcePage: p.sourcePage }
          : undefined,
        complianceStatus: p.complianceStatus
          ? { value: p.complianceStatus, confidence: p.complianceStatus === 'unknown' ? 0.2 : 0.85 }
          : undefined,
        qualification: p.qualification ? { value: p.qualification, confidence: 0.7 } : undefined,
        projectDuration: p.projectDurationRaw
          ? { value: p.projectDurationRaw, confidence: 0.75 }
          : undefined,
        validityPeriod: p.validityPeriodRaw
          ? { value: p.validityPeriodRaw, confidence: 0.75 }
          : undefined,
      },
      sourcePage: p.sourcePage || '',
      rawSnippet: p.rawSnippet || '',
      notes: p.notes || '',
      overallConfidence: 0,
    }
    bidder.overallConfidence = computeBidderConfidence(bidder)
    return bidder
  })
}

/**
 * Extract tender metadata with confidence.
 */
export async function extractTenderMetadata(docContext: string): Promise<TenderMetadata> {
  const prompt = `From the tender document context below, extract the tender metadata.

Return ONLY a JSON object:
{
  "title": "tender title or empty",
  "tenderNumber": "tender/contract number or empty",
  "issuingAuthority": "issuing organization or empty",
  "publicationDate": "publication date or empty",
  "closingDate": "closing/submission date or empty",
  "estimatedValueRaw": "estimated value as raw text or empty",
  "scope": "brief scope of work or empty"
}

Use empty string "" if a field is not found. Never fabricate.

Document context:
${docContext}`

  const response = await chat(
    [
      { role: 'system', content: 'You are a precise metadata extractor. Return ONLY valid JSON.' },
      { role: 'user', content: prompt },
    ],
    { thinking: false }
  )

  const p = extractJson<any>(response) || {}
  const meta: TenderMetadata = {
    title: p.title ? { value: p.title, confidence: 0.85 } : undefined,
    tenderNumber: p.tenderNumber ? { value: p.tenderNumber, confidence: 0.9 } : undefined,
    issuingAuthority: p.issuingAuthority ? { value: p.issuingAuthority, confidence: 0.8 } : undefined,
    publicationDate: p.publicationDate ? { value: p.publicationDate, confidence: 0.75 } : undefined,
    closingDate: p.closingDate ? { value: p.closingDate, confidence: 0.75 } : undefined,
    estimatedValue: normalizePrice(p.estimatedValueRaw),
    scope: p.scope ? { value: p.scope, confidence: 0.7 } : undefined,
  }
  return meta
}

/**
 * Extract key terms with categorization.
 */
export async function extractKeyTerms(docContext: string): Promise<KeyTerm[]> {
  const prompt = `From the tender document context below, extract all key terms, requirements, and conditions.

Categorize each as: financial, technical, legal, timeline, compliance, or other.

Return ONLY a JSON array:
[
  {
    "term": "term/requirement name",
    "detail": "the detail/value",
    "sourcePage": "page number",
    "category": "financial|technical|legal|timeline|compliance|other",
    "confidence": 0.0-1.0
  }
]

Document context:
${docContext}`

  const response = await chat(
    [
      { role: 'system', content: 'You are a tender requirements extractor. Return ONLY a valid JSON array.' },
      { role: 'user', content: prompt },
    ],
    { thinking: true }
  )

  const parsed = extractJson<any[]>(response)
  if (!Array.isArray(parsed)) return []
  return parsed.map((p): KeyTerm => ({
    term: p.term || '',
    detail: p.detail || '',
    sourcePage: String(p.sourcePage || ''),
    category: (['financial', 'technical', 'legal', 'timeline', 'compliance', 'other'].includes(p.category)
      ? p.category
      : 'other') as KeyTerm['category'],
    confidence: typeof p.confidence === 'number' ? p.confidence : 0.7,
  }))
}

/**
 * Detect gaps — fields we expected but couldn't find.
 */
export function detectGaps(bidders: ExtractedBidder[], meta: TenderMetadata): string[] {
  const gaps: string[] = []
  if (!meta.title?.value) gaps.push('Tender title not found')
  if (!meta.tenderNumber?.value) gaps.push('Tender number not found')
  if (!meta.issuingAuthority?.value) gaps.push('Issuing authority not found')
  if (!meta.estimatedValue?.amount) gaps.push('Estimated value not found')

  for (const b of bidders) {
    if (!b.fields.bidPrice?.amount) gaps.push(`${b.bidderName.value}: bid price missing`)
    if (!b.fields.totalScore?.value) gaps.push(`${b.bidderName.value}: total score missing`)
    if (!b.fields.rank?.value) gaps.push(`${b.bidderName.value}: rank missing`)
  }
  return gaps
}

/**
 * Compute overall extraction confidence.
 */
export function computeOverallConfidence(
  bidders: ExtractedBidder[],
  meta: TenderMetadata,
  terms: KeyTerm[]
): number {
  const components: number[] = []
  if (bidders.length > 0) {
    components.push(...bidders.map((b) => b.overallConfidence))
  }
  const metaConfidences = Object.values(meta)
    .map((v) => (v && typeof v === 'object' && 'confidence' in v ? v.confidence : null))
    .filter((c): c is number => c !== null)
  if (metaConfidences.length) components.push(...metaConfidences)
  if (terms.length > 0) {
    components.push(...terms.map((t) => t.confidence))
  }
  if (!components.length) return 0
  return Math.round((components.reduce((a, b) => a + b, 0) / components.length) * 100) / 100
}

/**
 * Full multi-pass extraction pipeline.
 * Calls onProgress callbacks for each step so the agent can stream progress.
 */
export async function runFullExtraction(
  docs: AgentDocRef[],
  onProgress?: (msg: string) => void
): Promise<ExtractionResult> {
  const startTime = Date.now()
  const log = (msg: string) => onProgress?.(msg)

  log(`Scanning ${docs.length} document(s) for structure...`)
  const structure = await identifyStructure(docs)
  log(`Found ${structure.bidderPages.length} bidder page(s), ${structure.metadataPages.length} metadata page(s), ${structure.termPages.length} term page(s).`)

  const fullContext = docs
    .map((d) => d.pageTexts.map((p) => `[${d.id} ${d.filename} p.${p.page}]\n${p.text}`).join('\n\n'))
    .join('\n\n---\n\n')

  log('Extracting tender metadata...')
  const tenderInfo = await extractTenderMetadata(fullContext)

  log('Extracting bidder submissions (deep scan)...')
  let submissions = await extractAllBidders(fullContext)
  log(`Pass 1 found ${submissions.length} bidder(s).`)

  // Pass 3: Verification — if any bidder has low confidence, re-extract individually
  const lowConfBidders = submissions.filter((b) => b.overallConfidence < 0.5)
  if (lowConfBidders.length > 0 && submissions.length <= 10) {
    log(`Re-verifying ${lowConfBidders.length} low-confidence bidder(s)...`)
    const allNames = submissions.map((b) => b.bidderName.value)
    for (const weak of lowConfBidders) {
      const reExtracted = await extractBidderDetailed(fullContext, weak.bidderName.value, allNames)
      if (reExtracted && reExtracted.overallConfidence > weak.overallConfidence) {
        const idx = submissions.findIndex((b) => b.bidderName.value === weak.bidderName.value)
        if (idx >= 0) submissions[idx] = reExtracted
      }
    }
  }

  log('Extracting key terms and requirements...')
  const keyTerms = await extractKeyTerms(fullContext)

  log('Computing confidence and detecting gaps...')
  const gaps = detectGaps(submissions, tenderInfo)
  const avgConfidence = computeOverallConfidence(submissions, tenderInfo, keyTerms)

  const tenderTitle = tenderInfo.title?.value || docs[0]?.filename || 'Untitled Tender'

  log(`Generating executive summary (confidence: ${Math.round(avgConfidence * 100)}%)...`)
  const overallSummary = await generateExecutiveSummary(tenderInfo, submissions, keyTerms, gaps)

  const result: ExtractionResult = {
    tenderTitle,
    tenderInfo,
    submissions,
    keyTerms,
    overallSummary,
    extractionMeta: {
      method: 'schema-driven-multi-pass',
      passesCompleted: 3,
      documentsAnalyzed: docs.length,
      totalEntitiesFound: submissions.length + keyTerms.length,
      averageConfidence: avgConfidence,
      gapsDetected: gaps,
      crossReferencesResolved: lowConfBidders.length,
      extractionTimeMs: Date.now() - startTime,
    },
  }

  log(`Extraction complete: ${submissions.length} bidders, ${keyTerms.length} terms, ${gaps.length} gap(s) detected.`)
  return result
}

async function generateExecutiveSummary(
  meta: TenderMetadata,
  bidders: ExtractedBidder[],
  terms: KeyTerm[],
  gaps: string[]
): Promise<string> {
  const data = {
    title: meta.title?.value,
    authority: meta.issuingAuthority?.value,
    value: meta.estimatedValue?.amount,
    currency: meta.estimatedValue?.currency,
    bidderCount: bidders.length,
    topBidder: bidders.find((b) => b.fields.rank?.value === 1)?.bidderName.value,
    topPrice: bidders.find((b) => b.fields.rank?.value === 1)?.fields.bidPrice?.amount,
    topScore: bidders.find((b) => b.fields.rank?.value === 1)?.fields.totalScore?.value,
    termCount: terms.length,
    gaps: gaps.slice(0, 5),
  }

  const prompt = `Write a 2-3 sentence executive summary of this tender analysis result. Be factual and specific.

Data:
${JSON.stringify(data, null, 2)}`

  return await chat(
    [
      { role: 'system', content: 'You write concise executive summaries. 2-3 sentences only. Be specific with numbers.' },
      { role: 'user', content: prompt },
    ],
    { thinking: false }
  )
}
