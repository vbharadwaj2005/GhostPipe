// REQ-4.3 — Natural-language pipe compiler
// Rule-based parser (100% offline/keyless). Optional BYOK path for richer output.
// Pure TypeScript — zero DOM/React imports.

import {
  PipeGraph,
  GraphNode,
  GraphEdge,
  PipeNodeType,
} from './types.js';

// ---------------------------------------------------------------------------
// Preset alias map — maps user-friendly terms to preset IDs
// ---------------------------------------------------------------------------

const PRESET_ALIASES: Record<string, string> = {
  'hacker news': 'hacker-news-top',
  'hn': 'hacker-news-top',
  'hackernews': 'hacker-news-top',
  'arxiv': 'arxiv-cs-ai',
  'arxiv ai': 'arxiv-cs-ai',
  'arxiv cs': 'arxiv-cs-ai',
  'github vite': 'github-releases-vite',
  'vite releases': 'github-releases-vite',
  'react releases': 'github-releases-react',
  'github react': 'github-releases-react',
  'weather': 'open-meteo-weather',
  'open-meteo': 'open-meteo-weather',
};

// ---------------------------------------------------------------------------
// Compile a plain-English description into a runnable PipeGraph
// REQ-4.3: must produce an acyclic, immediately runnable graph
// ---------------------------------------------------------------------------

export interface NlCompileResult {
  graph: PipeGraph;
  interpretedAs: string;
  warnings: string[];
}

