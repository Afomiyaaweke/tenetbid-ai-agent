'use client'

import { useState } from 'react'
import { FileText, FileSpreadsheet, FileType, File, ChevronDown, ChevronRight, Trash2, Loader2, FileCheck, Eye } from 'lucide-react'
import { DocumentItem, useAppStore } from '@/lib/store'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

const iconMap: Record<string, any> = {
  pdf: FileText,
  docx: FileType,
  doc: FileType,
  xlsx: FileSpreadsheet,
  xls: FileSpreadsheet,
  csv: FileSpreadsheet,
  txt: File,
  md: File,
}

const categoryColors: Record<string, string> = {
  tender: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
  submission: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  reference: 'bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300',
  support: 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300',
}

export function DocumentCard({
  doc,
  onDelete,
  onSetCategory,
}: {
  doc: DocumentItem
  onDelete?: (id: string) => void
  onSetCategory?: (id: string, category: string) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const Icon = iconMap[doc.filetype] || File
  const openDocViewer = useAppStore((s) => s.openDocViewer)

  return (
    <div className="group rounded-lg border border-border bg-card hover:shadow-sm transition-shadow">
      <div className="flex items-start gap-2 p-3">
        <button
          onClick={() => openDocViewer(doc.id, doc.filename)}
          className={cn('rounded-md p-1.5 shrink-0 hover:scale-105 transition-transform', categoryColors[doc.category] || 'bg-muted text-muted-foreground')}
          title="View document"
        >
          <Icon className="h-4 w-4" />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <button
              onClick={() => openDocViewer(doc.id, doc.filename)}
              className="text-sm font-medium truncate text-foreground hover:text-teal-600 transition-colors text-left"
              title="View document"
            >
              {doc.filename}
            </button>
          </div>
          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
            <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4">
              {doc.filetype.toUpperCase()}
            </Badge>
            <Badge className={cn('text-[10px] py-0 px-1.5 h-4 border-0', categoryColors[doc.category] || '')}>
              {doc.category}
            </Badge>
            {doc.pageCount > 0 && (
              <span className="text-[10px] text-muted-foreground">{doc.pageCount}p</span>
            )}
            <span className="text-[10px] text-muted-foreground">
              {(doc.fileSize / 1024).toFixed(1)}KB
            </span>
            {doc.status === 'processing' && (
              <Loader2 className="h-3 w-3 animate-spin text-amber-500" />
            )}
            {doc.status === 'indexed' && (
              <FileCheck className="h-3 w-3 text-emerald-500" />
            )}
            {doc.status === 'error' && (
              <span className="text-[10px] text-rose-500">error</span>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={() => openDocViewer(doc.id, doc.filename)}
            title="View document"
          >
            <Eye className="h-3 w-3 text-muted-foreground hover:text-teal-500" />
          </Button>
          {onDelete && (
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={() => onDelete(doc.id)}
            >
              <Trash2 className="h-3 w-3 text-muted-foreground hover:text-rose-500" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </Button>
        </div>
      </div>
      {expanded && (
        <div className="border-t border-border p-3 bg-muted/30">
          {doc.summary ? (
            <p className="text-xs text-muted-foreground leading-relaxed">{doc.summary}</p>
          ) : doc.status === 'processing' ? (
            <p className="text-xs text-amber-600">Parsing document...</p>
          ) : doc.status === 'error' ? (
            <p className="text-xs text-rose-600">Failed to parse this document.</p>
          ) : (
            <p className="text-xs text-muted-foreground">No summary available.</p>
          )}
          {onSetCategory && (
            <div className="mt-3 flex gap-1 flex-wrap">
              {['tender', 'submission', 'reference', 'support'].map((cat) => (
                <Button
                  key={cat}
                  size="sm"
                  variant={doc.category === cat ? 'default' : 'outline'}
                  className="h-6 text-[10px] px-2 capitalize"
                  onClick={() => onSetCategory(doc.id, cat)}
                >
                  {cat}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
