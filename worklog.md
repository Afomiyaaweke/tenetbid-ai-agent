# TenderMind AI — Worklog

## Project Overview
An AI agent platform that reviews, analyzes tender results, extracts submissions to Excel with page citations, and generates application documents from supporting user docs — Kimi-style chat interface.

## Tech Stack
- **Framework**: Next.js 16 (App Router) + TypeScript 5 + Turbopack
- **Styling**: Tailwind CSS 4 + shadcn/ui (New York) + Lucide icons
- **Database**: Prisma ORM (SQLite)
- **AI**: z-ai-web-dev-sdk (GLM-4-Plus LLM, streaming)
- **Document Processing**: pdf-parse (PDF), mammoth (DOCX), xlsx (Excel), docx (DOCX generation)
- **State**: Zustand (client state)

---
Task ID: 1-7
Agent: Main (Z.ai Code)
Task: Build the complete TenderMind AI agent platform from scratch

Work Log:
- Installed packages: pdf-parse, mammoth, xlsx, docx, remark-gfm, react-markdown
- Designed Prisma schema: Session, Message, Document, Analysis, Artifact models with cascade deletes
- Pushed schema to SQLite database (db/custom.db)
- Built backend libraries:
  - `src/lib/ai.ts` — LLM wrapper with streaming SSE parser (z-ai SDK returns raw ReadableStream of SSE bytes, not async iterable; custom parser handles this), non-streaming chat, vision chat, JSON extraction, system prompt for tender agent
  - `src/lib/document.ts` — Multi-format parser (PDF via pdf-parse with \f page splits, DOCX via mammoth with chunked pseudo-pages, TXT, XLSX sheet extraction), document context builder with page markers [filename p.X], LLM summarization
  - `src/lib/excel.ts` — Multi-sheet Excel generator with styled headers, auto-filters, frozen header row, column widths; tender analysis → sheets (Submissions, Tender Info, Key Terms, Summary)
  - `src/lib/docgen.ts` — Professional DOCX generator with cover page (teal branding), header/footer with page numbers, headings, bullets, styled tables with teal headers, multi-section layout
  - `src/lib/agent.ts` — High-level orchestration: analyzeTender (extracts bidders/scores/prices with page citations via LLM thinking mode), exportTenderAnalysisToExcel, generateApplicationDocument (9 required sections: Introduction, Company Profile, Requirements, Technical Proposal, Plan, Compliance, Past Experience, Financial, Declaration), answerWithCitations
- Built API routes:
  - `POST/GET /api/sessions` — list/create sessions (POST returns _count for sidebar)
  - `GET/PATCH/DELETE /api/sessions/[id]` — full session with messages/docs/analyses/artifacts
  - `POST/DELETE /api/sessions/[id]/documents` — multipart upload + parse + summarize + index
  - `POST /api/sessions/[id]/messages` — SSE streaming chat with document context
  - `POST /api/sessions/[id]/analyze` — run tender analysis, generate Excel artifact
  - `POST /api/sessions/[id]/generate-doc` — generate application DOCX from tender + support docs
- Built frontend (Kimi-style 3-panel layout):
  - `src/app/page.tsx` — 3-panel flex layout (sidebar + chat + workspace)
  - `src/components/session-sidebar.tsx` — brand header, New Tender button, session list with summary/doc-count/time-ago, delete on hover (fixed nested-button hydration bug)
  - `src/components/chat-panel.tsx` — header with panel toggles, welcome screen with 3 feature cards, message bubbles with markdown rendering, streaming "Thinking..." indicator, citation page badges, multi-file upload with per-file category selector, category quick-select chips, textarea with Enter-to-send
  - `src/components/analysis-panel.tsx` — tabbed workspace (Docs/Analysis/Files), document cards with expandable summary + category badges, analysis cards with expandable submissions list + tender info, artifact cards with download/view buttons, application doc generation form
  - `src/components/document-card.tsx` — file-type icons, category color coding, parse status indicators
  - `src/components/markdown-renderer.tsx` — custom react-markdown with GFM, styled tables/code/blockquotes/citations
