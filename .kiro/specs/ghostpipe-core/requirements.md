# Requirements Document — GhostPipe Core

## 1. Visual Graph & DAG Validation
- **REQ-1.1 (Acyclic Graph Enforcement)**: WHEN a user or importer attempts to connect a target node to an ancestor node, THE system SHALL detect the cycle before execution and reject or flag the edge with the cycle node IDs.
- **REQ-1.2 (Topological Execution Order)**: WHEN a valid pipe graph is executed, THE engine SHALL evaluate every reachable node strictly after all of its upstream source dependencies have completed.
- **REQ-1.3 (Isolated Node Handling)**: WHEN a graph contains disconnected nodes, THE engine SHALL trace only nodes connected to or upstream of `output-pipe` (or inspectable selected nodes) without crashing.

## 2. Feed Ingestion & Legacy Translation
- **REQ-2.1 (RSS & Atom Normalization)**: WHEN an RSS 2.0 or Atom XML document is parsed, THE parser SHALL normalize every entry into a canonical `FeedItem` (`id`, `title`, `link`, `description`, `pubDate`, `author`, `source`, `raw`).
- **REQ-2.2 (Classic Yahoo! Pipes JSON Resurrection)**: WHEN a legacy Yahoo! Pipes JSON export (`modules[]`, `wires[]`) is imported, THE translator SHALL map supported legacy module types (`fetch`, `filter`, `union`, `sort`, `truncate`, `unique`, `regex`, `output`) into a valid GhostPipe `PipeGraph` and report any unsupported modules as non-fatal warnings.
- **REQ-2.3 (Safe Proxy Relay)**: WHEN `/api/proxy` receives a `url` query parameter, THE proxy SHALL allow only `http:` or `https:` URLs targeting public hosts and SHALL reject loopback, link-local, or RFC1918 private IP ranges with HTTP 403.

## 3. Dataflow Operators
- **REQ-3.1 (Filter Monotonicity & Determinism)**: WHEN `op-filter` runs on `items`, THE output length SHALL be less than or equal to `items.length`, and every emitted item SHALL be an unmodified member of `items` satisfying the predicate.
- **REQ-3.2 (Unique Idempotency)**: WHEN `op-unique` runs on `items` by a key field, running `op-unique` a second time with the same configuration SHALL produce the exact same sequence (`f(f(x)) == f(x)`), and no two output items shall share the same normalized key.
- **REQ-3.3 (Sort Ordering Preservation)**: WHEN `op-sort` runs on `items`, THE output SHALL preserve the exact multiset of input items (`length` and element frequencies unchanged) and satisfy the pairwise comparator for every adjacent pair.
- **REQ-3.4 (Union Preservation)**: WHEN `comb-union` merges multiple input streams `[A, B, ...]`, THE output SHALL contain every item from every connected stream (`len(out) == sum(len(inputs))`).
- **REQ-3.5 (Truncate Bounds)**: WHEN `op-truncate` runs with limit `N >= 0`, THE output length SHALL equal `min(items.length, N)`.
- **REQ-3.6 (Regex Safety & Transform)**: WHEN `op-regex` runs with pattern and replacement on a target field, invalid regex patterns SHALL yield a structured node warning without crashing the graph.

## 4. Serialization, Natural Language & Export
- **REQ-4.1 (URL Hash Round-Trip)**: WHEN any valid `PipeGraph` is serialized to a compressed share token and decoded back, THE decoded graph SHALL be deeply equal to the original `PipeGraph`.
- **REQ-4.2 (RSS 2.0 Export Validity)**: WHEN `exportRssXml` serializes `FeedItem[]`, THE generated XML SHALL properly escape XML special characters (`&`, `<`, `>`, `"`, `'`) and parse back cleanly via `fast-xml-parser`.
- **REQ-4.3 (Natural Language Pipe Compiler)**: WHEN a user enters a plain-English pipe description (e.g. sources + filter keyword + deduplicate + top N), THE compiler SHALL produce an acyclic, immediately runnable `PipeGraph`.
- **REQ-4.4 (MCP Server Export)**: WHEN a user exports a `PipeGraph` as an MCP Server, THE exporter SHALL generate valid standalone TypeScript code registering a runnable MCP tool named after the pipe.
