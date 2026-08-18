import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/api-auth'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authenticate(req)
  if (!auth.ok) return auth.response

  const { id } = await params
  const session = await db.session.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      summary: true,
      createdAt: true,
      updatedAt: true,
      documents: {
        select: { id: true, filename: true, filetype: true, pageCount: true, category: true, status: true, createdAt: true },
      },
      analyses: {
        select: { id: true, type: true, title: true, createdAt: true },
      },
      artifacts: {
        select: { id: true, type: true, title: true, filename: true, createdAt: true },
      },
    },
  })
  if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 })
  return NextResponse.json({ session })
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authenticate(req)
  if (!auth.ok) return auth.response

  const { id } = await params
  await db.session.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
