// Tombstone Gallery — 4 pre-wired classic pipe templates
// Each can be loaded with one click in TombstoneModal.

import { PipeGraph } from '../engine/types.js';

export interface TombstonePreset {
  id: string;
  name: string;
  tagline: string;
  description: string;
  emoji: string;
  year: string; // "2007-era" label for authenticity
  graph: PipeGraph;
}

// ---------------------------------------------------------------------------
// Preset 1: 2007 Tech Radar
// HN + ArXiv → Union → Filter "AI" → Unique → Sort by date
// ---------------------------------------------------------------------------

const TECH_RADAR: PipeGraph = {
  id: 'preset-tech-radar',
  name: '2007 Tech Radar',
  description: 'Combine Hacker News & ArXiv AI papers, filter for AI/agents, deduplicate, sort newest first.',
  nodes: [
    {
      id: 'tr-hn',
      type: 'source-preset',
      position: { x: 60, y: 60 },
      data: { label: 'Hacker News Top', config: { preset: 'hacker-news-top' } },
    },
    {
      id: 'tr-arxiv',
      type: 'source-preset',
      position: { x: 300, y: 60 },
      data: { label: 'ArXiv cs.AI', config: { preset: 'arxiv-cs-ai' } },
    },
    {
      id: 'tr-union',
      type: 'comb-union',
      position: { x: 180, y: 200 },
      data: { label: 'Union', config: {} },
    },
    {
      id: 'tr-filter',
      type: 'op-filter',
      position: { x: 180, y: 340 },
      data: {
        label: 'Filter: AI / agent',
        config: {
          rules: [
            { field: 'title', operator: 'contains', value: 'AI' },
            { field: 'title', operator: 'contains', value: 'agent' },
            { field: 'title', operator: 'contains', value: 'LLM' },
            { field: 'title', operator: 'contains', value: 'GPT' },
          ],
          logic: 'OR',
          mode: 'include',
        },
      },
    },
    {
      id: 'tr-unique',
      type: 'op-unique',
      position: { x: 180, y: 480 },
      data: { label: 'Deduplicate by link', config: { field: 'link', caseInsensitive: true } },
    },
    {
      id: 'tr-sort',
      type: 'op-sort',
      position: { x: 180, y: 620 },
      data: { label: 'Sort: newest first', config: { field: 'pubDate', direction: 'desc' } },
    },
    {
      id: 'tr-output',
      type: 'output-pipe',
      position: { x: 180, y: 760 },
      data: { label: 'Pipe Output', config: {} },
    },
  ],
  edges: [
    { id: 'tr-e1', source: 'tr-hn', target: 'tr-union' },
    { id: 'tr-e2', source: 'tr-arxiv', target: 'tr-union' },
    { id: 'tr-e3', source: 'tr-union', target: 'tr-filter' },
    { id: 'tr-e4', source: 'tr-filter', target: 'tr-unique' },
    { id: 'tr-e5', source: 'tr-unique', target: 'tr-sort' },
    { id: 'tr-e6', source: 'tr-sort', target: 'tr-output' },
  ],
};

// ---------------------------------------------------------------------------
// Preset 1: GitHub Issue Triage (NEW - 2009-style)
// GitHub Vite issues → Filter by keyword → Dedupe → Sort by date
// ---------------------------------------------------------------------------

const GITHUB_TRIAGE: PipeGraph = {
  id: 'preset-github-triage',
  name: 'GitHub Issue Triage',
  description: 'Monitor GitHub issues with keyword filtering. Fetches from Vite repo, filters, deduplicates, and sorts.',
  nodes: [
    {
      id: 'gt-github',
      type: 'source-github-issues',
      position: { x: 180, y: 60 },
      data: {
        label: 'GitHub: Vite Issues',
        config: { owner: 'vitejs', repo: 'vite' },
      },
    },
    {
      id: 'gt-filter',
      type: 'op-filter',
      position: { x: 180, y: 200 },
      data: {
        label: 'Filter: bug / feature',
        config: {
          rules: [
            { field: 'title', operator: 'contains', value: 'bug' },
            { field: 'title', operator: 'contains', value: 'feature' },
          ],
          logic: 'OR',
          mode: 'include',
        },
      },
    },
    {
      id: 'gt-unique',
      type: 'op-unique',
      position: { x: 180, y: 340 },
      data: { label: 'Deduplicate by title', config: { field: 'title', caseInsensitive: true } },
    },
    {
      id: 'gt-sort',
      type: 'op-sort',
      position: { x: 180, y: 480 },
      data: { label: 'Sort: newest first', config: { field: 'pubDate', direction: 'desc' } },
    },
    {
      id: 'gt-output',
      type: 'output-pipe',
      position: { x: 180, y: 620 },
      data: { label: 'Pipe Output', config: {} },
    },
  ],
  edges: [
    { id: 'gt-e1', source: 'gt-github', target: 'gt-filter' },
    { id: 'gt-e2', source: 'gt-filter', target: 'gt-unique' },
    { id: 'gt-e3', source: 'gt-unique', target: 'gt-sort' },
    { id: 'gt-e4', source: 'gt-sort', target: 'gt-output' },
  ],
};

