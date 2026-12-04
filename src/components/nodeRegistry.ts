// Node metadata registry — icon, color, inspector field definitions.
// Step 5 of SKILL.md: register new node types here.

import { PipeNodeType } from '../engine/types.js';

export interface FieldDef {
  key: string;
  label: string;
  type: 'text' | 'url' | 'number' | 'select' | 'toggle' | 'rules';
  placeholder?: string;
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
  default?: string | number | boolean;
}

export interface NodeMeta {
  type: PipeNodeType;
  label: string;
  category: 'source' | 'operator' | 'combiner' | 'output';
  color: string;        // Tailwind bg class
  borderColor: string;  // Tailwind border class
  iconName: string;     // lucide-react icon name
  description: string;
  fields: FieldDef[];
  maxInputs: number;
  maxOutputs: number;
}

export const NODE_REGISTRY: Record<PipeNodeType, NodeMeta> = {
  'source-github-issues': {
    type: 'source-github-issues',
    label: 'GitHub Repo Issues',
    category: 'source',
    color: 'bg-indigo-950',
    borderColor: 'border-indigo-500',
    iconName: 'GitPullRequest',
    description: 'Fetch open issues from any GitHub repo. Requires CORS proxy.',
    fields: [
      {
        key: 'owner',
        label: 'GitHub Owner',
        type: 'text',
        placeholder: 'vitejs',
      },
      {
        key: 'repo',
        label: 'Repo Name',
        type: 'text',
        placeholder: 'vite',
      },
    ],
    maxInputs: 0,
    maxOutputs: 1,
  },

  'source-rss': {
    type: 'source-rss',
    label: 'Fetch Feed',
    category: 'source',
    color: 'bg-emerald-950',
    borderColor: 'border-emerald-500',
    iconName: 'Rss',
    description: 'Fetch and parse any RSS 2.0 or Atom feed via the CORS proxy.',
    fields: [
      {
        key: 'url',
        label: 'Feed URL',
        type: 'url',
        placeholder: 'https://hnrss.org/frontpage',
      },
    ],
    maxInputs: 0,
    maxOutputs: 1,
  },

  'source-json': {
    type: 'source-json',
    label: 'Fetch JSON',
    category: 'source',
    color: 'bg-teal-950',
    borderColor: 'border-teal-500',
    iconName: 'Braces',
    description: 'Fetch a JSON endpoint and extract an array at an optional dot-path.',
    fields: [
      {
        key: 'url',
        label: 'JSON URL',
        type: 'url',
        placeholder: 'https://api.example.com/data',
      },
      {
        key: 'arrayPath',
        label: 'Array path (optional)',
        type: 'text',
        placeholder: 'hits or data.children',
      },
    ],
    maxInputs: 0,
    maxOutputs: 1,
  },

  'source-preset': {
    type: 'source-preset',
    label: 'Preset Feed',
    category: 'source',
    color: 'bg-cyan-950',
    borderColor: 'border-cyan-500',
    iconName: 'Zap',
    description: 'Zero-latency live feed with offline snapshot fallback.',
    fields: [
      {
        key: 'preset',
        label: 'Preset',
        type: 'select',
        options: [
          { value: 'hacker-news-top', label: '🔥 Hacker News Top' },
          { value: 'arxiv-cs-ai', label: '🧪 ArXiv cs.AI' },
          { value: 'github-releases-vite', label: '⚡ GitHub: Vite Releases' },
          { value: 'github-releases-react', label: '⚛️ GitHub: React Releases' },
          { value: 'open-meteo-weather', label: '🌤 Open-Meteo Weather' },
        ],
        default: 'hacker-news-top',
      },
    ],
    maxInputs: 0,
    maxOutputs: 1,
  },

  'op-filter': {
    type: 'op-filter',
    label: 'Filter',
    category: 'operator',
    color: 'bg-violet-950',
    borderColor: 'border-violet-500',
    iconName: 'Filter',
    description: 'Include or exclude items matching field conditions.',
    fields: [
      {
        key: 'rules',
        label: 'Filter Rules',
        type: 'rules',
      },
      {
        key: 'logic',
        label: 'Match Logic',
        type: 'select',
        options: [
          { value: 'AND', label: 'ALL rules (AND)' },
          { value: 'OR', label: 'ANY rule (OR)' },
        ],
        default: 'AND',
      },
      {
        key: 'mode',
        label: 'Mode',
        type: 'select',
        options: [
          { value: 'include', label: 'Include matching' },
          { value: 'exclude', label: 'Exclude matching' },
        ],
        default: 'include',
      },
    ],
    maxInputs: 1,
    maxOutputs: 1,
  },

  'op-regex': {
    type: 'op-regex',
    label: 'Regex',
    category: 'operator',
    color: 'bg-purple-950',
    borderColor: 'border-purple-500',
    iconName: 'Replace',
    description: 'Apply regex find/replace on a chosen field.',
    fields: [
      {
        key: 'field',
        label: 'Target Field',
        type: 'select',
        options: [
          { value: 'title', label: 'title' },
          { value: 'link', label: 'link' },
          { value: 'description', label: 'description' },
          { value: 'author', label: 'author' },
        ],
        default: 'title',
      },
      {
        key: 'pattern',
        label: 'Pattern',
        type: 'text',
        placeholder: '[?&]utm_[^&]*',
      },
      {
        key: 'replacement',
        label: 'Replacement',
        type: 'text',
        placeholder: '(empty to delete)',
      },
      {
        key: 'flags',
        label: 'Flags',
        type: 'text',
        placeholder: 'g',
        default: 'g',
      },
    ],
    maxInputs: 1,
    maxOutputs: 1,
  },

  'op-unique': {
    type: 'op-unique',
    label: 'Unique',
    category: 'operator',
    color: 'bg-indigo-950',
    borderColor: 'border-indigo-500',
    iconName: 'Fingerprint',
    description: 'Remove duplicate items by a chosen field.',
    fields: [
      {
        key: 'field',
        label: 'Key Field',
        type: 'select',
        options: [
          { value: 'link', label: 'link' },
          { value: 'title', label: 'title' },
          { value: 'id', label: 'id' },
        ],
        default: 'link',
      },
      {
        key: 'caseInsensitive',
        label: 'Case-insensitive',
        type: 'toggle',
        default: true,
      },
    ],
    maxInputs: 1,
    maxOutputs: 1,
  },

  'op-sort': {
    type: 'op-sort',
    label: 'Sort',
    category: 'operator',
    color: 'bg-blue-950',
    borderColor: 'border-blue-500',
    iconName: 'ArrowUpDown',
    description: 'Sort items by a chosen field.',
    fields: [
      {
        key: 'field',
        label: 'Sort Field',
        type: 'select',
        options: [
          { value: 'pubDate', label: 'pubDate' },
          { value: 'title', label: 'title' },
          { value: 'score', label: 'score' },
          { value: 'author', label: 'author' },
        ],
        default: 'pubDate',
      },
      {
        key: 'direction',
        label: 'Direction',
        type: 'select',
        options: [
          { value: 'desc', label: 'Newest / Highest first' },
          { value: 'asc', label: 'Oldest / Lowest first' },
        ],
        default: 'desc',
      },
    ],
    maxInputs: 1,
    maxOutputs: 1,
  },

  'op-truncate': {
    type: 'op-truncate',
    label: 'Truncate',
    category: 'operator',
    color: 'bg-sky-950',
    borderColor: 'border-sky-500',
    iconName: 'Scissors',
    description: 'Limit the number of items.',
    fields: [
      {
        key: 'limit',
        label: 'Limit',
        type: 'number',
        min: 1,
        max: 500,
        default: 20,
      },
      {
        key: 'offset',
        label: 'Offset (skip first N)',
        type: 'number',
        min: 0,
        max: 500,
        default: 0,
      },
    ],
    maxInputs: 1,
    maxOutputs: 1,
  },

  'comb-union': {
    type: 'comb-union',
    label: 'Union',
    category: 'combiner',
    color: 'bg-orange-950',
    borderColor: 'border-orange-500',
    iconName: 'GitMerge',
    description: 'Merge up to 4 upstream feeds into one stream.',
    fields: [],
    maxInputs: 4,
    maxOutputs: 1,
  },

  'output-pipe': {
    type: 'output-pipe',
    label: 'Pipe Output',
    category: 'output',
    color: 'bg-rose-950',
    borderColor: 'border-rose-500',
    iconName: 'MonitorPlay',
    description: 'Displays the final feed. Export as RSS, JSON, or MCP Server.',
    fields: [],
    maxInputs: 1,
    maxOutputs: 0,
  },
};

export const NODE_CATEGORIES = {
  source: ['source-github-issues', 'source-preset', 'source-rss', 'source-json'] as PipeNodeType[],
  operator: ['op-filter', 'op-regex', 'op-unique', 'op-sort', 'op-truncate'] as PipeNodeType[],
  combiner: ['comb-union'] as PipeNodeType[],
  output: ['output-pipe'] as PipeNodeType[],
};
