// Left sidebar palette — drag nodes onto the haunted canvas.

import { useCallback, useState } from 'react';
import {
  Rss, Braces, Zap, Filter, Replace, Fingerprint,
  ArrowUpDown, Scissors, GitMerge, MonitorPlay,
  ChevronDown, ChevronRight,
} from 'lucide-react';
import { cn } from '../lib/utils.js';
import { NODE_REGISTRY, NODE_CATEGORIES } from './nodeRegistry.js';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip.js';
import type { PipeNodeType } from '../engine/types.js';

const ICONS: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  Rss, Braces, Zap, Filter, Replace, Fingerprint,
  ArrowUpDown, Scissors, GitMerge, MonitorPlay,
};

const CATEGORY_META: Record<string, { label: string; emoji: string; color: string }> = {
  source:   { label: 'Sources',   emoji: '🕷️', color: 'text-halloween-slime' },
  operator: { label: 'Operators', emoji: '⚗️', color: 'text-halloween-glow' },
  combiner: { label: 'Combiners', emoji: '🕸️', color: 'text-halloween-orange' },
  output:   { label: 'Output',    emoji: '💀', color: 'text-halloween-crimson' },
};

interface ModulePaletteProps {
  onAddNode: (type: PipeNodeType) => void;
  searchQuery?: string;
}

export function ModulePalette({ onAddNode, searchQuery = '' }: ModulePaletteProps) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const onDragStart = useCallback(
    (event: React.DragEvent, nodeType: PipeNodeType) => {
      event.dataTransfer.setData('application/ghostpipe-node', nodeType);
      event.dataTransfer.effectAllowed = 'move';
    },
    []
  );

  const toggleCategory = (cat: string) =>
    setCollapsed((prev) => ({ ...prev, [cat]: !prev[cat] }));

  return (
    <aside
      role="navigation"
      aria-label="Module palette"
      className={cn(
      'w-52 flex-shrink-0 flex flex-col overflow-y-auto',
      'bg-halloween-crypt border-r border-halloween-bone/8',
      'bg-cobweb',
    )}>
      {/* Header */}
      <div className="px-3 pt-3 pb-2 border-b border-halloween-bone/8">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-base">🧿</span>
          <p className="text-[10px] text-halloween-bone/60 uppercase tracking-widest font-semibold">
            Modules
          </p>
        </div>
        <p className="text-[9px] text-halloween-ash pl-6">
          Drag or click to summon
        </p>
      </div>

      {/* Categories */}
      {Object.entries(NODE_CATEGORIES).map(([category, types]) => {
        const catMeta = CATEGORY_META[category];
        const isCollapsed = collapsed[category];

        return (
          <div key={category} className="border-b border-halloween-bone/5 last:border-b-0">
            {/* Category header */}
            <button
              onClick={() => toggleCategory(category)}
              className="w-full px-3 py-2 flex items-center gap-2 hover:bg-halloween-shadow/40 transition-colors"
            >
              <span className="text-sm">{catMeta?.emoji}</span>
              <span className={cn('text-[10px] font-semibold uppercase tracking-wider', catMeta?.color)}>
                {catMeta?.label}
              </span>
              <div className="ml-auto text-halloween-ash">
                {isCollapsed
                  ? <ChevronRight size={10} />
                  : <ChevronDown  size={10} />
                }
              </div>
            </button>

            {/* Nodes */}
            {!isCollapsed && (
              <div className="px-2 pb-2 space-y-1">
                {types
                  .filter((type) => {
                    const meta = NODE_REGISTRY[type];
                    const searchLower = searchQuery.toLowerCase();
                    return (
                      meta.label.toLowerCase().includes(searchLower) ||
                      meta.category.toLowerCase().includes(searchLower)
                    );
                  })
                  .map((type) => {
                    const meta = NODE_REGISTRY[type];
                    const Icon = ICONS[meta.iconName] ?? Zap;

                    return (
                      <Tooltip key={type} delayDuration={400}>
                        <TooltipTrigger asChild>
                          <div
                            draggable
                            onDragStart={(e) => onDragStart(e, type)}
                            onClick={() => onAddNode(type)}
                            className={cn(
                              'flex items-center gap-2 px-2.5 py-2 rounded-lg',
                              'cursor-grab active:cursor-grabbing select-none',
                              'border border-halloween-bone/8 bg-halloween-grave/80',
                              'hover:border-halloween-bone/20 hover:bg-halloween-shadow',
                              'transition-all duration-100 group',
                            )}
                          >
                            <Icon size={12} className={cn('flex-shrink-0 group-hover:scale-110 transition-transform', catMeta?.color)} />
                            <span className="text-[11px] text-halloween-bone/70 group-hover:text-halloween-bone truncate">
                              {meta.label}
                            </span>
                          </div>
                        </TooltipTrigger>
                        <TooltipContent side="right">
                          {meta.description}
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
              </div>
            )}
          </div>
        );
      })}

      {/* Spooky footer hint */}
      <div className="mt-auto px-3 py-3 border-t border-halloween-bone/5">
        <p className="text-[9px] text-halloween-ash text-center leading-relaxed">
          🕯️ Select a node to inspect<br/>its live data payload
        </p>
      </div>
    </aside>
  );
}
