'use client'

import { create } from 'zustand'

export interface SessionSummary {
  id: string
  title: string
  summary: string | null
  createdAt: string
  updatedAt: string
  _count: { messages: number; documents: number; artifacts: number }
}

export interface PageText {
  page: number
  text: string
}

export interface DocumentItem {
  id: string
  sessionId: string
  filename: string
  filetype: string
  fileSize: number
  pageCount: number
  summary: string | null
  category: string
  status: string
  createdAt: string
}

export interface MessageItem {
  id: string
  sessionId: string
  role: string
  content: string
  citations: string
  toolEvents: string
  createdAt: string
}

export interface AnalysisItem {
  id: string
  sessionId: string
  type: string
  title: string
  content: string
  createdAt: string
}

export interface ArtifactItem {
  id: string
  sessionId: string
  type: string
  title: string
  filename: string
  filepath: string
  meta: string
  createdAt: string
}

export interface FullSession {
  id: string
  title: string
  summary: string | null
  createdAt: string
  updatedAt: string
  messages: MessageItem[]
  documents: DocumentItem[]
  analyses: AnalysisItem[]
  artifacts: ArtifactItem[]
}

interface AppState {
  sessions: SessionSummary[]
  currentSession: FullSession | null
  isStreaming: boolean
  streamingContent: string
  rightPanelTab: 'documents' | 'analysis' | 'artifacts'
  sidebarOpen: boolean
  rightPanelOpen: boolean

  setSessions: (s: SessionSummary[]) => void
  setCurrentSession: (s: FullSession | null) => void
  setIsStreaming: (b: boolean) => void
  setStreamingContent: (c: string) => void
  appendStreamingContent: (c: string) => void
  setRightPanelTab: (t: 'documents' | 'analysis' | 'artifacts') => void
  setSidebarOpen: (b: boolean) => void
  setRightPanelOpen: (b: boolean) => void
}

export const useAppStore = create<AppState>((set) => ({
  sessions: [],
  currentSession: null,
  isStreaming: false,
  streamingContent: '',
  rightPanelTab: 'documents',
  sidebarOpen: true,
  rightPanelOpen: true,

  setSessions: (sessions) => set({ sessions }),
  setCurrentSession: (currentSession) => set({ currentSession }),
  setIsStreaming: (isStreaming) => set({ isStreaming }),
  setStreamingContent: (streamingContent) => set({ streamingContent }),
  appendStreamingContent: (c) =>
    set((state) => ({ streamingContent: state.streamingContent + c })),
  setRightPanelTab: (rightPanelTab) => set({ rightPanelTab }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  setRightPanelOpen: (rightPanelOpen) => set({ rightPanelOpen }),
}))
