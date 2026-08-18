# TenetBid AI Agent

AI-powered tender analysis platform that reviews/analyzes tender results, extracts bidder submissions to Excel with page citations, prepares requirement-based compliance documents, and provides a public REST API + SDK for external integration.

## Features

- **Claude-style agent** with visible reasoning, planning, and tool calls
- **Multi-pass schema-driven extraction** with confidence scoring and gap detection
- **Requirements compliance document** preparation (DOCX)
- **Application document** generation from tender + supporting docs
- **Bidder comparison charts** (prices, scores, confidence)
- **Document viewer** with in-document search
- **Tender comparison** across multiple analyses
- **Public REST API** with API key authentication
- **TypeScript SDK** for drop-in external integration
- **Dark mode** with system preference
- **Subscription system** (Free/Pro/Enterprise)
- **Drag-and-drop** document upload
- **Keyboard shortcuts**

## Quick Start

```bash
# 1. Install dependencies
bun install

# 2. Set up environment
echo 'DATABASE_URL="file:./db/custom.db"' > .env

# 3. Push database schema
bun run db:push

# 4. Start dev server
bun run dev

# 5. Open http://localhost:3000
```

## Tech Stack

- **Framework**: Next.js 16 (App Router) + TypeScript
- **Styling**: Tailwind CSS 4 + shadcn/ui
- **Database**: Prisma ORM (SQLite)
- **AI**: z-ai-web-dev-sdk (GLM-4-Plus)
- **Documents**: pdf-parse, mammoth, xlsx, docx
- **Charts**: Recharts
- **State**: Zustand

## API Integration

### REST API (with API key)
```bash
# Demo API key
API_KEY="tb_demo_key_2025"

# Create session
curl -X POST -H "X-API-Key: tb_demo_key_2025" \
  -H "Content-Type: application/json" \
  -d '{"title":"Bridge Tender"}' \
  http://localhost:3000/api/v1/sessions

# Upload document
curl -X POST -H "X-API-Key: tb_demo_key_2025" \
  -F "files=@tender.pdf" \
  -F "category=tender" \
  http://localhost:3000/api/v1/sessions/SESSION_ID/documents

# Run analysis
curl -X POST -H "X-API-Key: tb_demo_key_2025" \
  -H "Content-Type: application/json" \
  -d '{}' \
  http://localhost:3000/api/v1/sessions/SESSION_ID/analyze

# Prepare compliance doc
curl -X POST -H "X-API-Key: tb_demo_key_2025" \
  -H "Content-Type: application/json" \
  -d '{"applicantName":"Acme Ltd"}' \
  http://localhost:3000/api/v1/sessions/SESSION_ID/prepare
```

### TypeScript SDK
```typescript
import { TenetBidClient } from './tenetbid-sdk'

const client = new TenetBidClient({
  apiKey: 'tb_demo_key_2025',
  baseUrl: 'http://localhost:3000/api/v1',
})

// Create session
const session = await client.createSession('Bridge Tender')

// Upload tender document
await client.uploadDocument(session.id, file, 'tender')

// Run analysis
const analysis = await client.analyze(session.id)
console.log(`Found ${analysis.submissions} bidders`)

// Prepare requirements compliance doc
const doc = await client.prepareRequirementsDoc(session.id, {
  applicantName: 'Acme Construction Ltd',
})
```

## Project Structure

```
src/
├── lib/
│   ├── ai.ts              # LLM streaming + chat
│   ├── agent-loop.ts       # Claude-style ReAct agent
│   ├── extraction.ts       # Multi-pass extraction + confidence
│   ├── excel.ts            # Excel generation
│   ├── docgen.ts           # DOCX generation
│   ├── document.ts         # PDF/DOCX/TXT parser
│   ├── agent.ts            # Tender analysis + app doc gen
│   ├── store.ts            # Zustand state
│   ├── auth-store.ts       # Subscription/auth state
│   └── api-auth.ts         # API key authentication
├── app/
│   ├── api/
│   │   ├── sessions/       # Internal API
│   │   ├── stats/          # Dashboard stats
│   │   └── v1/             # Public REST API
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── chat-panel.tsx
│   ├── session-sidebar.tsx
│   ├── analysis-panel.tsx
│   ├── agent-message-renderer.tsx
│   ├── bidder-chart.tsx
│   ├── document-viewer.tsx
│   ├── drop-zone.tsx
│   └── ... (20+ components)
└── hooks/
    └── use-keyboard-shortcuts.ts

public/
└── tenetbid-sdk.ts        # TypeScript SDK for external integration
```

## License

MIT
