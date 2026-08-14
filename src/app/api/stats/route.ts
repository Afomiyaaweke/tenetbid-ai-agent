import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function GET() {
  const [
    totalSessions,
    totalDocuments,
    totalMessages,
    totalAnalyses,
    totalArtifacts,
    analysesByType,
    recentArtifacts,
    bidderStats,
  ] = await Promise.all([
    db.session.count(),
    db.document.count(),
    db.message.count(),
    db.analysis.count(),
    db.artifact.count(),
    db.analysis.groupBy({
      by: ['type'],
      _count: true,
    }),
    db.artifact.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        type: true,
        title: true,
        filename: true,
        createdAt: true,
        session: { select: { id: true, title: true } },
      },
    }),
    db.analysis.findMany({
      where: { type: 'tender_review' },
      select: { content: true, createdAt: true },
    }),
  ])

  // Compute average confidence across all tender analyses
  let totalBidders = 0
  let totalConfidence = 0
  let confidenceCount = 0
  bidderStats.forEach((a) => {
    try {
      const data = JSON.parse(a.content)
      if (Array.isArray(data.submissions)) {
        totalBidders += data.submissions.length
      }
      if (data.extractionMeta?.averageConfidence !== undefined) {
        totalConfidence += data.extractionMeta.averageConfidence
        confidenceCount++
      } else if (Array.isArray(data.submissions) && data.submissions.length > 0) {
        // Fallback: compute from per-bidder overallConfidence
        const bidderConfidences = data.submissions
          .map((s: any) => s.overallConfidence)
          .filter((c: any) => typeof c === 'number' && c > 0)
        if (bidderConfidences.length > 0) {
          const avg = bidderConfidences.reduce((a: number, b: number) => a + b, 0) / bidderConfidences.length
          totalConfidence += avg
          confidenceCount++
        }
      }
    } catch {}
  })

  const avgConfidence = confidenceCount > 0 ? totalConfidence / confidenceCount : 0

  return NextResponse.json({
    totals: {
      sessions: totalSessions,
      documents: totalDocuments,
      messages: totalMessages,
      analyses: totalAnalyses,
      artifacts: totalArtifacts,
      biddersExtracted: totalBidders,
    },
    analysesByType: analysesByType.reduce((acc, a) => {
      acc[a.type] = a._count
      return acc
    }, {} as Record<string, number>),
    averageConfidence: Math.round(avgConfidence * 100) / 100,
    recentArtifacts,
  })
}
