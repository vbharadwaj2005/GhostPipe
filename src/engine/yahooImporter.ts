// REQ-2.2 — Classic Yahoo! Pipes JSON resurrection importer
// Pure TypeScript — zero DOM/React imports.

import {
  PipeGraph,
  GraphNode,
  GraphEdge,
  PipeNodeType,
  YahooPipesExport,
  YahooPipesModule,
  YahooPipesWire,
  YahooImportResult,
} from './types.js';

// ---------------------------------------------------------------------------
// Module type mapping from Yahoo! Pipes → GhostPipe
// ---------------------------------------------------------------------------

const YAHOO_TYPE_MAP: Record<string, PipeNodeType> = {
  fetch: 'source-rss',
  'com.yahoo.pipes.pipe.fetch': 'source-rss',
  'com.yahoo.pipes.pipe.fetchdata': 'source-json',
  filter: 'op-filter',
  'com.yahoo.pipes.pipe.filter': 'op-filter',
  union: 'comb-union',
  'com.yahoo.pipes.pipe.union': 'comb-union',
  sort: 'op-sort',
  'com.yahoo.pipes.pipe.sort': 'op-sort',
  truncate: 'op-truncate',
  'com.yahoo.pipes.pipe.truncate': 'op-truncate',
  unique: 'op-unique',
  'com.yahoo.pipes.pipe.unique': 'op-unique',
  regex: 'op-regex',
  'com.yahoo.pipes.pipe.regex': 'op-regex',
  output: 'output-pipe',
  'com.yahoo.pipes.pipe.output': 'output-pipe',
};

// Grid layout constants for auto-positioning imported nodes
const GRID_X_STEP = 220;
const GRID_Y_STEP = 120;
const GRID_START_X = 60;
const GRID_START_Y = 60;

// ---------------------------------------------------------------------------
// Main importer
// ---------------------------------------------------------------------------

