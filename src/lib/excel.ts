import * as XLSX from 'xlsx'
import fs from 'fs'
import path from 'path'

export interface ExcelColumn {
  header: string
  key: string
  width?: number
}

export interface ExcelSheet {
  name: string
  columns: ExcelColumn[]
  rows: Record<string, any>[]
}

/**
 * Generate an Excel file with multiple sheets, styled headers, and auto-filters.
 */
export function generateExcel(
  sheets: ExcelSheet[],
  outputPath: string,
  meta: { title: string; author?: string } = { title: 'TenderMind Analysis' }
): string {
  const wb = XLSX.utils.book_new()
  wb.Props = {
    Title: meta.title,
    Author: meta.author || 'TenderMind AI',
    CreatedDate: new Date(),
  }

  for (const sheet of sheets) {
    // Build header row + data rows
    const headerRow = sheet.columns.map((c) => c.header)
    const dataRows = sheet.rows.map((row) =>
      sheet.columns.map((c) => {
        const v = row[c.key]
        if (v === null || v === undefined) return ''
        return v
      })
    )
    const aoa = [headerRow, ...dataRows]
    const ws = XLSX.utils.aoa_to_sheet(aoa)

    // Column widths
    ws['!cols'] = sheet.columns.map((c) => ({
      wch: c.width || Math.max(12, Math.min(40, String(c.header).length + 4)),
    }))

    // Auto-filter
    if (sheet.rows.length > 0) {
      const range = XLSX.utils.encode_range({
        s: { r: 0, c: 0 },
        e: { r: sheet.rows.length, c: sheet.columns.length - 1 },
      })
      ws['!autofilter'] = { ref: range }
    }

    // Freeze the header row
    ws['!freeze'] = { xSplit: 0, ySplit: 1 }

    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31))
  }

  // Ensure directory exists
  const dir = path.dirname(outputPath)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })

  // Write using buffer to avoid xlsx writeFile cwd issues
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })
  fs.writeFileSync(outputPath, buf)
  return outputPath
}

/**
 * Convert a tender analysis result into Excel sheets.
 */
export function tenderAnalysisToSheets(
  analysis: TenderAnalysisResult
): ExcelSheet[] {
  const sheets: ExcelSheet[] = []

  // Sheet 1: Submissions summary
  if (analysis.submissions.length > 0) {
    const allKeys = new Set<string>()
    analysis.submissions.forEach((s) =>
      Object.keys(s.fields).forEach((k) => allKeys.add(k))
    )
    const columns: ExcelColumn[] = [
      { header: '#', key: '_idx', width: 5 },
      { header: 'Bidder Name', key: 'bidderName', width: 28 },
      ...[...allKeys].map((k) => ({
        header: k,
        key: k,
        width: 18,
      })),
      { header: 'Source Page', key: 'sourcePage', width: 12 },
      { header: 'Notes', key: 'notes', width: 35 },
    ]
    const rows = analysis.submissions.map((s, idx) => ({
      _idx: idx + 1,
      bidderName: s.bidderName,
      ...s.fields,
      sourcePage: s.sourcePage,
      notes: s.notes,
    }))
    sheets.push({
      name: 'Submissions',
      columns,
      rows,
    })
  }

  // Sheet 2: Tender metadata
  if (analysis.tenderInfo) {
    const rows = Object.entries(analysis.tenderInfo).map(([k, v]) => ({
      field: k,
      value: String(v),
    }))
    sheets.push({
      name: 'Tender Info',
      columns: [
        { header: 'Field', key: 'field', width: 28 },
        { header: 'Value', key: 'value', width: 60 },
      ],
      rows,
    })
  }

  // Sheet 3: Key terms / requirements
  if (analysis.keyTerms && analysis.keyTerms.length > 0) {
    sheets.push({
      name: 'Key Terms',
      columns: [
        { header: '#', key: '_idx', width: 5 },
        { header: 'Term / Requirement', key: 'term', width: 50 },
        { header: 'Detail', key: 'detail', width: 60 },
        { header: 'Source Page', key: 'sourcePage', width: 12 },
      ],
      rows: analysis.keyTerms.map((t, idx) => ({
        _idx: idx + 1,
        term: t.term,
        detail: t.detail,
        sourcePage: t.sourcePage,
      })),
    })
  }

  // Sheet 4: Summary
  sheets.push({
    name: 'Summary',
    columns: [
      { header: 'Metric', key: 'metric', width: 30 },
      { header: 'Value', key: 'value', width: 50 },
    ],
    rows: [
      { metric: 'Tender Title', value: analysis.tenderInfo?.title || analysis.tenderTitle || '' },
      { metric: 'Tender Number', value: analysis.tenderInfo?.tenderNumber || '' },
      { metric: 'Number of Bidders', value: String(analysis.submissions.length) },
      { metric: 'Analysis Date', value: new Date().toISOString() },
      { metric: 'Overall Summary', value: analysis.overallSummary || '' },
    ],
  })

  return sheets
}

export interface TenderAnalysisResult {
  tenderTitle?: string
  tenderInfo?: Record<string, string>
  submissions: {
    bidderName: string
    fields: Record<string, string>
    sourcePage: string
    notes: string
  }[]
  keyTerms: {
    term: string
    detail: string
    sourcePage: string
  }[]
  overallSummary: string
}
