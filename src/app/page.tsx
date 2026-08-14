'use client'

import { SessionSidebar } from '@/components/session-sidebar'
import { ChatPanel } from '@/components/chat-panel'
import { AnalysisPanel } from '@/components/analysis-panel'
import { useAppStore } from '@/lib/store'

export default function Home() {
  const sidebarOpen = useAppStore((s) => s.sidebarOpen)
  const rightPanelOpen = useAppStore((s) => s.rightPanelOpen)

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-background text-foreground">
      {sidebarOpen && <SessionSidebar />}
      <ChatPanel />
      {rightPanelOpen && <AnalysisPanel />}
    </div>
  )
}
