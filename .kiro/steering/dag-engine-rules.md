---
inclusion: fileMatch
fileMatchPattern: "src/engine/**/*.ts"
---

# DAG Engine Invariants

When editing or generating files under `src/engine/`:
1. All operator functions MUST be pure and immutable: never mutate input `FeedItem[]` arrays or item objects in place.
2. `executeGraph` MUST return a structured `ExecutionTrace` containing per-node outputs, timings, and errors rather than throwing on single-node failures.
3. Cycle detection MUST run via Kahn's topological sort before executing any node; cyclic graphs must fail gracefully with an explicit `CycleDetectedError` referencing the involved node IDs.
4. Every new operator or serializer must map directly to an acceptance criterion in `.kiro/specs/ghostpipe-core/requirements.md` and include a corresponding `fast-check` property test.
