'use client'

import { useEffect, useRef, useState } from 'react'
import { useAppStore } from '@/lib/store'
import { MarkdownRenderer } from './markdown-renderer'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Send,
  Paperclip,
  Sparkles,
  FileSearch,
  FilePlus2,
  PanelLeftOpen,
  PanelRightOpen,
  Loader2,
  X,
  ChevronRight,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { fetchSession } from './session-sidebar'

interface UploadFile {
  file: File
  category: string
}

const CATEGORY_OPTIONS = [
  { value: 'tender', label: 'Tender Result', color: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300' },
  { value: 'submission', label: 'Submission', color: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' },
  { value: 'reference', label: 'Reference', color: 'bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300' },
  { value: 'support', label: 'Support (Company)', color: 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300' },
]

export function ChatPanel() {
  const {
    currentSession,
    setCurrentSession,
    isStreaming,
    setIsStreaming,
    streamingContent,
    setStreamingContent,
    appendStreamingContent,
    sidebarOpen,
    setSidebarOpen,
    rightPanelOpen,
    setRightPanelOpen,
    setRightPanelTab,
  } = useAppStore()

  const [input, setInput] = useState('')
  const [pendingFiles, setPendingFiles] = useState<UploadFile[]>([])
  const [uploading, setUploading] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState('tender')
  const scrollRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [currentSession?.messages, streamingContent, isStreaming])

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    const newFiles = files.map((file) => ({ file, category: selectedCategory }))
    setPendingFiles((prev) => [...prev, ...newFiles])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const removePendingFile = (idx: number) => {
    setPendingFiles((prev) => prev.filter((_, i) => i !== idx))
  }

  const changePendingCategory = (idx: number, category: string) => {
    setPendingFiles((prev) =>
      prev.map((f, i) => (i === idx ? { ...f, category } : f))
    )
  }

  const uploadFiles = async () => {
    if (!currentSession || pendingFiles.length === 0) return
    setUploading(true)
    try {
      const formData = new FormData()
      // Group files by category to preserve category info
      for (const pf of pendingFiles) {
        formData.append('files', pf.file)
      }
      // Use the most common category (simplification: last selected)
      const categories = pendingFiles.map((f) => f.category)
      const mainCategory = categories[categories.length - 1]
      formData.append('category', mainCategory)

      const res = await fetch(`/api/sessions/${currentSession.id}/documents`, {
        method: 'POST',
        body: formData,
      })
      if (!res.ok) throw new Error('Upload failed')
      const data = await res.json()
      // Refresh session
      const updated = await fetchSession(currentSession.id)
      setCurrentSession(updated)
      setPendingFiles([])
      toast.success(`${data.documents?.length || pendingFiles.length} file(s) uploaded & indexed`)
    } catch (e: any) {
      toast.error(`Upload failed: ${e?.message}`)
    } finally {
      setUploading(false)
    }
  }

  const handleSend = async () => {
    if (!currentSession || !input.trim() || isStreaming) return

    // If there are pending files, upload them first
    if (pendingFiles.length > 0) {
      await uploadFiles()
    }

    const message = input.trim()
    setInput('')
    setIsStreaming(true)
    setStreamingContent('')

    // Optimistically add the user message
    const optimisticUser = {
      id: `temp-${Date.now()}`,
      sessionId: currentSession.id,
      role: 'user',
      content: message,
      citations: '[]',
      toolEvents: '[]',
      createdAt: new Date().toISOString(),
    }
    setCurrentSession({
      ...currentSession,
      messages: [...currentSession.messages, optimisticUser],
    })

    try {
      const res = await fetch(`/api/sessions/${currentSession.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: currentSession.id, message }),
      })

      if (!res.ok) throw new Error('Chat request failed')

      const reader = res.body?.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (reader) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const evt = JSON.parse(line.slice(6))
              if (evt.type === 'delta') {
                appendStreamingContent(evt.content)
              } else if (evt.type === 'error') {
                toast.error(evt.error)
              } else if (evt.type === 'done') {
                // Refresh to get the saved message
              }
            } catch {}
          }
        }
      }

      // Refresh session to load saved messages
      const updated = await fetchSession(currentSession.id)
      setCurrentSession(updated)
    } catch (e: any) {
      toast.error(`Failed: ${e?.message}`)
    } finally {
      setIsStreaming(false)
      setStreamingContent('')
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleQuickAction = async (action: 'analyze' | 'generate-doc') => {
    if (!currentSession) return
    if (action === 'analyze') {
      setInput('Please analyze the tender result document(s) and extract all bidder submissions into a structured table with page citations.')
    } else {
      setInput('Based on the tender analysis and my supporting documents, please prepare a complete application/bid document.')
    }
    textareaRef.current?.focus()
  }

  // Welcome screen
  if (!currentSession) {
    return (
      <div className="flex-1 flex flex-col bg-background">
        <Header
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
          rightPanelOpen={rightPanelOpen}
          setRightPanelOpen={setRightPanelOpen}
        />
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="max-w-2xl text-center">
            <div className="inline-flex rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 p-3 shadow-lg mb-4">
              <Sparkles className="h-8 w-8 text-white" />
            </div>
            <h2 className="text-3xl font-bold tracking-tight text-foreground mb-2">
              TenderMind AI Agent
            </h2>
            <p className="text-muted-foreground mb-6">
              Review, analyze tender results, extract submissions to Excel with page citations, and generate application documents — all in one chat.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-8">
              <FeatureCard
                icon={<FileSearch className="h-5 w-5" />}
                title="Analyze Tender"
                desc="Upload tender result docs and extract every bidder's data with page references."
              />
              <FeatureCard
                icon={<FilePlus2 className="h-5 w-5" />}
                title="Excel Export"
                desc="Each submission becomes a row in a structured Excel file for easy analysis."
              />
              <FeatureCard
                icon={<Sparkles className="h-5 w-5" />}
                title="Application Docs"
                desc="Generate tailored application/bid docs using your company's supporting documents."
              />
            </div>
          </div>
        </div>
      </div>
    )
  }

  const messages = currentSession.messages || []
  const hasDocuments = (currentSession.documents || []).length > 0

  return (
    <div className="flex-1 flex flex-col bg-background min-w-0">
      <Header
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        rightPanelOpen={rightPanelOpen}
        setRightPanelOpen={setRightPanelOpen}
        title={currentSession.title}
      />

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
          {messages.length === 0 && (
            <EmptyChatState onAnalyze={() => handleQuickAction('analyze')} hasDocuments={hasDocuments} />
          )}
          {messages.map((m) => (
            <MessageBubble key={m.id} role={m.role} content={m.content} />
          ))}
          {isStreaming && (
            <MessageBubble role="assistant" content={streamingContent} streaming />
          )}
        </div>
      </div>

      {/* Input area */}
      <div className="border-t border-border bg-card/80 backdrop-blur">
        <div className="max-w-3xl mx-auto px-4 py-3">
          {/* Pending files */}
          {pendingFiles.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2 p-2 rounded-md border border-border bg-muted/40">
              {pendingFiles.map((pf, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-1.5 rounded-md bg-card border border-border px-2 py-1 text-xs"
                >
                  <Paperclip className="h-3 w-3 text-muted-foreground" />
                  <span className="truncate max-w-[120px]">{pf.file.name}</span>
                  <select
                    value={pf.category}
                    onChange={(e) => changePendingCategory(idx, e.target.value)}
                    className="text-[10px] bg-transparent border-0 outline-none cursor-pointer"
                  >
                    {CATEGORY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                  <button onClick={() => removePendingFile(idx)} className="hover:text-rose-500">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              <Button
                size="sm"
                className="h-6 text-[10px] ml-auto bg-teal-600 hover:bg-teal-700 text-white"
                onClick={uploadFiles}
                disabled={uploading}
              >
                {uploading ? (
                  <><Loader2 className="h-3 w-3 animate-spin mr-1" /> Uploading...</>
                ) : (
                  'Upload Now'
                )}
              </Button>
            </div>
          )}

          {/* Quick actions */}
          {hasDocuments && messages.length === 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs h-7"
                onClick={() => handleQuickAction('analyze')}
              >
                <FileSearch className="h-3.5 w-3.5" /> Analyze Tender
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs h-7"
                onClick={() => handleQuickAction('generate-doc')}
              >
                <Sparkles className="h-3.5 w-3.5" /> Generate App Doc
              </Button>
            </div>
          )}

          {/* Category selector for next uploads */}
          <div className="flex items-center gap-1.5 mb-2 flex-wrap">
            <span className="text-[10px] text-muted-foreground">Next upload as:</span>
            {CATEGORY_OPTIONS.map((o) => (
              <button
                key={o.value}
                onClick={() => setSelectedCategory(o.value)}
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

          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={handleFileSelect}
              className="hidden"
              accept=".pdf,.docx,.doc,.txt,.md,.xlsx,.xls,.csv"
            />
            <Button
              variant="outline"
              size="icon"
              className="h-10 w-10 shrink-0"
              onClick={() => fileInputRef.current?.click()}
              title="Attach documents"
            >
              <Paperclip className="h-4 w-4" />
            </Button>
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about your tender documents, request analysis, or generate application docs..."
              className="flex-1 min-h-[40px] max-h-32 resize-none"
              rows={1}
            />
            <Button
              onClick={handleSend}
              disabled={!input.trim() || isStreaming}
              className="h-10 w-10 shrink-0 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white"
              size="icon"
            >
              {isStreaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
          <p className="text-[10px] text-muted-foreground text-center mt-1.5">
            TenderMind grounds every answer in your uploaded docs with [page citations]. Press Enter to send, Shift+Enter for newline.
          </p>
        </div>
      </div>
    </div>
  )
}

function Header({
  sidebarOpen,
  setSidebarOpen,
  rightPanelOpen,
  setRightPanelOpen,
  title,
}: {
  sidebarOpen: boolean
  setSidebarOpen: (b: boolean) => void
  rightPanelOpen: boolean
  setRightPanelOpen: (b: boolean) => void
  title?: string
}) {
  return (
    <header className="border-b border-border bg-card/80 backdrop-blur px-4 py-2.5 flex items-center justify-between">
      <div className="flex items-center gap-2">
        {!sidebarOpen && (
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setSidebarOpen(true)}>
            <PanelLeftOpen className="h-4 w-4" />
          </Button>
        )}
        <div className="min-w-0">
          <h2 className="text-sm font-semibold truncate text-foreground">{title || 'TenderMind AI'}</h2>
          <p className="text-[10px] text-muted-foreground">Agent review & analysis workspace</p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        {!rightPanelOpen && (
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setRightPanelOpen(true)}>
            <PanelRightOpen className="h-4 w-4" />
          </Button>
        )}
      </div>
    </header>
  )
}

function MessageBubble({ role, content, streaming }: { role: string; content: string; streaming?: boolean }) {
  const isUser = role === 'user'
  return (
    <div className={cn('flex gap-3', isUser && 'flex-row-reverse')}>
      <div
        className={cn(
          'shrink-0 rounded-full p-2 h-8 w-8 flex items-center justify-center text-xs font-medium',
          isUser
            ? 'bg-gradient-to-br from-teal-500 to-emerald-600 text-white'
            : 'bg-muted text-foreground border border-border'
        )}
      >
        {isUser ? 'U' : <Sparkles className="h-4 w-4" />}
      </div>
      <div
        className={cn(
          'flex-1 min-w-0 rounded-xl px-4 py-3',
          isUser
            ? 'bg-gradient-to-br from-teal-50 to-emerald-50 dark:from-teal-950/40 dark:to-emerald-950/40 border border-teal-200/50 dark:border-teal-800/40'
            : 'bg-card border border-border'
        )}
      >
        {content ? (
          <MarkdownRenderer content={content} />
        ) : streaming ? (
          <div className="flex items-center gap-2 text-muted-foreground text-sm">
            <Loader2 className="h-3 w-3 animate-spin" />
            <span>Thinking...</span>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Empty</p>
        )}
        {/* Highlight citations */}
        {!isUser && content && (
          <CitationHighlights content={content} />
        )}
      </div>
    </div>
  )
}

function CitationHighlights({ content }: { content: string }) {
  const citations = content.match(/\[p\.\s*[\d,\-\s]+\]/gi) || []
  if (citations.length === 0) return null
  const unique = [...new Set(citations.map((c) => c.trim()))]
  return (
    <div className="mt-2 pt-2 border-t border-border/60 flex items-center gap-1.5 flex-wrap">
      <span className="text-[10px] text-muted-foreground">Cited pages:</span>
      {unique.map((c, i) => (
        <Badge key={i} variant="secondary" className="text-[10px] h-4 px-1.5 bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
          {c}
        </Badge>
      ))}
    </div>
  )
}

function EmptyChatState({ onAnalyze, hasDocuments }: { onAnalyze: () => void; hasDocuments: boolean }) {
  return (
    <div className="text-center py-12">
      <div className="inline-flex rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 p-3 shadow-lg mb-4">
        <Sparkles className="h-8 w-8 text-white" />
      </div>
      <h3 className="text-xl font-semibold text-foreground mb-2">Start your tender review</h3>
      <p className="text-sm text-muted-foreground max-w-md mx-auto mb-6">
        {hasDocuments
          ? 'Your documents are indexed. Ask me to analyze the tender, extract submissions, or prepare an application document.'
          : 'Upload tender result documents using the paperclip icon. I will extract every bidder, score, and term with page-level citations.'}
      </p>
      {hasDocuments && (
        <Button onClick={onAnalyze} className="gap-2 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white">
          <FileSearch className="h-4 w-4" /> Analyze Tender Now
          <ChevronRight className="h-4 w-4" />
        </Button>
      )}
    </div>
  )
}

function FeatureCard({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 text-left hover:shadow-md transition-shadow">
      <div className="rounded-lg bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 p-2 w-fit mb-2">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-foreground mb-1">{title}</h3>
      <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
    </div>
  )
}