- Fixed critical bugs found via agent-browser testing:
  - Nested `<button>` in sidebar (HTML validation error) → changed outer to `<div role="button">`
  - Missing `_count` on session creation response → added `select: { _count: ... }` to POST /api/sessions + defensive `?.` in sidebar
  - LLM streaming returned empty content → z-ai SDK returns `ReadableStream` of raw SSE bytes, not async iterable; rewrote `streamChat` to use `getReader()` + SSE line parsing
  - XLSX `writeFile` failed in server context → switched to `XLSX.write` (buffer) + `fs.writeFileSync`
- Dev server persistence: standard `nohup`/`setsid` approaches failed (process killed between bash calls); solved with Python double-fork daemon (`start-dev.py`) that fully detaches to PID 1

Stage Summary:
- ✅ Full end-to-end workflow verified with agent-browser:
  - Session creation, document upload (txt → indexed), streaming chat with markdown
  - Page citations working: "GreenTech Solutions Ltd. won with score 90.0 [p.5]"
  - Tender analysis: extracted 4 bidders with prices, scores, page refs → Excel generated & downloadable
  - Application doc generation: 9-section DOCX created from tender + company info
- ✅ VLM visual review: "High-Quality / Production-Ready", "comparable to Notion, Linear, or modern AI chat interfaces"
- ✅ ESLint passes with zero errors
- ✅ Dev server runs persistently on port 3000

Unresolved Issues / Risks:
- Many empty "New Tender Review" test sessions in DB from development (cosmetic, user can delete)
- DOCX pseudo-pagination (3000 char chunks) is approximate; real page numbers only for PDFs
- No auth/multi-user (single-user local app); suitable for sandbox/single-user use
- Next steps: add drag-and-drop file zone, PDF page-image VLM analysis for scanned PDFs, comparison view across multiple tenders

---
Task ID: 8
Agent: Main (Z.ai Code)
Task: Transform TenderMind from simple streaming chat into a Claude-style agentic system with visible reasoning, tool calls, multi-step execution, and advanced schema-driven extraction

Work Log:
- Updated Prisma schema: Message model now stores `thinking`, `events` (structured agent events JSON), `intent`, `confidence` alongside `content` and `citations`. Pushed to DB + regenerated Prisma client.
- Built advanced extraction library (`src/lib/extraction.ts`):
  - Schema-driven extraction with typed interfaces: ExtractedBidder, TenderMetadata, KeyTerm, ExtractionResult
  - Confidence scoring per field (0-1) with source page + raw snippet
  - Field normalizers: normalizePrice (handles "$2.15M", "USD 2,150,000", currency detection), normalizeScore (handles "88/100", percentages, raw numbers)
  - Multi-pass pipeline: Pass 1 (identifyStructure — finds bidder/metadata/term pages), Pass 2 (extractAllBidders — exhaustive extraction), Pass 3 (verification — re-extracts low-confidence bidders individually)
  - Gap detection: reports missing fields (e.g., "GreenTech: bid price missing")
  - Overall confidence computation weighted across bidders/metadata/terms
  - Executive summary generation from structured data
- Built agent tools + ReAct loop (`src/lib/agent-loop.ts`):
  - 5 tools: search_documents, read_page, extract_tender_analysis, generate_excel, generate_application_doc
  - Intent classification (chat/analyze/extract/generate/compare) via heuristics + LLM
  - Planning phase with visible thinking (LLM reasoning streamed as thinking events)
  - Tool execution with progress events (real-time status messages)
  - Synthesis phase: builds rich markdown directly from structured extraction data (reliable) or asks LLM to synthesize
  - Structured event protocol: intent, thinking_start/delta/end, plan, tool_call_start/progress/result/end, answer_start/delta/end, citations, confidence, done
