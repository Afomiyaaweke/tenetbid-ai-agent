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
