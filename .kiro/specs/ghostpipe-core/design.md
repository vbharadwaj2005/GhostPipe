# Technical Design — GhostPipe Core

## 1. Architecture Overview

GhostPipe splits cleanly into two layers:
1. **Pure Functional Dataflow Core (`src/engine/`)**: Zero browser/DOM dependencies; processes `PipeGraph` definitions into `ExecutionTrace` snapshots.
2. **Interactive Switchboard UI (`src/components/`)**: Renders nodes/wires with `@xyflow/react`, binds node inspection to `ExecutionTrace.nodeResults`, and drives live/fallback network fetching via `/api/proxy`.

```
[User / NL Prompt / .pipe JSON]
            │
            ▼
     [PipeGraph (JSON)] ──► [Kahn Topological Validator] ──(cycle?)──► [CycleError]
                                      │ valid
                                      ▼
                        [Node Executor Pipeline]
                   (Sources -> Operators -> Output)
                                      │
                                      ▼
                          [ExecutionTrace Map]
                     ┌────────────────┴────────────────┐
                     ▼                                 ▼
         [Bottom Wire Debugger]          [Exporters: JSON / RSS / URL / MCP]
```

## 2. Core Data Contracts

```ts
export interface FeedItem {
  id: string;
  title: string;
  link: string;
  description: string;
  pubDate: string; // ISO-8601 or empty
  author?: string;
  source?: string;
  score?: number;
  raw?: Record<string, unknown>;
}

export type PipeNodeType =
  | 'source-rss'
  | 'source-json'
  | 'source-preset'
  | 'op-filter'
  | 'op-regex'
  | 'op-unique'
  | 'op-sort'
  | 'op-truncate'
  | 'comb-union'
  | 'output-pipe';

export interface PipeNodeData {
  label: string;
  config: Record<string, unknown>;
}

export interface PipeGraph {
  id: string;
  name: string;
  description?: string;
  nodes: Array<{
    id: string;
    type: PipeNodeType;
    position: { x: number; y: number };
    data: PipeNodeData;
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
    targetHandle?: string;
  }>;
}
```

## 3. Correctness & Property-Based Testing (PBT) Strategy

Every core invariant in requirements.md maps to a fast-check property running 200+ random trials in `src/engine/__tests__/engine.prop.test.ts`:

- **PROP-1 (REQ-1.1 / REQ-1.2)**: Randomly generated DAGs always topologically sort with every edge (u -> v) satisfying `index(u) < index(v)`; injecting a back-edge always triggers `CycleDetectedError`.
- **PROP-2 (REQ-3.1)**: For arbitrary `FeedItem[]` and filter rules, `filter(items).length <= items.length` and `filter(items) ⊆ items`.
- **PROP-3 (REQ-3.2)**: For arbitrary `FeedItem[]`, `unique(unique(items))` deeply equals `unique(items)`.
- **PROP-4 (REQ-3.3)**: For arbitrary `FeedItem[]`, `sort(items)` preserves item multiset and satisfies adjacent ordering.
- **PROP-5 (REQ-3.4 / REQ-3.5)**: `union(A, B).length === A.length + B.length` and `truncate(items, n).length === Math.min(items.length, n)`.
- **PROP-6 (REQ-4.1 / REQ-4.2)**: `decodeGraph(encodeGraph(graph))` deeply equals `graph`, and `parseXml(exportRssXml(items))` succeeds for arbitrary strings containing `<>&"'`.
