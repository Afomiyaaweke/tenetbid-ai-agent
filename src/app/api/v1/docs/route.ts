import { NextResponse } from 'next/server'

export async function GET() {
  return NextResponse.json({
    name: 'TenderMind AI API',
    version: '1.0.0',
    baseUrl: '/api/v1',
    authentication: {
      type: 'API Key',
      header: 'X-API-Key',
      queryParam: 'api_key',
      demoKey: 'tm_demo_key_2025',
      note: 'Pass your API key via the X-API-Key header or ?api_key= query parameter',
    },
    endpoints: [
      {
        method: 'GET',
        path: '/sessions',
        description: 'List all sessions',
        params: { limit: 'number (default 50)' },
      },
      {
        method: 'POST',
        path: '/sessions',
        description: 'Create a new session',
        body: { title: 'string (optional)' },
      },
      {
        method: 'GET',
        path: '/sessions/{id}',
        description: 'Get session details with documents, analyses, artifacts',
      },
      {
        method: 'DELETE',
        path: '/sessions/{id}',
        description: 'Delete a session',
      },
      {
        method: 'GET',
        path: '/sessions/{id}/documents',
        description: 'List documents in a session',
      },
      {
        method: 'POST',
        path: '/sessions/{id}/documents',
        description: 'Upload documents (multipart/form-data)',
        body: 'files: File[], category: "tender"|"submission"|"reference"|"support"',
      },
      {
        method: 'POST',
        path: '/sessions/{id}/analyze',
        description: 'Run AI tender analysis on uploaded documents',
        body: { categories: 'string[] (optional, default ["tender","submission","reference"])' },
        returns: 'Analysis result with bidders, key terms, confidence, Excel artifact',
      },
      {
        method: 'POST',
        path: '/sessions/{id}/prepare',
        description: 'Prepare a requirements compliance document (DOCX)',
        body: {
          applicantName: 'string (required)',
          applicantAddress: 'string (optional)',
          applicantContact: 'string (optional)',
          extraInstructions: 'string (optional)',
        },
        returns: 'Requirements compliance matrix with status and DOCX artifact',
      },
      {
        method: 'GET',
        path: '/sessions/{id}/artifacts',
        description: 'List generated artifacts (Excel, DOCX)',
      },
    ],
    exampleUsage: {
      curl: `curl -H "X-API-Key: tm_demo_key_2025" \\\n  https://your-app.com/api/v1/sessions`,
      javascript: `const res = await fetch('/api/v1/sessions', {\n  headers: { 'X-API-Key': 'tm_demo_key_2025' }\n})\nconst data = await res.json()`,
      python: `import requests\nres = requests.get(\n  'https://your-app.com/api/v1/sessions',\n  headers={'X-API-Key': 'tm_demo_key_2025'}\n)`,
    },
    sdk: {
      typeScript: 'See /tendermind-sdk.ts — drop-in client for Node.js/Bun projects',
      install: 'Copy the SDK file into your project, then import { TenderMindClient } from "./tendermind-sdk"',
    },
  })
}
