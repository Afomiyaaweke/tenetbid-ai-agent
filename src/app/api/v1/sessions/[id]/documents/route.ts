import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/api-auth'
import { parseDocument, summarizeDocument } from '@/lib/document'
import path from 'path'
import fs from 'fs'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authenticate(req)
  if (!auth.ok) return auth.response

  const { id } = await params
  const docs = await db.document.findMany({
    where: { sessionId: id },
    orderBy: { createdAt: 'desc' },
    select: { id: true, filename: true, filetype: true, pageCount: true, category: true, status: true, summary: true, createdAt: true },
  })
  return NextResponse.json({ documents: docs, count: docs.length })
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authenticate(req)
  if (!auth.ok) return auth.response

  const { id: sessionId } = await params
  const session = await db.session.findUnique({ where: { id: sessionId } })
  if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 })

  const formData = await req.formData()
  const files = formData.getAll('files')
  const category = (formData.get('category') as string) || 'reference'

  if (!files.length) return NextResponse.json({ error: 'No files provided' }, { status: 400 })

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
      created.push({
        id: updated.id,
        filename: updated.filename,
        filetype: updated.filetype,
        pageCount: updated.pageCount,
        category: updated.category,
        status: updated.status,
      })
    } catch (e: any) {
      created.push({ id: doc.id, status: 'error', error: e?.message })
    }
  }

  return NextResponse.json({ documents: created, count: created.length }, { status: 201 })
}
