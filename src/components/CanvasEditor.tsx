// Main canvas — Haunted Switchboard with delete support and Halloween theme.

import { useCallback, useRef, useEffect, useState, useMemo } from 'react';
import {
  ReactFlow, Background, Controls, MiniMap,
  ReactFlowProvider, useReactFlow,
  type Node, BackgroundVariant,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { cn } from '../lib/utils.js';
import { NODE_TYPES } from './PipeNode.js';
import { ModulePalette } from './ModulePalette.js';
import { NodeInspector } from './NodeInspector.js';
import { WireDebugger } from './WireDebugger.js';
import { NlPromptBar } from './NlPromptBar.js';
import { OutputPanel } from './OutputPanel.js';
import { ExportModal } from './ExportModal.js';
import { TombstoneModal } from './TombstoneModal.js';
import { Button } from './ui/button.js';
import { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent } from './ui/tooltip.js';
import { useGraphStore } from '../hooks/useGraphStore.js';
import { usePipeRunner } from '../hooks/usePipeRunner.js';
import { NODE_REGISTRY } from './nodeRegistry.js';
import { parseShareUrl, buildShareUrl } from '../engine/shareCodec.js';
import { importYahooPipes } from '../engine/yahooImporter.js';
import type { PipeNodeType, FeedItem } from '../engine/types.js';
import {
  Play, Download, Skull, RotateCcw, Share2, Upload,
  AlertTriangle, X, Trash2, Zap, Search, Image,
} from 'lucide-react';

let nodeIdCounter = 1;
function newNodeId(type: PipeNodeType): string {
  return `${type}-${Date.now()}-${nodeIdCounter++}`;
}

function CanvasEditorInner() {
  const store = useGraphStore();
  const { run } = usePipeRunner();
  const { screenToFlowPosition } = useReactFlow();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showExportModal, setShowExportModal]     = useState(false);
  const [showTombstoneModal, setShowTombstoneModal] = useState(false);
  const [outputItems, setOutputItems]             = useState<FeedItem[]>([]);
  const [toast, setToast] = useState<{ message: string; type: 'error' | 'success' | 'info' } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Toast
  const showToast = useCallback(
    (message: string, type: 'error' | 'success' | 'info' = 'info') => {
      setToast({ message, type });
      setTimeout(() => setToast(null), 4000);
    },
    []
  );

  // Load from URL hash on mount
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.includes('pipe=')) {
      const graph = parseShareUrl(hash);
      if (graph) { store.loadGraph(graph); showToast('Pipe loaded from URL', 'success'); }
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard: Delete / Backspace deletes selected node when not in an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      const tag = (e.target as HTMLElement).tagName.toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag)) return;
      if (store.selectedNodeId) {
        store.deleteNode(store.selectedNodeId);
        showToast('Node deleted', 'info');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [store, showToast]);

  // Stable per-node delete callbacks — one ref per node id, never recreated inline
  const deleteCallbacksRef = useRef<Map<string, () => void>>(new Map());
  const getDeleteCallback = useCallback(
    (nodeId: string) => {
      if (!deleteCallbacksRef.current.has(nodeId)) {
        deleteCallbacksRef.current.set(nodeId, () => {
          store.deleteNode(nodeId);
          showToast('Node banished 💀', 'info');
        });
      }
      return deleteCallbacksRef.current.get(nodeId)!;
    },
    [store, showToast]
  );

  // Clean up stale callbacks when nodes are removed
  useEffect(() => {
    const currentIds = new Set(store.nodes.map((n) => n.id));
    for (const id of deleteCallbacksRef.current.keys()) {
      if (!currentIds.has(id)) deleteCallbacksRef.current.delete(id);
    }
  }, [store.nodes]);

  // Inject trace + delete callback into node data — memoised so nodes only
  // re-render when their own data, trace result, or running state actually changes
  const nodesWithResults = useMemo(
    () =>
      store.nodes.map((node) => {
        const result = store.trace?.nodeResults.get(node.id);
        return {
          ...node,
          data: {
            ...(node.data as Record<string, unknown>),
            result,
            isRunning: store.isRunning,
            isSelected: node.id === store.selectedNodeId,
            onDelete: getDeleteCallback(node.id),
          },
          selected: node.id === store.selectedNodeId,
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store.nodes, store.trace, store.isRunning, store.selectedNodeId, getDeleteCallback]
  );

  // Run pipe
  const handleRun = useCallback(async () => {
    const graph = store.toPipeGraph();
    if (graph.nodes.length === 0) { showToast('Add at least one node to run', 'error'); return; }

    store.setIsRunning(true);
    store.setTrace(null);
    store.onEdgesChange(store.edges.map((e) => ({ id: e.id, type: 'replace' as const, item: { ...e, animated: true } })));

    try {
      const trace = await run(graph);
      store.setTrace(trace);
      const outputResult = [...trace.nodeResults.values()].find((r) => r.nodeType === 'output-pipe');
      setOutputItems(outputResult?.items ?? []);
      if (!trace.success) {
        showToast(trace.error ?? 'Graph execution failed', 'error');
      } else {
        showToast(`🧪 ${outputResult?.outputCount ?? 0} items brewed in ${trace.totalMs}ms`, 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      store.setIsRunning(false);
      store.onEdgesChange(store.edges.map((e) => ({ id: e.id, type: 'replace' as const, item: { ...e, animated: false } })));
    }
  }, [store, run, showToast]);

  // Add node from palette
  const handleAddNode = useCallback(
    (type: PipeNodeType) => {
      const meta = NODE_REGISTRY[type];
      const position = screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
      const id = newNodeId(type);
      const newNode: Node = {
        id, type, position,
        data: { label: meta.label, config: buildDefaultConfig(type) },
      };
      store.onNodesChange([{ type: 'add', item: newNode }]);
      store.setSelectedNodeId(id);
    },
    [store, screenToFlowPosition]
  );

  // Drop onto canvas
  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const type = event.dataTransfer.getData('application/ghostpipe-node') as PipeNodeType;
      if (!type) return;
      const position = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      const id = newNodeId(type);
      const meta = NODE_REGISTRY[type];
      const newNode: Node = {
        id, type, position,
        data: { label: meta.label, config: buildDefaultConfig(type) },
      };
      store.onNodesChange([{ type: 'add', item: newNode }]);
      store.setSelectedNodeId(id);
    },
    [store, screenToFlowPosition]
  );

  // Connect — cycle check
  const onConnect = useCallback(
    (connection: Parameters<typeof store.onConnect>[0]) => {
      const result = store.onConnect(connection);
      if (result.blocked) showToast(`⚠️ ${result.reason ?? 'Connection blocked'}`, 'error');
    },
    [store, showToast]
  );

  // Delete selected edge on canvas click with Shift (edge delete via right-click context removed — React Flow handles Delete key on edges natively)
  const handleEdgeDelete = useCallback(
    (edgeId: string) => {
      store.onEdgesChange([{ id: edgeId, type: 'remove' }]);
      showToast('Wire severed 🕸️', 'info');
    },
    [store, showToast]
  );

  // Share URL
  const handleShare = useCallback(() => {
    const graph = store.toPipeGraph();
    const url = buildShareUrl(graph, window.location.origin + window.location.pathname);
    window.history.replaceState(null, '', url.replace(window.location.origin + window.location.pathname, ''));
    navigator.clipboard.writeText(url).then(() => showToast('🔗 Share URL copied!', 'success'));
  }, [store, showToast]);

  // Import Yahoo! .pipe JSON
  const handleImportFile = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;
      if (file.size > 1_000_000) {
        showToast('Import file must be under 1 MB', 'error');
        event.target.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const json: unknown = JSON.parse(e.target?.result as string);
          const { graph, warnings } = importYahooPipes(json);
          store.loadGraph(graph);
          showToast(warnings.length > 0 ? `Imported with ${warnings.length} warning(s)` : '🪦 Yahoo! Pipe resurrected!', warnings.length > 0 ? 'info' : 'success');
        } catch {
          showToast('Failed to parse .pipe JSON file', 'error');
        }
      };
      reader.readAsText(file);
      event.target.value = '';
    },
    [store, showToast]
  );

  // Export canvas as PNG image
  const handleExportImage = useCallback(async () => {
    const canvas = document.querySelector('.react-flow__canvas');
    if (!canvas) {
      showToast('Canvas not found', 'error');
      return;
    }

    try {
      // Create a temporary canvas to render the SVG
      const svg = canvas.querySelector('svg');
      if (!svg) {
        showToast('Canvas SVG not found', 'error');
        return;
      }

      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svg);
      const svgData = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;

      const img = new window.Image();
      img.onload = () => {
        const exportCanvas = document.createElement('canvas');
        const rect = svg.getBoundingClientRect();
        if (!rect.width || !rect.height) {
          showToast('Canvas dimensions invalid', 'error');
          return;
        }
        exportCanvas.width = rect.width;
        exportCanvas.height = rect.height;
        const ctx = exportCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#030305';
          ctx.fillRect(0, 0, rect.width, rect.height);
          ctx.drawImage(img, 0, 0);
          const link = document.createElement('a');
          link.download = `${store.graphName.replace(/\s+/g, '-')}-ghostpipe.png`;
          link.href = exportCanvas.toDataURL('image/png');
          link.click();
          showToast('Image exported 🖼️', 'success');
        }
      };
      img.src = svgData;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed', 'error');
    }
  }, [store, showToast]);

  // Delete selected node
  const handleDeleteSelected = useCallback(() => {
    if (store.selectedNodeId) {
      store.deleteNode(store.selectedNodeId);
      showToast('Node banished 💀', 'info');
    }
  }, [store, showToast]);

  const selectedNode   = store.nodes.find((n) => n.id === store.selectedNodeId);
  const selectedResult = store.selectedNodeId ? store.trace?.nodeResults.get(store.selectedNodeId) : undefined;

  return (
    <TooltipProvider>
      <div className="flex flex-col h-screen bg-halloween-void text-halloween-bone font-sans overflow-hidden">
        {/* Ambient particles */}
        <div className="halloween-particles" aria-hidden="true" />

        {/* ---------------------------------------------------------------- */}
        {/* Toolbar — Haunted Switchboard Header                             */}
        {/* ---------------------------------------------------------------- */}
        <header
          role="banner"
          aria-label="GhostPipe toolbar"
          className={cn(
          'flex items-center gap-2 px-4 h-12 flex-shrink-0 z-10',
          'border-b border-tombstone-dim/10',
          'candle-header',
        )}>
          {/* Logo */}
          <div className="flex items-center gap-2 mr-4">
            <span className="text-xl animate-float inline-block text-bone/90">👻</span>
            <div>
              <span className="text-sm font-bold text-bone tracking-tight font-display">GhostPipe</span>
              <span className="text-[9px] text-ash ml-1.5 hidden sm:inline font-mono opacity-70">
                Yahoo! Pipes Resurrected
              </span>
            </div>
          </div>

          {/* Graph name */}
          <input
            value={store.graphName}
            onChange={(e) => store.setGraphName(e.target.value)}
            className={cn(
              'bg-transparent border-b border-bone-dim/15 focus:border-orange-dim',
              'text-sm text-bone/70 font-medium w-44 outline-none px-1 py-0.5 transition-colors',
              'font-display'
            )}
            placeholder="Name your pipe…"
          />

          <div className="ml-auto flex items-center gap-1.5">
            {/* Search palette */}
            <div className="relative hidden md:block">
              <Search className="absolute left-2.5 top-1.5 h-3 w-3 text-ash" />
              <input
                type="text"
                placeholder="Find node..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-transparent border border-bone-dim/20 rounded px-7 py-1 text-[10px] text-bone placeholder-ash focus:border-orange-dim focus:outline-none w-32 transition-all"
              />
            </div>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" onClick={() => setShowTombstoneModal(true)} aria-label="Open Tombstone Gallery">
                  <Skull size={12} aria-hidden="true" className="text-bone" /> Gallery
                </Button>
              </TooltipTrigger>
              <TooltipContent>Load a classic pipe from the Tombstone Gallery</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" onClick={() => fileInputRef.current?.click()} aria-label="Import Yahoo Pipes JSON file">
                  <Upload size={12} aria-hidden="true" className="text-bone" /> Import
                </Button>
              </TooltipTrigger>
              <TooltipContent>Import a Yahoo! .pipe JSON export</TooltipContent>
            </Tooltip>
            <input ref={fileInputRef} type="file" accept=".json,.pipe" className="hidden" onChange={handleImportFile} aria-label="Choose pipe file to import" />

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" onClick={handleShare} aria-label="Copy share URL">
                  <Share2 size={12} aria-hidden="true" className="text-bone" /> Share
                </Button>
              </TooltipTrigger>
              <TooltipContent>Copy a shareable URL with the graph embedded</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" onClick={handleExportImage} aria-label="Export as image">
                  <Image size={12} aria-hidden="true" className="text-bone" /> Image
                </Button>
              </TooltipTrigger>
              <TooltipContent>Export canvas as PNG image</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" onClick={() => setShowExportModal(true)} aria-label="Open export options">
                  <Download size={12} aria-hidden="true" className="text-bone" /> Export
                </Button>
              </TooltipTrigger>
              <TooltipContent>Export as RSS, JSON, Share URL or MCP Server</TooltipContent>
            </Tooltip>

            {/* Delete selected */}
            {store.selectedNodeId && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="danger" size="sm" onClick={handleDeleteSelected} aria-label="Delete selected node">
                    <Trash2 size={12} aria-hidden="true" className="text-bone" /> Delete
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Delete selected node (or press Delete key)</TooltipContent>
              </Tooltip>
            )}

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={store.resetGraph}
                  aria-label="Clear canvas"
                  title="Clear canvas"
                >
                  <RotateCcw size={12} aria-hidden="true" className="text-bone" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Clear the entire canvas</TooltipContent>
            </Tooltip>

            <Button
              variant="spooky"
              size="default"
              onClick={handleRun}
              disabled={store.isRunning}
              aria-label={store.isRunning ? 'Pipe is running' : 'Run pipe'}
              className="ml-1"
            >
              {store.isRunning
                ? <><Zap size={13} className="animate-spin text-orange" /> Brewing…</>
                : <><Play size={13} className="text-bone" /> Run Pipe</>
              }
            </Button>
          </div>
        </header>

        {/* NL Prompt bar */}
        <NlPromptBar onGenerate={store.loadGraph} />

        {/* ---------------------------------------------------------------- */}
        {/* Main area                                                         */}
        {/* ---------------------------------------------------------------- */}
        <div className="flex flex-1 overflow-hidden" role="main" aria-label="Pipe canvas workspace">
          <ModulePalette onAddNode={handleAddNode} searchQuery={searchQuery} />

          {/* Canvas */}
          <div
            className="flex-1 relative"
            onDrop={onDrop}
            onDragOver={(e) => e.preventDefault()}
          >
            <ReactFlow
              nodes={nodesWithResults}
              edges={store.edges}
              nodeTypes={NODE_TYPES}
              onNodesChange={store.onNodesChange}
              onEdgesChange={store.onEdgesChange}
              onConnect={onConnect}
              onNodeClick={(_, node) => store.setSelectedNodeId(node.id)}
              onEdgeClick={(_, _edge) => {
                // Click to select, double-click handled via onEdgeDoubleClick
                store.setSelectedNodeId(null);
              }}
              onEdgeDoubleClick={(_, edge) => handleEdgeDelete(edge.id)}
              onPaneClick={() => store.setSelectedNodeId(null)}
              deleteKeyCode={null} // we handle Delete ourselves to avoid RF's default behavior
              fitView
              className="ghost-canvas"
              defaultEdgeOptions={{
                style: { stroke: 'var(--wire)', strokeWidth: 2 },
                animated: false,
              }}
            >
              <Background
                variant={BackgroundVariant.Dots}
                gap={24}
                size={1}
                color="rgba(26,26,42,0.9)"
              />
              <Controls className="!rounded-xl !overflow-hidden" showInteractive={false} />
              <MiniMap
                nodeColor={(n) => {
                  const meta = NODE_REGISTRY[n.type as PipeNodeType];
                  if (!meta) return '#3a3a4a';
                  const colorMap: Record<string, string> = {
                    source: '#39ff14', operator: '#8a2be2', combiner: '#ff6400', output: '#cc0000',
                  };
                  return colorMap[meta.category] ?? '#3a3a4a';
                }}
                maskColor="rgba(5,5,8,0.75)"
              />
            </ReactFlow>

            {/* Empty state */}
            {store.nodes.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="text-center space-y-3 max-w-sm px-4">
                  <div className="text-5xl animate-float inline-block text-bone/80">👻</div>
                  <p className="text-lg font-bold text-bone/25">The haunted switchboard awaits</p>
                  <p className="text-[11px] text-ash leading-relaxed">
                    Drag modules from the left, type a spell above, or summon a classic from the 🪦 Tombstone Gallery.
                  </p>
                  <p className="text-[9px] text-ash/50 font-mono mt-1">
                    Press Delete to banish a selected node · Double-click a wire to sever it
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Right panel */}
          {selectedNode ? (
            <NodeInspector
              nodeId={selectedNode.id}
              nodeType={selectedNode.type as PipeNodeType}
              nodeLabel={(selectedNode.data as { label: string }).label}
              config={(selectedNode.data as { config: Record<string, unknown> }).config}
              result={selectedResult}
              onConfigChange={(config) => store.updateNodeConfig(selectedNode.id, config)}
              onDelete={() => { store.deleteNode(selectedNode.id); showToast('Node banished 💀', 'info'); }}
              onClose={() => store.setSelectedNodeId(null)}
            />
          ) : (
            <div className="w-72 flex-shrink-0 border-l border-bone-dim/10 flex flex-col bg-crypt">
              <div className="px-4 py-3 border-b border-bone-dim/10 flex items-center gap-2">
                <span className="text-sm">🌙</span>
                <p className="text-[10px] text-ash uppercase tracking-widest font-semibold">
                  Output Feed
                </p>
                {outputItems.length > 0 && (
                  <span className="ml-auto text-[9px] font-mono text-slime">
                    {outputItems.length} items
                  </span>
                )}
              </div>
              <div className="flex-1 overflow-hidden">
                <OutputPanel items={outputItems} isRunning={store.isRunning} />
              </div>
            </div>
          )}
        </div>

        {/* Wire Debugger */}
        <WireDebugger trace={store.trace} onSelectNode={store.setSelectedNodeId} />

        {/* Toast */}
        {toast && (
          <div className={cn(
            'fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-slide-up',
            'flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium',
            'border backdrop-blur-sm shadow-[0_4px_12px_rgba(0,0,0,0.4)]',
            toast.type === 'error'   && 'toast-error text-bone',
            toast.type === 'success' && 'toast-success text-bone',
            toast.type === 'info'    && 'toast-info text-bone/90',
          )}>
            {toast.type === 'error' && <AlertTriangle size={14} className="text-orange" />}
            {toast.message}
            <button onClick={() => setToast(null)} className="ml-2 opacity-60 hover:opacity-100 transition-opacity text-bone">
              <X size={12} />
            </button>
          </div>
        )}

        {/* Modals */}
        {showExportModal && (
          <ExportModal graph={store.toPipeGraph()} items={outputItems} onClose={() => setShowExportModal(false)} />
        )}
        {showTombstoneModal && (
          <TombstoneModal onLoad={store.loadGraph} onClose={() => setShowTombstoneModal(false)} />
        )}
      </div>
    </TooltipProvider>
  );
}

function buildDefaultConfig(type: PipeNodeType): Record<string, unknown> {
  const defaults: Partial<Record<PipeNodeType, Record<string, unknown>>> = {
    'source-preset': { preset: 'hacker-news-top' },
    'source-rss':    { url: '' },
    'source-json':   { url: '', arrayPath: '' },
    'op-filter':     { rules: [], logic: 'AND', mode: 'include' },
    'op-regex':      { field: 'title', pattern: '', replacement: '', flags: 'g' },
    'op-unique':     { field: 'link', caseInsensitive: true },
    'op-sort':       { field: 'pubDate', direction: 'desc' },
    'op-truncate':   { limit: 20, offset: 0 },
    'comb-union':    {},
    'output-pipe':   {},
  };
  return defaults[type] ?? {};
}

export function CanvasEditor() {
  return (
    <ReactFlowProvider>
      <CanvasEditorInner />
    </ReactFlowProvider>
  );
}
