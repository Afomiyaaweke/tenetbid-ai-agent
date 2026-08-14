'use client'

import { useEffect, useState } from 'react'
import { FileText, Users, BarChart3, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SessionStats {
  documents: number
  bidders: number
  analyses: number
  avgConfidence: number
}

/**
 * Compact stats bar shown at the top of the chat area.
 * Shows document count, bidders extracted, analyses, and avg confidence for the current session.
 */
export function QuickStatsBar({ sessionId }: { sessionId: string }) {
  const [stats, setStats] = useState<SessionStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetch(`/api/sessions/${sessionId}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return
        const session = data.session
        let bidders = 0
        let confidenceSum = 0
        let confidenceCount = 0
        for (const a of session.analyses || []) {
          if (a.type !== 'tender_review') continue
          try {
            const content = JSON.parse(a.content)
            if (Array.isArray(content.submissions)) {
              bidders += content.submissions.length
            }
            if (content.extractionMeta?.averageConfidence !== undefined) {
              confidenceSum += content.extractionMeta.averageConfidence
              confidenceCount++
            } else if (Array.isArray(content.submissions)) {
              const confs = content.submissions
                .map((s: any) => s.overallConfidence)
                .filter((c: any) => typeof c === 'number' && c > 0)
              if (confs.length > 0) {
                confidenceSum += confs.reduce((a: number, b: number) => a + b, 0) / confs.length
                confidenceCount++
              }
            }
          } catch {}
        }
        setStats({
          documents: (session.documents || []).length,
          bidders,
          analyses: (session.analyses || []).filter((a: any) => a.type === 'tender_review').length,
          avgConfidence: confidenceCount > 0 ? confidenceSum / confidenceCount : 0,
        })
      })
      .catch(console.error)
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [sessionId])

  if (loading || !stats) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 bg-muted/30 border-b border-border">
        <div className="h-4 w-48 bg-muted rounded animate-pulse" />
      </div>
    )
  }

  const items = [
    {
      icon: FileText,
      label: 'Documents',
      value: stats.documents,
      color: 'text-rose-600',
    },
    {
      icon: Users,
      label: 'Bidders',
      value: stats.bidders,
      color: 'text-cyan-600',
    },
    {
      icon: BarChart3,
      label: 'Analyses',
      value: stats.analyses,
      color: 'text-amber-600',
    },
    {
      icon: TrendingUp,
      label: 'Confidence',
      value: stats.avgConfidence > 0 ? `${Math.round(stats.avgConfidence * 100)}%` : '—',
      color: stats.avgConfidence > 0.7 ? 'text-emerald-600' : stats.avgConfidence > 0.4 ? 'text-amber-600' : 'text-muted-foreground',
    },
  ]

  return (
    <div className="flex items-center gap-3 px-4 py-1.5 bg-muted/30 border-b border-border overflow-x-auto">
      {items.map((item, i) => {
        const Icon = item.icon
        return (
          <div key={i} className="flex items-center gap-1.5 shrink-0">
            <Icon className={cn('h-3 w-3', item.color)} />
            <span className="text-[10px] text-muted-foreground">{item.label}:</span>
            <span className="text-[10px] font-semibold text-foreground">{item.value}</span>
            {i < items.length - 1 && <span className="text-muted-foreground/30 ml-1">·</span>}
          </div>
        )
      })}
    </div>
  )
}
