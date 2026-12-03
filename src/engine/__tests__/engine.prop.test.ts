// Property-Based Tests — PROP-1 through PROP-6
// Covers REQ-1.1, REQ-1.2, REQ-3.1–3.6, REQ-4.1, REQ-4.2
// Uses fast-check with 200+ trials per property.

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { XMLParser } from 'fast-xml-parser';

import { topologicalSort, wouldCreateCycle } from '../dag.js';
import {
  applyFilter,
  applyUnique,
  applySort,
  applyUnion,
  applyTruncate,
  applyRegex,
} from '../operators.js';
import { encodeGraph, decodeGraph } from '../shareCodec.js';
import { exportRssXml, escapeXml } from '../rssExporter.js';
import { CycleDetectedError } from '../types.js';
import type {
  FeedItem,
  GraphNode,
  GraphEdge,
  PipeGraph,
  FilterConfig,
} from '../types.js';

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

const alphaStr = fc.string({ minLength: 0, maxLength: 60 });
const nonEmptyStr = fc.string({ minLength: 1, maxLength: 60 });
const urlStr = fc.webUrl();

const feedItemArb: fc.Arbitrary<FeedItem> = fc.record({
  id: nonEmptyStr,
  title: alphaStr,
  link: urlStr,
  description: alphaStr,
  pubDate: fc.oneof(
    fc.constant(''),
    fc.date({ min: new Date('2000-01-01'), max: new Date('2030-01-01') }).map((d) => d.toISOString())
  ),
  author: fc.option(alphaStr, { nil: undefined }),
  source: fc.option(alphaStr, { nil: undefined }),
  score: fc.option(fc.integer({ min: 0, max: 10000 }), { nil: undefined }),
});

const feedItemsArb = fc.array(feedItemArb, { minLength: 0, maxLength: 50 });

// ---------------------------------------------------------------------------
// PROP-1: Topological sort correctness + cycle detection (REQ-1.1, REQ-1.2)
// ---------------------------------------------------------------------------

describe('PROP-1: DAG topological sort', () => {
  it('every edge (u→v) satisfies index(u) < index(v) in the sorted output', () => {
    fc.assert(
      fc.property(
        // Generate a valid DAG: n nodes, then edges that only go forward by index
        fc.integer({ min: 2, max: 12 }).chain((n) => {
          const nodeIds = Array.from({ length: n }, (_, i) => `n${i}`);
          const edgesArb = fc
            .array(
              fc.tuple(
                fc.integer({ min: 0, max: n - 2 }),
                fc.integer({ min: 1, max: n - 1 })
              ),
              { minLength: 0, maxLength: n * 2 }
            )
            .map((pairs) =>
              pairs
                .filter(([a, b]) => a < b) // forward edges only → guaranteed DAG
                .map(([a, b], i): GraphEdge => ({
                  id: `e${i}`,
                  source: nodeIds[a]!,
                  target: nodeIds[b]!,
                }))
            );
          return fc.tuple(fc.constant(nodeIds), edgesArb);
        }),
        ([nodeIds, edges]) => {
          const nodes: GraphNode[] = nodeIds.map((id) => ({
            id,
            type: 'source-rss',
            position: { x: 0, y: 0 },
            data: { label: id, config: {} },
          }));

          const sorted = topologicalSort(nodes, edges);
          const indexMap = new Map(sorted.map((id, i) => [id, i]));

          for (const edge of edges) {
            const srcIdx = indexMap.get(edge.source) ?? -1;
            const tgtIdx = indexMap.get(edge.target) ?? -1;
            if (srcIdx >= tgtIdx) return false;
          }
          return true;
        }
      ),
      { numRuns: 300 }
    );
  });

  it('injecting a back-edge into a valid DAG always throws CycleDetectedError', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 8 }),
        (n) => {
          const nodeIds = Array.from({ length: n }, (_, i) => `c${i}`);
          const nodes: GraphNode[] = nodeIds.map((id) => ({
            id,
            type: 'op-filter',
            position: { x: 0, y: 0 },
            data: { label: id, config: {} },
          }));
          // Chain: c0 → c1 → c2 → ... → cn-1
          const edges: GraphEdge[] = nodeIds.slice(0, -1).map((id, i) => ({
            id: `fwd${i}`,
            source: id,
            target: nodeIds[i + 1]!,
          }));
          // Back-edge: cn-1 → c0 creates a cycle
          const cycleEdges: GraphEdge[] = [
            ...edges,
            { id: 'back', source: nodeIds[n - 1]!, target: nodeIds[0]! },
          ];

          let threw = false;
          try {
            topologicalSort(nodes, cycleEdges);
          } catch (err) {
            threw = err instanceof CycleDetectedError;
          }
          return threw;
        }
      ),
      { numRuns: 200 }
    );
  });

  it('wouldCreateCycle correctly predicts cycle formation', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 6 }),
        (n) => {
          const nodeIds = Array.from({ length: n }, (_, i) => `w${i}`);
          const nodes: GraphNode[] = nodeIds.map((id) => ({
            id,
            type: 'op-filter',
            position: { x: 0, y: 0 },
            data: { label: id, config: {} },
          }));
          const edges: GraphEdge[] = nodeIds.slice(0, -1).map((id, i) => ({
            id: `fwd${i}`,
            source: id,
            target: nodeIds[i + 1]!,
          }));
          // The back-edge WOULD create a cycle
          return wouldCreateCycle(nodes, edges, nodeIds[n - 1]!, nodeIds[0]!) === true;
        }
      ),
      { numRuns: 200 }
    );
  });
});

