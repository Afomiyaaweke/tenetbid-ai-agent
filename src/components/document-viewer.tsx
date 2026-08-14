'use client'

import { useState, useEffect } from 'react'
import { X, FileText, Search, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface DocPage {
  page: number
  text: string
}

interface DocumentViewerProps {
  sessionId: string
  docId: string
  docFilename: string
  initialPage?: number
  onClose: () => void
}

/**
 * Modal document viewer that shows the full text of a document,
 * page by page, with search and navigation.
 */
export function DocumentViewer({
  sessionId,
  docId,
  docFilename,
  initialPage = 1,
  onClose,
}: DocumentViewerProps) {
  const [pages, setPages] = useState<DocPage[]>([])
  const [currentPage, setCurrentPage] = useState(initialPage)
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [highlightedPage, setHighlightedPage] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch(`/api/sessions/${sessionId}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return
        const doc = data.session.documents?.find((d: any) => d.id === docId)
        if (doc) {
          try {
            const parsed = JSON.parse(doc.pageTexts || '[]')
            setPages(parsed)
          } catch {}
        }
      })
      .catch(console.error)
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [sessionId, docId])

  // Search across pages
  const searchResults = searchQuery.trim()
    ? pages
        .map((p) => {
          const lower = p.text.toLowerCase()
          const q = searchQuery.toLowerCase()
          const idx = lower.indexOf(q)
          return idx >= 0 ? { page: p.page, idx, snippet: p.text.slice(Math.max(0, idx - 50), idx + 200) } : null
        })
        .filter((r): r is { page: number; idx: number; snippet: string } => r !== null)
    : []

  const handleSearch = () => {
    if (searchResults.length > 0) {
      const first = searchResults[0]
      setCurrentPage(first.page)
      setHighlightedPage(first.page)
    }
  }

  const currentPageIdx = findPageIndex(pages, currentPage)
  const currentDoc = pages[currentPageIdx]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="bg-card border border-border rounded-xl shadow-2xl w-full max-w-3xl h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-2 min-w-0">
            <div className="rounded-md bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 p-1.5 shrink-0">
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-foreground truncate">{docFilename}</h3>
              <p className="text-[10px] text-muted-foreground">
                {pages.length} page(s) · Viewing page {currentPage}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search bar */}
        <div className="p-3 border-b border-border flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Search within document..."
              className="h-8 text-xs pl-8"
            />
          </div>
          {searchResults.length > 0 && (
            <Badge variant="secondary" className="text-[10px] shrink-0">
              {searchResults.length} match(es)
            </Badge>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !currentDoc ? (
            <div className="flex items-center justify-center h-full">
              <p className="text-sm text-muted-foreground">No content available.</p>
            </div>
          ) : (
            <ScrollArea className="h-full">
              <div className="p-4">
                {/* Search results list */}
                {searchQuery.trim() && searchResults.length > 0 && (
                  <div className="mb-4 space-y-1">
                    <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">
                      Search Results
                    </p>
                    {searchResults.slice(0, 8).map((r, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          setCurrentPage(r.page)
                          setHighlightedPage(r.page)
                        }}
                        className={cn(
                          'w-full text-left p-2 rounded-md border text-xs transition-colors',
                          r.page === currentPage
                            ? 'border-teal-400 bg-teal-50 dark:bg-teal-950/30'
                            : 'border-border hover:bg-muted/40'
                        )}
                      >
                        <div className="flex items-center gap-2 mb-0.5">
                          <Badge variant="outline" className="text-[9px] h-3.5 px-1">p.{r.page}</Badge>
                        </div>
                        <p className="text-[10px] text-muted-foreground line-clamp-2">{r.snippet}...</p>
                      </button>
                    ))}
                  </div>
                )}

                {/* Current page content */}
                <div className="rounded-lg border border-border bg-background p-4">
                  <div className="flex items-center justify-between mb-3 pb-2 border-b border-border">
                    <span className="text-xs font-medium text-foreground">Page {currentDoc.page}</span>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => currentPageIndex > 0 && setCurrentPage(pages[currentPageIndex - 1].page)}
                        disabled={currentPageIdx <= 0}
                      >
                        <ChevronLeft className="h-3 w-3" />
                      </Button>
                      <span className="text-[10px] text-muted-foreground px-1">
                        {currentPageIdx + 1} / {pages.length}
                      </span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => currentPageIdx < pages.length - 1 && setCurrentPage(pages[currentPageIndex + 1].page)}
                        disabled={currentPageIdx >= pages.length - 1}
                      >
                        <ChevronRight className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                  {/* Highlight search term in text */}
                  <pre className="whitespace-pre-wrap text-xs text-foreground leading-relaxed font-sans">
                    {searchQuery.trim()
                      ? highlightText(currentDoc.text, searchQuery)
                      : currentDoc.text}
                  </pre>
                </div>
              </div>
            </ScrollArea>
          )}
        </div>
      </div>
    </div>
  )
}

// Helper to find current page index safely
function findPageIndex(pages: DocPage[], page: number): number {
  const idx = pages.findIndex((p) => p.page === page)
  return idx >= 0 ? idx : 0
}

// Highlight search term in text
function highlightText(text: string, query: string): React.ReactNode {
  if (!query.trim()) return text
  const lower = text.toLowerCase()
  const q = query.toLowerCase()
  const parts: React.ReactNode[] = []
  let lastIdx = 0
  let idx = lower.indexOf(q)
  let key = 0
  while (idx >= 0) {
    parts.push(text.slice(lastIdx, idx))
    parts.push(
      <mark key={key++} className="bg-yellow-200 dark:bg-yellow-900/60 text-foreground rounded px-0.5">
        {text.slice(idx, idx + q.length)}
      </mark>
    )
    lastIdx = idx + q.length
    idx = lower.indexOf(q, lastIdx)
  }
  parts.push(text.slice(lastIdx))
  return parts
}
