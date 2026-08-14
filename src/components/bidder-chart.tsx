'use client'

import { useState, useMemo } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  Cell,
} from 'recharts'
import { BarChart3, TrendingUp, DollarSign, Award, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface BidderData {
  bidderName: string
  bidPrice?: number
  currency?: string
  technicalScore?: number
  commercialScore?: number
  totalScore?: number
  rank?: number
  overallConfidence?: number
}

interface BidderChartProps {
  bidders: BidderData[]
  tenderTitle?: string
}

type ChartMode = 'prices' | 'scores' | 'confidence'

const CHART_COLORS = [
  '#0d9488', // teal-600
  '#8b5cf6', // violet-500
  '#f59e0b', // amber-500
  '#ef4444', // red-500
  '#3b82f6', // blue-500
  '#10b981', // emerald-500
  '#ec4899', // pink-500
  '#6366f1', // indigo-500
]

export function BidderChart({ bidders, tenderTitle }: BidderChartProps) {
  const [mode, setMode] = useState<ChartMode>('prices')
  const [expanded, setExpanded] = useState(true)

  const chartData = useMemo(() => {
    return bidders
      .map((b) => {
        const price = b.bidPrice || 0
        return {
          name: b.bidderName.length > 20 ? b.bidderName.slice(0, 18) + '...' : b.bidderName,
          fullName: b.bidderName,
          bidPrice: price,
          currency: b.currency || 'USD',
          technicalScore: b.technicalScore || 0,
          commercialScore: b.commercialScore || 0,
          totalScore: b.totalScore || 0,
          rank: b.rank,
          confidence: Math.round((b.overallConfidence || 0) * 100),
        }
      })
      .sort((a, b) => (a.rank || 99) - (b.rank || 99))
  }, [bidders])

  if (bidders.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card p-4 text-center">
        <BarChart3 className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
        <p className="text-xs text-muted-foreground">No bidder data available for charting.</p>
      </div>
    )
  }

  const modes: { key: ChartMode; label: string; icon: any; color: string }[] = [
    { key: 'prices', label: 'Bid Prices', icon: DollarSign, color: 'text-emerald-600' },
    { key: 'scores', label: 'Scores', icon: Award, color: 'text-violet-600' },
    { key: 'confidence', label: 'Confidence', icon: TrendingUp, color: 'text-teal-600' },
  ]

  const formatPrice = (value: number, currency: string) => {
    if (value >= 1_000_000) return `${currency} ${(value / 1_000_000).toFixed(2)}M`
    if (value >= 1_000) return `${currency} ${(value / 1_000).toFixed(0)}K`
    return `${currency} ${value}`
  }

  return (
    <div className="rounded-lg border border-border bg-card overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="rounded-md bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 p-1.5">
            <BarChart3 className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Bidder Comparison Chart</h3>
            <p className="text-[10px] text-muted-foreground">
              {bidders.length} bidders · {tenderTitle ? tenderTitle.slice(0, 40) : 'Tender analysis'}
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <X className="h-3.5 w-3.5" /> : <BarChart3 className="h-3.5 w-3.5" />}
        </Button>
      </div>

      {expanded && (
        <div className="p-3">
          {/* Mode selector */}
          <div className="flex items-center gap-1.5 mb-3">
            {modes.map((m) => {
              const Icon = m.icon
              return (
                <button
                  key={m.key}
                  onClick={() => setMode(m.key)}
                  className={cn(
                    'inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-md border transition-colors',
                    mode === m.key
                      ? 'border-primary bg-primary/10 text-foreground font-medium'
                      : 'border-border text-muted-foreground hover:bg-muted/40'
                  )}
                >
                  <Icon className={cn('h-3 w-3', m.color)} />
                  {m.label}
                </button>
              )
            })}
          </div>

          {/* Chart */}
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 30 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis
                  dataKey="name"
                  angle={-25}
                  textAnchor="end"
                  height={60}
                  tick={{ fontSize: 10, fill: 'currentColor' }}
                  className="text-muted-foreground"
                />
                <YAxis tick={{ fontSize: 10, fill: 'currentColor' }} className="text-muted-foreground" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--popover)',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  labelStyle={{ color: 'var(--foreground)', fontWeight: 600 }}
                  formatter={(value: any, name: string, props: any) => {
                    if (mode === 'prices') {
                      return [formatPrice(value, props.payload.currency), 'Bid Price']
                    }
                    if (mode === 'scores') {
                      return [value, name]
                    }
                    return [`${value}%`, 'Confidence']
                  }}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName || ''}
                />
                {mode === 'prices' && (
                  <Bar dataKey="bidPrice" radius={[4, 4, 0, 0]}>
                    {chartData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                )}
                {mode === 'scores' && (
                  <>
                    <Bar dataKey="technicalScore" fill="#0d9488" radius={[4, 4, 0, 0]} name="Technical" />
                    <Bar dataKey="commercialScore" fill="#f59e0b" radius={[4, 4, 0, 0]} name="Commercial" />
                    <Bar dataKey="totalScore" fill="#8b5cf6" radius={[4, 4, 0, 0]} name="Total" />
                  </>
                )}
                {mode === 'confidence' && (
                  <Bar dataKey="confidence" radius={[4, 4, 0, 0]}>
                    {chartData.map((d, i) => (
                      <Cell
                        key={i}
                        fill={d.confidence > 70 ? '#10b981' : d.confidence > 40 ? '#f59e0b' : '#ef4444'}
                      />
                    ))}
                  </Bar>
                )}
                {mode === 'scores' && <Legend wrapperStyle={{ fontSize: 10 }} />}
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Summary stats */}
          <div className="mt-3 grid grid-cols-3 gap-2">
            {mode === 'prices' && (
              <>
                <StatCard
                  label="Lowest Bid"
                  value={formatPrice(Math.min(...chartData.map((d) => d.bidPrice)), chartData[0]?.currency || 'USD')}
                  color="text-emerald-600"
                />
                <StatCard
                  label="Highest Bid"
                  value={formatPrice(Math.max(...chartData.map((d) => d.bidPrice)), chartData[0]?.currency || 'USD')}
                  color="text-rose-600"
                />
                <StatCard
                  label="Avg Bid"
                  value={formatPrice(
                    Math.round(chartData.reduce((a, b) => a + b.bidPrice, 0) / chartData.length),
                    chartData[0]?.currency || 'USD'
                  )}
                  color="text-violet-600"
                />
              </>
            )}
            {mode === 'scores' && (
              <>
                <StatCard
                  label="Top Score"
                  value={Math.max(...chartData.map((d) => d.totalScore)).toFixed(1)}
                  color="text-emerald-600"
                />
                <StatCard
                  label="Avg Total"
                  value={(chartData.reduce((a, b) => a + b.totalScore, 0) / chartData.length).toFixed(1)}
                  color="text-violet-600"
                />
                <StatCard
                  label="Score Range"
                  value={`${Math.min(...chartData.map((d) => d.totalScore)).toFixed(1)}-${Math.max(...chartData.map((d) => d.totalScore)).toFixed(1)}`}
                  color="text-amber-600"
                />
              </>
            )}
            {mode === 'confidence' && (
              <>
                <StatCard
                  label="Avg Confidence"
                  value={`${Math.round(chartData.reduce((a, b) => a + b.confidence, 0) / chartData.length)}%`}
                  color="text-teal-600"
                />
                <StatCard
                  label="Highest"
                  value={`${Math.max(...chartData.map((d) => d.confidence))}%`}
                  color="text-emerald-600"
                />
                <StatCard
                  label="Lowest"
                  value={`${Math.min(...chartData.map((d) => d.confidence))}%`}
                  color="text-amber-600"
                />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-md border border-border bg-muted/30 p-2 text-center">
      <p className="text-[9px] text-muted-foreground uppercase tracking-wider">{label}</p>
      <p className={cn('text-sm font-bold mt-0.5', color)}>{value}</p>
    </div>
  )
}
