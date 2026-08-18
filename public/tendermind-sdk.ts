/**
 * TenderMind AI SDK — TypeScript Client
 *
 * Drop this file into your project to integrate TenderMind AI
 * tender analysis and document preparation into any Node.js/Bun app.
 *
 * Installation:
 *   1. Copy this file to your project (e.g., lib/tendermind-sdk.ts)
 *   2. Set your API key:
 *        TENDERMIND_API_KEY=tm_demo_key_2025
 *   3. Import and use:
 *        import { TenderMindClient } from './lib/tendermind-sdk'
 *
 * Example:
 *   const client = new TenderMindClient({ apiKey: 'tm_demo_key_2025' })
 *   const session = await client.createSession('Bridge Construction Tender')
 *   await client.uploadDocument(session.id, file, 'tender')
 *   const analysis = await client.analyze(session.id)
 *   console.log(`Found ${analysis.submissions} bidders, confidence: ${analysis.averageConfidence}`)
 *   const doc = await client.prepareRequirementsDoc(session.id, { applicantName: 'Acme Ltd' })
 *   console.log(`Compliance doc: ${doc.summary.compliant}/${doc.summary.total} compliant`)
 */

export interface TenderMindConfig {
  apiKey: string
  baseUrl?: string
}

export interface Session {
  id: string
  title: string
  summary: string | null
  createdAt: string
  updatedAt: string
  _count: { messages: number; documents: number; artifacts: number }
}

export interface Document {
  id: string
  filename: string
  filetype: string
  pageCount: number
  category: string
  status: string
}

export interface AnalysisResult {
  analysisId: string
  title: string
  submissions: number
  keyTerms: number
  averageConfidence: number
  extractionMeta: {
    method: string
    passesCompleted: number
    documentsAnalyzed: number
    totalEntitiesFound: number
    averageConfidence: number
    gapsDetected: string[]
    crossReferencesResolved: number
    extractionTimeMs: number
  }
  excelArtifact: {
    id: string
    filename: string
    downloadUrl: string
  }
  analysis: any
}

export interface PrepareResult {
  artifact: {
    id: string
    type: string
    title: string
    filename: string
  }
  requirements: Array<{
    id: string
    category: string
    requirement: string
    detail: string
    sourcePage: string
    ourResponse: string
    complianceStatus: 'compliant' | 'partial' | 'non-compliant' | 'not-applicable'
    evidence: string[]
  }>
  summary: {
    total: number
    compliant: number
    partial: number
    nonCompliant: number
  }
  downloadUrl: string
}

export interface Artifact {
  id: string
  type: string
  title: string
  filename: string
  downloadUrl: string
  createdAt: string
}

export class TenderMindClient {
  private apiKey: string
  private baseUrl: string

  constructor(config: TenderMindConfig) {
    this.apiKey = config.apiKey
    this.baseUrl = (config.baseUrl || '/api/v1').replace(/\/$/, '')
  }

  private async request<T = any>(path: string, options: RequestInit = {}): Promise<T> {
    const url = `${this.baseUrl}${path}`
    const headers: Record<string, string> = {
      'X-API-Key': this.apiKey,
      ...((options.headers as Record<string, string>) || {}),
    }
    const res = await fetch(url, { ...options, headers })
    if (!res.ok) {
      const error = await res.json().catch(() => ({ error: res.statusText }))
      throw new Error(`TenderMind API error (${res.status}): ${error.error || error.message || res.statusText}`)
    }
    return res.json()
  }

  /**
   * List all sessions.
   */
  async listSessions(limit = 50): Promise<Session[]> {
    const data = await this.request<{ sessions: Session[] }>(`/sessions?limit=${limit}`)
    return data.sessions
  }

