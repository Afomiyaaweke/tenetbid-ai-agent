import fs from 'fs'
import path from 'path'

export interface PageText {
  page: number
  text: string
}

export interface ParsedDocument {
  pageTexts: PageText[]
  summary: string
  pageCount: number
}

/**
 * Parse a PDF file and extract text per page.
 */
async function parsePdf(filepath: string): Promise<PageText[]> {
  try {
    const pdfParse = (await import('pdf-parse')).default
    const dataBuffer = fs.readFileSync(filepath)
    const data = await pdfParse(dataBuffer)
    // pdf-parse doesn't give per-page text directly; we approximate by splitting on form feeds
    const fullText = data.text || ''
    // PDFs often separate pages with \f (form feed)
    const pages = fullText.split('\f')
    return pages
      .map((text, idx) => ({ page: idx + 1, text: text.trim() }))
      .filter((p) => p.text.length > 0)
      .map((p) => ({ page: p.page, text: p.text }))
  } catch (e: any) {
    console.error('PDF parse error:', e?.message)
    return [{ page: 1, text: `[PDF could not be parsed: ${e?.message}]` }]
  }
}

/**
 * Parse a DOCX file using mammoth (single page, no pagination).
 */
async function parseDocx(filepath: string): Promise<PageText[]> {
  try {
    const mammoth = await import('mammoth')
    const result = await mammoth.extractRawText({ path: filepath })
    // DOCX has no real pages; chunk by ~3000 chars to simulate pages for citation
    const text = result.value || ''
    const chunkSize = 3000
    const pages: PageText[] = []
    for (let i = 0; i < text.length; i += chunkSize) {
      pages.push({
        page: Math.floor(i / chunkSize) + 1,
        text: text.slice(i, i + chunkSize),
      })
    }
    if (pages.length === 0) pages.push({ page: 1, text })
    return pages
  } catch (e: any) {
    console.error('DOCX parse error:', e?.message)
    return [{ page: 1, text: `[DOCX could not be parsed: ${e?.message}]` }]
  }
}

/**
 * Parse a plain text file.
 */
async function parseTxt(filepath: string): Promise<PageText[]> {
  const text = fs.readFileSync(filepath, 'utf-8')
  const chunkSize = 3000
  const pages: PageText[] = []
  for (let i = 0; i < text.length; i += chunkSize) {
    pages.push({
      page: Math.floor(i / chunkSize) + 1,
      text: text.slice(i, i + chunkSize),
    })
  }
  if (pages.length === 0) pages.push({ page: 1, text })
  return pages
}

/**
 * Parse an XLSX file - extract sheet data as text.
 */
async function parseXlsx(filepath: string): Promise<PageText[]> {
  try {
    const XLSX = await import('xlsx')
    const wb = XLSX.readFile(filepath)
    const pages: PageText[] = []
    wb.SheetNames.forEach((sheetName, idx) => {
      const sheet = wb.Sheets[sheetName]
      const csv = XLSX.utils.sheet_to_csv(sheet)
      pages.push({ page: idx + 1, text: `Sheet: ${sheetName}\n${csv}` })
    })
    return pages
  } catch (e: any) {
    console.error('XLSX parse error:', e?.message)
    return [{ page: 1, text: `[XLSX could not be parsed: ${e?.message}]` }]
  }
}

/**
 * Dispatch to the right parser based on file extension.
 */
export async function parseDocument(
  filepath: string,
  filename: string
): Promise<ParsedDocument> {
  const ext = path.extname(filename).toLowerCase().slice(1)
  let pageTexts: PageText[] = []
  switch (ext) {
    case 'pdf':
      pageTexts = await parsePdf(filepath)
      break
    case 'docx':
    case 'doc':
      pageTexts = await parseDocx(filepath)
      break
    case 'txt':
    case 'md':
      pageTexts = await parseTxt(filepath)
      break
    case 'xlsx':
    case 'xls':
    case 'csv':
      pageTexts = await parseXlsx(filepath)
      break
    default:
      pageTexts = [{ page: 1, text: `[Unsupported file type: ${ext}]` }]
  }
  const pageCount = pageTexts.length
  const firstChunk = pageTexts.slice(0, 3).map((p) => p.text).join('\n').slice(0, 800)
  const summary = `Document "${filename}" — ${pageCount} page(s). Preview: ${firstChunk}`
  return { pageTexts, summary, pageCount }
}

/**
 * Build a context string for the LLM from document page texts.
 * Includes page markers for citation grounding.
 */
export function buildDocContext(
  docs: { id: string; filename: string; pageTexts: PageText[] }[]
): string {
  if (!docs.length) return '(No documents uploaded yet.)'
  const parts: string[] = []
  for (const doc of docs) {
    parts.push(`\n=== DOCUMENT: ${doc.filename} (docId: ${doc.id}) ===`)
    for (const pt of doc.pageTexts) {
      // Truncate very long pages to keep context manageable
      const text = pt.text.length > 4000 ? pt.text.slice(0, 4000) + '...[truncated]' : pt.text
      parts.push(`\n--- [${doc.filename} p.${pt.page}] ---\n${text}`)
    }
  }
  return parts.join('\n')
}

/**
 * Generate a short summary of a document using the LLM.
 */
export async function summarizeDocument(
  filename: string,
  pageTexts: PageText[]
): Promise<string> {
  const fullText = pageTexts.map((p) => p.text).join('\n').slice(0, 6000)
  if (!fullText.trim()) return 'Empty document.'
  const { chat } = await import('./ai')
  const summary = await chat(
    [
      {
        role: 'system',
        content:
          'You are a document analyzer. Produce a concise 2-3 sentence summary of what this document is about (tender notice, bid submission, contract, etc.).',
      },
      {
        role: 'user',
        content: `Filename: ${filename}\n\nContent (first 6000 chars):\n${fullText}`,
      },
    ],
    { thinking: false }
  )
  return summary.trim()
}
