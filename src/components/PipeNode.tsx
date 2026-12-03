// Custom React Flow node renderer — Halloween haunted switchboard aesthetic.

import { memo, useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  Rss, Braces, Zap, Filter, Replace, Fingerprint,
  ArrowUpDown, Scissors, GitMerge, MonitorPlay,
  AlertCircle, CheckCircle2, Loader2, Trash2,
} from 'lucide-react';
import { cn } from '../lib/utils.js';
import { NODE_REGISTRY } from './nodeRegistry.js';
import type { PipeNodeType, NodeResult } from '../engine/types.js';

const ICONS: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  Rss, Braces, Zap, Filter, Replace, Fingerprint,
  ArrowUpDown, Scissors, GitMerge, MonitorPlay,
};

// Per-category Halloween color schemes
const CATEGORY_STYLES: Record<string, { border: string; bg: string; iconColor: string; glow: string }> = {
  source:   { border: 'border-halloween-slime/50',   bg: 'bg-halloween-grave',   iconColor: 'text-halloween-slime',       glow: 'shadow-slime-glow' },
  operator: { border: 'border-halloween-purple/60',  bg: 'bg-halloween-grave',   iconColor: 'text-halloween-glow',        glow: 'shadow-glow' },
  combiner: { border: 'border-halloween-orange/50',  bg: 'bg-halloween-grave',   iconColor: 'text-halloween-orange',      glow: 'shadow-orange' },
  output:   { border: 'border-halloween-crimson/50', bg: 'bg-halloween-grave',   iconColor: 'text-halloween-crimson',     glow: 'shadow-blood-glow' },
};

function PipeNodeInner({ data, type, selected }: NodeProps) {
  const nodeType = type as PipeNodeType;
  const meta = NODE_REGISTRY[nodeType];
  const [hovered, setHovered] = useState(false);

  if (!meta) return null;

  const d = data as {
    label?: string;
    config?: Record<string, unknown>;
    result?: NodeResult;
    isRunning?: boolean;
    onDelete?: () => void;
  };

  const Icon = ICONS[meta.iconName] ?? Zap;
  const result = d.result;
  const isRunning = d.isRunning;
  const hasError = !!result?.error;
  const hasWarnings = (result?.warnings?.length ?? 0) > 0;
  const ran = result !== undefined;

  const style = CATEGORY_STYLES[meta.category] ?? CATEGORY_STYLES['operator']!;

  return (
    <div
      className={cn(
        'relative min-w-[172px] max-w-[224px] rounded-xl border-2 spooky-node',
        'transition-all duration-150 cursor-pointer select-none',
        style.bg, style.border,
        'shadow-node-idle',
        selected && 'shadow-node-selected ring-0',
        // GPU-composited opacity pulse while running — never animate box-shadow
        isRunning && 'node-running-pulse border-halloween-wire/70',
        hasError && 'border-halloween-blood/70 shadow-blood-glow',
      )}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Input handle */}
      {meta.maxInputs > 0 && (
        <Handle
          type="target"
          position={Position.Top}
          style={{ background: 'var(--wire)', borderColor: 'var(--void)' }}
        />
      )}

      {/* Delete button — appears on hover */}
      {hovered && d.onDelete && (
        <button
          onClick={(e) => { e.stopPropagation(); d.onDelete?.(); }}
          className={cn(
            'absolute -top-2.5 -right-2.5 z-10',
            'w-5 h-5 rounded-full flex items-center justify-center',
            'bg-halloween-blood border border-halloween-blood/60',
            'text-white hover:bg-halloween-crimson transition-all',
            'shadow-blood-glow',
          )}
          title="Delete node"
        >
          <Trash2 size={9} />
        </button>
      )}

      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2.5 border-b border-halloween-bone/5">
        {/* Category icon */}
        <span className={cn('text-sm flex-shrink-0', style.iconColor)}>
          {meta.category === 'source'   && '🕷️'}
          {meta.category === 'operator' && '⚗️'}
          {meta.category === 'combiner' && '🕸️'}
          {meta.category === 'output'   && '💀'}
        </span>
        <Icon size={12} className={cn('flex-shrink-0', style.iconColor)} />
        <span className="text-[11px] font-semibold text-halloween-bone/90 truncate leading-tight flex-1">
          {d.label ?? meta.label}
        </span>

        {/* Status */}
        <div className="flex-shrink-0">
          {isRunning  && <Loader2    size={11} className="text-halloween-wire animate-spin" />}
          {!isRunning && ran && !hasError && <CheckCircle2 size={11} className="text-halloween-slime" />}
          {!isRunning && hasError         && <AlertCircle  size={11} className="text-halloween-blood" />}
        </div>
      </div>

      {/* Stats */}
      {ran && !isRunning && (
        <div className="px-3 py-1.5 flex items-center justify-between gap-1">
          <span className="text-[9px] text-halloween-ash font-mono">
            {result.inputCount} → <span className="text-halloween-wire">{result.outputCount}</span>
          </span>
          <span className="text-[9px] text-halloween-ash font-mono">
            {result.executionMs}ms
          </span>
        </div>
      )}

      {/* Warning flame */}
      {hasWarnings && !hasError && (
        <div className="absolute -top-1 -left-1 text-[10px] animate-ember" title="Has warnings">
          🔥
        </div>
      )}

      {/* Selection glow overlay */}
      {selected && (
        <div className="absolute inset-0 rounded-xl pointer-events-none ring-2 ring-halloween-glow/70 ring-offset-0" />
      )}

      {/* Output handle */}
      {meta.maxOutputs > 0 && (
        <Handle
          type="source"
          position={Position.Bottom}
          style={{ background: 'var(--wire)', borderColor: 'var(--void)' }}
        />
      )}
    </div>
  );
}

export const PipeNode = memo(PipeNodeInner);

export const NODE_TYPES: Record<string, React.ComponentType<NodeProps>> = {
  'source-rss':    PipeNode as unknown as React.ComponentType<NodeProps>,
  'source-json':   PipeNode as unknown as React.ComponentType<NodeProps>,
  'source-preset': PipeNode as unknown as React.ComponentType<NodeProps>,
  'op-filter':     PipeNode as unknown as React.ComponentType<NodeProps>,
  'op-regex':      PipeNode as unknown as React.ComponentType<NodeProps>,
  'op-unique':     PipeNode as unknown as React.ComponentType<NodeProps>,
  'op-sort':       PipeNode as unknown as React.ComponentType<NodeProps>,
  'op-truncate':   PipeNode as unknown as React.ComponentType<NodeProps>,
  'comb-union':    PipeNode as unknown as React.ComponentType<NodeProps>,
  'output-pipe':   PipeNode as unknown as React.ComponentType<NodeProps>,
};
