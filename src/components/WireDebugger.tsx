// Bottom drawer — per-node execution trace. Halloween themed.

import { useState } from 'react';
import { ChevronDown, ChevronUp, CheckCircle2, AlertCircle, Flame } from 'lucide-react';
import { cn } from '../lib/utils.js';
import type { ExecutionTrace, NodeResult } from '../engine/types.js';
import { NODE_REGISTRY } from './nodeRegistry.js';
import type { PipeNodeType } from '../engine/types.js';

interface WireDebuggerProps {
  trace: ExecutionTrace | null;
  onSelectNode: (nodeId: string) => void;
}

export function WireDebugger({ trace, onSelectNode }: WireDebuggerProps) {
  const [expanded, setExpanded] = useState(true);
  const [expandedNode, setExpandedNode] = useState<string | null>(null);

  if (!trace) return null;

  const results = trace.topologicalOrder
    .map((id) => trace.nodeResults.get(id))
    .filter((r): r is NodeResult => r !== undefined);

  return (
    <div className={cn(
      'border-t border-halloween-bone/8 bg-halloween-crypt flex flex-col',
      'transition-all duration-200',
      expanded ? 'h-52' : 'h-10',
    )}>
      {/* Toggle bar */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 px-4 h-10 flex-shrink-0 hover:bg-halloween-shadow/40 transition-colors w-full text-left"
      >
        <span className="text-sm">🔮</span>
        <span className="text-[10px] text-halloween-bone/50 uppercase tracking-widest font-semibold">
          Ectoplasm Trace
        </span>
        {trace && (
          <span className="text-[10px] text-halloween-ash font-mono ml-2">
            {results.length} nodes ·{' '}
            <span className={trace.totalMs > 2000 ? 'text-halloween-orange' : 'text-halloween-wire'}>
              {trace.totalMs}ms
            </span>
          </span>
        )}
        {!trace.success && (
          <span className="ml-2 text-[10px] text-halloween-blood font-mono">
            ☠️ {trace.error}
          </span>
        )}
        <div className="ml-auto text-halloween-ash">
          {expanded ? <ChevronDown size={11} /> : <ChevronUp size={11} />}
        </div>
      </button>

      {/* Table */}
      {expanded && (
        <div className="flex-1 overflow-auto">
          <table className="w-full text-[10px] font-mono">
            <thead>
              <tr className="border-b border-halloween-bone/8 text-halloween-ash sticky top-0 bg-halloween-crypt">
                <th className="text-left px-3 py-1.5 w-8">#</th>
                <th className="text-left px-3 py-1.5">Node</th>
                <th className="text-left px-3 py-1.5 w-24">Type</th>
                <th className="text-right px-3 py-1.5 w-14">In</th>
                <th className="text-right px-3 py-1.5 w-14">Out</th>
                <th className="text-right px-3 py-1.5 w-14">ms</th>
                <th className="text-left px-3 py-1.5 w-24">Status</th>
              </tr>
            </thead>
            <tbody>
              {results.map((result, idx) => {
                const meta = NODE_REGISTRY[result.nodeType as PipeNodeType];
                const isExp = expandedNode === result.nodeId;
                const hasIssue = result.error || result.warnings.length > 0;

                return (
                  <>
                    <tr
                      key={result.nodeId}
                      onClick={() => { onSelectNode(result.nodeId); setExpandedNode(isExp ? null : result.nodeId); }}
                      className={cn(
                        'border-b border-halloween-bone/5 cursor-pointer transition-colors',
                        'hover:bg-halloween-shadow/60',
                        hasIssue && 'bg-halloween-orange/5',
                      )}
                    >
                      <td className="px-3 py-1.5 text-halloween-ash">{idx + 1}</td>
                      <td className="px-3 py-1.5 text-halloween-bone/70 max-w-[140px] truncate">
                        {result.nodeId}
                      </td>
                      <td className="px-3 py-1.5">
                        <span className={cn(
                          'px-1.5 py-0.5 rounded text-[9px] font-semibold',
                          'bg-halloween-shadow border border-halloween-bone/10 text-halloween-bone/60',
                        )}>
                          {meta?.label ?? result.nodeType}
                        </span>
                      </td>
                      <td className="px-3 py-1.5 text-right text-halloween-ash">{result.inputCount}</td>
                      <td className="px-3 py-1.5 text-right font-semibold text-halloween-wire">{result.outputCount}</td>
                      <td className={cn(
                        'px-3 py-1.5 text-right',
                        result.executionMs > 1000 ? 'text-halloween-orange' : 'text-halloween-ash',
                      )}>
                        {result.executionMs}
                      </td>
                      <td className="px-3 py-1.5">
                        {result.error ? (
                          <span className="flex items-center gap-1 text-halloween-blood">
                            <AlertCircle size={9} /> ☠️ Error
                          </span>
                        ) : result.warnings.length > 0 ? (
                          <span className="flex items-center gap-1 text-halloween-orange">
                            <Flame size={9} /> {result.warnings.length} warn
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-halloween-slime">
                            <CheckCircle2 size={9} /> OK
                          </span>
                        )}
                      </td>
                    </tr>

                    {isExp && (
                      <tr key={`${result.nodeId}-exp`} className="bg-halloween-void/50">
                        <td colSpan={7} className="px-6 py-2 space-y-1">
                          {result.error && (
                            <p className="text-halloween-blood text-[10px]">☠️ {result.error}</p>
                          )}
                          {result.warnings.map((w, i) => (
                            <p key={i} className="text-halloween-orange text-[10px]">🔥 {w}</p>
                          ))}
                          {result.items.slice(0, 3).map((item, i) => (
                            <p key={i} className="text-halloween-bone/50 text-[10px] truncate">
                              <span className="text-halloween-wire mr-1">{i + 1}.</span>{item.title}
                            </p>
                          ))}
                          {result.items.length > 3 && (
                            <p className="text-halloween-ash text-[10px]">
                              +{result.items.length - 3} more souls…
                            </p>
                          )}
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
