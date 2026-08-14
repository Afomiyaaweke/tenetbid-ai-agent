import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { generateApplicationDocument, artifactPath, artifactPublicUrl, analyzeTender, AgentDocRef } from '@/lib/agent'

export const runtime = 'nodejs'
export const maxDuration = 300

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params
  const session = await db.session.findUnique({
    where: { id: sessionId },
    include: { documents: { where: { status: 'indexed' } }, analyses: { orderBy: { createdAt: 'desc' }, take: 1 } },
  })
  if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 })

  const body = await req.json().catch(() => ({}))
  const applicantName = body.applicantName || 'Applicant'
  const applicantAddress = body.applicantAddress
  const applicantContact = body.applicantContact
  const extraInstructions = body.extraInstructions

  // Find latest tender analysis
  let tender = session.analyses.find((a) => a.type === 'tender_review')
  let tenderData: any = null

  if (tender) {
    tenderData = JSON.parse(tender.content)
  } else {
    // Auto-analyze if no analysis yet
    const tenderDocs = session.documents.filter((d) => ['tender', 'submission'].includes(d.category))
    if (tenderDocs.length) {
      const agentDocs: AgentDocRef[] = tenderDocs.map((d) => ({
        id: d.id,
        filename: d.filename,
        pageTexts: JSON.parse(d.pageTexts || '[]'),
        category: d.category,
      }))
      tenderData = await analyzeTender(agentDocs)
      tender = await db.analysis.create({
        data: {
          sessionId,
          type: 'tender_review',
          title: tenderData.tenderTitle || session.title,
          content: JSON.stringify(tenderData),
        },
      })
    } else {
      tenderData = {
        tenderTitle: session.title,
        tenderInfo: { title: session.title, tenderNumber: '' },
        keyTerms: [],
        overallSummary: '',
        submissions: [],
      }
    }
  }

  // Support docs = reference + support categories (everything that's NOT tender/submission)
  const supportDocs = session.documents.filter(
    (d) => !['tender', 'submission'].includes(d.category)
  )
  const agentSupportDocs: AgentDocRef[] = supportDocs.map((d) => ({
    id: d.id,
    filename: d.filename,
    pageTexts: JSON.parse(d.pageTexts || '[]'),
    category: d.category,
  }))

  try {
    const docFilename = `application_doc_${Date.now()}.docx`
    const docPath = artifactPath(sessionId, docFilename)
    await generateApplicationDocument(
      tenderData,
      agentSupportDocs,
      {
        applicantName,
        applicantAddress,
        applicantContact,
        tenderTitle: tenderData.tenderInfo?.title || tenderData.tenderTitle || session.title,
        tenderNumber: tenderData.tenderInfo?.tenderNumber || '',
        extraInstructions,
      },
      docPath
    )

    const artifact = await db.artifact.create({
      data: {
        sessionId,
        type: 'docx',
        title: `Application Document — ${applicantName}`,
        filename: docFilename,
        filepath: docPath,
        meta: JSON.stringify({ applicantName, tenderTitle: tenderData.tenderTitle }),
      },
    })

    return NextResponse.json({
      artifact,
      downloadUrl: artifactPublicUrl(sessionId, docFilename),
    })
  } catch (e: any) {
    console.error('Generate doc error:', e)
    return NextResponse.json({ error: e?.message || 'Generation failed' }, { status: 500 })
  }
}