// ---------------------------------------------------------------------------
// Preset 2: Ghost Release Watch
// GitHub Vite + React releases → Union → Sort
// ---------------------------------------------------------------------------

const RELEASE_WATCH: PipeGraph = {
  id: 'preset-release-watch',
  name: 'Ghost Release Watch',
  description: 'Monitor Vite and React GitHub releases, merged and sorted by date.',
  nodes: [
    {
      id: 'rw-vite',
      type: 'source-preset',
      position: { x: 60, y: 60 },
      data: { label: 'GitHub: Vite Releases', config: { preset: 'github-releases-vite' } },
    },
    {
      id: 'rw-react',
      type: 'source-preset',
      position: { x: 300, y: 60 },
      data: { label: 'GitHub: React Releases', config: { preset: 'github-releases-react' } },
    },
    {
      id: 'rw-union',
      type: 'comb-union',
      position: { x: 180, y: 200 },
      data: { label: 'Union', config: {} },
    },
    {
      id: 'rw-sort',
      type: 'op-sort',
      position: { x: 180, y: 340 },
      data: { label: 'Sort: newest first', config: { field: 'pubDate', direction: 'desc' } },
    },
    {
      id: 'rw-output',
      type: 'output-pipe',
      position: { x: 180, y: 480 },
      data: { label: 'Pipe Output', config: {} },
    },
  ],
  edges: [
    { id: 'rw-e1', source: 'rw-vite', target: 'rw-union' },
    { id: 'rw-e2', source: 'rw-react', target: 'rw-union' },
    { id: 'rw-e3', source: 'rw-union', target: 'rw-sort' },
    { id: 'rw-e4', source: 'rw-sort', target: 'rw-output' },
  ],
};

// ---------------------------------------------------------------------------
// Preset 3: Clean Signal Digest
// HN → Regex (strip UTM) → Unique → Truncate top 10
// ---------------------------------------------------------------------------

const CLEAN_SIGNAL: PipeGraph = {
  id: 'preset-clean-signal',
  name: 'Clean Signal Digest',
  description: 'Hacker News top stories with UTM tracking params stripped, deduplicated, top 10.',
  nodes: [
    {
      id: 'cs-hn',
      type: 'source-preset',
      position: { x: 180, y: 60 },
      data: { label: 'Hacker News Top', config: { preset: 'hacker-news-top' } },
    },
    {
      id: 'cs-regex',
      type: 'op-regex',
      position: { x: 180, y: 200 },
      data: {
        label: 'Strip UTM params',
        config: {
          field: 'link',
          pattern: '[?&]utm_[^&]*',
          replacement: '',
          flags: 'g',
        },
      },
    },
    {
      id: 'cs-unique',
      type: 'op-unique',
      position: { x: 180, y: 340 },
      data: { label: 'Deduplicate by link', config: { field: 'link', caseInsensitive: true } },
    },
    {
      id: 'cs-trunc',
      type: 'op-truncate',
      position: { x: 180, y: 480 },
      data: { label: 'Top 10', config: { limit: 10, offset: 0 } },
    },
    {
      id: 'cs-output',
      type: 'output-pipe',
      position: { x: 180, y: 620 },
      data: { label: 'Pipe Output', config: {} },
    },
  ],
  edges: [
    { id: 'cs-e1', source: 'cs-hn', target: 'cs-regex' },
    { id: 'cs-e2', source: 'cs-regex', target: 'cs-unique' },
    { id: 'cs-e3', source: 'cs-unique', target: 'cs-trunc' },
    { id: 'cs-e4', source: 'cs-trunc', target: 'cs-output' },
  ],
};

// ---------------------------------------------------------------------------
// Preset 4: Classic Yahoo! .pipe Tombstone (simulated authentic import)
// A graph that matches a real Yahoo Pipes 2007 structure, translated
// ---------------------------------------------------------------------------

