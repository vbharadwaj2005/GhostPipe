// Tombstone Gallery — Halloween graveyard preset picker.

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog.js';
import { ScrollArea } from './ui/scroll-area.js';
import { cn } from '../lib/utils.js';
import { TOMBSTONE_PRESETS } from '../data/presets.js';
import type { PipeGraph } from '../engine/types.js';

interface TombstoneModalProps {
  onLoad: (graph: PipeGraph) => void;
  onClose: () => void;
}

export function TombstoneModal({ onLoad, onClose }: TombstoneModalProps) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-halloween-bone">
            <span className="text-xl">🪦</span>
            <span>Tombstone Gallery</span>
          </DialogTitle>
          <DialogDescription>
            Pre-wired classic pipes from 2007–2009. Load any in one click.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-1 max-h-[55vh]">
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {TOMBSTONE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => { onLoad(preset.graph); onClose(); }}
                className={cn(
                  'text-left p-4 rounded-xl cursor-pointer group tombstone-card',
                  'border border-halloween-bone/10 bg-halloween-grave',
                  'hover:border-halloween-orange/50',
                  'transition-all duration-200',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-halloween-orange',
                )}
              >
                {/* Emoji + year */}
                <div className="flex items-start justify-between mb-2.5">
                  <span className="text-2xl group-hover:animate-float inline-block">
                    {preset.emoji}
                  </span>
                  <span className={cn(
                    'text-[9px] font-mono px-1.5 py-0.5 rounded',
                    'bg-halloween-shadow border border-halloween-bone/10 text-halloween-ash',
                  )}>
                    {preset.year}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-halloween-bone group-hover:text-halloween-orange transition-colors">
                  {preset.name}
                </h3>

                <p className="text-[10px] text-halloween-wire font-mono mt-1">
                  {preset.tagline}
                </p>

                <p className="text-[11px] text-halloween-bone/50 mt-2 leading-relaxed">
                  {preset.description}
                </p>

                <div className="mt-3 flex items-center gap-3 pt-2 border-t border-halloween-bone/5">
                  <span className="text-[9px] text-halloween-ash font-mono">
                    {preset.graph.nodes.length} nodes
                  </span>
                  <span className="text-[9px] text-halloween-ash font-mono">
                    {preset.graph.edges.length} wires
                  </span>
                  <span className="ml-auto text-[10px] text-halloween-orange font-semibold group-hover:text-halloween-orange-glow transition-colors">
                    Summon →
                  </span>
                </div>
              </button>
            ))}
          </div>
        </ScrollArea>

        <div className="px-5 py-3 border-t border-halloween-bone/8 flex items-center justify-between">
          <p className="text-[10px] text-halloween-ash">
            🕯️ Runs with live feeds + offline fallback
          </p>
          <button
            onClick={onClose}
            className="text-xs text-halloween-ash hover:text-halloween-bone transition-colors px-3 py-1.5 rounded hover:bg-halloween-shadow"
          >
            Dismiss
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
