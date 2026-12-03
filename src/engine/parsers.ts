// REQ-2.1 — RSS 2.0 / Atom XML normalizer
// Pure TypeScript — zero DOM/React imports.

import { XMLParser } from 'fast-xml-parser';
import { FeedItem } from './types.js';

// Hard cap on items returned from any single feed — prevents memory exhaustion
// from adversarial feeds with thousands of tiny entries within the 2MB proxy cap.
const MAX_ITEMS_PER_FEED = 500;

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  parseTagValue: false,
  trimValues: true,
  // Disable entity processing to prevent XML entity expansion (billion laughs) attacks
  processEntities: false,
  htmlEntities: false,
  isArray: (tagName) =>
    ['item', 'entry', 'link', 'category', 'author'].includes(tagName),
});

// ---------------------------------------------------------------------------
// Main entry point — dispatches to RSS or Atom parser
// ---------------------------------------------------------------------------

export function parseFeed(xml: string, sourceUrl = ''): FeedItem[] {
  try {
    const doc = xmlParser.parse(xml) as Record<string, unknown>;

    // Atom feed
    if ('feed' in doc) {
      return parseAtom(doc['feed'] as Record<string, unknown>, sourceUrl);
    }

    // RSS 2.0
    if ('rss' in doc) {
      const rss = doc['rss'] as Record<string, unknown>;
      const channel = rss['channel'] as Record<string, unknown> | undefined;
      if (channel) return parseRss(channel, sourceUrl);
    }

    // RDF/RSS 1.0
    if ('rdf:RDF' in doc || 'rdf' in doc) {
      const rdf = (doc['rdf:RDF'] ?? doc['rdf']) as Record<string, unknown>;
      return parseRdf(rdf, sourceUrl);
    }

    return [];
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// RSS 2.0 parser
// ---------------------------------------------------------------------------

function parseRss(channel: Record<string, unknown>, sourceUrl: string): FeedItem[] {
  const items = channel['item'];
  if (!Array.isArray(items)) return [];

  return items.slice(0, MAX_ITEMS_PER_FEED).map((raw: unknown, i) => {
    const item = raw as Record<string, unknown>;
    return {
      id: getString(item, 'guid') || getString(item, 'link') || `rss-${sourceUrl}-${i}`,
      title: getString(item, 'title') || '(no title)',
      link: extractLink(item['link']) || getString(item, 'guid') || '',
      description: stripHtmlTags(getString(item, 'description') || getString(item, 'summary') || ''),
      pubDate: normalizeDate(getString(item, 'pubDate') || getString(item, 'dc:date') || ''),
      author: getString(item, 'author') || getString(item, 'dc:creator') || '',
      source: sourceUrl,
      raw: item,
    };
  });
}

// ---------------------------------------------------------------------------
// Atom parser
// ---------------------------------------------------------------------------

function parseAtom(feed: Record<string, unknown>, sourceUrl: string): FeedItem[] {
  const entries = feed['entry'];
  if (!Array.isArray(entries)) return [];

  return entries.slice(0, MAX_ITEMS_PER_FEED).map((raw: unknown, i) => {
    const entry = raw as Record<string, unknown>;

    // Atom <id>
    const id = getString(entry, 'id') || `atom-${sourceUrl}-${i}`;

    // Atom <link> can be array of objects with @_href
    const link = extractAtomLink(entry['link']) || id;

    // Atom <content> or <summary>
    const content = getString(entry, 'content') || getString(entry, 'summary') || '';

    // Atom <author> is an object with <name>
    let author = '';
    const authorField = entry['author'];
    if (Array.isArray(authorField) && authorField.length > 0) {
      const a = authorField[0] as Record<string, unknown>;
      author = getString(a, 'name') || '';
    } else if (authorField && typeof authorField === 'object') {
      author = getString(authorField as Record<string, unknown>, 'name') || '';
    }

    return {
      id,
      title: getString(entry, 'title') || '(no title)',
      link,
      description: stripHtmlTags(content),
      pubDate: normalizeDate(getString(entry, 'updated') || getString(entry, 'published') || ''),
      author,
      source: sourceUrl,
      raw: entry,
    };
  });
}

// ---------------------------------------------------------------------------
// RDF/RSS 1.0 parser
// ---------------------------------------------------------------------------

function parseRdf(rdf: Record<string, unknown>, sourceUrl: string): FeedItem[] {
  const items = rdf['item'];
  if (!Array.isArray(items)) return [];

  return items.slice(0, MAX_ITEMS_PER_FEED).map((raw: unknown, i) => {
    const item = raw as Record<string, unknown>;
    return {
      id: getString(item, 'link') || `rdf-${sourceUrl}-${i}`,
      title: getString(item, 'title') || '(no title)',
      link: getString(item, 'link') || '',
      description: stripHtmlTags(getString(item, 'description') || ''),
      pubDate: normalizeDate(getString(item, 'dc:date') || ''),
      author: getString(item, 'dc:creator') || '',
      source: sourceUrl,
      raw: item,
    };
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getString(obj: Record<string, unknown>, key: string): string {
  const val = obj[key];
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number') return String(val);
  if (val !== null && typeof val === 'object') {
    // fast-xml-parser sometimes wraps text in { '#text': '...' }
    const text = (val as Record<string, unknown>)['#text'];
    if (typeof text === 'string') return text.trim();
  }
  return '';
}

function extractLink(link: unknown): string {
  if (typeof link === 'string') return link.trim();
  if (Array.isArray(link) && link.length > 0) {
    const first = link[0] as unknown;
    if (typeof first === 'string') return first.trim();
    if (first !== null && typeof first === 'object') {
      return getString(first as Record<string, unknown>, '#text');
    }
  }
  if (link !== null && typeof link === 'object') {
    return getString(link as Record<string, unknown>, '#text');
  }
  return '';
}

function extractAtomLink(link: unknown): string {
  if (typeof link === 'string') return link.trim();
  if (Array.isArray(link)) {
    // Prefer alternate link
    for (const l of link) {
      const obj = l as Record<string, unknown>;
      if (obj['@_rel'] === 'alternate' || !obj['@_rel']) {
        return (typeof obj['@_href'] === 'string' ? obj['@_href'] : '') || '';
      }
    }
  }
  if (link !== null && typeof link === 'object') {
    const obj = link as Record<string, unknown>;
    return typeof obj['@_href'] === 'string' ? obj['@_href'] : '';
  }
  return '';
}

function normalizeDate(raw: string): string {
  if (!raw) return '';
  const d = new Date(raw);
  if (isNaN(d.getTime())) return raw; // keep original if unparseable
  return d.toISOString();
}

// Very lightweight HTML stripper — avoids innerHTML / DOM.
// OUTPUT IS PLAIN TEXT ONLY — not safe for innerHTML/dangerouslySetInnerHTML.
// If HTML rendering is ever needed, replace with DOMPurify.
function stripHtmlTags(html: string): string {
  // Bound input length before regex work to prevent ReDoS on adversarial feeds
  const bounded = html.length > 10_000 ? html.slice(0, 10_000) : html;
  return bounded
    .replace(/<[^>]*>/g, '')   // [^>]* (not [^>]+) handles empty tags; * avoids backtrack on missing >
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
