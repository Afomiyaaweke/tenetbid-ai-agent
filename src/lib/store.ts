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

// Structured agent events (mirrors agent-loop.ts AgentEvent)
export type AgentEventType =
  | { type: 'intent'; intent: string; confidence: number; reasoning: string }
  | { type: 'thinking_start' }
  | { type: 'thinking_delta'; content: string }
  | { type: 'thinking_end' }
  | { type: 'plan'; steps: { id: string; description: string; tool?: string }[] }
  | { type: 'tool_call_start'; callId: string; tool: string; args: Record<string, any> }
  | { type: 'tool_progress'; callId: string; message: string }
  | { type: 'tool_result'; callId: string; tool: string; summary: string; data?: any; artifact?: { type: string; filename: string; url: string } }
  | { type: 'tool_call_end'; callId: string; status: 'success' | 'error'; error?: string }
  | { type: 'answer_start' }
  | { type: 'answer_delta'; content: string }
  | { type: 'answer_end' }
  | { type: 'citations'; citations: { docId: string; filename: string; page: string }[] }
  | { type: 'confidence'; value: number; note?: string }
  | { type: 'error'; message: string }
  | { type: 'done'; intent: string }

export interface ToolCall {
  callId: string
  tool: string
  args: Record<string, any>
  progress: string[]
  status: 'running' | 'success' | 'error'
  result?: { summary: string; data?: any; artifact?: { type: string; filename: string; url: string } }
  error?: string
}

export interface StreamingMessage {
  intent?: string
  intentConfidence?: number
  intentReasoning?: string
  thinking: string
  isThinking: boolean
  plan?: { id: string; description: string; tool?: string }[]
  toolCalls: ToolCall[]
  answer: string
  isAnswering: boolean
  citations: { docId: string; filename: string; page: string }[]
  confidence?: number
  confidenceNote?: string
  error?: string
  done: boolean
}

export interface MessageItem {
  id: string
  sessionId: string
  role: string
  content: string
  thinking: string
  events: string
  citations: string
  intent: string
  confidence: string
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

interface DocViewerState {
  open: boolean
  docId: string | null
  docFilename: string | null
  initialPage?: number
}

interface AppState {
  sessions: SessionSummary[]
  currentSession: FullSession | null
  isStreaming: boolean
  streamingMessage: StreamingMessage
  rightPanelTab: 'documents' | 'analysis' | 'artifacts'
  sidebarOpen: boolean
  rightPanelOpen: boolean
  docViewer: DocViewerState

  setSessions: (s: SessionSummary[]) => void
  setCurrentSession: (s: FullSession | null) => void
  setIsStreaming: (b: boolean) => void
  resetStreamingMessage: () => void
  applyEvent: (e: AgentEventType) => void
  setRightPanelTab: (t: 'documents' | 'analysis' | 'artifacts') => void
  setSidebarOpen: (b: boolean) => void
  setRightPanelOpen: (b: boolean) => void
  openDocViewer: (docId: string, docFilename: string, page?: number) => void
  closeDocViewer: () => void
}

function emptyStreamingMessage(): StreamingMessage {
  return {
    thinking: '',
    isThinking: false,
    toolCalls: [],
    answer: '',
    isAnswering: false,
    citations: [],
    done: false,
  }
}

export const useAppStore = create<AppState>((set) => ({
  sessions: [],
  currentSession: null,
  isStreaming: false,
  streamingMessage: emptyStreamingMessage(),
  rightPanelTab: 'documents',
  sidebarOpen: true,
  rightPanelOpen: true,
  docViewer: { open: false, docId: null, docFilename: null },

  setSessions: (sessions) => set({ sessions }),
  setCurrentSession: (currentSession) => set({ currentSession }),
  setIsStreaming: (isStreaming) => set({ isStreaming }),
  resetStreamingMessage: () => set({ streamingMessage: emptyStreamingMessage() }),
  applyEvent: (e) =>
    set((state) => {
      const msg = { ...state.streamingMessage }
      msg.toolCalls = [...msg.toolCalls]

      switch (e.type) {
        case 'intent':
          msg.intent = e.intent
          msg.intentConfidence = e.confidence
          msg.intentReasoning = e.reasoning
          break
        case 'thinking_start':
          msg.isThinking = true
          msg.thinking = ''
          break
        case 'thinking_delta':
          msg.isThinking = true
          msg.thinking += e.content
          break
        case 'thinking_end':
          msg.isThinking = false
          break
        case 'plan':
          msg.plan = e.steps
          break
        case 'tool_call_start':
          msg.toolCalls.push({
            callId: e.callId,
            tool: e.tool,
            args: e.args,
            progress: [],
            status: 'running',
          })
          break
        case 'tool_progress':
          {
            const tc = msg.toolCalls.find((t) => t.callId === e.callId)
            if (tc) tc.progress = [...tc.progress, e.message]
          }
          break
        case 'tool_result':
          {
            const tc = msg.toolCalls.find((t) => t.callId === e.callId)
            if (tc) tc.result = { summary: e.summary, data: e.data, artifact: e.artifact }
          }
          break
        case 'tool_call_end':
          {
            const tc = msg.toolCalls.find((t) => t.callId === e.callId)
            if (tc) tc.status = e.status === 'success' ? 'success' : 'error'
            if (tc && e.error) tc.error = e.error
          }
          break
        case 'answer_start':
          msg.isAnswering = true
          msg.answer = ''
          break
        case 'answer_delta':
          msg.isAnswering = true
          msg.answer += e.content
          break
        case 'answer_end':
          msg.isAnswering = false
          break
        case 'citations':
          msg.citations = [...msg.citations, ...e.citations]
          break
        case 'confidence':
          msg.confidence = e.value
          msg.confidenceNote = e.note
          break
        case 'error':
          msg.error = e.message
          break
        case 'done':
          msg.done = true
          break
      }
      return { streamingMessage: msg }
    }),
  setRightPanelTab: (rightPanelTab) => set({ rightPanelTab }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  setRightPanelOpen: (rightPanelOpen) => set({ rightPanelOpen }),
  openDocViewer: (docId, docFilename, page) =>
    set({ docViewer: { open: true, docId, docFilename, initialPage: page } }),
  closeDocViewer: () =>
    set({ docViewer: { open: false, docId: null, docFilename: null } }),
}))
