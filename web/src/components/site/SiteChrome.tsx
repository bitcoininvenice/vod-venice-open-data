'use client';

import React from 'react';
import Link from 'next/link';
import { Globe } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { SOURCE_CODE_URL } from '@/lib/site';
import { SITE_UPDATED_DATE } from '@/lib/seo';
import {
  LANG_SWITCH_CLS,
  LAYER_COUNT,
  SiteNavBar,
  getSiteNavItems,
  type SitePage,
} from './SiteNavBar';

export { LAYER_COUNT };

interface SiteHeaderProps {
  page: SitePage;
  /** Sottotitolo sotto il marchio */
  subtitle: string;
  /** Pulsanti specifici della pagina (aggiorna, esporta…) */
  actions?: React.ReactNode;
}

/** Intestazione condivisa da /features, /layers, /metrics, /sources, /mcp, /privacy e 404. */
export function SiteHeader({ page, subtitle, actions }: SiteHeaderProps) {
  const { language, toggleLanguage, t } = useTranslation();
  const lang = language === 'en' ? 'en' : 'it';
  return (
    <SiteNavBar
      page={page}
      lang={lang}
      subtitle={subtitle}
      actions={actions}
      languageSwitch={
        <button
          type="button"
          onClick={toggleLanguage}
          className={LANG_SWITCH_CLS}
          title={t('ui.layersPage.switchLanguage')}
        >
          <Globe className="w-3.5 h-3.5 text-cyan-400" aria-hidden />
          <span>{lang.toUpperCase()}</span>
        </button>
      }
    />
  );
}

/** Piè di pagina condiviso. */
export function SiteFooter() {
  const { language, t } = useTranslation();
  const items = getSiteNavItems(language === 'en' ? 'en' : 'it');
  return (
    <footer className="border-t border-[var(--rule)] bg-[var(--ground)] py-6 px-4 text-center text-xs text-[var(--ink-3)] font-mono">
      <div className="max-w-7xl w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
        <p>
          {t('ui.metricsPage.footer')}{' '}
          <span className="opacity-75">
            (<time dateTime={SITE_UPDATED_DATE}>{SITE_UPDATED_DATE}</time>)
          </span>
        </p>
        <div className="flex items-center gap-4 text-[11px] flex-wrap justify-center">
          {items.map((it) => (
            <Link key={it.href} href={it.href} title={it.label} className="hover:text-cyan-400 transition-colors">
              {it.label}
            </Link>
          ))}
          <Link href="/ecosistema" title={t('ui.landing.footerLinkEcosystem')} className="hover:text-cyan-400 transition-colors">
            {t('ui.landing.footerLinkEcosystem')}
          </Link>
          <Link href="/#about" title={t('ui.landing.footerLinkAbout')} className="hover:text-cyan-400 transition-colors">
            {t('ui.landing.footerLinkAbout')}
          </Link>
          <a
            href={`${SOURCE_CODE_URL}/issues`}
            target="_blank"
            rel="noopener noreferrer"
            title={t('ui.landing.footerLinkContact')}
            className="hover:text-cyan-400 transition-colors"
          >
            {t('ui.landing.footerLinkContact')}
          </a>
          <Link href="/privacy" title={t('ui.privacyPage.navLabel')} className="hover:text-cyan-400 transition-colors">
            {t('ui.privacyPage.navLabel')}
          </Link>
          <a href={SOURCE_CODE_URL} target="_blank" rel="noopener noreferrer" title={t('ui.metricsPage.sourceCode')} className="hover:text-cyan-400 transition-colors">
            {t('ui.metricsPage.sourceCode')}
          </a>
        </div>
      </div>
    </footer>
  );
}