  /**
   * Create a new session.
   */
  async createSession(title?: string): Promise<Session> {
    const data = await this.request<{ session: Session }>('/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: title || 'API Tender Review' }),
    })
    return data.session
  }

  /**
   * Get session details.
   */
  async getSession(id: string): Promise<any> {
    return this.request(`/sessions/${id}`)
  }

  /**
   * Delete a session.
   */
  async deleteSession(id: string): Promise<void> {
    await this.request(`/sessions/${id}`, { method: 'DELETE' })
  }

  /**
   * List documents in a session.
   */
  async listDocuments(sessionId: string): Promise<Document[]> {
    const data = await this.request<{ documents: Document[] }>(`/sessions/${sessionId}/documents`)
    return data.documents
  }

  /**
   * Upload a document to a session.
   * @param file — File (browser) or Buffer with filename (Node)
   * @param category — tender | submission | reference | support
   */
  async uploadDocument(
    sessionId: string,
    file: File | { buffer: Buffer; filename: string; contentType: string },
    category: 'tender' | 'submission' | 'reference' | 'support' = 'reference'
  ): Promise<Document> {
    const formData = new FormData()
    formData.append('category', category)

    if (file instanceof File) {
      formData.append('files', file)
    } else {
      const blob = new Blob([file.buffer], { type: file.contentType })
      formData.append('files', blob, file.filename)
    }

    const data = await this.request<{ documents: Document[] }>(`/sessions/${sessionId}/documents`, {
      method: 'POST',
      body: formData,
    })
    return data.documents[0]
  }

  /**
   * Run AI tender analysis on the session's documents.
   * Extracts bidders, metadata, key terms with confidence scoring.
   */
  async analyze(sessionId: string, categories?: string[]): Promise<AnalysisResult> {
    return this.request<AnalysisResult>(`/sessions/${sessionId}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categories }),
    })
  }

  /**
   * Prepare a requirements compliance document.
   * Extracts every tender requirement and generates a compliance matrix
   * with your responses, evidence, and gaps. Returns a DOCX artifact.
   */
  async prepareRequirementsDoc(
    sessionId: string,
    options: {
      applicantName: string
      applicantAddress?: string
      applicantContact?: string
      extraInstructions?: string
    }
  ): Promise<PrepareResult> {
    return this.request<PrepareResult>(`/sessions/${sessionId}/prepare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options),
    })
  }

  /**
   * List all generated artifacts (Excel, DOCX) in a session.
   */
  async listArtifacts(sessionId: string): Promise<Artifact[]> {
    const data = await this.request<{ artifacts: Artifact[] }>(`/sessions/${sessionId}/artifacts`)
    return data.artifacts
  }

  /**
   * Download an artifact file.
   */
  async downloadArtifact(sessionId: string, filename: string): Promise<ArrayBuffer> {
    const url = `/generated/${sessionId}/${encodeURIComponent(filename)}`
    const res = await fetch(`${this.baseUrl.replace('/api/v1', '')}${url}`, {
      headers: { 'X-API-Key': this.apiKey },
    })
    if (!res.ok) throw new Error(`Download failed: ${res.status}`)
    return res.arrayBuffer()
  }
}

/**
 * Convenience: create a client from environment variable.
 *
 *   const client = TenderMindClient.fromEnv()
 */
export function fromEnv(): TenderMindClient {
  const apiKey = process.env.TENDERMIND_API_KEY
  if (!apiKey) throw new Error('TENDERMIND_API_KEY environment variable is not set')
  const baseUrl = process.env.TENDERMIND_BASE_URL || ''
  return new TenderMindClient({ apiKey, baseUrl: baseUrl ? `${baseUrl}/api/v1` : undefined })
}

// ============ Usage Example ============
/*
import { TenderMindClient } from './tendermind-sdk'
import fs from 'fs'

async function main() {
  const client = new TenderMindClient({
    apiKey: 'tm_demo_key_2025',
    baseUrl: 'https://your-app.com/api/v1',
  })

  // 1. Create a session
  const session = await client.createSession('Bridge Construction Tender')
  console.log('Session:', session.id)

  // 2. Upload the tender document
  const buffer = fs.readFileSync('tender-result.pdf')
  await client.uploadDocument(session.id, {
    buffer,
    filename: 'tender-result.pdf',
    contentType: 'application/pdf',
  }, 'tender')

  // 3. Upload company support docs
  const companyProfile = fs.readFileSync('company-profile.pdf')
  await client.uploadDocument(session.id, {
    buffer: companyProfile,
    filename: 'company-profile.pdf',
    contentType: 'application/pdf',
  }, 'support')

  // 4. Run analysis
  const analysis = await client.analyze(session.id)
  console.log(`Found ${analysis.submissions} bidders`)
  console.log(`Confidence: ${Math.round(analysis.averageConfidence * 100)}%`)
  console.log(`Excel: ${analysis.excelArtifact.downloadUrl}`)

  // 5. Prepare requirements compliance doc
  const doc = await client.prepareRequirementsDoc(session.id, {
    applicantName: 'Acme Construction Ltd',
    extraInstructions: 'Emphasize our 15 years of bridge building experience',
  })
  console.log(`Requirements: ${doc.summary.compliant}/${doc.summary.total} compliant`)
  console.log(`DOCX: ${doc.downloadUrl}`)
}

main()
*/
