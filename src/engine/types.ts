// REQ-1.1, REQ-1.2, REQ-2.1, REQ-3.1–3.6, REQ-4.1–4.4
// Pure engine types — zero DOM/React imports allowed in this directory.

export interface FeedItem {
  id: string;
  title: string;
  link: string;
  description: string;
  pubDate: string; // ISO-8601 or empty string
  author?: string;
  source?: string;
  score?: number;
  raw?: Record<string, unknown>;
}

export type PipeNodeType =
  | 'source-rss'
  | 'source-json'
  | 'source-preset'
  | 'source-github-issues'
  | 'op-filter'
  | 'op-regex'
  | 'op-unique'
  | 'op-sort'
  | 'op-truncate'
  | 'comb-union'
  | 'output-pipe';

export interface PipeNodeData extends Record<string, unknown> {
  label: string;
  config: Record<string, unknown>;
}

export interface GraphNode {
  id: string;
  type: PipeNodeType;
  position: { x: number; y: number };
  data: PipeNodeData;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
}

export interface PipeGraph {
  id: string;
  name: string;
  description?: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

// --- Execution types ---

export interface NodeResult {
  nodeId: string;
  nodeType: PipeNodeType;
  items: FeedItem[];
  inputCount: number;
  outputCount: number;
  executionMs: number;
  warnings: string[];
  error?: string;
}

export interface ExecutionTrace {
  graphId: string;
  startedAt: number;
  completedAt: number;
  totalMs: number;
  nodeResults: Map<string, NodeResult>;
  topologicalOrder: string[];
  success: boolean;
  error?: string;
}

// --- Error types ---

export class CycleDetectedError extends Error {
  constructor(public readonly cycleNodeIds: string[]) {
    super(`Cycle detected in graph involving nodes: ${cycleNodeIds.join(', ')}`);
    this.name = 'CycleDetectedError';
  }
}

export class GraphValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GraphValidationError';
  }
}

// --- Filter operator config ---

export type FilterOperator =
  | 'contains'
  | 'not_contains'
  | 'equals'
  | 'not_equals'
  | 'regex'
  | 'gt'
  | 'lt';

export type FilterLogic = 'AND' | 'OR';

export interface FilterRule {
  field: keyof FeedItem | string;
  operator: FilterOperator;
  value: string;
}

export interface FilterConfig {
  rules: FilterRule[];
  logic: FilterLogic;
  mode: 'include' | 'exclude';
}

// --- Sort operator config ---

export type SortDirection = 'asc' | 'desc';

export interface SortConfig {
  field: keyof FeedItem | string;
  direction: SortDirection;
}

// --- Regex operator config ---

export interface RegexConfig {
  field: keyof FeedItem | string;
  pattern: string;
  replacement: string;
  flags?: string;
}

// --- Unique operator config ---

export interface UniqueConfig {
  field: keyof FeedItem | string;
  caseInsensitive?: boolean;
}

// --- Truncate operator config ---

export interface TruncateConfig {
  limit: number;
  offset?: number;
}

// --- Source preset names ---

export type PresetName =
  | 'hacker-news-top'
  | 'arxiv-cs-ai'
  | 'github-releases-vite'
  | 'github-releases-react'
  | 'github-issues-vite'
  | 'open-meteo-weather';

export interface SourcePresetConfig {
  preset: PresetName;
  useFallback?: boolean;
}

export interface SourceRssConfig {
  url: string;
  useFallback?: boolean;
}

export interface SourceJsonConfig {
  url: string;
  arrayPath?: string; // dot-path to array, e.g. "hits" or "data.children"
  mapping?: {
    id?: string;
    title?: string;
    link?: string;
    description?: string;
    pubDate?: string;
    author?: string;
  };
}

// --- Yahoo! Pipes legacy types ---

export interface YahooPipesModule {
  id: string;
  type: string;
  conf?: Record<string, unknown>;
  yahoo?: Record<string, unknown>;
}

export interface YahooPipesWire {
  src: { moduleid: string; portid?: string };
  tgt: { moduleid: string; portid?: string };
}

export interface YahooPipesExport {
  PIPE?: {
    modules?: YahooPipesModule[];
    wires?: YahooPipesWire[];
    name?: string;
    description?: string;
  };
  // Some exports wrap differently
  modules?: YahooPipesModule[];
  wires?: YahooPipesWire[];
}

export interface YahooImportResult {
  graph: PipeGraph;
  warnings: string[];
}
