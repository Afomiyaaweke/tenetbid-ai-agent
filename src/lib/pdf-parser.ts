/**
 * Parse a PDF file and extract text per page.
 * Uses pdf-parse v1 which works in pure Node without DOM polyfills.
 */
async function parsePdf(filepath: string): Promise<{ page: number; text: string }[]> {
  try {
    const fs = await import('fs')
    // pdf-parse v1 is a CommonJS module with a default export
    const pdfParseModule: any = await import('pdf-parse')
    const pdfParse = pdfParseModule.default || pdfParseModule
    const dataBuffer = fs.readFileSync(filepath)
    const data = await pdfParse(dataBuffer)
    const fullText = data.text || ''
    // PDFs often separate pages with \f (form feed)
    const pages = fullText.split('\f')
    return pages
      .map((text: string, idx: number) => ({ page: idx + 1, text: text.trim() }))
      .filter((p: any) => p.text.length > 0)
      .map((p: any) => ({ page: p.page, text: p.text }))
  } catch (e: any) {
    console.error('PDF parse error:', e?.message)
    return [{ page: 1, text: `[PDF could not be parsed: ${e?.message}]` }]
  }
}

export { parsePdf }
