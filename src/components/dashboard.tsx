'use client'

import { useEffect, useState } from 'react'
import {
  Activity,
  FileText,
  MessageSquare,
  BarChart3,
  Package,
  Users,
  TrendingUp,
  Sparkles,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface Stats {
  totals: {
    sessions: number
    documents: number
    messages: number
    analyses: number
    artifacts: number
    biddersExtracted: number
  }
  analysesByType: Record<string, number>
  averageConfidence: number
  recentArtifacts: Array<{
    id: string
    type: string
    title: string
    filename: string
    createdAt: string
    session: { id: string; title: string }
  }>
}

export function Dashboard({ onClose }: { onClose: () => void }) {
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/stats')
      .then((r) => r.json())
      .then((data) => setStats(data))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
        <div className="bg-card border border-border rounded-xl shadow-2xl max-w-3xl w-full p-8">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-muted rounded w-1/3" />
            <div className="grid grid-cols-3 gap-4">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-24 bg-muted rounded" />
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!stats) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={onClose}>
        <div className="bg-card border border-border rounded-xl shadow-2xl max-w-md w-full p-6 text-center" onClick={(e) => e.stopPropagation()}>
          <p className="text-sm text-muted-foreground">Could not load stats.</p>
          <Button onClick={onClose} className="mt-3">Close</Button>
        </div>
      </div>
    )
  }

  const cards = [
    {
      label: 'Sessions',
      value: stats.totals.sessions,
      icon: Activity,
      color: 'from-teal-500 to-emerald-600',
      iconBg: 'bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300',
    },
    {
      label: 'Documents',
      value: stats.totals.documents,
      icon: FileText,
      color: 'from-rose-500 to-pink-600',
      iconBg: 'bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300',
    },
    {
      label: 'Messages',
      value: stats.totals.messages,
      icon: MessageSquare,
      color: 'from-violet-500 to-purple-600',
      iconBg: 'bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300',
    },
    {
      label: 'Analyses',
      value: stats.totals.analyses,
      icon: BarChart3,
      color: 'from-amber-500 to-orange-600',
      iconBg: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300',
    },
    {
      label: 'Artifacts',
      value: stats.totals.artifacts,
      icon: Package,
      color: 'from-emerald-500 to-teal-600',
      iconBg: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300',
    },
    {
      label: 'Bidders Extracted',
      value: stats.totals.biddersExtracted,
      icon: Users,
      color: 'from-cyan-500 to-blue-600',
      iconBg: 'bg-cyan-100 dark:bg-cyan-900/40 text-cyan-700 dark:text-cyan-300',
    },
  ]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-card border border-border rounded-xl shadow-2xl max-w-3xl w-full p-6 my-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 p-2 shadow-sm">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">Dashboard</h2>
              <p className="text-xs text-muted-foreground">TenderMind AI insights overview</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-6">
          {cards.map((c) => {
            const Icon = c.icon
            return (
              <div
                key={c.label}
                className="relative rounded-xl border border-border bg-card p-4 overflow-hidden group hover:shadow-md transition-shadow"
              >
                <div className={cn('absolute inset-x-0 top-0 h-1 bg-gradient-to-r', c.color)} />
                <div className="flex items-start justify-between mb-2">
                  <div className={cn('rounded-lg p-1.5', c.iconBg)}>
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <p className="text-2xl font-bold text-foreground">{c.value.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">{c.label}</p>
              </div>
            )
          })}
        </div>

        {/* Confidence + analysis breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
          {/* Average confidence */}
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="h-4 w-4 text-teal-600" />
              <h3 className="text-sm font-semibold text-foreground">Avg Extraction Confidence</h3>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex-1 h-3 rounded-full bg-muted overflow-hidden">
                <div
                  className={cn(
                    'h-full rounded-full transition-all',
                    stats.averageConfidence > 0.7
                      ? 'bg-emerald-500'
                      : stats.averageConfidence > 0.4
                      ? 'bg-amber-500'
                      : 'bg-rose-500'
                  )}
                  style={{ width: `${Math.round(stats.averageConfidence * 100)}%` }}
                />
              </div>
              <span className="text-lg font-bold text-foreground">
                {Math.round(stats.averageConfidence * 100)}%
              </span>
            </div>
            <p className="text-[10px] text-muted-foreground mt-2">
              Across {stats.totals.analyses} tender analyses
            </p>
          </div>

          {/* Analysis breakdown */}
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 mb-3">
              <BarChart3 className="h-4 w-4 text-violet-600" />
              <h3 className="text-sm font-semibold text-foreground">Analysis Breakdown</h3>
            </div>
            <div className="space-y-1.5">
              {Object.entries(stats.analysesByType).map(([type, count]) => (
                <div key={type} className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground capitalize">
                    {type.replace('_', ' ')}
                  </span>
                  <Badge variant="secondary" className="text-[10px]">{count}</Badge>
                </div>
              ))}
              {Object.keys(stats.analysesByType).length === 0 && (
                <p className="text-xs text-muted-foreground">No analyses yet.</p>
              )}
            </div>
          </div>
        </div>

        {/* Recent artifacts */}
        {stats.recentArtifacts.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-2">
              <Package className="h-4 w-4 text-emerald-600" /> Recent Artifacts
            </h3>
            <div className="space-y-1.5">
              {stats.recentArtifacts.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center gap-2 rounded-lg border border-border bg-card p-2.5"
                >
                  <div
                    className={cn(
                      'rounded-md p-1.5 shrink-0',
                      a.type === 'excel'
                        ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                        : 'bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300'
                    )}
                  >
                    {a.type === 'excel' ? <Package className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-foreground truncate">{a.title}</p>
                    <p className="text-[10px] text-muted-foreground truncate">
                      {a.session.title} · {new Date(a.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-[9px] uppercase">{a.type}</Badge>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
