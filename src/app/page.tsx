'use client'

import { useEffect } from 'react'
import { SessionSidebar } from '@/components/session-sidebar'
import { ChatPanel } from '@/components/chat-panel'
import { AnalysisPanel } from '@/components/analysis-panel'
import { DocumentViewer } from '@/components/document-viewer'
import { useAppStore } from '@/lib/store'

export default function Home() {
  const sidebarOpen = useAppStore((s) => s.sidebarOpen)
  const rightPanelOpen = useAppStore((s) => s.rightPanelOpen)
  const docViewer = useAppStore((s) => s.docViewer)
  const closeDocViewer = useAppStore((s) => s.closeDocViewer)
  const openDocViewer = useAppStore((s) => s.openDocViewer)
  const currentSession = useAppStore((s) => s.currentSession)

  // Listen for custom events from citation badges
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (detail?.docId && detail?.filename) {
        openDocViewer(detail.docId, detail.filename, detail.page)
      }
    }
    window.addEventListener('open-doc-viewer', handler)
    return () => window.removeEventListener('open-doc-viewer', handler)
  }, [openDocViewer])

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-background text-foreground">
      {sidebarOpen && <SessionSidebar />}
      <ChatPanel />
      {rightPanelOpen && <AnalysisPanel />}
      {docViewer.open && docViewer.docId && docViewer.docFilename && currentSession && (
        <DocumentViewer
          sessionId={currentSession.id}
          docId={docViewer.docId}
          docFilename={docViewer.docFilename}
          initialPage={docViewer.initialPage}
          onClose={closeDocViewer}
        />
      )}
    </div>
  )
}
