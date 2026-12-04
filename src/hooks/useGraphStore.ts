// Central graph state — nodes, edges, execution trace, selection.
// Uses React state only (no Zustand required) for simplicity.

import { useState, useCallback, useRef, useEffect } from 'react';
import {
  type Node,
  type Edge,
  type NodeChange,
  type EdgeChange,
  applyNodeChanges,
  applyEdgeChanges,
  addEdge,
  type Connection,
} from '@xyflow/react';

import { PipeGraph, ExecutionTrace, GraphNode, GraphEdge } from '../engine/types.js';
import { validateGraph, wouldCreateCycle } from '../engine/dag.js';

// ---------------------------------------------------------------------------
// localStorage persistence for workspace drafts
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'ghostpipe-v1';

function xyToGraphNode(node: Node): GraphNode {
  const d = node.data as GraphNode['data'];
  return {
    id: node.id,
    type: (node.type ?? 'source-preset') as GraphNode['type'],
    position: node.position,
    data: d,
  };
}

function xyToGraphEdge(edge: Edge): GraphEdge {
  return {
    id: edge.id,
    source: edge.source,
    target: edge.target,
    sourceHandle: edge.sourceHandle ?? undefined,
    targetHandle: edge.targetHandle ?? undefined,
  };
}

export interface GraphStore {
  nodes: Node[];
  edges: Edge[];
  selectedNodeId: string | null;
  trace: ExecutionTrace | null;
  isRunning: boolean;
  graphName: string;
  graphDescription: string;

  onNodesChange: (changes: NodeChange[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  onConnect: (connection: Connection) => { blocked: boolean; reason?: string };
  setSelectedNodeId: (id: string | null) => void;
  deleteNode: (nodeId: string) => void;
  setTrace: (trace: ExecutionTrace | null) => void;
  setIsRunning: (v: boolean) => void;
  setGraphName: (name: string) => void;
  setGraphDescription: (desc: string) => void;
  loadGraph: (graph: PipeGraph) => void;
  toPipeGraph: () => PipeGraph;
  resetGraph: () => void;
  updateNodeConfig: (nodeId: string, config: Record<string, unknown>) => void;
}

export function useGraphStore(): GraphStore {
  const [nodes, setNodes] = useState<Node[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.nodes ?? [];
      }
    } catch {
      // Ignore parse errors
    }
    return [];
  });
  const [edges, setEdges] = useState<Edge[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.edges ?? [];
      }
    } catch {
      // Ignore parse errors
    }
    return [];
  });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [trace, setTrace] = useState<ExecutionTrace | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [graphName, setGraphName] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.graphName ?? 'My Pipe';
      }
    } catch {
      // Ignore parse errors
    }
    return 'My Pipe';
  });
  const [graphDescription, setGraphDescription] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.graphDescription ?? '';
      }
    } catch {
      // Ignore parse errors
    }
    return '';
  });
  const graphIdRef = useRef(`graph-${Date.now()}`);

  // Persist to localStorage on changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        nodes,
        edges,
        graphName,
        graphDescription,
        timestamp: Date.now(),
      }));
    } catch {
      // Ignore storage errors (quota exceeded, etc.)
    }
  }, [nodes, edges, graphName, graphDescription]);

  // Load from localStorage on mount (if not already loaded above)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.graphId) {
          graphIdRef.current = parsed.graphId;
        }
      }
    } catch {
      // Ignore parse errors
    }
  }, []);

  const onNodesChange = useCallback((changes: NodeChange[]) => {
    setNodes((nds) => applyNodeChanges(changes, nds));
  }, []);

  const onEdgesChange = useCallback((changes: EdgeChange[]) => {
    setEdges((eds) => applyEdgeChanges(changes, eds));
  }, []);

  const onConnect = useCallback(
    (connection: Connection): { blocked: boolean; reason?: string } => {
      // Build current GraphNode list for cycle check
      const graphNodes = nodes.map(xyToGraphNode);
      const graphEdges = edges.map(xyToGraphEdge);

      if (
        wouldCreateCycle(
          graphNodes,
          graphEdges,
          connection.source,
          connection.target
        )
      ) {
        return { blocked: true, reason: 'Connection would create a cycle' };
      }

      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            animated: false,
            style: { stroke: '#22d3ee', strokeWidth: 2 },
            className: 'ghost-wire',
          },
          eds
        )
      );
      return { blocked: false };
    },
    [nodes, edges]
  );

  const loadGraph = useCallback((graph: PipeGraph) => {
    graphIdRef.current = graph.id;
    setGraphName(graph.name);
    setGraphDescription(graph.description ?? '');
    setTrace(null);

    const newNodes: Node[] = graph.nodes.map((n) => ({
      id: n.id,
      type: n.type,
      position: n.position,
      data: n.data as Record<string, unknown>,
    }));

    const newEdges: Edge[] = graph.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle,
      targetHandle: e.targetHandle,
      animated: false,
      style: { stroke: 'var(--wire)', strokeWidth: 2 },
    }));

    setNodes(newNodes);
    setEdges(newEdges);
  }, []);

  const toPipeGraph = useCallback((): PipeGraph => {
    return {
      id: graphIdRef.current,
      name: graphName,
      description: graphDescription || undefined,
      nodes: nodes.map(xyToGraphNode),
      edges: edges.map(xyToGraphEdge),
    };
  }, [nodes, edges, graphName, graphDescription]);

  const resetGraph = useCallback(() => {
    graphIdRef.current = `graph-${Date.now()}`;
    setNodes([]);
    setEdges([]);
    setTrace(null);
    setSelectedNodeId(null);
    setGraphName('My Pipe');
    setGraphDescription('');
  }, []);

  // Delete a node and all edges connected to it
  const deleteNode = useCallback((nodeId: string) => {
    setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
    setSelectedNodeId((current) => (current === nodeId ? null : current));
  }, []);

  const updateNodeConfig = useCallback(
    (nodeId: string, config: Record<string, unknown>) => {
      setNodes((nds) =>
        nds.map((n) => {
          if (n.id !== nodeId) return n;
          return {
            ...n,
            data: {
              ...(n.data as Record<string, unknown>),
              config,
            },
          };
        })
      );
    },
    []
  );

  return {
    nodes,
    edges,
    selectedNodeId,
    trace,
    isRunning,
    graphName,
    graphDescription,
    onNodesChange,
    onEdgesChange,
    onConnect,
    setSelectedNodeId,
    deleteNode,
    setTrace,
    setIsRunning,
    setGraphName,
    setGraphDescription,
    loadGraph,
    toPipeGraph,
    resetGraph,
    updateNodeConfig,
  };
}

// Re-export validateGraph for use in components
export { validateGraph };