const YAHOO_TOMBSTONE: PipeGraph = {
  id: 'preset-yahoo-tombstone',
  name: 'Classic Yahoo! .pipe Tombstone',
  description: 'An authentic 2007-era Yahoo! Pipes graph structure, resurrected. Fetches RSS, filters, and outputs.',
  nodes: [
    {
      id: 'yt-fetch1',
      type: 'source-rss',
      position: { x: 60, y: 60 },
      data: {
        label: 'Fetch Feed: Hacker News',
        config: { url: 'https://hnrss.org/frontpage' },
      },
    },
    {
      id: 'yt-fetch2',
      type: 'source-rss',
      position: { x: 300, y: 60 },
      data: {
        label: 'Fetch Feed: ArXiv AI',
        config: { url: 'https://rss.arxiv.org/rss/cs.AI' },
      },
    },
    {
      id: 'yt-union',
      type: 'comb-union',
      position: { x: 180, y: 200 },
      data: { label: 'Union', config: {} },
    },
    {
      id: 'yt-filter',
      type: 'op-filter',
      position: { x: 180, y: 340 },
      data: {
        label: 'Filter: compiler',
        config: {
          rules: [{ field: 'title', operator: 'contains', value: 'compiler' }],
          logic: 'AND',
          mode: 'include',
        },
      },
    },
    {
      id: 'yt-unique',
      type: 'op-unique',
      position: { x: 180, y: 480 },
      data: { label: 'Unique by URL', config: { field: 'link', caseInsensitive: true } },
    },
    {
      id: 'yt-sort',
      type: 'op-sort',
      position: { x: 180, y: 620 },
      data: { label: 'Sort by date', config: { field: 'pubDate', direction: 'desc' } },
    },
    {
      id: 'yt-trunc',
      type: 'op-truncate',
      position: { x: 180, y: 760 },
      data: { label: 'Truncate: top 15', config: { limit: 15, offset: 0 } },
    },
    {
      id: 'yt-output',
      type: 'output-pipe',
      position: { x: 180, y: 900 },
      data: { label: 'Pipe Output', config: {} },
    },
  ],
  edges: [
    { id: 'yt-e1', source: 'yt-fetch1', target: 'yt-union' },
    { id: 'yt-e2', source: 'yt-fetch2', target: 'yt-union' },
    { id: 'yt-e3', source: 'yt-union', target: 'yt-filter' },
    { id: 'yt-e4', source: 'yt-filter', target: 'yt-unique' },
    { id: 'yt-e5', source: 'yt-unique', target: 'yt-sort' },
    { id: 'yt-e6', source: 'yt-sort', target: 'yt-trunc' },
    { id: 'yt-e7', source: 'yt-trunc', target: 'yt-output' },
  ],
};

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

export const TOMBSTONE_PRESETS: TombstonePreset[] = [
  {
    id: 'github-triage',
    name: 'GitHub Issue Triage',
    tagline: 'GitHub issues → filter → dedupe → sort',
    description: 'Monitor GitHub issues with keyword filtering. Fetches from Vite repo, filters for bug/feature keywords, deduplicates, and sorts newest first.',
    emoji: '🐛',
    year: '2009-style',
    graph: GITHUB_TRIAGE,
  },
  {
    id: 'tech-radar',
    name: '2007 Tech Radar',
    tagline: 'HN + ArXiv → filter AI → dedupe → sort',
    description: 'Combines Hacker News and ArXiv AI papers, filters for AI/agent/LLM topics, deduplicates, and sorts newest first.',
    emoji: '📡',
    year: 'circa 2007',
    graph: TECH_RADAR,
  },
  {
    id: 'release-watch',
    name: 'Ghost Release Watch',
    tagline: 'Vite + React releases → merged → sorted',
    description: 'Monitor Vite and React GitHub releases side-by-side, merged into a single chronological feed.',
    emoji: '👻',
    year: 'circa 2008',
    graph: RELEASE_WATCH,
  },
  {
    id: 'clean-signal',
    name: 'Clean Signal Digest',
    tagline: 'HN → strip UTM → dedupe → top 10',
    description: 'Hacker News with tracking parameters stripped via regex, deduplicated, capped at 10 items.',
    emoji: '🔮',
    year: 'circa 2009',
    graph: CLEAN_SIGNAL,
  },
  {
    id: 'yahoo-tombstone',
    name: 'Classic .pipe Tombstone',
    tagline: 'Authentic Yahoo! Pipes 2007 structure',
    description: 'An authentic 2007-era Yahoo! Pipes graph, faithfully resurrected. Fetches two RSS feeds, filters, deduplicates, sorts, truncates.',
    emoji: '🪦',
    year: '2007 original',
    graph: YAHOO_TOMBSTONE,
  },
];
