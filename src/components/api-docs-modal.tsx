'use client'

import { useState } from 'react'
import { Code2, X, Copy, Check, Terminal, FileCode, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

const API_KEY = 'tm_demo_key_2025'

const examples = {
  curl: `# List sessions
curl -H "X-API-Key: ${API_KEY}" \\
  https://your-app.com/api/v1/sessions

# Create a session
curl -X POST -H "X-API-Key: ${API_KEY}" \\
  -H "Content-Type: application/json" \\
  -d '{"title":"Bridge Tender"}' \\
  https://your-app.com/api/v1/sessions

# Upload a document
curl -X POST -H "X-API-Key: ${API_KEY}" \\
  -F "files=@tender.pdf" \\
  -F "category=tender" \\
  https://your-app.com/api/v1/sessions/SESSION_ID/documents

# Run analysis
curl -X POST -H "X-API-Key: ${API_KEY}" \\
  -H "Content-Type: application/json" \\
  -d '{}' \\
  https://your-app.com/api/v1/sessions/SESSION_ID/analyze

# Prepare requirements compliance doc
curl -X POST -H "X-API-Key: ${API_KEY}" \\
  -H "Content-Type: application/json" \\
  -d '{"applicantName":"Acme Ltd"}' \\
  https://your-app.com/api/v1/sessions/SESSION_ID/prepare`,

  javascript: `import { TenderMindClient } from './tendermind-sdk'

const client = new TenderMindClient({
  apiKey: '${API_KEY}',
  baseUrl: 'https://your-app.com/api/v1',
})

// 1. Create session
const session = await client.createSession('Bridge Tender')

// 2. Upload tender document
await client.uploadDocument(session.id, file, 'tender')

// 3. Run analysis
const analysis = await client.analyze(session.id)
console.log(\`Found \${analysis.submissions} bidders\`)
console.log(\`Confidence: \${Math.round(analysis.averageConfidence * 100)}%\`)

// 4. Prepare requirements compliance doc
const doc = await client.prepareRequirementsDoc(session.id, {
  applicantName: 'Acme Construction Ltd',
})
console.log(\`\${doc.summary.compliant}/\${doc.summary.total} compliant\`)`,

  python: `import requests

API_KEY = '${API_KEY}'
BASE = 'https://your-app.com/api/v1'
HEADERS = {'X-API-Key': API_KEY}

# Create session
res = requests.post(f'{BASE}/sessions', json={'title': 'Bridge Tender'}, headers=HEADERS)
session = res.json()['session']

# Upload document
with open('tender.pdf', 'rb') as f:
    requests.post(
        f'{BASE}/sessions/{session["id"]}/documents',
        files={'files': f},
        data={'category': 'tender'},
        headers=HEADERS,
    )

# Run analysis
res = requests.post(f'{BASE}/sessions/{session["id"]}/analyze', json={}, headers=HEADERS)
analysis = res.json()
print(f"Found {analysis['submissions']} bidders")
print(f"Confidence: {analysis['averageConfidence']}")

# Prepare requirements doc
res = requests.post(
    f'{BASE}/sessions/{session["id"]}/prepare',
    json={'applicantName': 'Acme Ltd'},
    headers={**HEADERS, 'Content-Type': 'application/json'},
)
doc = res.json()
print(f"{doc['summary']['compliant']}/{doc['summary']['total']} compliant")`,
}

export function ApiDocsModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<'curl' | 'javascript' | 'python'>('javascript')
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(examples[tab])
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
    toast.success('Copied to clipboard')
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="bg-card border border-border rounded-2xl shadow-2xl max-w-3xl w-full max-h-[85vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-gradient-to-br from-violet-500 to-teal-600 p-1.5">
              <Code2 className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">API Integration Guide</h2>
              <p className="text-[10px] text-muted-foreground">Integrate TenderMind into your apps</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* API Key */}
          <div className="rounded-lg border border-violet-200 dark:border-violet-800/40 bg-violet-50/50 dark:bg-violet-950/20 p-3">
            <div className="flex items-center gap-2 mb-1">
              <Zap className="h-4 w-4 text-violet-600" />
              <p className="text-xs font-semibold text-foreground">Your API Key</p>
              <Badge variant="outline" className="text-[9px] ml-auto">Demo</Badge>
            </div>
            <code className="text-xs font-mono text-violet-700 dark:text-violet-300 select-all">{API_KEY}</code>
            <p className="text-[10px] text-muted-foreground mt-1">
              Pass via <code className="text-foreground">X-API-Key</code> header or <code className="text-foreground">?api_key=</code> query param.
            </p>
          </div>

          {/* Endpoints */}
          <div>
            <h3 className="text-xs font-semibold text-foreground mb-2 flex items-center gap-1.5">
              <Terminal className="h-3.5 w-3.5" /> Endpoints
            </h3>
            <div className="space-y-1">
              {[
                { method: 'GET', path: '/sessions', desc: 'List sessions' },
                { method: 'POST', path: '/sessions', desc: 'Create session' },
                { method: 'GET', path: '/sessions/:id', desc: 'Get session' },
                { method: 'POST', path: '/sessions/:id/documents', desc: 'Upload documents' },
                { method: 'POST', path: '/sessions/:id/analyze', desc: 'Run AI analysis' },
                { method: 'POST', path: '/sessions/:id/prepare', desc: 'Prepare compliance doc' },
                { method: 'GET', path: '/sessions/:id/artifacts', desc: 'List artifacts' },
              ].map((e, i) => (
                <div key={i} className="flex items-center gap-2 text-xs p-1.5 rounded hover:bg-muted/40">
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-[9px] font-mono w-12 justify-center',
                      e.method === 'GET' && 'border-blue-400 text-blue-600 dark:text-blue-400',
                      e.method === 'POST' && 'border-emerald-400 text-emerald-600 dark:text-emerald-400'
                    )}
                  >
                    {e.method}
                  </Badge>
                  <code className="text-foreground font-mono">{e.path}</code>
                  <span className="text-muted-foreground ml-auto">{e.desc}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Code examples */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <FileCode className="h-3.5 w-3.5" /> Code Examples
              </h3>
              <Button size="sm" variant="ghost" className="h-6 text-[10px] gap-1" onClick={handleCopy}>
                {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                {copied ? 'Copied!' : 'Copy'}
              </Button>
            </div>
            <div className="flex gap-1 mb-2">
              {(['javascript', 'python', 'curl'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={cn(
                    'text-[10px] px-2 py-1 rounded-md border transition-colors',
                    tab === t
                      ? 'border-primary bg-primary/10 text-foreground font-medium'
                      : 'border-border text-muted-foreground hover:bg-muted/40'
                  )}
                >
                  {t === 'javascript' ? 'JavaScript/TS' : t === 'curl' ? 'cURL' : 'Python'}
                </button>
              ))}
            </div>
            <pre className="text-[10px] font-mono bg-[#0a0c14] text-white/90 p-3 rounded-lg overflow-x-auto leading-relaxed">
              <code>{examples[tab]}</code>
            </pre>
          </div>

          {/* SDK */}
          <div className="rounded-lg border border-teal-200 dark:border-teal-800/40 bg-teal-50/50 dark:bg-teal-950/20 p-3">
            <h3 className="text-xs font-semibold text-foreground mb-1 flex items-center gap-1.5">
              <FileCode className="h-3.5 w-3.5 text-teal-600" /> TypeScript SDK
            </h3>
            <p className="text-[10px] text-muted-foreground mb-2">
              Drop-in client for Node.js/Bun. Download the SDK file:
            </p>
            <a
              href="/tendermind-sdk.ts"
              download
              className="inline-flex items-center gap-1 text-[10px] text-teal-600 hover:text-teal-700 font-medium"
            >
              <Download className="h-3 w-3" /> tendermind-sdk.ts
            </a>
          </div>

          {/* API docs link */}
          <div className="text-center">
            <a
              href="/api/v1/docs"
              target="_blank"
              className="inline-flex items-center gap-1 text-xs text-violet-600 hover:text-violet-700 font-medium"
            >
              <Terminal className="h-3.5 w-3.5" /> View full API documentation (JSON)
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}

function Download({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
    </svg>
  )
}
