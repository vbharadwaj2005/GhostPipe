// Right panel — config editor + live wire payload inspector. Halloween themed.

import { useState, useCallback } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import { cn } from '../lib/utils.js';
import { ScrollArea } from './ui/scroll-area.js';
import { Button } from './ui/button.js';
import { NODE_REGISTRY, type FieldDef } from './nodeRegistry.js';
import type { PipeNodeType, NodeResult, FilterRule } from '../engine/types.js';

interface NodeInspectorProps {
  nodeId: string;
  nodeType: PipeNodeType;
  nodeLabel: string;
  config: Record<string, unknown>;
  result: NodeResult | undefined;
  onConfigChange: (config: Record<string, unknown>) => void;
  onDelete: () => void;
  onClose: () => void;
}

const FILTER_OPERATORS = [
  { value: 'contains',     label: 'contains' },
  { value: 'not_contains', label: 'does not contain' },
  { value: 'equals',       label: 'equals' },
  { value: 'not_equals',   label: 'does not equal' },
  { value: 'regex',        label: 'matches regex' },
  { value: 'gt',           label: 'greater than' },
  { value: 'lt',           label: 'less than' },
];

const FILTER_FIELDS = ['title', 'description', 'link', 'author', 'pubDate', 'source'];

const CATEGORY_EMOJI: Record<string, string> = {
  source: '🕷️', operator: '⚗️', combiner: '🕸️', output: '💀',
};

export function NodeInspector({
  nodeId: _nodeId,
  nodeType,
  nodeLabel,
  config,
  result,
  onConfigChange,
  onDelete,
  onClose,
}: NodeInspectorProps) {
  const [activeTab, setActiveTab] = useState<'config' | 'payload'>('config');
  const meta = NODE_REGISTRY[nodeType];

  const setValue = useCallback(
    (key: string, value: unknown) => onConfigChange({ ...config, [key]: value }),
    [config, onConfigChange]
  );

  if (!meta) return null;

  return (
    <aside className={cn(
      'w-72 flex-shrink-0 flex flex-col',
      'bg-halloween-crypt border-l border-halloween-bone/8',
      'bg-cobweb',
    )}>
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-halloween-bone/8">
        <span className="text-base">{CATEGORY_EMOJI[meta.category]}</span>
        <span className="text-sm font-semibold text-halloween-bone/80 truncate flex-1">{nodeLabel}</span>
        <Button
          variant="danger"
          size="icon"
          onClick={onDelete}
          title="Delete node"
          className="flex-shrink-0"
        >
          <Trash2 size={11} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Close inspector"
          className="flex-shrink-0"
        >
          <X size={13} />
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-halloween-bone/8">
        {(['config', 'payload'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              'flex-1 py-2 text-[11px] font-medium transition-colors',
              activeTab === tab
                ? 'text-halloween-orange border-b-2 border-halloween-orange'
                : 'text-halloween-ash hover:text-halloween-bone',
            )}
          >
            {tab === 'config' ? '⚙️ Config' : `🔮 Payload${result ? ` (${result.outputCount})` : ''}`}
          </button>
        ))}
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {activeTab === 'config'
            ? <ConfigTab fields={meta.fields} config={config} setValue={setValue} />
            : <PayloadTab result={result} />
          }
        </div>
      </ScrollArea>
    </aside>
  );
}

// ---------------------------------------------------------------------------
// Config tab
// ---------------------------------------------------------------------------

