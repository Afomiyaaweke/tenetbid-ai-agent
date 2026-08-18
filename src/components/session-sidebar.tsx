'use client'

import { useEffect, useState } from 'react'
import { useAppStore, SessionSummary } from '@/lib/store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Plus, MessageSquare, Trash2, FileStack, Sparkles, X, Search, Activity, Pencil, Code2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDistanceToNow } from 'date-fns'
import { ThemeToggle } from './theme-toggle'
import { Dashboard } from './dashboard'
import { UserMenu } from './user-menu'
import { ApiDocsModal } from './api-docs-modal'

async function fetchSessions() {
  const res = await fetch('/api/sessions?limit=100')
  const data = await res.json()
  return data.sessions as SessionSummary[]
}

export async function createSession(): Promise<SessionSummary> {
  const res = await fetch('/api/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'New Tender Review' }),
  })
  const data = await res.json()
  return data.session
}

async function deleteSession(id: string) {
  await fetch(`/api/sessions/${id}`, { method: 'DELETE' })
}

async function fetchSession(id: string) {
  const res = await fetch(`/api/sessions/${id}`)
  const data = await res.json()
  return data.session
}

export function SessionSidebar() {
  const {
    sessions,
    setSessions,
    currentSession,
    setCurrentSession,
    sidebarOpen,
    setSidebarOpen,
    setRightPanelTab,
  } = useAppStore()

  const [searchQuery, setSearchQuery] = useState('')
  const [showDashboard, setShowDashboard] = useState(false)
  const [showApiDocs, setShowApiDocs] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')

  useEffect(() => {
    fetchSessions().then(setSessions).catch(console.error)
  }, [setSessions])

  // Filter sessions by search query
  const filteredSessions = searchQuery.trim()
    ? sessions.filter(
        (s) =>
          s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (s.summary || '').toLowerCase().includes(searchQuery.toLowerCase())
      )
    : sessions

  const handleNew = async () => {
    const s = await createSession()
    setSessions([s, ...sessions])
    setCurrentSession({ ...s, messages: [], documents: [], analyses: [], artifacts: [] })
    setRightPanelTab('documents')
  }

  const handleSelect = async (id: string) => {
    const s = await fetchSession(id)
    setCurrentSession(s)
  }

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    await deleteSession(id)
    const updated = sessions.filter((s) => s.id !== id)
    setSessions(updated)
    if (currentSession?.id === id) setCurrentSession(null)
  }

  const handleStartRename = (s: SessionSummary, e: React.MouseEvent) => {
    e.stopPropagation()
    setEditingId(s.id)
    setEditTitle(s.title)
  }

  const handleSaveRename = async (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation()
    if (!editTitle.trim()) {
      setEditingId(null)
      return
    }
    try {
      await fetch(`/api/sessions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: editTitle.trim() }),
      })
      setSessions(sessions.map((s) => (s.id === id ? { ...s, title: editTitle.trim() } : s)))
      if (currentSession?.id === id) {
        setCurrentSession({ ...currentSession, title: editTitle.trim() })
      }
    } catch {}
    setEditingId(null)
  }

  const handleRenameKeyDown = (e: React.KeyboardEvent, id: string) => {
    if (e.key === 'Enter') {
      handleSaveRename(id)
    } else if (e.key === 'Escape') {
      setEditingId(null)
    }
  }

  if (!sidebarOpen) return null

  return (
    <aside className="w-72 shrink-0 border-r border-border bg-card flex flex-col h-full">
      {/* Brand header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 p-1.5 shadow-sm">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-foreground">TenderMind AI</h1>
              <p className="text-[10px] text-muted-foreground -mt-0.5">Tender Review Agent</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 lg:hidden"
              onClick={() => setSidebarOpen(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <Button onClick={handleNew} className="w-full gap-2 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white shadow-sm">
          <Plus className="h-4 w-4" />
          New Tender Review
        </Button>
        {/* Search input */}
        {sessions.length > 0 && (
          <div className="relative mt-2">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sessions..."
              className="h-8 text-xs pl-7 pr-7"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Sessions list */}
      <ScrollArea className="flex-1 px-2 py-2">
        <div className="space-y-1">
          {sessions.length === 0 && (
            <div className="text-center py-12 px-4">
              <FileStack className="h-10 w-10 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-xs text-muted-foreground">
                No sessions yet. Create a new tender review to get started.
              </p>
            </div>
          )}
          {sessions.length > 0 && filteredSessions.length === 0 && (
            <div className="text-center py-8 px-4">
              <Search className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-xs text-muted-foreground">
                No sessions match "{searchQuery}"
              </p>
            </div>
          )}
          {filteredSessions.map((s) => (
            <div
              key={s.id}
              role="button"
              tabIndex={0}
              onClick={() => editingId !== s.id && handleSelect(s.id)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSelect(s.id) } }}
              className={cn(
                'group w-full text-left p-3 rounded-lg transition-colors border cursor-pointer',
                currentSession?.id === s.id
                  ? 'bg-primary/10 border-primary/30'
                  : 'border-transparent hover:bg-muted/60'
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <MessageSquare
                    className={cn(
                      'h-3.5 w-3.5 mt-0.5 shrink-0',
                      currentSession?.id === s.id ? 'text-primary' : 'text-muted-foreground'
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    {editingId === s.id ? (
                      <Input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        onKeyDown={(e) => handleRenameKeyDown(e, s.id)}
                        onBlur={() => handleSaveRename(s.id)}
                        onClick={(e) => e.stopPropagation()}
                        autoFocus
                        className="h-6 text-xs py-0 px-1"
                      />
                    ) : (
                      <p className="text-xs font-medium truncate text-foreground">{s.title}</p>
                    )}
                    {editingId !== s.id && s.summary && (
                      <p className="text-[10px] text-muted-foreground truncate mt-0.5">{s.summary}</p>
                    )}
                    {editingId !== s.id && (
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[9px] text-muted-foreground">
                          {formatDistanceToNow(new Date(s.updatedAt), { addSuffix: true })}
                        </span>
                        <span className="text-[9px] text-muted-foreground">·</span>
                        <span className="text-[9px] text-muted-foreground">
                          {s._count?.documents ?? 0} doc{(s._count?.documents ?? 0) !== 1 ? 's' : ''}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                {editingId !== s.id && (
                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => handleStartRename(s, e)}
                      className="p-1 rounded hover:bg-teal-100 dark:hover:bg-teal-900/40 text-muted-foreground hover:text-teal-500"
                      title="Rename session"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      onClick={(e) => handleDelete(s.id, e)}
                      className="p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-900/40 text-muted-foreground hover:text-rose-500"
                      title="Delete session"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>

      {/* Footer */}
      <div className="p-3 border-t border-border space-y-2">
        <div className="flex gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="flex-1 gap-1.5 h-7 text-xs"
            onClick={() => setShowDashboard(true)}
          >
            <Activity className="h-3 w-3" />
            Dashboard
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex-1 gap-1.5 h-7 text-xs"
            onClick={() => setShowApiDocs(true)}
          >
            <Code2 className="h-3 w-3" />
            API
          </Button>
        </div>
        <UserMenu />
      </div>

      {showDashboard && <Dashboard onClose={() => setShowDashboard(false)} />}
      {showApiDocs && <ApiDocsModal onClose={() => setShowApiDocs(false)} />}
    </aside>
  )
}

export { fetchSessions, fetchSession }
