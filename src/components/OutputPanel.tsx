// Live output panel — Halloween feed cards.

import { ExternalLink, Calendar, User } from 'lucide-react';
import { cn } from '../lib/utils.js';
import { ScrollArea } from './ui/scroll-area.js';
import type { FeedItem } from '../engine/types.js';

function safeHref(url: string): string {
  if (!url) return '#';
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? url : '#';
  } catch { return '#'; }
}

interface OutputPanelProps {
  items: FeedItem[];
  isRunning: boolean;
}

export function OutputPanel({ items, isRunning }: OutputPanelProps) {
  if (isRunning) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center space-y-3">
          <div className="text-3xl animate-cauldron-bubble">🧙</div>
          <p className="text-xs text-halloween-ash">Brewing your feed…</p>
          <div className="flex gap-1 justify-center">
            {[0,1,2].map((i) => (
              <div
                key={i}
                className="w-1.5 h-1.5 rounded-full bg-halloween-slime animate-ember"
                style={{ animationDelay: `${i * 0.2}s` }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center space-y-2 max-w-xs px-4">
          <p className="text-3xl animate-float inline-block">👻</p>
          <p className="text-sm font-medium text-halloween-bone/30">The void awaits</p>
          <p className="text-[11px] text-halloween-ash leading-relaxed">
            Connect an output-pipe node and click Run Pipe to harvest your feed.
          </p>
        </div>
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="p-3 space-y-2">
        <p className="text-[9px] text-halloween-ash uppercase tracking-widest font-semibold px-1 flex items-center gap-1.5">
          <span className="text-halloween-slime">●</span>
          {items.length} items harvested
        </p>
        {items.map((item, i) => (
          <article
            key={item.id || i}
            className={cn(
              'rounded-lg p-3 group',
              'border border-halloween-bone/8 bg-halloween-grave',
              'hover:border-halloween-orange/30 transition-all duration-150',
            )}
          >
            <a
              href={safeHref(item.link || '')}
              target="_blank"
              rel="noopener noreferrer"
              className="block"
            >
              <h3 className={cn(
                'text-[11px] font-semibold leading-snug line-clamp-2',
                'text-halloween-bone/80 group-hover:text-halloween-orange transition-colors',
              )}>
                {item.title || '(no title)'}
              </h3>
            </a>

            {item.description && (
              <p className="text-[10px] text-halloween-bone/40 mt-1 leading-relaxed line-clamp-2">
                {item.description}
              </p>
            )}

            <div className="flex items-center gap-3 mt-2 text-[9px] text-halloween-ash font-mono">
              {item.pubDate && (
                <span className="flex items-center gap-0.5">
                  <Calendar size={8} />
                  {new Date(item.pubDate).toLocaleDateString()}
                </span>
              )}
              {item.author && (
                <span className="flex items-center gap-0.5 truncate max-w-[90px]">
                  <User size={8} />
                  {item.author}
                </span>
              )}
              {item.link && (
                <a
                  href={safeHref(item.link)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto flex items-center gap-0.5 hover:text-halloween-wire transition-colors"
                >
                  <ExternalLink size={8} /> Open
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
    </ScrollArea>
  );
}