export function compileNlPipe(description: string): NlCompileResult {
  // Cap input length to prevent regex DoS on enormous strings
  const safeDescription = description.slice(0, 1_000);
  const warnings: string[] = [];
  const lower = safeDescription.toLowerCase();
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  let nodeCounter = 0;

  const makeId = (type: PipeNodeType): string => `nl-${type}-${++nodeCounter}`;

  // -------------------------------------------------------------------------
  // 1. Detect source nodes
  // -------------------------------------------------------------------------

  const sourceIds: string[] = [];
  let xPos = 60;

  // Check for RSS URL patterns
  const urlPattern = /https?:\/\/[^\s,;]+/g;
  const urls = description.match(urlPattern) ?? [];
  for (const url of urls) {
    const id = makeId('source-rss');
    nodes.push({
      id,
      type: 'source-rss',
      position: { x: xPos, y: 60 },
      data: {
        label: `Fetch Feed: ${url.slice(0, 30)}…`,
        config: { url },
      },
    });
    sourceIds.push(id);
    xPos += 240;
  }

  // Check for preset names (only if no raw URLs matched for them)
  if (urls.length === 0) {
    const detectedPresets = new Set<string>();
    // Sort by length descending so longer aliases match before shorter ones
    const sortedAliases = Object.entries(PRESET_ALIASES).sort(
      ([a], [b]) => b.length - a.length
    );
    for (const [alias, presetId] of sortedAliases) {
      if (lower.includes(alias) && !detectedPresets.has(presetId)) {
        detectedPresets.add(presetId);
        const id = makeId('source-preset');
        nodes.push({
          id,
          type: 'source-preset',
          position: { x: xPos, y: 60 },
          data: {
            label: presetLabelFor(presetId),
            config: { preset: presetId },
          },
        });
        sourceIds.push(id);
        xPos += 240;
      }
    }
  }

  // Default to Hacker News if nothing recognized
  if (sourceIds.length === 0) {
    warnings.push('No source recognized — defaulting to Hacker News Top.');
    const id = makeId('source-preset');
    nodes.push({
      id,
      type: 'source-preset',
      position: { x: xPos, y: 60 },
      data: {
        label: 'Hacker News Top',
        config: { preset: 'hacker-news-top' },
      },
    });
    sourceIds.push(id);
    xPos += 240;
  }

  // -------------------------------------------------------------------------
  // 2. Union if multiple sources
  // -------------------------------------------------------------------------

  let currentHead: string;
  const opY = sourceIds.length > 1 ? 180 : 60;

  if (sourceIds.length > 1) {
    const unionId = makeId('comb-union');
    nodes.push({
      id: unionId,
      type: 'comb-union',
      position: { x: 60, y: opY },
      data: { label: 'Union', config: {} },
    });
    for (const srcId of sourceIds) {
      edges.push({ id: `e-${srcId}-${unionId}`, source: srcId, target: unionId });
    }
    currentHead = unionId;
    xPos = 300;
  } else {
    currentHead = sourceIds[0]!;
    xPos = Math.max(xPos, 300);
  }

  let opYCursor = opY + 120;

  // -------------------------------------------------------------------------
  // 3. Filter keyword
  // -------------------------------------------------------------------------

  const filterKeyword = extractFilterKeyword(lower);
  if (filterKeyword) {
    const filterId = makeId('op-filter');
    nodes.push({
      id: filterId,
      type: 'op-filter',
      position: { x: xPos, y: opYCursor },
      data: {
        label: `Filter: "${filterKeyword}"`,
        config: {
          rules: [{ field: 'title', operator: 'contains', value: filterKeyword }],
          logic: 'OR',
          mode: 'include',
        },
      },
    });
    edges.push({ id: `e-${currentHead}-${filterId}`, source: currentHead, target: filterId });
    currentHead = filterId;
    opYCursor += 120;
  }

  // -------------------------------------------------------------------------
  // 4. Deduplication
  // -------------------------------------------------------------------------

  const wantsDedupe =
    lower.includes('deduplicate') ||
    lower.includes('dedup') ||
    lower.includes('unique') ||
    lower.includes('distinct') ||
    lower.includes('no duplicates') ||
    lower.includes('remove duplicates');

  if (wantsDedupe) {
    const uniqueId = makeId('op-unique');
    nodes.push({
      id: uniqueId,
      type: 'op-unique',
      position: { x: xPos, y: opYCursor },
      data: {
        label: 'Deduplicate by link',
        config: { field: 'link', caseInsensitive: true },
      },
    });
    edges.push({ id: `e-${currentHead}-${uniqueId}`, source: currentHead, target: uniqueId });
    currentHead = uniqueId;
    opYCursor += 120;
  }

  // -------------------------------------------------------------------------
  // 5. Sort
  // -------------------------------------------------------------------------

  const sortField = extractSortField(lower);
  if (sortField) {
    const sortDir = lower.includes('oldest') || lower.includes('ascending') ? 'asc' : 'desc';
    const sortId = makeId('op-sort');
    nodes.push({
      id: sortId,
      type: 'op-sort',
      position: { x: xPos, y: opYCursor },
      data: {
        label: `Sort by ${sortField} (${sortDir})`,
        config: { field: sortField, direction: sortDir },
      },
    });
    edges.push({ id: `e-${currentHead}-${sortId}`, source: currentHead, target: sortId });
    currentHead = sortId;
    opYCursor += 120;
  }

  // -------------------------------------------------------------------------
  // 6. Truncate / top N
  // -------------------------------------------------------------------------

  const topN = extractTopN(lower);
  if (topN !== null) {
    const truncId = makeId('op-truncate');
    nodes.push({
      id: truncId,
      type: 'op-truncate',
      position: { x: xPos, y: opYCursor },
      data: {
        label: `Top ${topN}`,
        config: { limit: topN, offset: 0 },
      },
    });
    edges.push({ id: `e-${currentHead}-${truncId}`, source: currentHead, target: truncId });
    currentHead = truncId;
    opYCursor += 120;
  }

  // -------------------------------------------------------------------------
  // 7. Output
  // -------------------------------------------------------------------------

  const outputId = makeId('output-pipe');
  nodes.push({
    id: outputId,
    type: 'output-pipe',
    position: { x: xPos, y: opYCursor },
    data: { label: 'Pipe Output', config: {} },
  });
  edges.push({ id: `e-${currentHead}-${outputId}`, source: currentHead, target: outputId });

  // -------------------------------------------------------------------------
  // Build graph
  // -------------------------------------------------------------------------

  const graphName = buildGraphName(safeDescription);

  const graph: PipeGraph = {
    id: `nl-${Date.now()}`,
    name: graphName,
    description: safeDescription,
    nodes,
    edges,
  };

  const interpretedAs = buildInterpretationSummary(
    nodes,
    filterKeyword,
    wantsDedupe,
    sortField,
    topN
  );

  return { graph, interpretedAs, warnings };
}