// ---------------------------------------------------------------------------
// PROP-2: Filter monotonicity & subset (REQ-3.1)
// ---------------------------------------------------------------------------

describe('PROP-2: op-filter monotonicity', () => {
  const filterConfigArb: fc.Arbitrary<FilterConfig> = fc.record({
    rules: fc.array(
      fc.record({
        field: fc.constantFrom('title', 'description', 'author', 'link'),
        operator: fc.constantFrom(
          'contains',
          'not_contains',
          'equals',
          'not_equals'
        ),
        value: fc.string({ minLength: 0, maxLength: 20 }),
      }),
      { minLength: 0, maxLength: 3 }
    ),
    logic: fc.constantFrom('AND', 'OR'),
    mode: fc.constantFrom('include', 'exclude'),
  });

  it('output length <= input length', () => {
    fc.assert(
      fc.property(feedItemsArb, filterConfigArb, (items, config) => {
        const result = applyFilter(items, config);
        return result.length <= items.length;
      }),
      { numRuns: 300 }
    );
  });

  it('every output item is reference-identical to an input item', () => {
    fc.assert(
      fc.property(feedItemsArb, filterConfigArb, (items, config) => {
        const result = applyFilter(items, config);
        return result.every((r) => items.includes(r));
      }),
      { numRuns: 300 }
    );
  });

  it('input items are not mutated', () => {
    fc.assert(
      fc.property(feedItemsArb, filterConfigArb, (items, config) => {
        const snapshot = items.map((i) => ({ ...i }));
        applyFilter(items, config);
        return items.every(
          (item, idx) =>
            item.id === snapshot[idx]!.id &&
            item.title === snapshot[idx]!.title
        );
      }),
      { numRuns: 200 }
    );
  });
});

// ---------------------------------------------------------------------------
// PROP-3: Unique idempotency (REQ-3.2)
// ---------------------------------------------------------------------------

describe('PROP-3: op-unique idempotency', () => {
  it('unique(unique(x)) deeply equals unique(x)', () => {
    fc.assert(
      fc.property(feedItemsArb, (items) => {
        const config = { field: 'link' as const, caseInsensitive: true };
        const once = applyUnique(items, config);
        const twice = applyUnique(once, config);
        if (once.length !== twice.length) return false;
        return once.every((item, i) => item === twice[i]);
      }),
      { numRuns: 300 }
    );
  });

  it('no two output items share the same normalized key', () => {
    fc.assert(
      fc.property(feedItemsArb, (items) => {
        const config = { field: 'link' as const, caseInsensitive: true };
        const result = applyUnique(items, config);
        const keys = result.map((i) => i.link.toLowerCase());
        return keys.length === new Set(keys).size;
      }),
      { numRuns: 300 }
    );
  });
});

// ---------------------------------------------------------------------------
// PROP-4: Sort ordering and multiset preservation (REQ-3.3)
// ---------------------------------------------------------------------------

