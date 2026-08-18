import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { authenticate } from '@/lib/api-auth'

export async function GET(req: NextRequest) {
  const auth = authenticate(req)
  if (!auth.ok) return auth.response

  const { searchParams } = new URL(req.url)
  const limit = Number(searchParams.get('limit') || 50)
  const sessions = await db.session.findMany({
    orderBy: { updatedAt: 'desc' },
    take: limit,
    select: {
      id: true,
      title: true,
      summary: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { messages: true, documents: true, artifacts: true } },
    },
  })
  return NextResponse.json({ sessions, count: sessions.length })
}

export async function POST(req: NextRequest) {
  const auth = authenticate(req)
  if (!auth.ok) return auth.response

  const body = await req.json().catch(() => ({}))
  const title = body.title || 'API Tender Review'
  const session = await db.session.create({ data: { title } })
  return NextResponse.json({ session }, { status: 201 })
}
