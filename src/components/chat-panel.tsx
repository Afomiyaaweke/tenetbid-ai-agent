'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { useAppStore } from '@/lib/store'
import { AgentMessageRenderer, AgentMessage } from './agent-message-renderer'
import { MarkdownRenderer } from './markdown-renderer'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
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
  Brain,
  Zap,
  Keyboard,
  Copy,
  Check,
  Square,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { fetchSession, createSession } from './session-sidebar'
import { useKeyboardShortcuts } from '@/hooks/use-keyboard-shortcuts'
import { QuickStatsBar } from './quick-stats-bar'
import { useAuthStore } from '@/lib/auth-store'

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

// Parse persisted events + content into an AgentMessage for rendering saved messages
function parseSavedMessage(m: any): AgentMessage {
  let events: any[] = []
  let citations: any[] = []
  let confidence: number | undefined
  let intent: string | undefined
  let plan: { id: string; description: string; tool?: string }[] | undefined
  const toolCalls: any[] = []

  try { events = JSON.parse(m.events || '[]') } catch {}
  try { citations = JSON.parse(m.citations || '[]') } catch {}
  try {
    const conf = JSON.parse(m.confidence || '{}')
    confidence = conf.value
  } catch {}

  intent = m.intent

  for (const e of events) {
    if (e.type === 'plan') plan = e.steps
    if (e.type === 'tool_call_start') {
      toolCalls.push({
        callId: e.callId,
        tool: e.tool,
        args: e.args,
        progress: [],
        status: 'running',
      })
    }
    if (e.type === 'tool_result') {
      const tc = toolCalls.find((t) => t.callId === e.callId)
      if (tc) {
        tc.result = { summary: e.summary, data: e.data, artifact: e.artifact }
        tc.status = 'success'
      }
    }
    if (e.type === 'tool_call_end') {
      const tc = toolCalls.find((t) => t.callId === e.callId)
      if (tc) {
        tc.status = e.status === 'success' ? 'success' : 'error'
        // If errored without a result, synthesize an error result so the card shows the right text
        if (tc.status === 'error' && !tc.result) {
          tc.result = { summary: e.error || 'Tool failed without producing a result.' }
        }
        if (e.error) tc.error = e.error
      }
    }
    if (e.type === 'confidence') confidence = e.value
  }

  return {
    intent,
    thinking: m.thinking || '',
    plan,
    toolCalls,
    answer: m.content || '',
    isThinking: false,
    isAnswering: false,
    citations,
    confidence,
    done: true,
  }
}