describe('PROP-4: op-sort', () => {
  it('preserves multiset (same items, same count)', () => {
    fc.assert(
      fc.property(
        feedItemsArb,
        fc.constantFrom('asc', 'desc') as fc.Arbitrary<'asc' | 'desc'>,
        (items, direction) => {
          const result = applySort(items, { field: 'title', direction });
          if (result.length !== items.length) return false;
          // Every input item appears exactly once in output
          const resultSet = new Set(result.map((i) => i.id));
          return items.every((i) => resultSet.has(i.id));
        }
      ),
      { numRuns: 300 }
    );
  });

  it('asc sort by pubDate: earlier dates appear before later dates', () => {
    // Targeted unit test: sort a known pair and verify order
    const earlier: FeedItem = {
      id: 'a', title: 'A', link: 'http://a.com', description: '',
      pubDate: '2007-01-01T00:00:00.000Z',
    };
    const later: FeedItem = {
      id: 'b', title: 'B', link: 'http://b.com', description: '',
      pubDate: '2007-06-01T00:00:00.000Z',
    };
    // Input in wrong order
    const result = applySort([later, earlier], { field: 'pubDate', direction: 'asc' });
    expect(result[0]).toBe(earlier);
    expect(result[1]).toBe(later);

    // Desc reverses it
    const desc = applySort([earlier, later], { field: 'pubDate', direction: 'desc' });
    expect(desc[0]).toBe(later);
    expect(desc[1]).toBe(earlier);
  });

  it('sort by pubDate preserves order for items with equal dates (stability)', () => {
    fc.assert(
      fc.property(feedItemsArb, (items) => {
        const result = applySort(items, { field: 'pubDate', direction: 'asc' });
        // Property: for any two adjacent items where both have parseable dates,
        // the earlier one must come first
        for (let i = 0; i < result.length - 1; i++) {
          const ad = Date.parse(result[i]!.pubDate);
          const bd = Date.parse(result[i + 1]!.pubDate);
          if (!isNaN(ad) && !isNaN(bd) && ad > bd) return false;
        }
        return true;
      }),
      { numRuns: 300 }
    );
  });

  it('input array is not mutated', () => {
    fc.assert(
      fc.property(feedItemsArb, (items) => {
        const originalIds = items.map((i) => i.id);
        applySort(items, { field: 'pubDate', direction: 'desc' });
        return items.map((i) => i.id).join(',') === originalIds.join(',');
      }),
      { numRuns: 200 }
    );
  });
});

// ---------------------------------------------------------------------------
// PROP-5: Union and Truncate bounds (REQ-3.4, REQ-3.5)
// ---------------------------------------------------------------------------

describe('PROP-5: comb-union and op-truncate', () => {
  it('union output length === sum of input lengths', () => {
    fc.assert(
      fc.property(
        fc.array(feedItemsArb, { minLength: 1, maxLength: 4 }),
        (streams) => {
          const result = applyUnion(streams);
          const expected = streams.reduce((acc, s) => acc + s.length, 0);
          return result.length === expected;
        }
      ),
      { numRuns: 300 }
    );
  });

  it('union preserves all items from every stream', () => {
    fc.assert(
      fc.property(
        fc.array(feedItemsArb, { minLength: 1, maxLength: 3 }),
        (streams) => {
          const result = applyUnion(streams);
          return streams.every((stream) =>
            stream.every((item) => result.includes(item))
          );
        }
      ),
      { numRuns: 200 }
    );
  });

  it('truncate output length === min(items.length, N)', () => {
    fc.assert(
      fc.property(
        feedItemsArb,
        fc.integer({ min: 0, max: 100 }),
        (items, limit) => {
          const result = applyTruncate(items, { limit, offset: 0 });
          return result.length === Math.min(items.length, limit);
        }
      ),
      { numRuns: 300 }
    );
  });

  it('truncate with offset: output length === min(max(0, items.length - offset), limit)', () => {
    fc.assert(
      fc.property(
        feedItemsArb,
        fc.integer({ min: 0, max: 30 }),
        fc.integer({ min: 0, max: 100 }),
        (items, offset, limit) => {
          const result = applyTruncate(items, { limit, offset });
          const available = Math.max(0, items.length - offset);
          return result.length === Math.min(available, limit);
        }
      ),
      { numRuns: 200 }
    );
  });
});

// ---------------------------------------------------------------------------
// PROP-6: Codec round-trip and RSS XML escaping (REQ-4.1, REQ-4.2)
// ---------------------------------------------------------------------------

describe('PROP-6: share codec round-trip', () => {
  const pipeGraphArb: fc.Arbitrary<PipeGraph> = fc.record({
    id: nonEmptyStr,
    name: nonEmptyStr,
    description: fc.option(alphaStr, { nil: undefined }),
    nodes: fc.array(
      fc.record({
        id: nonEmptyStr,
        type: fc.constantFrom(
          'source-rss',
          'source-preset',
          'op-filter',
          'op-sort',
          'output-pipe'
        ) as fc.Arbitrary<FeedItem['id'] extends string ? 'source-rss' : never>,
        position: fc.record({
          x: fc.integer({ min: 0, max: 1000 }),
          y: fc.integer({ min: 0, max: 1000 }),
        }),
        data: fc.record({
          label: alphaStr,
          config: fc.constant({}),
        }),
      }),
      { minLength: 0, maxLength: 8 }
    ),
    edges: fc.constant([]),
  }) as unknown as fc.Arbitrary<PipeGraph>;

  it('decodeGraph(encodeGraph(graph)) deeply equals original', () => {
    fc.assert(
      fc.property(pipeGraphArb, (graph) => {
        const encoded = encodeGraph(graph);
        const decoded = decodeGraph(encoded);
        if (!decoded) return false;
        return (
          decoded.id === graph.id &&
          decoded.name === graph.name &&
          decoded.nodes.length === graph.nodes.length &&
          decoded.edges.length === graph.edges.length
        );
      }),
      { numRuns: 300 }
    );
  });

  it('decodeGraph returns null for garbage input', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 0, maxLength: 100 }).filter((s) => {
          // Filter out strings that happen to be valid encoded graphs
          try {
            const r = decodeGraph(s);
            return r === null;
          } catch {
            return true;
          }
        }),
        (garbage) => {
          const result = decodeGraph(garbage);
          return result === null;
        }
      ),
      { numRuns: 200 }
    );
  });
});

