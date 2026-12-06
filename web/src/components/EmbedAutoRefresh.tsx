'use client';

import { useEffect } from 'react';

/**
 * Ricarica la pagina a intervalli regolari in modalita Tabellone/Kiosk (di default ogni 60 minuti)
 * cosi un tablet o monitor in vetrina resta sempre allineato ad ANPR e Comune di Venezia.
 */
export function EmbedAutoRefresh({ intervalMs = 3600000 }: { intervalMs?: number }) {
  useEffect(() => {
    const id = window.setInterval(() => {
      window.location.reload();
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);

  return null;
}
