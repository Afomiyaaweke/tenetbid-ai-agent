import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { chat } from '@/lib/ai'

export const runtime = 'nodejs'
export const maxDuration = 120

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params
  const body = await req.json().catch(() => ({}))
  const { analysisIds, focus } = body as { analysisIds?: string[]; focus?: string }

  if (!analysisIds || analysisIds.length < 2) {
    return NextResponse.json({ error: 'At least 2 analyses required for comparison' }, { status: 400 })
  }

  const analyses = await db.analysis.findMany({
    where: { id: { in: analysisIds } },
    orderBy: { createdAt: 'asc' },
  })

  if (analyses.length < 2) {
    return NextResponse.json({ error: 'Could not find the specified analyses' }, { status: 404 })
  }

  // Parse each analysis's content
  const parsed = analyses.map((a) => {
    try {
      return { id: a.id, title: a.title, data: JSON.parse(a.content) }
    } catch {
      return { id: a.id, title: a.title, data: {} }
    }
  })

  // Build comparison data
  const comparison = {
    tenders: parsed.map((p) => ({
      title: p.data.tenderTitle || p.title,
      tenderInfo: p.data.tenderInfo || {},
      bidderCount: p.data.submissions?.length || 0,
      topBidder: p.data.submissions?.find((s: any) => s.fields?.rank?.value === 1 || s.rank === 1),
      submissions: p.data.submissions || [],
      keyTerms: p.data.keyTerms || [],
    })),
    focus: focus || 'general',
  }

  // Generate comparison analysis via LLM
  const prompt = `Compare the following ${parsed.length} tender analyses. Focus on: ${focus || 'general comparison'}.

Return ONLY a JSON object:
{
  "summary": "2-3 sentence executive comparison",
  "differences": [
    {"aspect": "e.g. Bid Price Range", "tender1": "value/description", "tender2": "value/description", "note": "key insight"}
  ],
  "commonalities": ["shared aspect 1", "shared aspect 2"],
  "recommendation": "which tender is more favorable and why",
  "riskFactors": ["risk 1", "risk 2"]
}

Comparison data:
${JSON.stringify(comparison, null, 2).slice(0, 8000)}`

  const llmResponse = await chat(
    [
      { role: 'system', content: 'You are a tender comparison analyst. Return ONLY valid JSON.' },
      { role: 'user', content: prompt },
    ],
    { thinking: true }
  )

  // Try to parse the LLM response as JSON, fallback to raw text
  let comparisonResult: any = null
  try {
    const jsonMatch = llmResponse.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      comparisonResult = JSON.parse(jsonMatch[0])
    }
  } catch {}

  if (!comparisonResult) {
    comparisonResult = {
      summary: llmResponse.slice(0, 500),
      differences: [],
      commonalities: [],
      recommendation: '',
      riskFactors: [],
    }
  }

  // Save comparison as a new analysis record
  const comparisonRecord = await db.analysis.create({
    data: {
      sessionId,
      type: 'comparison',
      title: `Comparison: ${parsed.map((p) => p.data.tenderTitle || p.title).slice(0, 3).join(' vs ')}`,
      content: JSON.stringify({ ...comparisonResult, comparedAnalysisIds: analysisIds }),
    },
  })

  return NextResponse.json({
    comparison: comparisonRecord,
    result: comparisonResult,
  })
}
