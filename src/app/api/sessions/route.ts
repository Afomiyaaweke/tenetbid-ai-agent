import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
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
  return NextResponse.json({ sessions })
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const title = body.title || 'New Tender Review'
  const session = await db.session.create({
    data: { title },
    select: {
      id: true,
      title: true,
      summary: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { messages: true, documents: true, artifacts: true } },
    },
  })
  return NextResponse.json({ session })
}
