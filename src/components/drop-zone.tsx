'use client'

import { useState, useRef, useCallback } from 'react'
import { cn } from '@/lib/utils'
import { Upload, FileText, FileSpreadsheet, FileType, File, X, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

const CATEGORY_OPTIONS = [
  { value: 'tender', label: 'Tender Result', color: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300' },
  { value: 'submission', label: 'Submission', color: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' },
  { value: 'reference', label: 'Reference', color: 'bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300' },
  { value: 'support', label: 'Support (Company)', color: 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300' },
]

const iconForType: Record<string, any> = {
  pdf: FileText,
  docx: FileType,
  doc: FileType,
  xlsx: FileSpreadsheet,
  xls: FileSpreadsheet,
  csv: FileSpreadsheet,
  txt: File,
  md: File,
}

interface PendingFile {
  file: File
  category: string
}

interface DropZoneProps {
  sessionId: string
  onUploaded: () => void
  selectedCategory: string
  onCategoryChange: (c: string) => void
  compact?: boolean
}

export function DropZone({
  sessionId,
  onUploaded,
  selectedCategory,
  onCategoryChange,
  compact = false,
}: DropZoneProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [pending, setPending] = useState<PendingFile[]>([])
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    const files = Array.from(e.dataTransfer.files)
    if (files.length === 0) return
    const newFiles = files.map((file) => ({ file, category: selectedCategory }))
    setPending((prev) => [...prev, ...newFiles])
  }, [selectedCategory])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }, [])

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return
    const newFiles = files.map((file) => ({ file, category: selectedCategory }))
    setPending((prev) => [...prev, ...newFiles])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const removePending = (idx: number) => {
    setPending((prev) => prev.filter((_, i) => i !== idx))
  }

  const changePendingCategory = (idx: number, category: string) => {
    setPending((prev) => prev.map((f, i) => (i === idx ? { ...f, category } : f)))
  }

  const upload = async () => {
    if (!sessionId || pending.length === 0) return
    setUploading(true)
    try {
      const formData = new FormData()
      for (const pf of pending) formData.append('files', pf.file)
      const categories = pending.map((f) => f.category)
      formData.append('category', categories[categories.length - 1])
      const res = await fetch(`/api/sessions/${sessionId}/documents`, {
        method: 'POST',
        body: formData,
      })
      if (!res.ok) throw new Error('Upload failed')
      const data = await res.json()
      setPending([])
      toast.success(`${data.documents?.length || pending.length} file(s) uploaded & indexed`)
      onUploaded()
    } catch (e: any) {
      toast.error(`Upload failed: ${e?.message}`)
    } finally {
      setUploading(false)
    }
  }

  if (compact) {
    // Compact inline version for the chat input area
    return (
      <div className="space-y-2">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={handleFileSelect}
          className="hidden"
          accept=".pdf,.docx,.doc,.txt,.md,.xlsx,.xls,.csv"
        />
        {pending.length > 0 && (
          <div className="flex flex-wrap gap-2 p-2 rounded-md border border-border bg-muted/40">
            {pending.map((pf, idx) => {
              const ext = pf.file.name.split('.').pop()?.toLowerCase() || ''
              const Icon = iconForType[ext] || File
              return (
                <div key={idx} className="flex items-center gap-1.5 rounded-md bg-card border border-border px-2 py-1 text-xs">
                  <Icon className="h-3 w-3 text-muted-foreground" />
                  <span className="truncate max-w-[100px]">{pf.file.name}</span>
                  <select
                    value={pf.category}
                    onChange={(e) => changePendingCategory(idx, e.target.value)}
                    className="text-[10px] bg-transparent border-0 outline-none cursor-pointer"
                  >
                    {CATEGORY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                  <button onClick={() => removePending(idx)} className="hover:text-rose-500">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )
            })}
            <button
              onClick={upload}
              disabled={uploading}
              className="h-6 text-[10px] ml-auto inline-flex items-center gap-1 rounded-md bg-teal-600 hover:bg-teal-700 text-white px-2 disabled:opacity-50"
            >
              {uploading ? <><Loader2 className="h-3 w-3 animate-spin" /> Uploading...</> : 'Upload Now'}
            </button>
          </div>
        )}
        <button
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
        >
          <Upload className="h-3 w-3" /> Attach files
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFileSelect}
        className="hidden"
        accept=".pdf,.docx,.doc,.txt,.md,.xlsx,.xls,.csv"
      />

      {/* Category selector */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[10px] text-muted-foreground">Upload as:</span>
        {CATEGORY_OPTIONS.map((o) => (
          <button
            key={o.value}
            onClick={() => onCategoryChange(o.value)}
            className={cn(
              'text-[10px] px-2 py-0.5 rounded-full border transition-colors',
              selectedCategory === o.value
                ? o.color + ' border-transparent font-medium'
                : 'border-border text-muted-foreground hover:bg-muted'
            )}
          >
            {o.label}
          </button>
        ))}
      </div>

      {/* Drop zone */}
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => !isDragging && fileInputRef.current?.click()}
        className={cn(
          'relative rounded-xl border-2 border-dashed transition-all cursor-pointer p-6 text-center',
          isDragging
            ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/30 scale-[1.01]'
            : 'border-border hover:border-teal-400 hover:bg-muted/40 bg-card/50'
        )}
      >
        <div className={cn(
          'inline-flex rounded-xl p-2.5 mb-2 transition-transform',
          isDragging ? 'bg-teal-100 dark:bg-teal-900/40 scale-110' : 'bg-muted'
        )}>
          <Upload className={cn(
            'h-5 w-5 transition-colors',
            isDragging ? 'text-teal-600' : 'text-muted-foreground'
          )} />
        </div>
        <p className="text-sm font-medium text-foreground">
          {isDragging ? 'Drop files here...' : 'Drag & drop tender documents'}
        </p>
        <p className="text-[10px] text-muted-foreground mt-1">
          or click to browse · PDF, DOCX, XLSX, TXT, CSV
        </p>
      </div>

      {/* Pending files list */}
      {pending.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-medium text-muted-foreground uppercase">
              {pending.length} file(s) ready to upload
            </p>
            <button
              onClick={upload}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs px-3 py-1.5 disabled:opacity-50 shadow-sm"
            >
              {uploading ? (
                <><Loader2 className="h-3 w-3 animate-spin" /> Uploading...</>
              ) : (
                <><Upload className="h-3 w-3" /> Upload {pending.length} file(s)</>
              )}
            </button>
          </div>
          {pending.map((pf, idx) => {
            const ext = pf.file.name.split('.').pop()?.toLowerCase() || ''
            const Icon = iconForType[ext] || File
            return (
              <div key={idx} className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2">
                <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate text-foreground">{pf.file.name}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {(pf.file.size / 1024).toFixed(1)} KB · {ext.toUpperCase()}
                  </p>
                </div>
                <select
                  value={pf.category}
                  onChange={(e) => changePendingCategory(idx, e.target.value)}
                  className="text-[10px] bg-muted/50 border border-border rounded px-1.5 py-0.5 outline-none cursor-pointer"
                >
                  {CATEGORY_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                <button
                  onClick={() => removePending(idx)}
                  className="p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-900/40 text-muted-foreground hover:text-rose-500"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