export function importYahooPipes(input: unknown): YahooImportResult {
  const warnings: string[] = [];

  // Normalize the export shape — Yahoo! Pipes exported both PIPE-wrapped and flat
  let modules: YahooPipesModule[] = [];
  let wires: YahooPipesWire[] = [];
  let name = 'Resurrected Pipe';
  let description = 'Imported from Yahoo! Pipes';

  try {
    const raw = input as YahooPipesExport;

    if (raw.PIPE) {
      modules = raw.PIPE.modules ?? [];
      wires = raw.PIPE.wires ?? [];
      name = raw.PIPE.name ?? name;
      description = raw.PIPE.description ?? description;
    } else {
      modules = raw.modules ?? [];
      wires = raw.wires ?? [];
    }
  } catch {
    return {
      graph: emptyGraph(),
      warnings: ['Failed to parse Yahoo! Pipes JSON — invalid structure.'],
    };
  }

  if (modules.length === 0) {
    return {
      graph: emptyGraph(),
      warnings: ['No modules found in Yahoo! Pipes export.'],
    };
  }

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const unsupportedTypes = new Set<string>();

  // Build a column layout: sources on left, operators in middle, output on right
  const sourceModules = modules.filter((m) => isSource(m.type));
  const opModules = modules.filter((m) => !isSource(m.type) && !isOutput(m.type));
  const outModules = modules.filter((m) => isOutput(m.type));

  const layoutGroups = [sourceModules, opModules, outModules];
  let nodeIndex = 0;

  for (let col = 0; col < layoutGroups.length; col++) {
    const group = layoutGroups[col];
    if (!group) continue;
    for (let row = 0; row < group.length; row++) {
      const mod = group[row];
      if (!mod) continue;
      const gpType = resolveType(mod.type);

      if (!gpType) {
        unsupportedTypes.add(mod.type);
        warnings.push(
          `Unsupported module type "${mod.type}" (id: ${mod.id}) — skipped.`
        );
        nodeIndex++;
        continue;
      }

      const node = buildNode(mod, gpType, {
        x: GRID_START_X + col * GRID_X_STEP,
        y: GRID_START_Y + row * GRID_Y_STEP,
      });

      nodes.push(node);
      nodeIndex++;
    }
  }

  // Build a set of valid node IDs for edge filtering
  const validIds = new Set(nodes.map((n) => n.id));

  // Translate wires to edges
  for (let i = 0; i < wires.length; i++) {
    const wire = wires[i];
    if (!wire) continue;
    const src = wire.src?.moduleid;
    const tgt = wire.tgt?.moduleid;

    if (!src || !tgt) continue;
    if (!validIds.has(src) || !validIds.has(tgt)) continue; // skip edges to skipped nodes

    edges.push({
      id: `wire-${i}`,
      source: src,
      target: tgt,
      targetHandle: wire.tgt?.portid,
    });
  }

  if (unsupportedTypes.size > 0) {
    warnings.push(
      `Unsupported module types not imported: ${[...unsupportedTypes].join(', ')}`
    );
  }

  const graph: PipeGraph = {
    id: `yahoo-${Date.now()}`,
    name,
    description,
    nodes,
    edges,
  };

  return { graph, warnings };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function resolveType(yahooType: string): PipeNodeType | null {
  // Try exact match first
  if (yahooType in YAHOO_TYPE_MAP) return YAHOO_TYPE_MAP[yahooType]!;
  // Try lowercase
  const lower = yahooType.toLowerCase();
  if (lower in YAHOO_TYPE_MAP) return YAHOO_TYPE_MAP[lower]!;
  // Try last segment of dotted name
  const parts = yahooType.split('.');
  const last = parts[parts.length - 1] ?? '';
  if (last in YAHOO_TYPE_MAP) return YAHOO_TYPE_MAP[last]!;
  return null;
}

function isSource(type: string): boolean {
  return type.includes('fetch') || type === 'fetch';
}

function isOutput(type: string): boolean {
  return type.includes('output') || type === 'output';
}

function buildNode(
  mod: YahooPipesModule,
  gpType: PipeNodeType,
  position: { x: number; y: number }
): GraphNode {
  const conf = mod.conf ?? {};
  const config = translateConfig(gpType, conf);
  const label = getLabel(gpType, conf);

  return {
    id: mod.id,
    type: gpType,
    position,
    data: { label, config },
  };
}

function getLabel(type: PipeNodeType, conf: Record<string, unknown>): string {
  const labels: Record<PipeNodeType, string> = {
    'source-github-issues': 'GitHub Issues',
    'source-rss': 'Fetch Feed',
    'source-json': 'Fetch JSON',
    'source-preset': 'Preset Feed',
    'op-filter': 'Filter',
    'op-regex': 'Regex',
    'op-unique': 'Unique',
    'op-sort': 'Sort',
    'op-truncate': 'Truncate',
    'comb-union': 'Union',
    'output-pipe': 'Pipe Output',
  };
  const base = labels[type] ?? type;
  // Append URL for sources for clarity
  if (type === 'source-rss') {
    const url = conf['url'] ?? conf['URL'];
    if (typeof url === 'string' && url) return `${base}: ${truncateStr(url, 30)}`;
  }
  return base;
}

function translateConfig(
  gpType: PipeNodeType,
  conf: Record<string, unknown>
): Record<string, unknown> {
  switch (gpType) {
    case 'source-rss':
      return { url: conf['url'] ?? conf['URL'] ?? '' };

    case 'source-json':
      return {
        url: conf['url'] ?? conf['URL'] ?? '',
        arrayPath: conf['path'] ?? '',
      };

    case 'op-filter': {
      // Yahoo! filter: { rules: [{ field, operator, value }] }
      const rules = Array.isArray(conf['rules'])
        ? (conf['rules'] as unknown[]).map((r) => {
            const rule = r as Record<string, unknown>;
            return {
              field: rule['field'] ?? 'title',
              operator: mapYahooFilterOp(String(rule['op'] ?? 'contains')),
              value: String(rule['value'] ?? ''),
            };
          })
        : [];
      return { rules, logic: conf['combine'] === 'or' ? 'OR' : 'AND', mode: 'include' };
    }

    case 'op-sort':
      return {
        field: conf['field'] ?? conf['sort_field'] ?? 'pubDate',
        direction: conf['order'] === 'asc' ? 'asc' : 'desc',
      };

    case 'op-truncate': {
      const rawLimit = Number(conf['count'] ?? conf['limit'] ?? 20);
      const limit = Number.isFinite(rawLimit) && rawLimit > 0
        ? Math.min(Math.floor(rawLimit), 500)
        : 20;
      return { limit, offset: 0 };
    }

    case 'op-unique':
      return { field: conf['field'] ?? 'link', caseInsensitive: true };

    case 'op-regex': {
      const rules = Array.isArray(conf['rules'])
        ? conf['rules'] as unknown[]
        : [];
      const first = rules[0] as Record<string, unknown> | undefined;
      return {
        field: first?.['field'] ?? 'title',
        pattern: String(first?.['expression'] ?? first?.['pattern'] ?? ''),
        replacement: String(first?.['replace'] ?? first?.['replacement'] ?? ''),
        flags: 'g',
      };
    }

    default:
      return {};
  }
}

function mapYahooFilterOp(op: string): string {
  const map: Record<string, string> = {
    contains: 'contains',
    'does not contain': 'not_contains',
    is: 'equals',
    'is not': 'not_equals',
    matches: 'regex',
    '=': 'equals',
    '>': 'gt',
    '<': 'lt',
  };
  return map[op.toLowerCase()] ?? 'contains';
}

function truncateStr(s: string, max: number): string {
  return s.length > max ? s.slice(0, max) + '…' : s;
}

function emptyGraph(): PipeGraph {
  return {
    id: `yahoo-empty-${Date.now()}`,
    name: 'Empty Import',
    nodes: [],
    edges: [],
  };
}
