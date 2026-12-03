---
inclusion: always
---

# Repository Structure & Conventions

- `src/engine/`: Pure TypeScript DAG engine (`types.ts`, `dag.ts`, `operators.ts`, `yahooImporter.ts`, `nlCompiler.ts`, `rssExporter.ts`, `mcpExporter.ts`). ZERO React or DOM imports allowed inside `src/engine/`.
- `src/engine/__tests__/`: Vitest unit tests and `fast-check` property-based tests (`*.prop.test.ts`).
- `src/data/`: Curated Tombstone Gallery preset graphs and offline fallback feed snapshots (`presets.ts`, `fallbacks.ts`).
- `src/components/`: React UI components (`CanvasEditor.tsx`, `ModulePalette.tsx`, `WireDebugger.tsx`, `NodeInspector.tsx`, `ExportModal.tsx`, `TombstoneModal.tsx`, `PipeNode.tsx`).
- `api/proxy.ts`: Vercel Edge/Node CORS proxy with SSRF protection.
- `.kiro/`: Spec-driven development artifacts, steering, hooks, custom agents, skills, and MCP config. NEVER add `.kiro/` to `.gitignore`.
