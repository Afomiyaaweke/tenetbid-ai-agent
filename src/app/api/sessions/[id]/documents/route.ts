import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { parseDocument, summarizeDocument } from '@/lib/document'
import path from 'path'
import fs from 'fs'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const docs = await db.document.findMany({
    where: { sessionId: id },
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json({ documents: docs })
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params
  const session = await db.session.findUnique({ where: { id: sessionId } })
  if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 })

  const formData = await req.formData()
  const files = formData.getAll('files')
  const category = (formData.get('category') as string) || 'reference'

  if (!files.length) return NextResponse.json({ error: 'No files' }, { status: 400 })

  const sessionDir = path.join(process.cwd(), 'uploads', 'sessions', sessionId)
  if (!fs.existsSync(sessionDir)) fs.mkdirSync(sessionDir, { recursive: true })

  const created: any[] = []
  for (const file of files) {
    if (!(file instanceof File)) continue
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const filepath = path.join(sessionDir, `${Date.now()}_${safeName}`)
    const buf = Buffer.from(await file.arrayBuffer())
    fs.writeFileSync(filepath, buf)

    const doc = await db.document.create({
      data: {
        sessionId,
        filename: file.name,
        filetype: path.extname(file.name).slice(1).toLowerCase(),
        filepath,
        fileSize: file.size,
        category,
        status: 'processing',
      },
    })

    try {
      const parsed = await parseDocument(filepath, file.name)
      const summary = await summarizeDocument(file.name, parsed.pageTexts)
      const updated = await db.document.update({
        where: { id: doc.id },
        data: {
          pageCount: parsed.pageCount,
          pageTexts: JSON.stringify(parsed.pageTexts),
          summary,
          status: 'indexed',
        },
      })
      created.push(updated)
    } catch (e: any) {
      await db.document.update({
        where: { id: doc.id },
        data: { status: 'error', summary: `Parse error: ${e?.message}` },
      })
      created.push({ id: doc.id, status: 'error', error: e?.message })
    }
  }

  // Update session title if it's still default
  if (session.title === 'New Tender Review' && created.length > 0) {
    const firstTender = created.find((d: any) => d.category === 'tender')
    if (firstTender) {
      const title = `Review: ${firstTender.filename.replace(/\.[^.]+$/, '').slice(0, 50)}`
      await db.session.update({ where: { id: sessionId }, data: { title } })
    }
  }

  return NextResponse.json({ documents: created })
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params
  const { searchParams } = new URL(req.url)
  const docId = searchParams.get('docId')
  if (!docId) return NextResponse.json({ error: 'docId required' }, { status: 400 })
  const doc = await db.document.findUnique({ where: { id: docId } })
  if (doc?.filepath && fs.existsSync(doc.filepath)) {
    try { fs.unlinkSync(doc.filepath) } catch {}
  }
  await db.document.delete({ where: { id: docId } })
  return NextResponse.json({ ok: true })
}
