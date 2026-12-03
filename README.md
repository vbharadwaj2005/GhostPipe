# 👻 GhostPipe — Yahoo! Pipes Resurrected — Kiroween'26

> **Exhume the 2007 Web. Wire RSS, JSON, and APIs in your browser — export live feeds or MCP servers in one click.**

Built for **Kiroween 2026** (Resurrection category) using [Kiro IDE](https://kiro.dev).

[![Live Demo](https://img.shields.io/badge/Live-Demo-7c3aed?style=for-the-badge)](https://ghostpipe.vercel.app)
[![MIT License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)
[![Built with Kiro](https://img.shields.io/badge/Built%20with-Kiro-a855f7?style=for-the-badge)](https://kiro.dev)

---

## What is GhostPipe?

[Yahoo! Pipes](https://en.wikipedia.org/wiki/Yahoo!_Pipes) (2007–2015) was a beloved browser-based visual dataflow builder where developers wired RSS feeds, JSON APIs, regex filters, and sort rules like audio patch cables. Yahoo killed it in 2015, breaking millions of lightweight web automations.

**GhostPipe** is its full resurrection for 2026 — with four features that go beyond the original:

| Feature | Description |
|---|---|
| 🎛️ **Haunted Switchboard Canvas** | Drag-and-drop dark-mode node editor with glowing ectoplasm wires and per-node payload inspection |
| 🌐 **CORS Proxy + Live Feeds** | Edge Function proxy safely fetches any RSS/JSON feed — Hacker News, ArXiv, GitHub Releases, Open-Meteo |
| 🪦 **Tombstone Gallery + Yahoo .pipe Importer** | Load 4 pre-wired classic pipes or import authentic 2007-era `.pipe` JSON exports |
| 🤖 **MCP Server Export** | Export any pipe as a TypeScript MCP server — your Kiro/Claude agent can call your resurrected pipe as a live tool |

---

## 10 Node Types

### Sources
- **Fetch Feed** — RSS 2.0 / Atom feed via CORS proxy
- **Fetch JSON** — JSON endpoint + dot-path array selector
- **Preset Feed** — Hacker News, ArXiv cs.AI, GitHub Releases, Open-Meteo (with offline fallback)

### Operators
- **Filter** — Include/exclude by field + multi-rule AND/OR logic
- **Regex** — Find/replace on any field (safe: invalid regex = warning, never crash)
- **Unique** — Deduplicate by any field, case-insensitive
- **Sort** — Sort by pubDate, score, title, author
- **Truncate** — Limit item count with optional offset

### Combiners
- **Union** — Merge up to 4 upstream feeds

### Output
- **Pipe Output** — Renders feed cards + exports to RSS/JSON/Share URL/MCP

---

## Natural Language Pipe Compiler

Type a plain-English description and get an instantly runnable wired graph — no API key needed:

```
Fetch Hacker News and ArXiv AI, filter for "agent", deduplicate by link, top 10
```

---

## Export Options

| Format | Description |
|---|---|
| **RSS 2.0 XML** | Subscribe in any feed reader |
| **JSON Feed 1.1** | Modern RSS alternative |
| **Share URL** | Graph compressed into `#pipe=` hash — zero database needed |
| **MCP Server** | Standalone `mcp-server.ts` — your pipe as a live AI tool |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + TypeScript (strict) + Vite + Tailwind CSS |
| Graph editor | `@xyflow/react` |
| Engine | Pure TypeScript DAG (zero DOM dependencies) |
| XML parsing | `fast-xml-parser` |
| URL sharing | `lz-string` |
| Testing | `vitest` + `fast-check` (Property-Based Testing) |
| Proxy | Vercel Serverless Function (SSRF-protected) |

---

## Running Locally

```bash
git clone https://github.com/YOUR_USERNAME/ghostpipe
cd ghostpipe
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest + fast-check PBT suite
npm run typecheck  # tsc --noEmit
npm run build      # Production build
```

The dev server proxies `/api/*` to `localhost:3001`. For full proxy functionality, deploy to Vercel or run a local Express proxy.

---

## Project Structure

```
ghostpipe/
├── .kiro/                     # Kiro spec-driven development artifacts
│   ├── agents/                # Custom agents: pipe-architect, pbt-verifier
│   ├── hooks/                 # PostFileSave typecheck+test, AgentStop integrity check
│   ├── skills/                # pipe-node-builder SKILL.md
│   ├── specs/ghostpipe-core/  # requirements.md, design.md, tasks.md
│   └── steering/              # product, tech, structure, dag-engine-rules
├── api/
│   └── proxy.ts               # SSRF-safe CORS proxy (Vercel Serverless)
├── src/
│   ├── engine/                # Pure TS DAG engine (zero DOM)
│   │   ├── types.ts           # FeedItem, PipeGraph, ExecutionTrace
│   │   ├── dag.ts             # Kahn's topological sort + executeGraph
│   │   ├── operators.ts       # filter, unique, sort, truncate, union, regex
│   │   ├── parsers.ts         # RSS 2.0 / Atom / RDF normalizer
│   │   ├── rssExporter.ts     # RSS 2.0 XML generator
│   │   ├── shareCodec.ts      # lz-string URL hash codec
│   │   ├── yahooImporter.ts   # Yahoo! Pipes JSON → PipeGraph translator
│   │   ├── nlCompiler.ts      # NL → PipeGraph rule-based compiler
│   │   └── mcpExporter.ts     # PipeGraph → MCP Server TypeScript
│   ├── data/
│   │   ├── presets.ts         # 4 Tombstone Gallery preset graphs
│   │   └── fallbacks.ts       # Offline feed snapshots
│   ├── components/            # React UI components
│   │   ├── CanvasEditor.tsx   # Main React Flow canvas
│   │   ├── PipeNode.tsx       # Custom node renderer
│   │   ├── ModulePalette.tsx  # Drag-and-drop node palette
│   │   ├── NodeInspector.tsx  # Config + live payload inspector
│   │   ├── WireDebugger.tsx   # Bottom execution trace table
│   │   ├── ExportModal.tsx    # RSS / JSON / Share / MCP export
│   │   ├── TombstoneModal.tsx # Tombstone Gallery overlay
│   │   ├── NlPromptBar.tsx    # NL compiler input bar
│   │   ├── OutputPanel.tsx    # Feed card renderer
│   │   └── nodeRegistry.ts   # Node metadata + field definitions
│   └── hooks/
│       ├── useGraphStore.ts   # Graph state + React Flow integration
│       └── usePipeRunner.ts   # Engine execution hook
└── LICENSE                    # MIT
```

---

## Open Source Libraries Used

- [@xyflow/react](https://reactflow.dev) — node graph editor
- [fast-xml-parser](https://github.com/NaturalIntelligence/fast-xml-parser) — RSS/Atom parsing
- [lz-string](https://github.com/pieroxy/lz-string) — URL-safe graph compression
- [fast-check](https://github.com/dubzzz/fast-check) — property-based testing
- [lucide-react](https://lucide.dev) — icons
- [react](https://react.dev), [vite](https://vitejs.dev), [tailwindcss](https://tailwindcss.com), [typescript](https://www.typescriptlang.org), [vitest](https://vitest.dev)

---

## Kiro Integration

This project was built spec-first using Kiro IDE with:

- **`.kiro/specs/`** — formal requirements, design doc, and task checklist
- **`.kiro/steering/`** — always-on product, tech, structure, and DAG engine rules
- **`.kiro/agents/`** — `pipe-architect` (DAG + UI builder) and `pbt-verifier` (property tests)
- **`.kiro/hooks/`** — PostFileSave typecheck+PBT runner, AgentStop integrity verifier
- **`.kiro/skills/pipe-node-builder/`** — reusable checklist for adding new node types

---

*Built for Kiroween 2026 · MIT License · Made with 👻 and TypeScript*
