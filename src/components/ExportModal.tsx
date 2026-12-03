// Export Modal — Halloween themed with shadcn Dialog + Tabs.

import { useState, useMemo } from 'react';
import { Copy, Download, Check, ExternalLink } from 'lucide-react';
import { cn } from '../lib/utils.js';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog.js';
import { Tabs, TabsList, TabsTrigger, TabsContent } from './ui/tabs.js';
import { Button } from './ui/button.js';
import { Badge } from './ui/badge.js';
import { ScrollArea } from './ui/scroll-area.js';
import { exportRssXml } from '../engine/rssExporter.js';
import { exportMcpServer } from '../engine/mcpExporter.js';
import { buildShareUrl } from '../engine/shareCodec.js';
import type { FeedItem, PipeGraph } from '../engine/types.js';

type ExportTab = 'rss' | 'json' | 'share' | 'mcp';

interface ExportModalProps {
  graph: PipeGraph;
  items: FeedItem[];
  onClose: () => void;
}

const TAB_META: Record<ExportTab, { emoji: string; desc: string }> = {
  rss:   { emoji: '📡', desc: 'Valid RSS 2.0 — subscribe in any feed reader.' },
  json:  { emoji: '🧪', desc: 'JSON Feed 1.1 — modern RSS alternative.' },
  share: { emoji: '🔗', desc: 'Graph compressed into URL hash — zero database.' },
  mcp:   { emoji: '🤖', desc: 'Standalone TypeScript MCP Server — your pipe as a live AI tool.' },
};

export function ExportModal({ graph, items, onClose }: ExportModalProps) {
  const [activeTab, setActiveTab] = useState<ExportTab>('rss');
  const [copied, setCopied] = useState(false);

  const rssXml   = useMemo(() => exportRssXml(items, { title: graph.name, description: graph.description }), [items, graph]);
  const jsonFeed = useMemo(() => JSON.stringify({
    version: 'https://jsonfeed.org/version/1.1',
    title: graph.name,
    description: graph.description,
    items: items.map((item) => ({
      id: item.id, title: item.title, url: item.link, summary: item.description,
      date_published: item.pubDate || undefined,
      authors: item.author ? [{ name: item.author }] : undefined,
    })),
  }, null, 2), [items, graph]);
  const shareUrl = useMemo(() => buildShareUrl(graph, window.location.origin + window.location.pathname), [graph]);
  const mcpTs    = useMemo(() => exportMcpServer(graph), [graph]);

  const contentMap: Record<ExportTab, string> = { rss: rssXml, json: jsonFeed, share: shareUrl, mcp: mcpTs };
  const content = contentMap[activeTab];

  const copy = async () => {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const download = () => {
    const fileMap: Record<ExportTab, { name: string; mime: string }> = {
      rss:   { name: `${graph.name}.rss.xml`, mime: 'application/rss+xml' },
      json:  { name: `${graph.name}.json`,    mime: 'application/json' },
      share: { name: `${graph.name}-url.txt`, mime: 'text/plain' },
      mcp:   { name: 'mcp-server.ts',         mime: 'text/plain' },
    };
    const { name, mime } = fileMap[activeTab];
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.click();
    URL.revokeObjectURL(url);
  };

  const tabMeta = TAB_META[activeTab];

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span>💀</span>
            Export Pipe
          </DialogTitle>
          <DialogDescription>
            {items.length} souls harvested · <span className="text-halloween-orange">{graph.name}</span>
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as ExportTab)} className="flex flex-col flex-1 overflow-hidden">
          <TabsList>
            {(['rss', 'json', 'share', 'mcp'] as ExportTab[]).map((tab) => (
              <TabsTrigger key={tab} value={tab} className="flex items-center gap-1.5">
                <span>{TAB_META[tab].emoji}</span>
                <span>{tab === 'rss' ? 'RSS 2.0' : tab === 'json' ? 'JSON' : tab === 'share' ? 'Share' : 'MCP'}</span>
                {tab === 'mcp' && <Badge variant="orange">NEW</Badge>}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* Description */}
          <div className="px-5 py-2 border-b border-halloween-bone/8">
            <p className="text-[11px] text-halloween-ash">
              <span className="mr-1">{tabMeta.emoji}</span>{tabMeta.desc}
            </p>
          </div>

          {/* Content area — same for all tabs */}
          {(['rss', 'json', 'share', 'mcp'] as ExportTab[]).map((tab) => (
            <TabsContent key={tab} value={tab}>
              <ScrollArea className="h-56">
                <pre className={cn(
                  'text-[11px] font-mono whitespace-pre-wrap break-all leading-relaxed',
                  'bg-halloween-void p-4 m-0 text-halloween-bone/70',
                )}>
                  {contentMap[tab]}
                </pre>
              </ScrollArea>
            </TabsContent>
          ))}
        </Tabs>

        {/* Footer */}
        <div className="flex items-center gap-2 px-5 py-3 border-t border-halloween-bone/8">
          <Button
            variant={copied ? 'success' : 'spooky'}
            size="default"
            onClick={copy}
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? 'Copied!' : 'Copy'}
          </Button>

          <Button variant="ghost" size="default" onClick={download}>
            <Download size={13} /> Download
          </Button>

          {activeTab === 'share' && (
            <a
              href={shareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                'inline-flex items-center gap-2 h-8 px-4 rounded-md text-xs font-semibold',
                'border border-halloween-bone/20 text-halloween-bone/60 hover:text-halloween-bone',
                'hover:border-halloween-bone/40 transition-all',
              )}
            >
              <ExternalLink size={13} /> Open
            </a>
          )}

          <button
            onClick={onClose}
            className="ml-auto text-xs text-halloween-ash hover:text-halloween-bone transition-colors"
          >
            Banish
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
