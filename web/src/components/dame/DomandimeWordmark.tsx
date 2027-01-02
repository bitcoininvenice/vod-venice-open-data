import React from 'react';
import { MessageCircle } from 'lucide-react';

interface DomandimeWordmarkProps {
  /** 'page' per la pagina /domandime, 'banner' per il banner full-width in homepage */
  variant?: 'page' | 'banner';
}

export function DomandimeWordmark({ variant = 'page' }: DomandimeWordmarkProps) {
  const textCls = variant === 'banner' ? 'text-4xl sm:text-5xl' : 'text-5xl sm:text-4xl';
  const iconCls = variant === 'banner' ? 'w-7 h-7 sm:w-8 sm:h-8' : 'w-8 h-8 sm:w-7 sm:h-7';

  return (
    <span
      className={`inline-flex items-center gap-2 font-bold tracking-[-0.03em] text-white leading-none select-none shrink-0 ${textCls}`}
      style={{ fontFamily: "'Titillium Web', 'Segoe UI', var(--font-display), sans-serif" }}
    >
      <span>
        Doman<span className="text-[#67e8f9] font-semibold">dime</span>
      </span>
      <MessageCircle className={`${iconCls} text-white stroke-[2.2] shrink-0`} aria-hidden />
    </span>
  );
}