function ConfigTab({
  fields,
  config,
  setValue,
}: {
  fields: FieldDef[];
  config: Record<string, unknown>;
  setValue: (key: string, value: unknown) => void;
}) {
  if (fields.length === 0) {
    return <p className="text-[11px] text-halloween-ash italic">No configuration needed. 🎃</p>;
  }

  const inputCls = cn(
    'w-full bg-halloween-grave border border-halloween-bone/15 rounded-md',
    'px-2.5 py-1.5 text-[11px] text-halloween-bone/90 font-mono',
    'placeholder-halloween-ash/40 transition-all',
  );

  return (
    <>
      {fields.map((field) => (
        <div key={field.key} className="space-y-1.5">
          <label className="block text-[11px] font-medium text-halloween-bone/60">
            {field.label}
          </label>

          {field.type === 'rules' ? (
            <FilterRulesEditor
              rules={(config['rules'] as FilterRule[] | undefined) ?? []}
              onChange={(rules) => setValue('rules', rules)}
            />
          ) : field.type === 'select' ? (
            <select
              value={String(config[field.key] ?? field.default ?? '')}
              onChange={(e) => setValue(field.key, e.target.value)}
              className={inputCls}
            >
              {field.options?.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          ) : field.type === 'toggle' ? (
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(config[field.key] ?? field.default ?? false)}
                onChange={(e) => setValue(field.key, e.target.checked)}
                className="accent-halloween-orange"
              />
              <span className="text-[11px] text-halloween-ash">Enabled</span>
            </label>
          ) : field.type === 'number' ? (
            <input
              type="number"
              min={field.min}
              max={field.max}
              value={Number(config[field.key] ?? field.default ?? 0)}
              onChange={(e) => {
                let v = parseInt(e.target.value, 10);
                if (isNaN(v)) v = typeof field.default === 'number' ? field.default : 0;
                if (field.min !== undefined) v = Math.max(field.min, v);
                if (field.max !== undefined) v = Math.min(field.max, v);
                setValue(field.key, v);
              }}
              className={inputCls}
            />
          ) : (
            <input
              type={field.type === 'url' ? 'url' : 'text'}
              value={String(config[field.key] ?? '')}
              placeholder={field.placeholder}
              onChange={(e) => setValue(field.key, e.target.value)}
              className={inputCls}
            />
          )}
        </div>
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// Filter rules mini-editor
// ---------------------------------------------------------------------------

function FilterRulesEditor({
  rules,
  onChange,
}: {
  rules: FilterRule[];
  onChange: (rules: FilterRule[]) => void;
}) {
  const addRule    = () => onChange([...rules, { field: 'title', operator: 'contains', value: '' }]);
  const updateRule = (i: number, partial: Partial<FilterRule>) =>
    onChange(rules.map((r, idx) => (idx === i ? { ...r, ...partial } : r)));
  const removeRule = (i: number) => onChange(rules.filter((_, idx) => idx !== i));

  const selectCls = cn(
    'bg-halloween-grave border border-halloween-bone/10 rounded px-1 py-1',
    'text-[10px] text-halloween-bone/80 focus:outline-none',
  );

  return (
    <div className="space-y-2">
      {rules.map((rule, i) => (
        <div key={i} className="flex items-center gap-1">
          <select value={rule.field as string} onChange={(e) => updateRule(i, { field: e.target.value })} className={cn(selectCls, 'w-20')}>
            {FILTER_FIELDS.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <select value={rule.operator} onChange={(e) => updateRule(i, { operator: e.target.value as FilterRule['operator'] })} className={cn(selectCls, 'w-28')}>
            {FILTER_OPERATORS.map((op) => <option key={op.value} value={op.value}>{op.label}</option>)}
          </select>
          <input
            value={rule.value}
            onChange={(e) => updateRule(i, { value: e.target.value })}
            placeholder="value"
            className={cn(
              'flex-1 bg-halloween-grave border border-halloween-bone/10 rounded px-1 py-1',
              'text-[10px] text-halloween-bone/90 font-mono placeholder-halloween-ash/40 focus:outline-none min-w-0',
            )}
          />
          <button onClick={() => removeRule(i)} className="text-halloween-ash hover:text-halloween-blood flex-shrink-0 transition-colors">
            <Trash2 size={10} />
          </button>
        </div>
      ))}
      <button
        onClick={addRule}
        className="flex items-center gap-1 text-[10px] text-halloween-orange hover:text-halloween-orange-glow transition-colors"
      >
        <Plus size={10} /> Add rule
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Payload tab
// ---------------------------------------------------------------------------

function PayloadTab({ result }: { result: NodeResult | undefined }) {
  if (!result) {
    return (
      <p className="text-[11px] text-halloween-ash italic">
        🔮 Run the pipe to inspect the live wire payload.
      </p>
    );
  }

  if (result.error) {
    return (
      <div className="space-y-2">
        <p className="text-[11px] text-halloween-blood font-semibold">☠️ Error</p>
        <pre className="text-[10px] text-halloween-blood font-mono bg-halloween-void rounded-lg p-3 overflow-auto whitespace-pre-wrap border border-halloween-blood/20">
          {result.error}
        </pre>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'In',  value: result.inputCount,  color: 'text-halloween-ash' },
          { label: 'Out', value: result.outputCount, color: 'text-halloween-wire' },
          { label: 'ms',  value: result.executionMs, color: result.executionMs > 1000 ? 'text-halloween-orange' : 'text-halloween-ash' },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-halloween-void rounded-lg p-2 text-center border border-halloween-bone/8">
            <div className="text-[9px] text-halloween-ash uppercase tracking-wider">{label}</div>
            <div className={cn('text-sm font-mono font-bold mt-0.5', color)}>{value}</div>
          </div>
        ))}
      </div>

      {/* Warnings */}
      {result.warnings.length > 0 && (
        <div className="rounded-lg border border-halloween-orange/20 bg-halloween-orange/5 p-2 space-y-1">
          {result.warnings.map((w, i) => (
            <p key={i} className="text-[10px] text-halloween-orange font-mono">🔥 {w}</p>
          ))}
        </div>
      )}

      {/* Item preview */}
      <div className="space-y-1.5">
        <p className="text-[9px] text-halloween-ash uppercase tracking-widest font-semibold">
          Items ({result.items.length})
        </p>
        {result.items.slice(0, 10).map((item, i) => (
          <div key={i} className="bg-halloween-void rounded-lg p-2 border border-halloween-bone/5 space-y-0.5">
            <p className="text-[10px] text-halloween-bone/80 font-medium leading-tight line-clamp-2">
              {item.title || '(no title)'}
            </p>
            {item.pubDate && (
              <p className="text-[9px] text-halloween-ash font-mono">
                {new Date(item.pubDate).toLocaleDateString()}
              </p>
            )}
            {item.link && (
              <p className="text-[9px] text-halloween-wire truncate font-mono">{item.link}</p>
            )}
          </div>
        ))}
        {result.items.length > 10 && (
          <p className="text-[10px] text-halloween-ash italic">
            +{result.items.length - 10} more souls…
          </p>
        )}
      </div>
    </div>
  );
}