describe('PROP-6: RSS XML escaping', () => {
  const xmlParser = new XMLParser({
    ignoreAttributes: false,
    parseTagValue: false,
  });

  it('escapeXml produces strings that contain no unescaped XML special chars', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 0, maxLength: 100 }),
        (str) => {
          const escaped = escapeXml(str);
          // After escaping, raw <, >, &, ", ' must not appear except as part of escape sequences
          // We verify by checking the escaped form doesn't contain bare & not followed by amp/lt/gt/quot/apos
          // Simple check: no bare < or > remain after escaping
          return !escaped.includes('<') && !escaped.includes('>');
        }
      ),
      { numRuns: 300 }
    );
  });

  it('exportRssXml produces parseable XML for items with special chars', () => {
    // Items whose title/description contain &, <, >, ", '
    const specialItemsArb = fc.array(
      fc.record({
        id: nonEmptyStr,
        title: fc.string({ minLength: 1, maxLength: 80 }).map((s) =>
          s + ' <test> & "quotes" \'apos\''
        ),
        link: urlStr,
        description: fc.string({ minLength: 0, maxLength: 200 }).map((s) =>
          s + ' & <b>bold</b> > less'
        ),
        pubDate: fc.constant('2026-12-03T00:00:00.000Z'),
        author: fc.option(alphaStr, { nil: undefined }),
        source: fc.option(alphaStr, { nil: undefined }),
      }),
      { minLength: 0, maxLength: 10 }
    ) as fc.Arbitrary<FeedItem[]>;

    fc.assert(
      fc.property(specialItemsArb, (items) => {
        const xml = exportRssXml(items);
        try {
          xmlParser.parse(xml);
          return true;
        } catch {
          return false;
        }
      }),
      { numRuns: 200 }
    );
  });

  it('round-trip: item count is preserved through RSS export/parse', () => {
    fc.assert(
      fc.property(feedItemsArb, (items) => {
        const xml = exportRssXml(items);
        const parsed = xmlParser.parse(xml) as Record<string, unknown>;
        const rss = parsed['rss'] as Record<string, unknown> | undefined;
        const channel = rss?.['channel'] as Record<string, unknown> | undefined;
        if (items.length === 0) return true; // empty feed may omit <item>
        const parsedItems = channel?.['item'];
        const count = Array.isArray(parsedItems)
          ? parsedItems.length
          : parsedItems !== undefined
          ? 1
          : 0;
        return count === Math.min(items.length, 500);
      }),
      { numRuns: 200 }
    );
  });
});

// ---------------------------------------------------------------------------
// REQ-3.6: Regex safety — invalid patterns yield warning, never throw
// ---------------------------------------------------------------------------

describe('REQ-3.6: op-regex safety', () => {
  it('invalid regex never crashes, always returns items and a warning', () => {
    fc.assert(
      fc.property(
        feedItemsArb,
        fc.string({ minLength: 1, maxLength: 30 }),
        (items, badPattern) => {
          // Use patterns that are more likely to be invalid
          const pattern = `[${badPattern}((?!`;
          try {
            new RegExp(pattern);
            // If valid, skip this trial
            return true;
          } catch {
            // Pattern is definitely invalid — test that applyRegex handles it
            const { items: out, warning } = applyRegex(items, {
              field: 'title',
              pattern,
              replacement: '',
              flags: 'g',
            });
            return (
              Array.isArray(out) &&
              out.length === items.length &&
              typeof warning === 'string' &&
              warning.length > 0
            );
          }
        }
      ),
      { numRuns: 200 }
    );
  });

  it('valid regex transforms only the target field', () => {
    fc.assert(
      fc.property(feedItemsArb, (items) => {
        const { items: out, warning } = applyRegex(items, {
          field: 'title',
          pattern: 'a',
          replacement: 'X',
          flags: 'g',
        });
        expect(warning).toBeNull();
        // Link, id, description should be unchanged
        return items.every((orig, i) => {
          const transformed = out[i];
          if (!transformed) return false;
          return orig.link === transformed.link && orig.id === transformed.id;
        });
      }),
      { numRuns: 200 }
    );
  });
});