export function ChatPanel({ onLimitReached }: { onLimitReached?: () => void }) {
  const {
    currentSession,
    setCurrentSession,
    isStreaming,
    setIsStreaming,
    streamingMessage,
    resetStreamingMessage,
    applyEvent,
    sidebarOpen,
    setSidebarOpen,
    rightPanelOpen,
    setRightPanelOpen,
  } = useAppStore()
  const { user, incrementMessageCount, canSendMessage } = useAuthStore()

  const [input, setInput] = useState('')
  const [pendingFiles, setPendingFiles] = useState<UploadFile[]>([])
  const [uploading, setUploading] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState('tender')
  const [showShortcuts, setShowShortcuts] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Keyboard shortcuts
  useKeyboardShortcuts({
    onNewSession: async () => {
      const s = await createSession()
      setCurrentSession({ ...s, messages: [], documents: [], analyses: [], artifacts: [] } as any)
      toast.success('New session created')
    },
    onFocusInput: () => textareaRef.current?.focus(),
    onCancelStream: () => {
      if (isStreaming) {
        setIsStreaming(false)
        resetStreamingMessage()
        toast.info('Streaming cancelled')
      }
    },
    onToggleSidebar: () => setSidebarOpen(!sidebarOpen),
    onToggleRightPanel: () => setRightPanelOpen(!rightPanelOpen),
    onShowShortcuts: () => setShowShortcuts(true),
  })

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [currentSession?.messages, streamingMessage, isStreaming])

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
    setPendingFiles((prev) => prev.map((f, i) => (i === idx ? { ...f, category } : f)))
  }

  const uploadFiles = async () => {
    if (!currentSession || pendingFiles.length === 0) return
    setUploading(true)
    try {
      const formData = new FormData()
      for (const pf of pendingFiles) formData.append('files', pf.file)
      const categories = pendingFiles.map((f) => f.category)
      formData.append('category', categories[categories.length - 1])
      const res = await fetch(`/api/sessions/${currentSession.id}/documents`, {
        method: 'POST',
        body: formData,
      })
      if (!res.ok) throw new Error('Upload failed')
      const data = await res.json()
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

  const handleSend = async (overrideMessage?: string) => {
    const messageText = (overrideMessage ?? input).trim()
    if (!currentSession || !messageText || isStreaming) return

    // Subscription check
    if (!canSendMessage()) {
      onLimitReached?.()
      toast.error('You have reached your free message limit. Upgrade to continue.')
      return
    }
    incrementMessageCount()

    if (pendingFiles.length > 0) await uploadFiles()

    const message = messageText
    setInput('')
    setIsStreaming(true)
    resetStreamingMessage()

    const optimisticUser = {
      id: `temp-${Date.now()}`,
      sessionId: currentSession.id,
      role: 'user',
      content: message,
      thinking: '',
      events: '[]',
      citations: '[]',
      intent: 'chat',
      confidence: '{}',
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
              if (evt.type === 'error') toast.error(evt.message)
              applyEvent(evt)
            } catch {}
          }
        }
      }

      const updated = await fetchSession(currentSession.id)
      setCurrentSession(updated)
    } catch (e: any) {
      toast.error(`Failed: ${e?.message}`)
    } finally {
      setIsStreaming(false)
      resetStreamingMessage()
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleQuickAction = (action: 'analyze' | 'generate-doc' | 'extract') => {
    if (!currentSession) return
    if (action === 'analyze') {
      setInput('Analyze the tender result document(s). Extract all bidder submissions with prices, scores, ranks, compliance, and page citations. Generate the Excel report.')
    } else if (action === 'generate-doc') {
      setInput('Generate a complete application/bid document for my company based on the tender analysis and my supporting documents.')
    } else {
      setInput('List all bidders and their total scores in a table, with page citations.')
    }
    textareaRef.current?.focus()
  }

  if (!currentSession) {
    return (
      <div className="flex-1 flex flex-col bg-background">
        <Header
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
          rightPanelOpen={rightPanelOpen}
          setRightPanelOpen={setRightPanelOpen}
          onShowShortcuts={() => setShowShortcuts(true)}
        />
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="max-w-2xl text-center">
            <div className="inline-flex rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 p-3 shadow-lg mb-4">
              <Brain className="h-8 w-8 text-white" />
            </div>
            <h2 className="text-3xl font-bold tracking-tight text-foreground mb-2">
              TenderMind AI Agent
            </h2>
            <p className="text-muted-foreground mb-2">
              A Claude-style agentic system that reasons, calls tools, and extracts tender data with confidence scoring.
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 px-3 py-1 text-xs mb-6">
              <Zap className="h-3 w-3" />
              Multi-pass extraction · Tool use · Visible reasoning
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-8">
              <FeatureCard
                icon={<FileSearch className="h-5 w-5" />}
                title="Reasoned Analysis"
                desc="The agent thinks, plans, then runs multi-pass extraction with confidence scores on every field."
              />
              <FeatureCard
                icon={<FilePlus2 className="h-5 w-5" />}
                title="Tool-Calling Agent"
                desc="Searches documents, reads pages, extracts bidders, generates Excel & DOCX — all visible in the chat."
              />
              <FeatureCard
                icon={<Sparkles className="h-5 w-5" />}
                title="Production Quality"
                desc="Schema-driven extraction, field normalization, gap detection, and cross-reference verification."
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
        onShowShortcuts={() => setShowShortcuts(true)}
      />
      <QuickStatsBar sessionId={currentSession.id} />

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
          {messages.length === 0 && (
            <EmptyChatState onAnalyze={() => handleQuickAction('analyze')} hasDocuments={hasDocuments} />
          )}
          {messages.map((m, idx) =>
            m.role === 'user' ? (
              <UserBubble key={m.id} content={m.content} timestamp={m.createdAt} />
            ) : (
              <AgentBubble key={m.id} timestamp={m.createdAt}>
                <AgentMessageRenderer
                  msg={parseSavedMessage(m)}
                  onRegenerate={() => {
                    // Find the preceding user message and re-send it
                    const prevUser = messages.slice(0, idx).reverse().find((x) => x.role === 'user')
                    if (prevUser) {
                      handleSend(prevUser.content)
                    }
                  }}
                />
              </AgentBubble>
            )
          )}
          {isStreaming && (
            <AgentBubble streaming>
              <AgentMessageRenderer msg={streamingMessage as AgentMessage} />
            </AgentBubble>
          )}
        </div>
      </div>

      {/* Input area */}
      <div className="border-t border-border bg-card/80 backdrop-blur">
        <div className="max-w-3xl mx-auto px-4 py-3">
          {pendingFiles.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2 p-2 rounded-md border border-border bg-muted/40">
              {pendingFiles.map((pf, idx) => (
                <div key={idx} className="flex items-center gap-1.5 rounded-md bg-card border border-border px-2 py-1 text-xs">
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
                {uploading ? <><Loader2 className="h-3 w-3 animate-spin mr-1" /> Uploading...</> : 'Upload Now'}
              </Button>
            </div>
          )}

          {hasDocuments && messages.length === 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              <Button variant="outline" size="sm" className="gap-1.5 text-xs h-7" onClick={() => handleQuickAction('analyze')}>
                <FileSearch className="h-3.5 w-3.5" /> Analyze Tender
              </Button>
              <Button variant="outline" size="sm" className="gap-1.5 text-xs h-7" onClick={() => handleQuickAction('extract')}>
                <FilePlus2 className="h-3.5 w-3.5" /> Extract Bidders
              </Button>
              <Button variant="outline" size="sm" className="gap-1.5 text-xs h-7" onClick={() => handleQuickAction('generate-doc')}>
                <Sparkles className="h-3.5 w-3.5" /> Generate App Doc
              </Button>
            </div>
          )}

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
              placeholder="Ask the agent to analyze, extract, or generate — it will reason and use tools..."
              className="flex-1 min-h-[40px] max-h-32 resize-none"
              rows={1}
            />
            {isStreaming ? (
              <Button
                onClick={() => {
                  setIsStreaming(false)
                  resetStreamingMessage()
                  toast.info('Generation stopped')
                }}
                className="h-10 w-10 shrink-0 bg-rose-600 hover:bg-rose-700 text-white"
                size="icon"
                title="Stop generation"
              >
                <Square className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                onClick={handleSend}
                disabled={!input.trim()}
                className="h-10 w-10 shrink-0 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white"
                size="icon"
                title="Send message"
              >
                <Send className="h-4 w-4" />
              </Button>
            )}
          </div>
          <p className="text-[10px] text-muted-foreground text-center mt-1.5">
            The agent reasons visibly, calls tools, and grounds every answer in your docs with page citations.
            Press <kbd className="px-1 py-0.5 text-[9px] rounded border border-border bg-muted font-mono">?</kbd> for shortcuts.
          </p>
        </div>
      </div>

      {/* Keyboard shortcuts modal */}
      {showShortcuts && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setShowShortcuts(false)}
        >
          <div
            className="bg-card border border-border rounded-xl shadow-2xl max-w-md w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Keyboard className="h-4 w-4" /> Keyboard Shortcuts
              </h3>
              <button onClick={() => setShowShortcuts(false)} className="text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2">
              {[
                { keys: ['Ctrl', 'K'], label: 'New tender review session' },
                { keys: ['Ctrl', '/'], label: 'Focus chat input' },
                { keys: ['Ctrl', 'B'], label: 'Toggle sidebar' },
                { keys: ['Ctrl', 'J'], label: 'Toggle workspace panel' },
                { keys: ['Esc'], label: 'Cancel streaming' },
                { keys: ['Enter'], label: 'Send message' },
                { keys: ['Shift', 'Enter'], label: 'New line in message' },
              ].map((s, i) => (
                <div key={i} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
                  <span className="text-xs text-foreground">{s.label}</span>
                  <div className="flex items-center gap-1">
                    {s.keys.map((k, j) => (
                      <kbd key={j} className="px-1.5 py-0.5 text-[10px] rounded border border-border bg-muted font-mono text-foreground">
                        {k}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Header({
  sidebarOpen,
  setSidebarOpen,
  rightPanelOpen,
  setRightPanelOpen,
  title,
  onShowShortcuts,
}: {
  sidebarOpen: boolean
  setSidebarOpen: (b: boolean) => void
  rightPanelOpen: boolean
  setRightPanelOpen: (b: boolean) => void
  title?: string
  onShowShortcuts?: () => void
}) {
  return (
    <header className="border-b border-border bg-card/80 backdrop-blur px-4 py-2.5 flex items-center justify-between">
      <div className="flex items-center gap-2">
        {!sidebarOpen && (
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setSidebarOpen(true)} title="Toggle sidebar (Ctrl+B)">
            <PanelLeftOpen className="h-4 w-4" />
          </Button>
        )}
        <div className="min-w-0">
          <h2 className="text-sm font-semibold truncate text-foreground">{title || 'TenderMind AI Agent'}</h2>
          <p className="text-[10px] text-muted-foreground">Reasoning · Tool use · Schema-driven extraction</p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        {onShowShortcuts && (
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onShowShortcuts} title="Keyboard shortcuts">
            <Keyboard className="h-4 w-4" />
          </Button>
        )}
        {!rightPanelOpen && (
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setRightPanelOpen(true)} title="Toggle workspace (Ctrl+J)">
            <PanelRightOpen className="h-4 w-4" />
          </Button>
        )}
      </div>
    </header>
  )
}

function AgentBubble({ children, streaming, timestamp }: { children: React.ReactNode; streaming?: boolean; timestamp?: string }) {
  return (
    <div className="flex gap-3 group/msg">
      <div className="shrink-0 rounded-full p-2 h-8 w-8 flex items-center justify-center bg-gradient-to-br from-violet-500 to-teal-600 text-white">
        <Brain className="h-4 w-4" />
      </div>
      <div className="flex-1 min-w-0 rounded-xl px-4 py-3 bg-card border border-border">
        {children}
        {timestamp && !streaming && (
          <div className="text-[9px] text-muted-foreground mt-1 text-right">
            {new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
        )}
      </div>
    </div>
  )
}

function UserBubble({ content, timestamp }: { content: string; timestamp?: string }) {
  return (
    <div className="flex gap-3 flex-row-reverse">
      <div className="shrink-0 rounded-full p-2 h-8 w-8 flex items-center justify-center text-xs font-medium bg-gradient-to-br from-teal-500 to-emerald-600 text-white">
        U
      </div>
      <div className="flex-1 min-w-0 rounded-xl px-4 py-3 bg-gradient-to-br from-teal-50 to-emerald-50 dark:from-teal-950/40 dark:to-emerald-950/40 border border-teal-200/50 dark:border-teal-800/40">
        <MarkdownRenderer content={content} />
      </div>
    </div>
  )
}

function EmptyChatState({ onAnalyze, hasDocuments }: { onAnalyze: () => void; hasDocuments: boolean }) {
  return (
    <div className="text-center py-12">
      <div className="inline-flex rounded-2xl bg-gradient-to-br from-violet-500 to-teal-600 p-3 shadow-lg mb-4">
        <Brain className="h-8 w-8 text-white" />
      </div>
      <h3 className="text-xl font-semibold text-foreground mb-2">Start your tender review</h3>
      <p className="text-sm text-muted-foreground max-w-md mx-auto mb-6">
        {hasDocuments
          ? 'Your documents are indexed. The agent will reason about your request, plan steps, call tools, and extract data with confidence.'
          : 'Upload tender result documents. The agent thinks, plans, and runs multi-pass extraction with page citations and confidence scoring.'}
      </p>
      {hasDocuments && (
        <Button onClick={onAnalyze} className="gap-2 bg-gradient-to-r from-violet-600 to-teal-600 hover:from-violet-700 hover:to-teal-700 text-white">
          <FileSearch className="h-4 w-4" /> Run Agent Analysis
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
