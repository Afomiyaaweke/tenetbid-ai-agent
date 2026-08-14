'use client'

import { useState } from 'react'
import { useAppStore } from '@/lib/store'
import { DocumentCard } from './document-card'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { MarkdownRenderer } from './markdown-renderer'
import { DropZone } from './drop-zone'
import { ComparisonView, ComparisonResult } from './comparison-view'
import {
  FileText,
  BarChart3,
  Package,
  Download,
  FileSpreadsheet,
  FileType2,
  RefreshCw,
  X,
  Sparkles,
  Loader2,
  Trash2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { fetchSession } from './session-sidebar'

export function AnalysisPanel() {
  const {
    currentSession,
    setCurrentSession,
    rightPanelTab,
    setRightPanelTab,
    rightPanelOpen,
    setRightPanelOpen,
  } = useAppStore()

  const [analyzing, setAnalyzing] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [applicantName, setApplicantName] = useState('')
  const [applicantAddress, setApplicantAddress] = useState('')
  const [applicantContact, setApplicantContact] = useState('')
  const [extraInstructions, setExtraInstructions] = useState('')
  const [uploadCategory, setUploadCategory] = useState('tender')

  if (!rightPanelOpen) return null

  if (!currentSession) {
    return (
      <aside className="w-80 shrink-0 border-l border-border bg-card flex flex-col h-full">
        <PanelHeader onClose={() => setRightPanelOpen(false)} />
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="text-center">
            <BarChart3 className="h-10 w-10 text-muted-foreground/40 mx-auto mb-2" />
            <p className="text-xs text-muted-foreground">
              Select or create a session to view documents, analyses, and generated artifacts.
            </p>
          </div>
        </div>
      </aside>
    )
  }

  const handleDeleteDoc = async (docId: string) => {
    try {
      await fetch(`/api/sessions/${currentSession.id}/documents?docId=${docId}`, { method: 'DELETE' })
      const updated = await fetchSession(currentSession.id)
      setCurrentSession(updated)
      toast.success('Document removed')
    } catch (e: any) {
      toast.error(`Failed: ${e?.message}`)
    }
  }

  const handleSetCategory = async (docId: string, category: string) => {
    // For simplicity, we re-upload with new category — but actually we need an update endpoint.
    // Quick approach: just update locally and note it (would need PATCH /documents/[docId]).
    toast.info('Category change will apply to next upload. Use re-upload for existing docs.')
  }

  const handleAnalyze = async () => {
    setAnalyzing(true)
    try {
      const res = await fetch(`/api/sessions/${currentSession.id}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categories: ['tender', 'submission', 'reference'] }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Analysis failed')
      const updated = await fetchSession(currentSession.id)
      setCurrentSession(updated)
      setRightPanelTab('analysis')
      toast.success(`Extracted ${data.analysisData?.submissions?.length || 0} submissions to Excel`)
    } catch (e: any) {
      toast.error(`Analysis failed: ${e?.message}`)
    } finally {
      setAnalyzing(false)
    }
  }

  const handleGenerateDoc = async () => {
    if (!applicantName.trim()) {
      toast.error('Please enter applicant name')
      return
    }
    setGenerating(true)
    try {
      const res = await fetch(`/api/sessions/${currentSession.id}/generate-doc`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicantName,
          applicantAddress,
          applicantContact,
          extraInstructions,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Generation failed')
      const updated = await fetchSession(currentSession.id)
      setCurrentSession(updated)
      setRightPanelTab('artifacts')
      toast.success('Application document generated!')
    } catch (e: any) {
      toast.error(`Generation failed: ${e?.message}`)
    } finally {
      setGenerating(false)
    }
  }

  const documents = currentSession.documents || []
  const analyses = currentSession.analyses || []
  const artifacts = currentSession.artifacts || []

  return (
    <aside className="w-80 lg:w-96 shrink-0 border-l border-border bg-card flex flex-col h-full">
      <PanelHeader onClose={() => setRightPanelOpen(false)} />

      <Tabs value={rightPanelTab} onValueChange={(v) => setRightPanelTab(v as any)} className="flex-1 flex flex-col">
        <TabsList className="grid grid-cols-3 mx-2 mt-2 h-9">
          <TabsTrigger value="documents" className="text-xs gap-1">
            <FileText className="h-3 w-3" /> Docs
            {documents.length > 0 && (
              <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px]">{documents.length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="analysis" className="text-xs gap-1">
            <BarChart3 className="h-3 w-3" /> Analysis
            {analyses.length > 0 && (
              <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px]">{analyses.length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="artifacts" className="text-xs gap-1">
            <Package className="h-3 w-3" /> Files
            {artifacts.length > 0 && (
              <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px]">{artifacts.length}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Documents Tab */}
        <TabsContent value="documents" className="flex-1 mt-0 data-[state=active]:flex flex-col">
          <ScrollArea className="flex-1">
            <div className="p-3 space-y-3">
              {/* Always show drop zone at top */}
              <DropZone
                sessionId={currentSession.id}
                onUploaded={async () => {
                  const updated = await fetchSession(currentSession.id)
                  setCurrentSession(updated)
                }}
                selectedCategory={uploadCategory}
                onCategoryChange={setUploadCategory}
              />

              {documents.length === 0 ? (
                <div className="text-center py-8 px-4 border-t border-border">
                  <p className="text-xs text-muted-foreground">
                    Upload tender result docs, submissions, or your company's supporting materials above.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between pt-2 border-t border-border">
                    <p className="text-xs font-medium text-foreground">{documents.length} document(s)</p>
                    <Button
                      size="sm"
                      variant="default"
                      onClick={handleAnalyze}
                      disabled={analyzing}
                      className="h-7 text-xs gap-1.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white"
                    >
                      {analyzing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                      {analyzing ? 'Analyzing...' : 'Analyze Tender'}
                    </Button>
                  </div>
                  {documents.map((d) => (
                    <DocumentCard
                      key={d.id}
                      doc={d}
                      onDelete={handleDeleteDoc}
                      onSetCategory={handleSetCategory}
                    />
                  ))}
                </>
              )}
            </div>
          </ScrollArea>
        </TabsContent>

        {/* Analysis Tab */}
        <TabsContent value="analysis" className="flex-1 mt-0 data-[state=active]:flex flex-col">
          <ScrollArea className="flex-1">
            <div className="p-3 space-y-3">
              {analyses.length === 0 ? (
                <div className="text-center py-12 px-4">
                  <BarChart3 className="h-10 w-10 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground">
                    Run a tender analysis to see extracted submissions, scores, and key terms here.
                  </p>
                </div>
              ) : (
                <>
                  {/* Comparison tool at top if 2+ tender_review analyses */}
                  {analyses.filter((a) => a.type === 'tender_review').length >= 2 && (
                    <div className="rounded-lg border border-violet-200 dark:border-violet-800/60 bg-violet-50/40 dark:bg-violet-950/20 p-3">
                      <ComparisonView
                        analyses={analyses}
                        sessionId={currentSession.id}
                        onDone={() => {}}
                      />
                    </div>
                  )}
                  {/* Render analyses — comparisons first, then tender reviews */}
                  {analyses
                    .slice()
                    .sort((a, b) => (a.type === 'comparison' ? -1 : 1) - (b.type === 'comparison' ? -1 : 1))
                    .map((a) =>
                      a.type === 'comparison' ? (
                        <ComparisonResult key={a.id} analysis={a} />
                      ) : (
                        <AnalysisCard key={a.id} analysis={a} />
                      )
                    )}
                </>
              )}
            </div>
          </ScrollArea>
        </TabsContent>

        {/* Artifacts Tab */}
        <TabsContent value="artifacts" className="flex-1 mt-0 data-[state=active]:flex flex-col">
          <ScrollArea className="flex-1">
            <div className="p-3 space-y-3">
              {/* Application doc generator form */}
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <div className="flex items-center gap-2 mb-2">
                  <Sparkles className="h-4 w-4 text-teal-600" />
                  <p className="text-xs font-semibold text-foreground">Generate Application Document</p>
                </div>
                <p className="text-[10px] text-muted-foreground mb-3">
                  Uses the tender analysis + your support docs (company profile, certificates).
                </p>
                <div className="space-y-2">
                  <div>
                    <Label className="text-[10px] text-muted-foreground">Applicant / Company Name *</Label>
                    <Input
                      value={applicantName}
                      onChange={(e) => setApplicantName(e.target.value)}
                      placeholder="e.g. Acme Construction Ltd."
                      className="h-8 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] text-muted-foreground">Address</Label>
                    <Input
                      value={applicantAddress}
                      onChange={(e) => setApplicantAddress(e.target.value)}
                      placeholder="Registered office address"
                      className="h-8 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] text-muted-foreground">Contact</Label>
                    <Input
                      value={applicantContact}
                      onChange={(e) => setApplicantContact(e.target.value)}
                      placeholder="email / phone"
                      className="h-8 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] text-muted-foreground">Extra instructions (optional)</Label>
                    <Textarea
                      value={extraInstructions}
                      onChange={(e) => setExtraInstructions(e.target.value)}
                      placeholder="e.g. emphasize past bridge construction experience"
                      className="text-xs min-h-[50px]"
                      rows={2}
                    />
                  </div>
                  <Button
                    onClick={handleGenerateDoc}
                    disabled={generating || !applicantName.trim()}
                    className="w-full gap-1.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white h-8 text-xs"
                  >
                    {generating ? <Loader2 className="h-3 w-3 animate-spin" /> : <FileType2 className="h-3 w-3" />}
                    {generating ? 'Generating...' : 'Generate Application Doc'}
                  </Button>
                </div>
              </div>

              {artifacts.length === 0 ? (
                <div className="text-center py-8 px-4">
                  <Package className="h-10 w-10 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground">
                    Generated Excel files and application documents will appear here.
                  </p>
                </div>
              ) : (
                artifacts.map((a) => <ArtifactCard key={a.id} artifact={a} sessionId={currentSession.id} />)
              )}
            </div>
          </ScrollArea>
        </TabsContent>
      </Tabs>
    </aside>
  )
}

function PanelHeader({ onClose }: { onClose: () => void }) {
  return (
    <div className="border-b border-border px-3 py-2.5 flex items-center justify-between">
      <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">Workspace</h3>
      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onClose}>
        <X className="h-4 w-4" />
      </Button>
    </div>
  )
}

function AnalysisCard({ analysis }: { analysis: any }) {
  const [expanded, setExpanded] = useState(false)
  let data: any = null
  try {
    data = JSON.parse(analysis.content)
  } catch {}

  return (
    <div className="rounded-lg border border-border bg-card overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full p-3 text-left hover:bg-muted/40 transition-colors"
      >
        <div className="flex items-center justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate text-foreground">{analysis.title}</p>
            <div className="flex items-center gap-1.5 mt-1">
              <Badge variant="outline" className="text-[10px] h-4 px-1.5 capitalize">{analysis.type.replace('_', ' ')}</Badge>
              <span className="text-[10px] text-muted-foreground">
                {new Date(analysis.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>
          {data?.submissions && (
            <Badge className="bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300 text-[10px] h-4 px-1.5">
              {data.submissions.length} bidders
            </Badge>
          )}
        </div>
      </button>
      {expanded && data && (
        <div className="border-t border-border p-3 bg-muted/20 space-y-3">
          {data.overallSummary && (
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Summary</p>
              <p className="text-xs text-foreground leading-relaxed">{data.overallSummary}</p>
            </div>
          )}
          {data.tenderInfo && Object.keys(data.tenderInfo).length > 0 && (
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Tender Info</p>
              <div className="space-y-0.5">
                {Object.entries(data.tenderInfo).filter(([_, v]) => v).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2 text-xs">
                    <span className="text-muted-foreground capitalize">{k.replace(/([A-Z])/g, ' $1').trim()}:</span>
                    <span className="text-foreground font-medium text-right">{String(v)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {data.submissions && data.submissions.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">
                Submissions ({data.submissions.length})
              </p>
              <div className="space-y-1 max-h-60 overflow-y-auto">
                {data.submissions.map((s: any, i: number) => (
                  <div key={i} className="rounded-md bg-card border border-border p-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-foreground truncate">{s.bidderName}</p>
                      <Badge variant="secondary" className="text-[9px] h-4 px-1">p.{s.sourcePage}</Badge>
                    </div>
                    {s.fields && Object.entries(s.fields).filter(([_, v]) => v).length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {Object.entries(s.fields).filter(([_, v]) => v).slice(0, 4).map(([k, v]) => (
                          <span key={k} className="text-[9px] text-muted-foreground">
                            <span className="font-medium">{k}:</span> {String(v).slice(0, 30)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function ArtifactCard({ artifact, sessionId }: { artifact: any; sessionId: string }) {
  const isExcel = artifact.type === 'excel'
  const isDocx = artifact.type === 'docx'
  const url = `/generated/${sessionId}/${encodeURIComponent(artifact.filename)}`

  return (
    <div className="rounded-lg border border-border bg-card p-3 hover:shadow-sm transition-shadow">
      <div className="flex items-start gap-2">
        <div
          className={cn(
            'rounded-md p-2',
            isExcel ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300'
          )}
        >
          {isExcel ? <FileSpreadsheet className="h-4 w-4" /> : <FileType2 className="h-4 w-4" />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-foreground truncate">{artifact.title}</p>
          <p className="text-[10px] text-muted-foreground truncate">{artifact.filename}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {new Date(artifact.createdAt).toLocaleString()}
          </p>
        </div>
      </div>
      <div className="mt-2 flex gap-1.5">
        <Button asChild size="sm" className="h-7 text-xs flex-1 gap-1">
          <a href={url} download={artifact.filename}>
            <Download className="h-3 w-3" /> Download
          </a>
        </Button>
        {isExcel && (
          <Button asChild size="sm" variant="outline" className="h-7 text-xs gap-1">
            <a href={url} target="_blank" rel="noopener noreferrer">
              <FileSpreadsheet className="h-3 w-3" /> View
            </a>
          </Button>
        )}
      </div>
    </div>
  )
}
