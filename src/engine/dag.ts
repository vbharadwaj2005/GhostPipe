// REQ-1.1, REQ-1.2, REQ-1.3
// Pure DAG validator and executor — zero DOM/React imports.

import {
  PipeGraph,
  GraphNode,
  GraphEdge,
  ExecutionTrace,
  NodeResult,
  FeedItem,
  CycleDetectedError,
  GraphValidationError,
} from './types.js';
import { executeNode } from './operators.js';

// ---------------------------------------------------------------------------
// Kahn's topological sort + cycle detection (REQ-1.1, REQ-1.2)
// ---------------------------------------------------------------------------

export function topologicalSort(
  nodes: GraphNode[],
  edges: GraphEdge[]
): string[] {
  const nodeIds = new Set(nodes.map((n) => n.id));

  // Build adjacency and in-degree maps only for nodes present in the graph
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  for (const id of nodeIds) {
    inDegree.set(id, 0);
    adjacency.set(id, []);
  }

  for (const edge of edges) {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) continue;
    adjacency.get(edge.source)!.push(edge.target);
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
  }

  // Queue all nodes with in-degree 0
  const queue: string[] = [];
  for (const [id, deg] of inDegree) {
    if (deg === 0) queue.push(id);
  }
  queue.sort(); // deterministic ordering

  const sorted: string[] = [];

  while (queue.length > 0) {
    const current = queue.shift()!;
    sorted.push(current);

    const neighbors = adjacency.get(current) ?? [];
    for (const neighbor of neighbors) {
      const newDeg = (inDegree.get(neighbor) ?? 1) - 1;
      inDegree.set(neighbor, newDeg);
      if (newDeg === 0) {
        queue.push(neighbor);
        queue.sort(); // keep deterministic
      }
    }
  }

  // If sorted length < nodeIds size, there is a cycle (REQ-1.1)
  if (sorted.length < nodeIds.size) {
    const inCycle = [...nodeIds].filter((id) => !sorted.includes(id));
    throw new CycleDetectedError(inCycle);
  }

  return sorted;
}

// ---------------------------------------------------------------------------
// Check if adding an edge would create a cycle — used by UI before committing
// ---------------------------------------------------------------------------

export function wouldCreateCycle(
  nodes: GraphNode[],
  edges: GraphEdge[],
  proposedSource: string,
  proposedTarget: string
): boolean {
  const testEdges: GraphEdge[] = [
    ...edges,
    {
      id: '__probe__',
      source: proposedSource,
      target: proposedTarget,
    },
  ];
  try {
    topologicalSort(nodes, testEdges);
    return false;
  } catch (err) {
    if (err instanceof CycleDetectedError) return true;
    return false;
  }
}

// ---------------------------------------------------------------------------
// Reachability — find all nodes reachable upstream from a set of sink nodes
// REQ-1.3: only execute nodes connected to or upstream of output-pipe
// ---------------------------------------------------------------------------

function reachableUpstream(
  nodeIds: string[],
  edges: GraphEdge[],
  sinkIds: Set<string>
): Set<string> {
  // Build reverse adjacency (target -> sources)
  const reverseAdj = new Map<string, string[]>();
  for (const id of nodeIds) reverseAdj.set(id, []);
  for (const edge of edges) {
    if (reverseAdj.has(edge.target)) {
      reverseAdj.get(edge.target)!.push(edge.source);
    }
  }

  const visited = new Set<string>();
  const stack = [...sinkIds];

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (visited.has(current)) continue;
    visited.add(current);
    for (const upstream of reverseAdj.get(current) ?? []) {
      if (!visited.has(upstream)) stack.push(upstream);
    }
  }

  return visited;
}

// ---------------------------------------------------------------------------
// Fetch adapter type — injected so engine stays DOM-free
// ---------------------------------------------------------------------------

export type FetchAdapter = (url: string) => Promise<string>;

// ---------------------------------------------------------------------------
// Main graph executor (REQ-1.2, REQ-1.3)
// ---------------------------------------------------------------------------