// ---------------------------------------------------------------------------
// Extraction helpers
// ---------------------------------------------------------------------------

function extractFilterKeyword(lower: string): string | null {
  // Patterns: "filter for X", "filter by X", "about X", "containing X", "keyword X", "matching X"
  const patterns = [
    /filter(?:ing)? (?:for|by|on|with|where.*contains?)\s+"?([^"',;.]+)"?/,
    /(?:about|containing|matching|keyword|topic)\s+"?([^"',;.\s]+)"?/,
    /filter\s+"([^"]+)"/,
  ];
  for (const p of patterns) {
    const m = lower.match(p);
    if (m && m[1]) return m[1].trim().slice(0, 200); // cap keyword length
  }
  // Look for quoted string as keyword hint
  const quoted = lower.match(/"([^"]+)"/);
  if (quoted && quoted[1]) return quoted[1].trim().slice(0, 200);
  return null;
}

function extractSortField(lower: string): string | null {
  if (lower.includes('sort') || lower.includes('order')) {
    if (lower.includes('date') || lower.includes('newest') || lower.includes('latest') || lower.includes('oldest')) {
      return 'pubDate';
    }
    if (lower.includes('score') || lower.includes('rank')) return 'score';
    if (lower.includes('title') || lower.includes('name')) return 'title';
    if (lower.includes('author')) return 'author';
    // Default sort field if sort is mentioned
    return 'pubDate';
  }
  if (lower.includes('newest') || lower.includes('latest') || lower.includes('oldest')) {
    return 'pubDate';
  }
  return null;
}

function extractTopN(lower: string): number | null {
  // "top 10", "first 20", "limit 5", "truncate to 15"
  const patterns = [
    /top\s+(\d+)/,
    /first\s+(\d+)/,
    /limit\s+(?:to\s+)?(\d+)/,
    /truncate\s+(?:to\s+)?(\d+)/,
    /(\d+)\s+(?:results?|items?|entries?)/,
  ];
  for (const p of patterns) {
    const m = lower.match(p);
    if (m && m[1]) {
      const n = parseInt(m[1], 10);
      if (!isNaN(n) && n > 0 && n <= 500) return n;
    }
  }
  return null;
}

function buildGraphName(description: string): string {
  // Capitalize first letter of description, truncate at 60 chars
  const clean = description.trim().replace(/\s+/g, ' ');
  const truncated = clean.length > 60 ? clean.slice(0, 57) + '...' : clean;
  return truncated.charAt(0).toUpperCase() + truncated.slice(1);
}

function buildInterpretationSummary(
  nodes: GraphNode[],
  filterKeyword: string | null,
  wantsDedupe: boolean,
  sortField: string | null,
  topN: number | null
): string {
  const parts: string[] = [];
  const sourceNodes = nodes.filter((n) =>
    ['source-rss', 'source-json', 'source-preset'].includes(n.type)
  );
  if (sourceNodes.length > 0) {
    parts.push(`Sources: ${sourceNodes.map((n) => n.data.label).join(', ')}`);
  }
  if (filterKeyword) parts.push(`Filter: contains "${filterKeyword}"`);
  if (wantsDedupe) parts.push('Deduplicate by link');
  if (sortField) parts.push(`Sort by ${sortField}`);
  if (topN !== null) parts.push(`Top ${topN} items`);
  return parts.join(' → ');
}

function presetLabelFor(id: string): string {
  const labels: Record<string, string> = {
    'hacker-news-top': 'Hacker News Top',
    'arxiv-cs-ai': 'ArXiv cs.AI',
    'github-releases-vite': 'GitHub: Vite Releases',
    'github-releases-react': 'GitHub: React Releases',
    'open-meteo-weather': 'Open-Meteo Weather',
  };
  return labels[id] ?? id;
}