- Rewrote chat API (`src/app/api/sessions/[id]/messages/route.ts`):
  - Streams structured SSE events (not just token deltas)
  - Persists thinking text, events, intent, confidence, citations to the Message record
  - Error recovery: saves partial responses if generation interrupted
- Rewrote chat UI (`src/components/chat-panel.tsx` + `src/components/agent-message-renderer.tsx`):
  - ThinkingBlock: collapsible italic reasoning with Brain icon + intent badge + confidence %
  - PlanBlock: amber-bordered step list with completion indicators (done/current/pending dots)
  - ToolCallCard: collapsible card showing tool icon, name, #index, status (spinner/check/X), progress log, args JSON, result summary, artifact download link, error display
  - AgentMessageRenderer: composes thinking + plan + tool cards + markdown answer + confidence bar + citation badges
  - Streaming state via Zustand applyEvent reducer that processes each SSE event type
  - parseSavedMessage: reconstructs AgentMessage from persisted DB record for history
- Fixed PDF parsing: pdf-parse v2 has Node DOM polyfill issues; downgraded to v1.1.1 and isolated in `src/lib/pdf-parser.ts`
- Fixed generate_excel redundancy: planner sometimes adds a 3rd generate_excel step after extraction already generated one — tool now gracefully skips if no sheets provided
- Fixed dev server: regenerated Prisma client after schema change (old client was querying non-existent `toolEvents` column causing 500 errors)

Stage Summary:
- ✅ Claude-style agent fully working end-to-end (verified via agent-browser + API tests):
  - Intent classification: "analyze" at 90% confidence
  - Visible reasoning: "Understanding your request... Intent: analyze... Planning approach... I'll first read the tender document..."
  - Plan with 3 steps: Read Page → Tender Extraction → Generate Excel (shows 2/3 done progress)
  - Tool call cards: "Read Page #1 Read page 1 (2272 chars)" [success], "Tender Extraction #2 Extracted 4 bidders, 48 terms, 96% confidence, Excel generated" [success with artifact]
  - Rich markdown answer: 📊 Tender Analysis Complete heading, Tender Information table (TND-2024-0517, Ministry of Energy, USD 2,500,000), Bidder Submissions table (4 bidders with prices/scores/ranks/page/confidence), Key Terms table (48 terms categorized), Executive Summary, Extraction Quality metrics (96% avg confidence, 3 passes, 82.1s, gap detection)
  - Confidence bar: green 96% progress bar
  - Page citations as teal badges
- ✅ Advanced extraction verified: 4 bidders extracted with normalized prices (USD 2,150,000), scores (88/100 → 88%, 90.0 total), ranks, compliance, page refs, per-field confidence
- ✅ Excel artifact generated and downloadable (HTTP 200)
- ✅ ESLint passes with zero errors
- ✅ No runtime errors in dev log

Architecture (Claude-style agent):
```
User message
  ↓
Intent Classification (heuristic + LLM)
  ↓
[chat] → stream answer directly
[analyze/extract/generate/compare]
  ↓
Planning (LLM with thinking enabled → visible reasoning)
  ↓
Tool execution loop (each tool emits progress + result events)
  - search_documents: keyword search with page refs
  - read_page: full page text
  - extract_tender_analysis: multi-pass schema extraction + Excel
  - generate_excel: custom workbook
  - generate_application_doc: formal bid DOCX
  ↓
Synthesis (build rich markdown from structured data, streamed)
  ↓
Persist (thinking, events, intent, confidence, citations to DB)
```

Unresolved Issues / Risks:
- PDF parsing still limited for image-based/scanned PDFs (would need OCR or VLM page-image analysis)
- Planning relies on LLM to choose tools; occasionally adds redundant steps (now handled gracefully)
- No streaming for the planning LLM call (it's a single request) — could be improved with native function calling if SDK supports it
- Next steps: add document comparison view, multi-tender analysis, drag-and-drop upload zone, extraction editing/correction UI
