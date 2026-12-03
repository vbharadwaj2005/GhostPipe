// Runs the pipe graph using the engine + fetch adapter.
// Handles online/offline fallback automatically.

import { useCallback } from 'react';
import { executeGraph } from '../engine/dag.js';
import { PipeGraph, ExecutionTrace } from '../engine/types.js';

async function browserFetch(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: '*/*' },
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    return await res.text();
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

export function usePipeRunner() {
  const run = useCallback(
    async (graph: PipeGraph): Promise<ExecutionTrace> => {
      return executeGraph(graph, browserFetch);
    },
    []
  );

  return { run };
}
