'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Menu, MoreHorizontal } from 'lucide-react';

export interface SiteMenuEntry {
  key: string;
  icon: React.ReactNode;
  label: string;
  hint: string;
  /** link a una pagina oppure azione */
  href?: string;
  action?: () => void;
  /** evidenzia la voce corrente */
  active?: boolean;
}

export const SITE_MENU_ENTRY_CLASS =
  'flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-left text-xs text-[var(--ink)] hover:bg-[var(--rule)] active:bg-[var(--rule)] focus-visible:bg-[var(--rule)] focus-visible:outline-none transition-all cursor-pointer';

const ACTIVE_ENTRY_CLASS =
  'flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-left text-xs text-cyan-300 bg-cyan-500/15 border border-cyan-500/30 focus-visible:outline-none transition-all cursor-pointer';

interface SiteMenuDropdownProps {
  entries: SiteMenuEntry[];
  /** Etichetta visibile del pulsante su desktop (es. "Menu") */
  triggerLabel: string;
  /** Tooltip / aria-label del pulsante */
  triggerTitle: string;
  /** Se true, mostra icona compatta MoreHorizontal (mobile in /map) */
  mobile?: boolean;
  testId?: string;
  /** Sezione inferiore opzionale dentro la tendina (es. tema mappa su mobile, selettore lingua) */
  footer?: React.ReactNode;
}

/**
 * Menu a tendina ad hamburger condiviso tra /map (Header) e tutte le pagine del sito (SiteNavBar).
 * Accessibile da tastiera (pattern ARIA menu button): focus sulla prima voce, frecce/Home/End, Escape chiude.
 */
export function SiteMenuDropdown({
  entries,
  triggerLabel,
  triggerTitle,
  mobile = false,
  testId,
  footer,
}: SiteMenuDropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const container = ref.current;
    const items = () =>
      Array.from(container?.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemradio"]') ?? []);
    const trigger = () => container?.querySelector<HTMLElement>('[aria-haspopup="menu"]');
    const focusTimer = requestAnimationFrame(() => items()[0]?.focus());
    const onPointer = (e: PointerEvent) => {
      if (container && !container.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      const list = items();
      const idx = list.indexOf(document.activeElement as HTMLElement);
      const move = (i: number) => {
        e.preventDefault();
        list[(i + list.length) % list.length]?.focus();
      };
      switch (e.key) {
        case 'Escape':
          setOpen(false);
          trigger()?.focus();
          break;
        case 'Tab':
          setOpen(false);
          break;
        case 'ArrowDown':
          move(idx + 1);
          break;
        case 'ArrowUp':
          move(idx <= 0 ? list.length - 1 : idx - 1);
          break;
        case 'Home':
          move(0);
          break;
        case 'End':
          move(list.length - 1);
          break;
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(focusTimer);
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const run = (action: () => void) => {
    setOpen(false);
    action();
  };

  return (
    <div className="relative" ref={ref} data-testid={testId}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={
          mobile
            ? `p-1.5 rounded-lg border cursor-pointer active:scale-95 transition-all ${
                open ? 'bg-cyan-500 text-white border-cyan-500' : 'bg-[var(--rule)] text-[var(--ink)] border-[var(--rule)]'
              }`
            : `flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-mono font-medium transition-all cursor-pointer active:scale-95 whitespace-nowrap ${
                open
                  ? 'bg-cyan-500 text-white border-cyan-500 shadow-md shadow-cyan-500/30'
                  : 'bg-[var(--rule)]/60 hover:bg-[var(--rule)] text-[var(--ink)] border-[var(--rule)]'
              }`
        }
        aria-label={triggerTitle}
        aria-haspopup="menu"
        aria-expanded={open}
        title={mobile ? undefined : triggerTitle}
      >
        {mobile ? (
          <MoreHorizontal className="w-4 h-4" aria-hidden />
        ) : (
          <>
            <Menu className={`w-4 h-4 ${open ? 'text-white' : 'text-cyan-400'}`} aria-hidden />
            <span className="font-semibold">{triggerLabel}</span>
          </>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-68 max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-2xl border border-[var(--rule)] bg-[var(--ground)]/95 backdrop-blur-xl shadow-2xl p-1.5 flex flex-col gap-0.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150"
        >
          {entries.map((e) => {
            const cls = e.active ? ACTIVE_ENTRY_CLASS : SITE_MENU_ENTRY_CLASS;
            const body = (
              <>
                {e.icon}
                <div className="flex flex-col min-w-0">
                  <span className="font-semibold truncate">{e.label}</span>
                  <span className="text-[10px] text-[var(--ink-3)] font-mono leading-tight">{e.hint}</span>
                </div>
              </>
            );
            return e.href ? (
              <Link
                key={e.key}
                href={e.href}
                role="menuitem"
                aria-current={e.active ? 'page' : undefined}
                onClick={() => setOpen(false)}
                className={cls}
              >
                {body}
              </Link>
            ) : (
              <button
                key={e.key}
                type="button"
                role="menuitem"
                onClick={() => e.action && run(e.action)}
                className={cls}
              >
                {body}
              </button>
            );
          })}

          {footer && (
            <>
              <div className="border-t border-[var(--rule)] my-1" />
              <div onClick={() => setOpen(false)}>{footer}</div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
