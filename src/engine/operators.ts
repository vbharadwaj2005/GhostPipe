// REQ-3.1 through REQ-3.6
// Pure, immutable dataflow operators — zero DOM/React imports.

import {
  FeedItem,
  GraphNode,
  NodeResult,
  FilterConfig,
  FilterRule,
  SortConfig,
  RegexConfig,
  UniqueConfig,
  TruncateConfig,
} from './types.js';
import { parseFeed } from './parsers.js';
import { PRESET_CONFIGS } from './presetConfigs.js';
import type { FetchAdapter } from './dag.js';

// ---------------------------------------------------------------------------
// Safe regex compiler — REQ-3.6
// Note on ReDoS: we catch invalid syntax but cannot reliably detect catastrophic
// backtracking patterns (e.g. (a+)+$) at compile time. User-supplied patterns
// run in the browser only — users control their own pipe. MCP server exports
// should only use graphs with trusted configs.
// ---------------------------------------------------------------------------

function safeRegex(
  pattern: string,
  flags = ''
): { re: RegExp; error: null } | { re: null; error: string } {
  try {
    const re = new RegExp(pattern, flags);
    return { re, error: null };
  } catch {
    return { re: null, error: `Invalid regex: /${pattern}/${flags}` };
  }
}

// ---------------------------------------------------------------------------
// Field accessor — works for top-level FeedItem string fields
// ---------------------------------------------------------------------------

function getField(item: FeedItem, field: string): string {
  const val = (item as unknown as Record<string, unknown>)[field];
  if (typeof val === 'string') return val;
  if (typeof val === 'number') return String(val);
  return '';
}

function setField(item: FeedItem, field: string, value: string): FeedItem {
  return { ...item, [field]: value };
}

// ---------------------------------------------------------------------------
// op-filter (REQ-3.1)
// Pure, never mutates input array or items.
// ---------------------------------------------------------------------------

function applyFilterRule(item: FeedItem, rule: FilterRule): boolean {
  const fieldVal = getField(item, rule.field as string).toLowerCase();
  const ruleVal = rule.value.toLowerCase();

  switch (rule.operator) {
    case 'contains':
      return fieldVal.includes(ruleVal);
    case 'not_contains':
      return !fieldVal.includes(ruleVal);
    case 'equals':
      return fieldVal === ruleVal;
    case 'not_equals':
      return fieldVal !== ruleVal;
    case 'regex': {
      const { re, error } = safeRegex(rule.value, 'i');
      if (error) return false;
      return re!.test(fieldVal);
    }
    case 'gt': {
      const numField = parseFloat(getField(item, rule.field as string));
      const numVal = parseFloat(rule.value);
      return !isNaN(numField) && !isNaN(numVal) && numField > numVal;
    }
    case 'lt': {
      const numField = parseFloat(getField(item, rule.field as string));
      const numVal = parseFloat(rule.value);
      return !isNaN(numField) && !isNaN(numVal) && numField < numVal;
    }
    default:
      return true;
  }
}

export function applyFilter(items: FeedItem[], config: FilterConfig): FeedItem[] {
  const { rules, logic, mode } = config;
  if (rules.length === 0) return items;

  const matches = (item: FeedItem): boolean => {
    if (logic === 'AND') return rules.every((r) => applyFilterRule(item, r));
    return rules.some((r) => applyFilterRule(item, r));
  };

  const filtered = items.filter((item) =>
    mode === 'include' ? matches(item) : !matches(item)
  );

  return filtered; // items are reference-identical to inputs (not mutated)
}

// ---------------------------------------------------------------------------
// op-unique (REQ-3.2)
// Idempotent: unique(unique(x)) === unique(x)
// ---------------------------------------------------------------------------

