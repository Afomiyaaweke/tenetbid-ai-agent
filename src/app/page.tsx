'use client'

import { useEffect, useState } from 'react'
import { useAuthStore } from '@/lib/auth-store'
import { AuthModal } from '@/components/auth-modal'
import { PricingModal } from '@/components/pricing-modal'
import { SubscriptionGate } from '@/components/subscription-gate'
import { SessionSidebar } from '@/components/session-sidebar'
import { ChatPanel } from '@/components/chat-panel'
import { AnalysisPanel } from '@/components/analysis-panel'
import { DocumentViewer } from '@/components/document-viewer'
import { useAppStore } from '@/lib/store'

export default function Home() {
  const { user, signIn } = useAuthStore()
  const [showGate, setShowGate] = useState(false)

  const sidebarOpen = useAppStore((s) => s.sidebarOpen)
  const rightPanelOpen = useAppStore((s) => s.rightPanelOpen)
  const docViewer = useAppStore((s) => s.docViewer)
  const closeDocViewer = useAppStore((s) => s.closeDocViewer)
  const openDocViewer = useAppStore((s) => s.openDocViewer)
  const currentSession = useAppStore((s) => s.currentSession)

  // Auto-sign-in as demo user if no user (landing page removed — go straight to app)
  useEffect(() => {
    if (!user) {
      // Try loading saved user first
      const raw = typeof window !== 'undefined' ? localStorage.getItem('tendermind_auth') : null
      if (raw) {
        try {
          const saved = JSON.parse(raw)
          useAuthStore.setState({ user: saved, view: 'app' })
          return
        } catch {}
      }
      // No saved user — auto-create a demo account to skip landing page
      signIn('demo@tendermind.ai', 'Demo User')
    }
  }, [user, signIn])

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

  // Show app directly (landing page removed)
  return (
    <>
      <div className="h-screen w-screen flex overflow-hidden bg-background text-foreground">
        {sidebarOpen && <SessionSidebar />}
        <ChatPanel onLimitReached={() => setShowGate(true)} />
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
      <PricingModal />
      <AuthModal />
      {showGate && <SubscriptionGate onClose={() => setShowGate(false)} />}
    </>
  )
}
