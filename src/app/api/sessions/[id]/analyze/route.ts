import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { analyzeTender, exportTenderAnalysisToExcel, artifactPath, artifactPublicUrl } from '@/lib/agent'

export const runtime = 'nodejs'
export const maxDuration = 300

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params
  const session = await db.session.findUnique({
    where: { id: sessionId },
    include: { documents: { where: { status: 'indexed' } } },
  })
  if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 })

  const body = await req.json().catch(() => ({}))
  // Allow specifying which doc categories to analyze (default: tender + submission)
  const categories: string[] = body.categories || ['tender', 'submission', 'reference']

  const docsToAnalyze = session.documents.filter((d) => categories.includes(d.category))
  if (!docsToAnalyze.length) {
    return NextResponse.json({
      error: 'No indexed documents to analyze. Upload a tender document first.',
    }, { status: 400 })
  }

  try {
    const agentDocs = docsToAnalyze.map((d) => ({
      id: d.id,
      filename: d.filename,
      pageTexts: JSON.parse(d.pageTexts || '[]'),
      category: d.category,
    }))

    const analysis = await analyzeTender(agentDocs)

    // Save analysis record
    const analysisRecord = await db.analysis.create({
      data: {
        sessionId,
        type: 'tender_review',
        title: analysis.tenderTitle || session.title,
        content: JSON.stringify(analysis),
      },
    })

    // Generate Excel artifact
    const excelFilename = `tender_analysis_${Date.now()}.xlsx`
    const excelPath = artifactPath(sessionId, excelFilename)
    exportTenderAnalysisToExcel(analysis, excelPath, analysis.tenderTitle || session.title)
    const excelArtifact = await db.artifact.create({
      data: {
        sessionId,
        type: 'excel',
        title: `Tender Analysis — ${analysis.tenderTitle || session.title}`,
        filename: excelFilename,
        filepath: excelPath,
        meta: JSON.stringify({ analysisId: analysisRecord.id, rowCount: analysis.submissions.length }),
      },
    })

    // Update session summary
    await db.session.update({
      where: { id: sessionId },
      data: { summary: analysis.overallSummary?.slice(0, 500) },
    })

    return NextResponse.json({
      analysis: analysisRecord,
      analysisData: analysis,
      artifact: excelArtifact,
      downloadUrl: artifactPublicUrl(sessionId, excelFilename),
    })
  } catch (e: any) {
    console.error('Analyze error:', e)
    return NextResponse.json({ error: e?.message || 'Analysis failed' }, { status: 500 })
  }
}
