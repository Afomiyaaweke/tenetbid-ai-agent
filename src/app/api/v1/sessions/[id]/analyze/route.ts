import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/api-auth'
import { runFullExtraction } from '@/lib/extraction'
import { exportTenderAnalysisToExcel, artifactPath, artifactPublicUrl } from '@/lib/agent'

export const runtime = 'nodejs'
export const maxDuration = 300

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authenticate(req)
  if (!auth.ok) return auth.response

  const { id: sessionId } = await params
  const session = await db.session.findUnique({
    where: { id: sessionId },
    include: { documents: { where: { status: 'indexed' } } },
  })
  if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 })

  const body = await req.json().catch(() => ({}))
  const categories: string[] = body.categories || ['tender', 'submission', 'reference']
  const docsToAnalyze = session.documents.filter((d) => categories.includes(d.category))
  if (!docsToAnalyze.length) {
    return NextResponse.json({ error: 'No indexed documents to analyze' }, { status: 400 })
  }

  try {
    const agentDocs = docsToAnalyze.map((d) => ({
      id: d.id,
      filename: d.filename,
      pageTexts: JSON.parse(d.pageTexts || '[]'),
      category: d.category,
    }))

    const extractionResult = await runFullExtraction(agentDocs)

    const analysisRecord = await db.analysis.create({
      data: {
        sessionId,
        type: 'tender_review',
        title: extractionResult.tenderTitle || session.title,
        content: JSON.stringify(extractionResult),
      },
    })

    const legacyResult = {
      tenderTitle: extractionResult.tenderTitle,
      tenderInfo: Object.fromEntries(
        Object.entries(extractionResult.tenderInfo)
          .filter(([_, v]) => v && typeof v === 'object' && 'value' in v)
          .map(([k, v]: [string, any]) => [k, v.value])
      ),
      submissions: extractionResult.submissions.map((b) => ({
        bidderName: b.bidderName.value,
        fields: Object.fromEntries(
          Object.entries(b.fields)
            .filter(([_, v]) => v && typeof v === 'object' && 'raw' in v)
            .map(([k, v]: [string, any]) => [k, v.raw])
        ),
        sourcePage: b.sourcePage,
        notes: b.notes,
      })),
      keyTerms: extractionResult.keyTerms.map((t) => ({ term: t.term, detail: t.detail, sourcePage: t.sourcePage })),
      overallSummary: extractionResult.overallSummary,
    }

    const excelFilename = `tender_analysis_${Date.now()}.xlsx`
    exportTenderAnalysisToExcel(legacyResult, artifactPath(sessionId, excelFilename), extractionResult.tenderTitle || session.title)
    const excelArtifact = await db.artifact.create({
      data: {
        sessionId,
        type: 'excel',
        title: `Tender Analysis — ${extractionResult.tenderTitle || session.title}`,
        filename: excelFilename,
        filepath: artifactPath(sessionId, excelFilename),
        meta: JSON.stringify({ analysisId: analysisRecord.id, rowCount: extractionResult.submissions.length, confidence: extractionResult.extractionMeta.averageConfidence }),
      },
    })

    await db.session.update({ where: { id: sessionId }, data: { summary: extractionResult.overallSummary?.slice(0, 500) } })

    return NextResponse.json({
      analysisId: analysisRecord.id,
      title: extractionResult.tenderTitle,
      submissions: extractionResult.submissions.length,
      keyTerms: extractionResult.keyTerms.length,
      averageConfidence: extractionResult.extractionMeta.averageConfidence,
      extractionMeta: extractionResult.extractionMeta,
      excelArtifact: { id: excelArtifact.id, filename: excelFilename, downloadUrl: artifactPublicUrl(sessionId, excelFilename) },
      analysis: extractionResult,
    })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Analysis failed' }, { status: 500 })
  }
}
