# 👻 GhostPipe — Yahoo! Pipes Resurrected — Kiroween'26

> **Wire RSS, JSON, and APIs in your browser — export live feeds or MCP servers in one click.**

Built for **Kiroween 2026** (Resurrection category).

[![Live Demo](https://img.shields.io/badge/Live-Demo-7c3aed?style=for-the-badge)](https://ghostpipe.vercel.app)
[![MIT License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

---

## What is GhostPipe?

GhostPipe resurrects Yahoo! Pipes (2007–2015) as a local-first, browser-based visual dataflow mashup studio.

### Features
- 🎛️ **Haunted Switchboard Canvas** — dark-mode node editor with glowing wires
- 🌐 **CORS Proxy** — safely fetches any RSS/JSON feed
- 🤖 **MCP Server Export** — export pipes as TypeScript MCP servers

---

## 10 Node Types

### Sources
- **Fetch Feed** — RSS 2.0 / Atom via CORS proxy
- **Fetch JSON** — JSON endpoint + dot-path selector
- **Preset Feed** — Hacker News, ArXiv cs.AI, GitHub Releases, Open-Meteo

### Operators
- **Filter** — Include/exclude by field
- **Regex** — Find/replace on any field
- **Unique** — Deduplicate by any field
- **Sort** — Sort by pubDate, score, title, author
- **Truncate** — Limit item count

### Combiners
- **Union** — Merge up to 4 upstream feeds

### Output
- **Pipe Output** — Renders feed cards + exports to RSS/JSON/Share URL/MCP

---

## Export Options

| Format | Description |
|---|---|
| **RSS 2.0 XML** | Subscribe in any feed reader |
| **JSON Feed 1.1** | Modern RSS alternative |
| **Share URL** | Graph in `#pipe=` hash — zero database |
| **MCP Server** | Your pipe as a live AI tool |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + TypeScript + Vite + Tailwind CSS |
| Graph editor | `@xyflow/react` |
| Engine | Pure TypeScript DAG (zero DOM) |
| XML parsing | `fast-xml-parser` |
| URL sharing | `lz-string` |

---

## Running Locally

```bash
git clone https://github.com/YOUR_USERNAME/ghostpipe
cd ghostpipe
npm install
npm run dev        # http://localhost:5173
npm run build      # Production build
```

---

## Deployment

Deploy to Vercel:

```bash
vercel --prod
```

---

*Built for Kiroween 2026 · MIT License · Made with 👻 and TypeScript*
