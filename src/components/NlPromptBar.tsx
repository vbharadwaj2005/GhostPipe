// Natural-language pipe compiler bar — REQ-4.3. Halloween themed.

import { useState, useRef } from 'react';
import { Wand2, Loader2, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import { cn } from '../lib/utils.js';
import { compileNlPipe } from '../engine/nlCompiler.js';
import type { PipeGraph } from '../engine/types.js';

interface NlPromptBarProps {
  onGenerate: (graph: PipeGraph) => void;
}

const EXAMPLES = [
  'Fetch Hacker News and ArXiv AI, filter for "agent", deduplicate by link, top 10',
  'Combine HN and ArXiv, filter for "compiler", sort newest first',
  'Hacker News top stories, strip UTM params, deduplicate, top 5',
  'ArXiv AI papers, filter "LLM", sort newest first, top 20',
];

export function NlPromptBar({ onGenerate }: NlPromptBarProps) {
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [lastResult, setLastResult] = useState<string | null>(null);
  const [showExamples, setShowExamples] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const generate = () => {
    if (!prompt.trim()) return;
    // Rule-based compiler is synchronous — run immediately, no artificial delay
    setIsGenerating(true);
    setLastResult(null);
    const { graph, interpretedAs, warnings } = compileNlPipe(prompt.trim());
    onGenerate(graph);
    setLastResult([interpretedAs, ...warnings].filter(Boolean).join(' · '));
    setIsGenerating(false);
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); generate(); }
  };

  return (
    <div className={cn(
      'border-b border-halloween-bone/8 bg-halloween-crypt px-4 py-2.5 space-y-2',
      'bg-candle',
    )}>
      <div className="flex items-center gap-2">
        <Sparkles size={13} className="text-halloween-orange flex-shrink-0 animate-ember" />
        <span className="text-[11px] font-semibold text-halloween-bone/60 tracking-wide">
          Spell Compiler
        </span>
        <span className="text-[9px] text-halloween-ash">— describe your pipe in plain English</span>
        <button
          onClick={() => setShowExamples(!showExamples)}
          className="ml-auto flex items-center gap-1 text-[10px] text-halloween-ash hover:text-halloween-orange transition-colors"
        >
          Incantations
          {showExamples ? <ChevronUp size={9} /> : <ChevronDown size={9} />}
        </button>
      </div>

      {showExamples && (
        <div className="rounded-lg border border-halloween-bone/8 bg-halloween-grave divide-y divide-halloween-bone/5 overflow-hidden">
          {EXAMPLES.map((ex, i) => (
            <button
              key={i}
              onClick={() => { setPrompt(ex); setShowExamples(false); inputRef.current?.focus(); }}
              className="w-full text-left text-[10px] text-halloween-ash hover:text-halloween-bone hover:bg-halloween-shadow px-3 py-1.5 transition-colors font-mono truncate"
            >
              <span className="text-halloween-orange/60 mr-1">▸</span> {ex}
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <input
          ref={inputRef}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={handleKey}
          maxLength={1000}
          placeholder="e.g. Hacker News + ArXiv, filter AI, top 10…"
          className={cn(
            'flex-1 bg-halloween-grave border border-halloween-bone/15 rounded-lg',
            'px-3 py-1.5 text-[11px] text-halloween-bone/90 placeholder-halloween-ash/50',
            'font-mono transition-all',
          )}
        />
        <button
          onClick={generate}
          disabled={!prompt.trim() || isGenerating}
          className={cn(
            'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all',
            prompt.trim() && !isGenerating
              ? 'bg-gradient-to-r from-halloween-orange to-halloween-purple text-white shadow-orange-sm hover:shadow-orange'
              : 'bg-halloween-grave text-halloween-ash cursor-not-allowed',
          )}
        >
          {isGenerating ? <Loader2 size={11} className="animate-spin" /> : <Wand2 size={11} />}
          Cast
        </button>
      </div>

      {lastResult && (
        <p className="text-[10px] text-halloween-slime font-mono truncate animate-fade-in">
          🧪 {lastResult}
        </p>
      )}
    </div>
  );
}
