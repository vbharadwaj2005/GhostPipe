// REQ-4.1 — URL hash graph serializer / deserializer
// Uses lz-string for compact, URL-safe compression.
// Pure TypeScript — zero DOM/React imports.

import LZString from 'lz-string';
import { PipeGraph } from './types.js';

// ---------------------------------------------------------------------------
// Encode
// ---------------------------------------------------------------------------

export function encodeGraph(graph: PipeGraph): string {
  const json = JSON.stringify(graph);
  return LZString.compressToEncodedURIComponent(json);
}

// ---------------------------------------------------------------------------
// Decode — returns null on any parse failure
// ---------------------------------------------------------------------------

export function decodeGraph(token: string): PipeGraph | null {
  try {
    const json = LZString.decompressFromEncodedURIComponent(token);
    if (!json) return null;
    const parsed = JSON.parse(json) as unknown;
    if (!isValidPipeGraph(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// URL hash helpers
// ---------------------------------------------------------------------------

export function buildShareUrl(graph: PipeGraph, baseUrl = ''): string {
  const token = encodeGraph(graph);
  return `${baseUrl}#pipe=${token}`;
}

export function parseShareUrl(hash: string): PipeGraph | null {
  const match = hash.match(/[#&]pipe=([^&]+)/);
  if (!match || !match[1]) return null;
  return decodeGraph(match[1]);
}

const VALID_NODE_TYPES = new Set([
  'source-rss', 'source-json', 'source-preset',
  'op-filter', 'op-regex', 'op-unique', 'op-sort', 'op-truncate',
  'comb-union', 'output-pipe',
]);

const MAX_NODES = 100;
const MAX_EDGES = 200;

// ---------------------------------------------------------------------------
// Type guard — validates PipeGraph structure and bounds
// ---------------------------------------------------------------------------

function isValidPipeGraph(val: unknown): val is PipeGraph {
  if (typeof val !== 'object' || val === null) return false;
  const obj = val as Record<string, unknown>;

  if (typeof obj['id'] !== 'string' || typeof obj['name'] !== 'string') return false;
  if (!Array.isArray(obj['nodes']) || !Array.isArray(obj['edges'])) return false;

  // Bounds check — prevent memory exhaustion from malicious share URLs
  if ((obj['nodes'] as unknown[]).length > MAX_NODES) return false;
  if ((obj['edges'] as unknown[]).length > MAX_EDGES) return false;

  // Validate every node type is a known PipeNodeType
  for (const node of obj['nodes'] as unknown[]) {
    if (typeof node !== 'object' || node === null) return false;
    const n = node as Record<string, unknown>;
    if (typeof n['id'] !== 'string') return false;
    if (typeof n['type'] !== 'string' || !VALID_NODE_TYPES.has(n['type'] as string)) return false;
  }

  return true;
}
