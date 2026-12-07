'use client';

import { useEffect } from 'react';

/**
 * Progressive enhancement per W3C WebMCP (navigator.modelContext).
 * Su browser abilitati espone in sola lettura i dati live di VOD (marea e residenti)
 * agli agenti AI integrati nel browser; sugli altri browser non esegue nulla.
 */
export function WebMcpBridge() {
  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    const mc = navigator.modelContext;
    if (!mc || typeof mc.registerTool !== 'function') return;

    const controller = new AbortController();
    const { signal } = controller;

    try {
      mc.registerTool(
        {
          name: 'get_venice_tide',
          description:
            'Returns the current live Venice tide level at Punta della Salute (CPSM) and upcoming high/low tide forecast in cm.',
          inputSchema: { type: 'object', properties: {}, additionalProperties: false },
          annotations: { readOnlyHint: true },
          execute: async () => {
            const res = await fetch('/api/tide');
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return await res.json();
          },
        },
        { signal },
      );

      mc.registerTool(
        {
          name: 'get_venice_residents',
          description:
            'Returns the daily VOD Historic Centre residents estimate anchored to official City of Venice monthly .ods balances and daily ANPR totals.',
          inputSchema: { type: 'object', properties: {}, additionalProperties: false },
          annotations: { readOnlyHint: true },
          execute: async () => {
            const res = await fetch('/api/anpr-residenti');
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return await res.json();
          },
        },
        { signal },
      );
    } catch {
      // Ignora silenziosamente implementazioni parziali o sperimentali di navigator.modelContext
    }

    return () => {
      controller.abort();
      if (typeof mc.unregisterTool === 'function') {
        try {
          mc.unregisterTool('get_venice_tide');
          mc.unregisterTool('get_venice_residents');
        } catch {
          // ignore
        }
      }
    };
  }, []);

  return null;
}
