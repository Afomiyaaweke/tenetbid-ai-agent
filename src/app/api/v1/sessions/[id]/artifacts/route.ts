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
  const artifacts = await db.artifact.findMany({
    where: { sessionId: id },
    orderBy: { createdAt: 'desc' },
    select: { id: true, type: true, title: true, filename: true, meta: true, createdAt: true },
  })
  const baseUrl = new URL(req.url).origin
  const result = artifacts.map((a) => ({
    ...a,
    downloadUrl: `${baseUrl}/generated/${id}/${encodeURIComponent(a.filename)}`,
  }))
  return NextResponse.json({ artifacts: result, count: result.length })
}