export async function executeGraph(
  graph: PipeGraph,
  fetchAdapter: FetchAdapter
): Promise<ExecutionTrace> {
  const startedAt = Date.now();

  // Validate we have nodes
  if (graph.nodes.length === 0) {
    return emptyTrace(graph.id, startedAt, 'Graph has no nodes');
  }

  // Topological sort — throws CycleDetectedError if cyclic (REQ-1.1)
  let topoOrder: string[];
  try {
    topoOrder = topologicalSort(graph.nodes, graph.edges);
  } catch (err) {
    const completedAt = Date.now();
    return {
      graphId: graph.id,
      startedAt,
      completedAt,
      totalMs: completedAt - startedAt,
      nodeResults: new Map(),
      topologicalOrder: [],
      success: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }

  // Identify sink nodes (output-pipe) and restrict execution to reachable subgraph (REQ-1.3)
  const sinkIds = new Set(
    graph.nodes
      .filter((n) => n.type === 'output-pipe')
      .map((n) => n.id)
  );

  // If there are no output-pipe nodes, run everything (inspector mode)
  const reachable =
    sinkIds.size > 0
      ? reachableUpstream(
          graph.nodes.map((n) => n.id),
          graph.edges,
          sinkIds
        )
      : new Set(graph.nodes.map((n) => n.id));

  const filteredOrder = topoOrder.filter((id) => reachable.has(id));

  // Build a lookup map for nodes
  const nodeMap = new Map<string, (typeof graph.nodes)[number]>();
  for (const node of graph.nodes) nodeMap.set(node.id, node);

  // Build edge map: target node id -> list of (source node id, targetHandle)
  const incomingEdges = new Map<string, GraphEdge[]>();
  for (const id of filteredOrder) incomingEdges.set(id, []);
  for (const edge of graph.edges) {
    if (incomingEdges.has(edge.target)) {
      incomingEdges.get(edge.target)!.push(edge);
    }
  }

  const nodeResults = new Map<string, NodeResult>();

  // Execute in topological order (REQ-1.2)
  for (const nodeId of filteredOrder) {
    const node = nodeMap.get(nodeId);
    if (!node) continue;

    // Gather upstream inputs
    const incoming = incomingEdges.get(nodeId) ?? [];
    const inputsByHandle = new Map<string, FeedItem[]>();
    const allInputs: FeedItem[] = [];

    for (const edge of incoming) {
      const upstream = nodeResults.get(edge.source);
      const items = upstream?.items ?? [];
      const handle = edge.targetHandle ?? 'default';
      inputsByHandle.set(handle, [...(inputsByHandle.get(handle) ?? []), ...items]);
      allInputs.push(...items);
    }

    const nodeStart = Date.now();

    // executeNode never throws — it returns errors inside NodeResult (REQ engine rule 2)
    const result = await executeNode(
      node,
      allInputs,
      inputsByHandle,
      fetchAdapter
    );

    const nodeEnd = Date.now();
    nodeResults.set(nodeId, {
      ...result,
      executionMs: nodeEnd - nodeStart,
    });
  }

  const completedAt = Date.now();

  return {
    graphId: graph.id,
    startedAt,
    completedAt,
    totalMs: completedAt - startedAt,
    nodeResults,
    topologicalOrder: filteredOrder,
    success: true,
  };
}

function emptyTrace(
  graphId: string,
  startedAt: number,
  error?: string
): ExecutionTrace {
  const completedAt = Date.now();
  return {
    graphId,
    startedAt,
    completedAt,
    totalMs: completedAt - startedAt,
    nodeResults: new Map(),
    topologicalOrder: [],
    success: !error,
    error,
  };
}

// ---------------------------------------------------------------------------
// Validate a graph without executing — returns structured errors
// ---------------------------------------------------------------------------

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateGraph(graph: PipeGraph): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (graph.nodes.length === 0) {
    errors.push('Graph has no nodes.');
    return { valid: false, errors, warnings };
  }

  // Check for duplicate node IDs
  const idSet = new Set<string>();
  for (const node of graph.nodes) {
    if (idSet.has(node.id)) errors.push(`Duplicate node id: ${node.id}`);
    idSet.add(node.id);
  }

  // Check edges reference valid nodes
  for (const edge of graph.edges) {
    if (!idSet.has(edge.source))
      errors.push(`Edge ${edge.id} references unknown source: ${edge.source}`);
    if (!idSet.has(edge.target))
      errors.push(`Edge ${edge.id} references unknown target: ${edge.target}`);
  }

  // Cycle detection
  try {
    topologicalSort(graph.nodes, graph.edges);
  } catch (err) {
    if (err instanceof CycleDetectedError) {
      errors.push(err.message);
    } else {
      errors.push(String(err));
    }
  }

  // Warn on disconnected nodes
  const outputNodes = graph.nodes.filter((n) => n.type === 'output-pipe');
  if (outputNodes.length === 0) {
    warnings.push('No output-pipe node found. Add one to see the final feed.');
  }

  const connectedIds = new Set<string>();
  for (const edge of graph.edges) {
    connectedIds.add(edge.source);
    connectedIds.add(edge.target);
  }
  for (const node of graph.nodes) {
    if (!connectedIds.has(node.id)) {
      warnings.push(`Node "${node.data.label}" (${node.id}) is not connected to any wire.`);
    }
  }

  if (errors.length > 0 && graph.nodes.length === 1 && graph.edges.length === 0) {
    // Single isolated node is fine for inspection
    errors.length = 0;
  }

  return { valid: errors.length === 0, errors, warnings };
}

// Re-export error type for consumers
export { CycleDetectedError, GraphValidationError };
