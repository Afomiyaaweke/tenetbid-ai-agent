'use client'

import { useState } from 'react'
import { MarkdownRenderer } from './markdown-renderer'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  Brain,
  Wrench,
  Search,
  FileSearch,
  FileSpreadsheet,
  FileType2,
  BookOpen,
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Clock,
  Download,
  ExternalLink,
  AlertCircle,
  Lightbulb,
  Copy,
  Check,
  RotateCw,
} from 'lucide-react'
import { ToolCall } from '@/lib/store'

const toolIcons: Record<string, any> = {
  search_documents: Search,
  read_page: BookOpen,
  extract_tender_analysis: FileSearch,
  generate_excel: FileSpreadsheet,
  generate_application_doc: FileType2,
}

const toolLabels: Record<string, string> = {
  search_documents: 'Search Documents',
  read_page: 'Read Page',
  extract_tender_analysis: 'Tender Extraction',
  generate_excel: 'Generate Excel',
  generate_application_doc: 'Generate Application Doc',
}

interface ToolCallCardProps {
  tc: ToolCall
  index: number
}

function ToolCallCard({ tc, index }: ToolCallCardProps) {
  const [expanded, setExpanded] = useState(false)
  const Icon = toolIcons[tc.tool] || Wrench
  const label = toolLabels[tc.tool] || tc.tool

  return (
    <div className="my-2 rounded-lg border border-border bg-card overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-2 p-2.5 hover:bg-muted/40 transition-colors text-left"
      >
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div className="rounded-md bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 p-1.5 shrink-0">
            <Icon className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-foreground">{label}</span>
              <span className="text-[10px] text-muted-foreground font-mono">#{index + 1}</span>
            </div>
            <p className={cn(
              'text-[10px] truncate',
              tc.status === 'error' ? 'text-rose-600 dark:text-rose-400' : 'text-muted-foreground'
            )}>
              {tc.status === 'running' && tc.progress.length > 0
                ? tc.progress[tc.progress.length - 1]
                : tc.result?.summary || (tc.status === 'error' ? 'Failed' : 'Running...')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {tc.status === 'running' && <Loader2 className="h-3 w-3 animate-spin text-amber-500" />}
          {tc.status === 'success' && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
          {tc.status === 'error' && <XCircle className="h-3.5 w-3.5 text-rose-500" />}
          {expanded ? <ChevronDown className="h-3 w-3 text-muted-foreground" /> : <ChevronRight className="h-3 w-3 text-muted-foreground" />}
        </div>
      </button>

      {/* Expanded details */}
      {expanded && (
        <div className="border-t border-border p-3 bg-muted/20 space-y-2">
          {/* Args */}
          {Object.keys(tc.args).length > 0 && (
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Arguments</p>
              <pre className="text-[10px] bg-card border border-border rounded p-2 overflow-x-auto font-mono">
                {JSON.stringify(tc.args, null, 2)}
              </pre>
            </div>
          )}
          {/* Progress log */}
          {tc.progress.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Progress</p>
              <div className="space-y-0.5">
                {tc.progress.map((p, i) => (
                  <div key={i} className="flex items-start gap-1.5 text-[10px] text-muted-foreground">
                    <Clock className="h-2.5 w-2.5 mt-0.5 shrink-0" />
                    <span>{p}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {/* Result */}
          {tc.result && (
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Result</p>
              <p className="text-xs text-foreground mb-2">{tc.result.summary}</p>
              {tc.result.data && (
                <details className="text-[10px]">
                  <summary className="cursor-pointer text-muted-foreground hover:text-foreground">View raw data</summary>
                  <pre className="mt-1 bg-card border border-border rounded p-2 overflow-x-auto font-mono max-h-40">
                    {JSON.stringify(tc.result.data, null, 2).slice(0, 2000)}
                  </pre>
                </details>
              )}
            </div>
          )}
          {/* Artifact */}
          {tc.result?.artifact && (
            <div className="flex items-center gap-2 rounded-md border border-teal-200 dark:border-teal-800/60 bg-teal-50 dark:bg-teal-950/30 p-2">
              <FileSpreadsheet className="h-4 w-4 text-teal-600" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-foreground truncate">{tc.result.artifact.filename}</p>
                <p className="text-[10px] text-muted-foreground">Generated artifact</p>
              </div>
              <a
                href={tc.result.artifact.url}
                download
                className="inline-flex items-center gap-1 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-[10px] px-2 py-1"
              >
                <Download className="h-3 w-3" /> Download
              </a>
            </div>
          )}
          {/* Error */}
          {tc.error && (
            <div className="flex items-start gap-2 rounded-md border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/30 p-2">
              <AlertCircle className="h-3.5 w-3.5 text-rose-600 mt-0.5 shrink-0" />
              <p className="text-xs text-rose-700 dark:text-rose-300">{tc.error}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

interface ThinkingBlockProps {
  thinking: string
  isThinking: boolean
  intent?: string
  intentConfidence?: number
}

function ThinkingBlock({ thinking, isThinking, intent, intentConfidence }: ThinkingBlockProps) {
  const [expanded, setExpanded] = useState(true)
  if (!thinking && !isThinking) return null

  return (
    <div className="my-2">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 mb-1.5 group"
      >
        <div className="flex items-center gap-1.5">
          <Brain className={cn('h-3.5 w-3.5', isThinking ? 'text-violet-500 animate-pulse' : 'text-violet-600')} />
          <span className="text-xs font-medium text-violet-700 dark:text-violet-300">
            {isThinking ? 'Thinking...' : 'Reasoning'}
          </span>
          {intent && (
            <Badge variant="outline" className="text-[9px] h-4 px-1.5 border-violet-300 text-violet-700 dark:text-violet-300 dark:border-violet-700">
              {intent}
              {intentConfidence !== undefined && ` · ${Math.round(intentConfidence * 100)}%`}
            </Badge>
          )}
        </div>
        {expanded ? <ChevronDown className="h-3 w-3 text-muted-foreground" /> : <ChevronRight className="h-3 w-3 text-muted-foreground" />}
      </button>
      {expanded && thinking && (
        <div className="ml-5 border-l-2 border-violet-200 dark:border-violet-800/60 pl-3 py-1 bg-violet-50/40 dark:bg-violet-950/20 rounded-r-md">
          <pre className="whitespace-pre-wrap text-[11px] text-muted-foreground italic font-mono leading-relaxed">
            {thinking}
          </pre>
        </div>
      )}
    </div>
  )
}

interface PlanBlockProps {
  steps: { id: string; description: string; tool?: string }[]
  completedCount: number
}

function PlanBlock({ steps, completedCount }: PlanBlockProps) {
  if (!steps.length) return null
  return (
    <div className="my-2 rounded-lg border border-amber-200 dark:border-amber-800/40 bg-amber-50/50 dark:bg-amber-950/20 p-2.5">
      <div className="flex items-center gap-1.5 mb-2">
        <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
        <span className="text-xs font-medium text-amber-800 dark:text-amber-300">
          Plan ({completedCount}/{steps.length} done)
        </span>
      </div>
      <div className="space-y-1">
        {steps.map((s, i) => {
          const isCompleted = i < completedCount
          const isCurrent = i === completedCount
          return (
            <div key={s.id} className="flex items-center gap-2">
              <div className={cn(
                'h-2 w-2 rounded-full shrink-0',
                isCompleted ? 'bg-emerald-500' : isCurrent ? 'bg-amber-500 animate-pulse' : 'bg-muted-foreground/30'
              )} />
              <span className={cn(
                'text-[11px]',
                isCompleted ? 'text-muted-foreground line-through' : 'text-foreground'
              )}>
                {s.description}
              </span>
              {s.tool && (
                <Badge variant="outline" className="text-[9px] h-3.5 px-1 ml-auto">
                  {toolLabels[s.tool] || s.tool}
                </Badge>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export interface AgentMessage {
  intent?: string
  intentConfidence?: number
  thinking: string
  plan?: { id: string; description: string; tool?: string }[]
  toolCalls: ToolCall[]
  answer: string
  isThinking: boolean
  isAnswering: boolean
  citations: { docId: string; filename: string; page: string }[]
  confidence?: number
  confidenceNote?: string
  error?: string
  done: boolean
}

export function AgentMessageRenderer({ msg, onRegenerate }: { msg: AgentMessage; onRegenerate?: () => void }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(msg.answer)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {}
  }

  return (
    <div className="space-y-1">
      {/* Thinking / Reasoning */}
      <ThinkingBlock
        thinking={msg.thinking}
        isThinking={msg.isThinking}
        intent={msg.intent}
        intentConfidence={msg.intentConfidence}
      />

      {/* Plan */}
      {msg.plan && (
        <PlanBlock
          steps={msg.plan}
          completedCount={msg.toolCalls.filter((t) => t.status === 'success').length}
        />
      )}

      {/* Tool calls */}
      {msg.toolCalls.map((tc, i) => (
        <ToolCallCard key={tc.callId} tc={tc} index={i} />
      ))}

      {/* Answer */}
      {(msg.answer || msg.isAnswering) && (
        <div className="mt-2">
          <MarkdownRenderer content={msg.answer} />
        </div>
      )}

      {/* Action bar — only when done */}
      {msg.done && msg.answer && !msg.isAnswering && (
        <div className="flex items-center gap-1 mt-2 pt-2 border-t border-border/60 opacity-0 hover:opacity-100 transition-opacity group-hover/msg:opacity-100">
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground px-1.5 py-0.5 rounded transition-colors"
            title="Copy answer"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
          {onRegenerate && (
            <button
              onClick={onRegenerate}
              className="inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground px-1.5 py-0.5 rounded transition-colors"
              title="Regenerate response"
            >
              <RotateCw className="h-3 w-3" />
              Regenerate
            </button>
          )}
        </div>
      )}

      {/* Confidence badge */}
      {msg.confidence !== undefined && msg.done && (
        <div className="flex items-center gap-2 mt-2 pt-2 border-t border-border/60">
          <Sparkles className="h-3 w-3 text-teal-600" />
          <span className="text-[10px] text-muted-foreground">Extraction confidence:</span>
          <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden max-w-[120px]">
            <div
              className={cn(
                'h-full rounded-full transition-all',
                msg.confidence > 0.7 ? 'bg-emerald-500' : msg.confidence > 0.4 ? 'bg-amber-500' : 'bg-rose-500'
              )}
              style={{ width: `${Math.round(msg.confidence * 100)}%` }}
            />
          </div>
          <span className="text-[10px] font-medium text-foreground">{Math.round(msg.confidence * 100)}%</span>
          {msg.confidenceNote && <span className="text-[9px] text-muted-foreground">({msg.confidenceNote})</span>}
        </div>
      )}

      {/* Citations */}
      {msg.citations.length > 0 && msg.done && (
        <div className="flex items-center gap-1.5 flex-wrap mt-2 pt-2 border-t border-border/60">
          <span className="text-[10px] text-muted-foreground">Cited pages:</span>
          {[...new Map(msg.citations.map((c) => [`${c.docId}:${c.page}`, c])).values()].map((c, i) => (
            <button
              key={i}
              onClick={() => {
                // Dispatch a custom event to open the document viewer
                window.dispatchEvent(
                  new CustomEvent('open-doc-viewer', {
                    detail: { docId: c.docId, filename: c.filename, page: parseInt(c.page) || 1 },
                  })
                )
              }}
              className="inline-flex items-center gap-0.5 text-[10px] h-4 px-1.5 rounded-full bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300 hover:bg-teal-200 dark:hover:bg-teal-900/60 transition-colors cursor-pointer"
              title={`View ${c.filename} page ${c.page}`}
            >
              {c.filename} p.{c.page}
            </button>
          ))}
        </div>
      )}

      {/* Error */}
      {msg.error && (
        <div className="flex items-start gap-2 rounded-md border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/30 p-2 mt-2">
          <AlertCircle className="h-3.5 w-3.5 text-rose-600 mt-0.5 shrink-0" />
          <p className="text-xs text-rose-700 dark:text-rose-300">{msg.error}</p>
        </div>
      )}
    </div>
  )
}
