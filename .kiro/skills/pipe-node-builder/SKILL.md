---
name: pipe-node-builder
description: Step-by-step checklist for adding a new GhostPipe node operator cleanly across engine, PBT tests, and UI
---

# Adding a GhostPipe Node Operator

When asked to add a new node type:
1. Add the node type string and config schema to `src/engine/types.ts`.
2. Implement the pure transformation function in `src/engine/operators.ts` (do not mutate input arrays/objects).
3. Wire it into the topological switch in `src/engine/dag.ts`.
4. Add a `fast-check` invariant test in `src/engine/__tests__/engine.prop.test.ts`.
5. Register the node metadata, icon, and inspector form fields in `src/components/nodeRegistry.ts`.