export function applyUnique(items: FeedItem[], config: UniqueConfig): FeedItem[] {
  const { field = 'link', caseInsensitive = true } = config;
  const seen = new Set<string>();
  const result: FeedItem[] = [];

  for (const item of items) {
    let key = getField(item, field as string);
    if (caseInsensitive) key = key.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(item); // push reference — no mutation
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// op-sort (REQ-3.3)
// Preserves multiset: same items, different order. Never mutates input.
// ---------------------------------------------------------------------------

export function applySort(items: FeedItem[], config: SortConfig): FeedItem[] {
  const { field, direction } = config;
  const copy = [...items]; // new array, same item references

  copy.sort((a, b) => {
    const av = getField(a, field as string);
    const bv = getField(b, field as string);

    // Date comparison first — catches ISO strings before parseFloat grabs the year
    const ad = Date.parse(av);
    const bd = Date.parse(bv);
    if (!isNaN(ad) && !isNaN(bd)) {
      return direction === 'asc' ? ad - bd : bd - ad;
    }

    // Pure numeric (e.g. score) — only if the whole string is a finite number
    const an = Number(av);
    const bn = Number(bv);
    if (av !== '' && bv !== '' && isFinite(an) && isFinite(bn)) {
      return direction === 'asc' ? an - bn : bn - an;
    }

    // Lexicographic fallback
    const cmp = av.localeCompare(bv, undefined, { sensitivity: 'base', numeric: true });
    return direction === 'asc' ? cmp : -cmp;
  });

  return copy;
}

// ---------------------------------------------------------------------------
// comb-union (REQ-3.4)
// Concatenates all input streams. Output length === sum of input lengths.
// ---------------------------------------------------------------------------

export function applyUnion(inputStreams: FeedItem[][]): FeedItem[] {
  // flat concat — no mutation
  return ([] as FeedItem[]).concat(...inputStreams);
}

// ---------------------------------------------------------------------------
// op-truncate (REQ-3.5)
// Output length === min(items.length, N)
// ---------------------------------------------------------------------------

export function applyTruncate(items: FeedItem[], config: TruncateConfig): FeedItem[] {
  const { limit, offset = 0 } = config;
  const safeOffset = Math.max(0, offset);
  const safeLimit = Math.max(0, limit);
  return items.slice(safeOffset, safeOffset + safeLimit);
}

// ---------------------------------------------------------------------------
// op-regex (REQ-3.6)
// Returns [result, warning] — warning non-null on bad pattern.
// ---------------------------------------------------------------------------

export function applyRegex(
  items: FeedItem[],
  config: RegexConfig
): { items: FeedItem[]; warning: string | null } {
  const { field, pattern, replacement, flags = 'g' } = config;
  const { re, error } = safeRegex(pattern, flags);

  if (error) {
    return { items, warning: error }; // pass-through, non-fatal
  }

  const transformed = items.map((item) => {
    const original = getField(item, field as string);
    const updated = original.replace(re!, replacement);
    return updated !== original ? setField(item, field as string, updated) : item;
  });

  return { items: transformed, warning: null };
}

// ---------------------------------------------------------------------------
// Node executor — dispatches to the correct operator
// Never throws — returns NodeResult with error field instead (DAG engine rule 2)
// ---------------------------------------------------------------------------

export async function executeNode(
  node: GraphNode,
  allInputs: FeedItem[],
  inputsByHandle: Map<string, FeedItem[]>,
  fetchAdapter: FetchAdapter
): Promise<NodeResult> {
  const base: Omit<NodeResult, 'items' | 'outputCount' | 'warnings' | 'executionMs'> = {
    nodeId: node.id,
    nodeType: node.type,
    inputCount: allInputs.length,
  };

  try {
    switch (node.type) {
      // --- Sources ---
      case 'source-rss': {
        const cfg = node.data.config as { url?: string; useFallback?: boolean };
        const url = cfg.url ?? '';
        if (!url) {
          return makeResult(base, [], 0, ['No URL configured']);
        }
        const xml = await fetchAdapter(`/api/proxy?url=${encodeURIComponent(url)}`);
        const items = parseFeed(xml, url);
        return makeResult(base, items, 0, []);
      }

      case 'source-json': {
        const cfg = node.data.config as {
          url?: string;
          arrayPath?: string;
          mapping?: Record<string, string>;
        };
        const url = cfg.url ?? '';
        if (!url) return makeResult(base, [], 0, ['No URL configured']);
        const raw = await fetchAdapter(`/api/proxy?url=${encodeURIComponent(url)}`);
        const parsed: unknown = JSON.parse(raw);
        const items = extractJsonItems(parsed, cfg.arrayPath, cfg.mapping);
        return makeResult(base, items, 0, []);
      }

      case 'source-github-issues': {
        const cfg = node.data.config as { owner?: string; repo?: string };
        const owner = cfg.owner ?? '';
        const repo = cfg.repo ?? '';
        if (!owner || !repo) {
          return makeResult(base, [], 0, ['GitHub owner and repo required']);
        }
        const url = `https://api.github.com/repos/${owner}/${repo}/issues?state=open&per_page=30`;
        try {
          const raw = await fetchAdapter(`/api/proxy?url=${encodeURIComponent(url)}`);
          const parsed: unknown = JSON.parse(raw);
          if (!Array.isArray(parsed)) {
            return makeResult(base, [], 0, ['Unexpected response format from GitHub API']);
          }
          const items = (parsed as Record<string, unknown>[]).map((issue) => ({
            id: String(issue.id),
            title: String(issue.title ?? '(no title)'),
            link: String(issue.html_url ?? ''),
            description: String(issue.body ?? ''),
            pubDate: String(issue.created_at ?? ''),
            author: String((issue.user as Record<string, unknown>)?.login ?? ''),
            source: 'github-issues',
            raw: issue,
          }));
          return makeResult(base, items, 0, []);
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          return makeResult(base, [], 0, [`GitHub fetch failed: ${message}`]);
        }
      }

      case 'source-preset': {
        const cfg = node.data.config as { preset?: string };
        const preset = cfg.preset ?? '';
        const presetConf = PRESET_CONFIGS[preset];
        if (!presetConf) {
          return makeResult(base, [], 0, [`Unknown preset: ${preset}`]);
        }
        try {
          const raw = await fetchAdapter(
            `/api/proxy?url=${encodeURIComponent(presetConf.url)}`
          );
          const items = presetConf.type === 'json'
            ? extractJsonItems(JSON.parse(raw) as unknown, presetConf.arrayPath, presetConf.mapping)
            : parseFeed(raw, presetConf.url);
          return makeResult(base, items, 0, []);
        } catch {
          // Offline fallback — import lazily to keep engine tree-shakeable
          const { FALLBACK_DATA } = await import('../data/fallbacks.js');
          const fallback = FALLBACK_DATA[preset] ?? [];
          return makeResult(base, fallback, 0, [
            `Live fetch failed — using cached fallback (${fallback.length} items)`,
          ]);
        }
      }

      // --- Operators ---
      case 'op-filter': {
        const cfg = node.data.config as Partial<FilterConfig>;
        const config: FilterConfig = {
          rules: cfg.rules ?? [],
          logic: cfg.logic ?? 'AND',
          mode: cfg.mode ?? 'include',
        };
        const filtered = applyFilter(allInputs, config);
        return makeResult(base, filtered, allInputs.length, []);
      }

      case 'op-unique': {
        const cfg = node.data.config as Partial<UniqueConfig>;
        const config: UniqueConfig = {
          field: cfg.field ?? 'link',
          caseInsensitive: cfg.caseInsensitive ?? true,
        };
        const unique = applyUnique(allInputs, config);
        return makeResult(base, unique, allInputs.length, []);
      }

      case 'op-sort': {
        const cfg = node.data.config as Partial<SortConfig>;
        const config: SortConfig = {
          field: cfg.field ?? 'pubDate',
          direction: cfg.direction ?? 'desc',
        };
        const sorted = applySort(allInputs, config);
        return makeResult(base, sorted, allInputs.length, []);
      }

      case 'op-truncate': {
        const cfg = node.data.config as Partial<TruncateConfig>;
        const config: TruncateConfig = {
          limit: typeof cfg.limit === 'number' ? cfg.limit : 20,
          offset: cfg.offset ?? 0,
        };
        const truncated = applyTruncate(allInputs, config);
        return makeResult(base, truncated, allInputs.length, []);
      }

      case 'op-regex': {
        const cfg = node.data.config as Partial<RegexConfig>;
        const config: RegexConfig = {
          field: cfg.field ?? 'title',
          pattern: cfg.pattern ?? '',
          replacement: cfg.replacement ?? '',
          flags: cfg.flags ?? 'g',
        };
        if (!config.pattern) {
          return makeResult(base, allInputs, allInputs.length, ['No regex pattern set — pass-through']);
        }
        const { items, warning } = applyRegex(allInputs, config);
        return makeResult(base, items, allInputs.length, warning ? [warning] : []);
      }

      // --- Combiners ---
      case 'comb-union': {
        // Collect all handle streams and concatenate (REQ-3.4)
        const streams: FeedItem[][] = [];
        // inputsByHandle may have named handles (input-0, input-1, ...) or default
        if (inputsByHandle.size > 0) {
          // Sort handles for determinism
          const handles = [...inputsByHandle.keys()].sort();
          for (const h of handles) {
            streams.push(inputsByHandle.get(h) ?? []);
          }
        } else {
          streams.push(allInputs);
        }
        const united = applyUnion(streams);
        return makeResult(base, united, allInputs.length, []);
      }

      // --- Output ---
      case 'output-pipe': {
        // Pass-through — the UI reads items from this node's result
        return makeResult(base, allInputs, allInputs.length, []);
      }

      default: {
        const exhaustive: never = node.type as never;
        return makeResult(base, [], 0, [`Unknown node type: ${String(exhaustive)}`]);
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ...base,
      items: [],
      outputCount: 0,
      executionMs: 0,
      warnings: [],
      error: message,
    };
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeResult(
  base: Omit<NodeResult, 'items' | 'outputCount' | 'warnings' | 'executionMs'>,
  items: FeedItem[],
  inputCount: number,
  warnings: string[]
): NodeResult {
  return {
    ...base,
    inputCount,
    items,
    outputCount: items.length,
    executionMs: 0, // set by dag.ts
    warnings,
  };
}

// Safe key pattern — prevents __proto__ / constructor traversal
const SAFE_PATH_KEY = /^[a-zA-Z0-9_$-]{1,64}$/;

function extractJsonItems(
  data: unknown,
  arrayPath?: string,
  mapping?: Record<string, string>
): FeedItem[] {
  let arr: unknown = data;

  if (arrayPath) {
    for (const key of arrayPath.split('.')) {
      // Reject prototype-chain keys and overly long segments
      if (!SAFE_PATH_KEY.test(key)) {
        arr = undefined;
        break;
      }
      if (arr !== null && typeof arr === 'object' && !Array.isArray(arr)) {
        arr = (arr as Record<string, unknown>)[key];
      } else {
        arr = undefined;
        break;
      }
    }
  }

  if (!Array.isArray(arr)) return [];

  return arr.map((raw, i) => {
    const obj = raw as Record<string, unknown>;
    const m = mapping ?? {};

    const get = (field: string, fallback: string): string => {
      const key = m[field] ?? field;
      const val = obj[key];
      return typeof val === 'string' ? val : typeof val === 'number' ? String(val) : fallback;
    };

    return {
      id: get('id', `json-${i}`),
      title: get('title', '(no title)'),
      link: get('link', get('url', '')),
      description: get('description', get('summary', '')),
      pubDate: get('pubDate', get('created_at', get('time', ''))),
      author: get('author', get('by', '')),
      source: 'json',
      raw: obj,
    };
  });
}

// Export the PipeNodeType guard for use in nodeRegistry
export type { PipeNodeType } from './types.js';
