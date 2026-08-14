'use client'

import { useState } from 'react'
import { useAppStore, AnalysisItem } from '@/lib/store'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  GitCompare,
  Loader2,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { fetchSession } from './session-sidebar'

interface ComparisonViewProps {
  analyses: AnalysisItem[]
  sessionId: string
  onDone: () => void
}

export function ComparisonView({ analyses, sessionId, onDone }: ComparisonViewProps) {
  const { setCurrentSession } = useAppStore()
  const [selected, setSelected] = useState<string[]>([])
  const [comparing, setComparing] = useState(false)
  const [focus, setFocus] = useState('')

  // Only show tender_review analyses for comparison
  const comparable = analyses.filter((a) => a.type === 'tender_review')

  const toggleSelect = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : prev.length < 4 ? [...prev, id] : prev
    )
  }

  const runComparison = async () => {
    if (selected.length < 2) {
      toast.error('Select at least 2 analyses to compare')
      return
    }
    setComparing(true)
    try {
      const res = await fetch(`/api/sessions/${sessionId}/compare`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analysisIds: selected, focus: focus || undefined }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Comparison failed')
      const updated = await fetchSession(sessionId)
      setCurrentSession(updated)
      toast.success('Comparison complete!')
      onDone()
    } catch (e: any) {
      toast.error(`Comparison failed: ${e?.message}`)
    } finally {
      setComparing(false)
    }
  }

  if (comparable.length < 2) {
    return (
      <div className="text-center py-8 px-4">
        <GitCompare className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
        <p className="text-xs text-muted-foreground">
          Run tender analysis on at least 2 sessions to enable comparison.
          <br />
          Currently have {comparable.length} analysis available.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <GitCompare className="h-4 w-4 text-violet-600" />
        <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">
          Compare Tenders
        </h3>
      </div>
      <p className="text-[10px] text-muted-foreground">
        Select 2-4 tender analyses to compare side-by-side.
      </p>

      {/* Selected count */}
      <div className="flex items-center justify-between">
        <Badge variant="outline" className="text-[10px]">
          {selected.length} selected
        </Badge>
        {selected.length > 0 && (
          <button
            onClick={() => setSelected([])}
            className="text-[10px] text-muted-foreground hover:text-foreground"
          >
            Clear
          </button>
        )}
      </div>

      {/* Analysis list */}
      <div className="space-y-1.5">
        {comparable.map((a) => {
          const isSelected = selected.includes(a.id)
          let bidderCount = 0
          try {
            const data = JSON.parse(a.content)
            bidderCount = data.submissions?.length || 0
          } catch {}
          return (
            <div
              key={a.id}
              role="button"
              tabIndex={0}
              onClick={() => toggleSelect(a.id)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSelect(a.id) } }}
              className={cn(
                'w-full text-left p-2.5 rounded-lg border transition-all flex items-start gap-2 cursor-pointer',
                isSelected
                  ? 'border-violet-400 bg-violet-50 dark:bg-violet-950/30 dark:border-violet-700'
                  : 'border-border hover:bg-muted/40 bg-card'
              )}
            >
              <Checkbox
                checked={isSelected}
                onCheckedChange={() => toggleSelect(a.id)}
                className="mt-0.5 pointer-events-none"
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-foreground truncate">{a.title}</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <Badge variant="secondary" className="text-[9px] h-3.5 px-1">
                    {bidderCount} bidders
                  </Badge>
                  <span className="text-[9px] text-muted-foreground">
                    {new Date(a.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Focus input */}
      <div>
        <label className="text-[10px] text-muted-foreground uppercase">Comparison focus (optional)</label>
        <input
          type="text"
          value={focus}
          onChange={(e) => setFocus(e.target.value)}
          placeholder="e.g. price competitiveness, compliance, timeline"
          className="w-full mt-1 text-xs px-2 py-1.5 rounded-md border border-border bg-card outline-none focus:border-violet-400"
        />
      </div>

      {/* Run button */}
      <Button
        onClick={runComparison}
        disabled={selected.length < 2 || comparing}
        className="w-full gap-1.5 bg-gradient-to-r from-violet-600 to-teal-600 hover:from-violet-700 hover:to-teal-700 text-white h-8 text-xs"
      >
        {comparing ? (
          <><Loader2 className="h-3 w-3 animate-spin" /> Comparing...</>
        ) : (
          <><GitCompare className="h-3 w-3" /> Compare {selected.length} Tender(s)</>
        )}
      </Button>
    </div>
  )
}

/**
 * Render a comparison result (from analysis.type === 'comparison')
 */
export function ComparisonResult({ analysis }: { analysis: AnalysisItem }) {
  const [showFull, setShowFull] = useState(false)
  let result: any = {}
  try {
    result = JSON.parse(analysis.content)
  } catch {}

  return (
    <div className="rounded-lg border border-violet-200 dark:border-violet-800/60 bg-violet-50/40 dark:bg-violet-950/20 overflow-hidden">
      <div className="p-3 border-b border-violet-200 dark:border-violet-800/60">
        <div className="flex items-center gap-2">
          <GitCompare className="h-4 w-4 text-violet-600" />
          <p className="text-sm font-medium text-foreground truncate">{analysis.title}</p>
        </div>
        <p className="text-[10px] text-muted-foreground mt-1">
          Comparison · {new Date(analysis.createdAt).toLocaleString()}
        </p>
      </div>

      <div className="p-3 space-y-3">
        {/* Summary */}
        {result.summary && (
          <div>
            <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Summary</p>
            <p className="text-xs text-foreground leading-relaxed">{result.summary}</p>
          </div>
        )}

        {/* Differences table */}
        {result.differences && result.differences.length > 0 && (
          <div>
            <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Key Differences</p>
            <div className="space-y-1.5">
              {result.differences.slice(0, showFull ? 99 : 4).map((d: any, i: number) => (
                <div key={i} className="rounded-md bg-card border border-border p-2">
                  <p className="text-xs font-medium text-foreground mb-1">{d.aspect}</p>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <span className="text-muted-foreground flex-1 truncate">{d.tender1}</span>
                    <ArrowRight className="h-2.5 w-2.5 text-violet-500 shrink-0" />
                    <span className="text-muted-foreground flex-1 truncate text-right">{d.tender2}</span>
                  </div>
                  {d.note && (
                    <p className="text-[10px] text-violet-700 dark:text-violet-300 mt-1 italic">{d.note}</p>
                  )}
                </div>
              ))}
            </div>
            {result.differences.length > 4 && (
              <button
                onClick={() => setShowFull(!showFull)}
                className="text-[10px] text-violet-600 hover:underline mt-1"
              >
                {showFull ? 'Show less' : `Show ${result.differences.length - 4} more`}
              </button>
            )}
          </div>
        )}

        {/* Commonalities */}
        {result.commonalities && result.commonalities.length > 0 && (
          <div>
            <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-1 flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3 text-emerald-500" /> Commonalities
            </p>
            <ul className="space-y-0.5">
              {result.commonalities.map((c: string, i: number) => (
                <li key={i} className="text-[11px] text-foreground flex items-start gap-1.5">
                  <span className="text-emerald-500 mt-0.5">•</span>
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Recommendation */}
        {result.recommendation && (
          <div className="rounded-md bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/60 p-2">
            <p className="text-[10px] font-semibold text-teal-700 dark:text-teal-300 uppercase mb-1 flex items-center gap-1">
              <Lightbulb className="h-3 w-3" /> Recommendation
            </p>
            <p className="text-xs text-foreground leading-relaxed">{result.recommendation}</p>
          </div>
        )}

        {/* Risk factors */}
        {result.riskFactors && result.riskFactors.length > 0 && (
          <div>
            <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-1 flex items-center gap-1">
              <AlertTriangle className="h-3 w-3 text-amber-500" /> Risk Factors
            </p>
            <ul className="space-y-0.5">
              {result.riskFactors.map((r: string, i: number) => (
                <li key={i} className="text-[11px] text-foreground flex items-start gap-1.5">
                  <span className="text-amber-500 mt-0.5">•</span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
