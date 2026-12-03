# Implementation Plan — GhostPipe Core

- [ ] 1. Scaffold Vite + React + TypeScript + Tailwind + `@xyflow/react` + `vitest` + `fast-check` + `fast-xml-parser` + `lz-string`.
- [ ] 2. Implement pure engine types and Kahn's topological sort + cycle detector in `src/engine/types.ts` and `src/engine/dag.ts` (REQ-1.1, REQ-1.2, REQ-1.3).
- [ ] 3. Implement all dataflow operators (`op-filter`, `op-regex`, `op-unique`, `op-sort`, `op-truncate`, `comb-union`) in `src/engine/operators.ts` (REQ-3.1 to REQ-3.6).
- [ ] 4. Implement RSS/Atom & JSON normalizer in `src/engine/parsers.ts` and RSS 2.0 XML exporter in `src/engine/rssExporter.ts` (REQ-2.1, REQ-4.2).
- [ ] 5. Implement URL hash serializer (`src/engine/shareCodec.ts`), legacy Yahoo! Pipes JSON importer (`src/engine/yahooImporter.ts`), natural-language pipe compiler (`src/engine/nlCompiler.ts`), and MCP server exporter (`src/engine/mcpExporter.ts`) (REQ-2.2, REQ-4.1, REQ-4.3, REQ-4.4).
- [ ] 6. Write full `fast-check` Property-Based Test suite in `src/engine/__tests__/engine.prop.test.ts` covering PROP-1 through PROP-6 and verify 100% pass.
- [ ] 7. Implement SSRF-safe `/api/proxy.ts` serverless endpoint and client fetcher with automatic offline snapshot fallback (REQ-2.3).
- [ ] 8. Build Tombstone Gallery presets and cached fallback datasets in `src/data/presets.ts` and `src/data/fallbacks.ts`.
- [ ] 9. Build Haunted Switchboard UI (`CanvasEditor`, `PipeNode`, `ModulePalette`, `NodeInspector`, `WireDebugger`, `ExportModal`, `TombstoneModal`, NL prompt bar) with keyboard shortcuts and Run Pipe animation.
- [ ] 10. Verify production build (`npm run build`), run all Vitest/PBT tests, deploy to Vercel, and test live URL end-to-end.
