'use client';

import React, { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Monitor,
  Newspaper,
  Smartphone,
  Terminal,
} from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { SITE_URL } from '@/lib/site';
import { SiteFooter, SiteHeader } from '@/components/site/SiteChrome';
import type {
  ResidentsEmbedMode,
  ResidentsEmbedShow,
  ResidentsEmbedTheme,
} from '@/components/ResidentsEmbed';

type ImageSize = 'square' | 'wide' | 'badge';

function buildScriptableCode(theme: ResidentsEmbedTheme, show: ResidentsEmbedShow, lang: 'it' | 'en'): string {
  const isEn = lang === 'en';
  return `// VOD – Venice Open Data: Widget Residenti Venezia (iOS Scriptable)
// Home Screen (Piccolo/Medio): pannello LED a pallini rossi identico a Campo San Bortolo
// Lock Screen (Rettangolare/Inline): testo nativo iOS da API JSON
// Pagina completa: ${SITE_URL}/residenti

const THEME = "${theme}"; // "led" | "dark" | "light"
const SHOW = "${show}";   // "estimate" | "official"
const LANG = "${lang}";
const API_URL = "${SITE_URL}/api/anpr-residenti";
const PAGE_URL = "${SITE_URL}/residenti";

function fmt(n) {
  return Number(n).toLocaleString("${isEn ? 'en-GB' : 'it-IT'}");
}

async function createWidget() {
  const w = new ListWidget();
  w.url = PAGE_URL;
  w.refreshAfterDate = new Date(Date.now() + 3 * 60 * 60 * 1000); // aggiorna ogni 3 ore

  const family = config.widgetFamily || "small";

  // Home Screen (Piccolo 2x2 e Medio 4x2): immagine HD generata dal server con veri LED a pallini rossi
  if (family === "small" || family === "medium" || family === "large") {
    const size = family === "medium" ? "wide" : "square";
    const imgUrl = "${SITE_URL}/api/widget/residenti?theme=" + THEME + "&size=" + size + "&show=" + SHOW + "&lang=" + LANG;
    try {
      const req = new Request(imgUrl);
      req.timeoutInterval = 10;
      const img = await req.loadImage();
      w.backgroundImage = img;
      w.setPadding(0, 0, 0, 0);
      return w;
    } catch (err) {
      // fallback testo sotto se offline
    }
  }

  // Lock Screen (accessoryRectangular / accessoryInline) o fallback testuale
  w.backgroundColor = new Color(THEME === "light" ? "#ffffff" : THEME === "dark" ? "#07111e" : "#050203");

  let data = null;
  try {
    const req = new Request(API_URL);
    req.timeoutInterval = 10;
    data = await req.loadJSON();
  } catch (err) {
    const t = w.addText("${isEn ? 'Venice data unavailable' : 'Dati Venezia non disponibili'}");
    t.textColor = new Color("#a1a1aa");
    t.font = Font.mediumSystemFont(12);
    return w;
  }

  const est = data.estimate;
  const mainNum = SHOW === "official" ? fmt(est.anchorHistoricCentre) : "~" + fmt(est.estimatedResidents);
  const margin = fmt(est.uncertaintyMargin);
  const dateShort = (data.date || "").slice(8, 10) + "/" + (data.date || "").slice(5, 7);
  const anchorLabel = String(est.anchorMonth).padStart(2, "0") + "/" + est.anchorYear;

  if (family === "accessoryInline") {
    w.addText("${isEn ? 'Venice' : 'Venezia'} " + mainNum);
    return w;
  }

  w.setPadding(6, 8, 6, 8);
  const h = w.addText("${isEn ? 'VENICE RESIDENTS' : 'RESIDENTI VENEZIA'}");
  h.font = Font.boldSystemFont(10);
  h.textColor = new Color(THEME === "led" ? "#ff3b30" : "#38bdf8");
  const n = w.addText(mainNum);
  n.font = Font.boldMonospacedSystemFont(24);
  n.textColor = new Color(THEME === "led" ? "#ff2424" : THEME === "light" ? "#0f172a" : "#ffffff");
  const s = w.addText(SHOW === "official" ? "${isEn ? 'Official' : 'Ufficiale'} " + anchorLabel : "±" + margin + " · ANPR " + dateShort);
  s.font = Font.systemFont(10);
  s.textOpacity = 0.75;
  return w;
}

const widget = await createWidget();
if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentSmall();
}
Script.complete();
`;
}

function CopyButton({
  text,
  label,
  copiedLabel,
  className = '',
}: {
  text: string;
  label: string;
  copiedLabel: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const onCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }, [text]);

  return (
    <button
      type="button"
      onClick={onCopy}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border transition-all cursor-pointer ${
        copied
          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
          : 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border-cyan-400/35'
      } ${className}`}
    >
      {copied ? <Check className="w-3.5 h-3.5" aria-hidden /> : <Copy className="w-3.5 h-3.5" aria-hidden />}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}

const T = {
  it: {
    siteSubtitle: 'Widget & Embed · Contatore Residenti',
    backToCounter: 'Torna al contatore',
    badge: 'Guida integrazione · Gratuita e aperta',
    h1: 'Porta il contatore dei residenti di Venezia sul tuo telefono o sul tuo sito',
    lead: 'Scegli il formato e copia il codice pronto: iframe live per giornali e blog, immagine PNG dinamica per CMS e Android, script nativo per widget iPhone (Home e Lock Screen), modalita tabellone a schermo intero e API JSON.',
    tocPress: 'Giornalisti & Siti',
    tocIos: 'Widget iPhone (iOS)',
    tocAndroid: 'Widget Android',
    tocBoard: 'Tabellone / Vetrina',
    tocApi: 'API JSON & MCP',
    configTitle: 'Configura stile e anteprima live',
    configTheme: 'Tema visivo',
    themeLed: 'LED San Bortolo',
    themeDark: 'Laguna Dark',
    themeLight: 'Chiaro Editoriale',
    configShow: 'Dato principale',
    showEstimate: 'Stima giornaliera ANPR',
    showOfficial: 'Ultimo dato ufficiale Comune',
    configMode: 'Formato iframe',
    modeCard: 'Card articolo',
    modeCompact: 'Fascia compatta',
    modeBoard: 'Tabellone schermo intero',
    configImgSize: 'Formato immagine PNG',
    sizeSquare: 'Quadrato 2×2 (600×600)',
    sizeWide: 'Orizzontale 4×2 (800×400)',
    sizeBadge: 'Badge stretto (640×180)',
    previewIframeTab: 'Anteprima Iframe live',
    previewPngTab: 'Anteprima Immagine PNG',
    openStandalone: 'Apri in nuova scheda',
    pressTitle: 'Per giornalisti, redazioni e siti locali',
    pressLead: 'Puoi incorporare il contatore in un articolo, nella sidebar o nella home del tuo giornale in meno di un minuto. Nessun cookie pubblicitario, nessun tracciamento, aggiornamento automatico ogni ora e citazione della fonte inclusa.',
    iframeHeading: '1. Incorpora con iframe (HTML)',
    iframeNote: 'Consigliato per testate online, WordPress, Ghost, Webflow e siti statici. La larghezza si adatta automaticamente alla colonna dell\'articolo.',
    imgHeading: '2. Immagine PNG live (per CMS che bloccano gli iframe, newsletter o Notion)',
    imgNote: 'Si aggiorna automaticamente lato server ogni ora. Perfetta per newsletter, Substack, WordPress.com, Notion e redazioni con CSP restrittiva.',
    markdownLabel: 'Markdown (GitHub / Notion / documentazione)',
    pressMethodTitle: 'Nota editoriale per citare correttamente il numero',
    pressMethod1: 'Stima giornaliera VOD (~47.082 ±70): ancora il saldo giornaliero del Comune di Venezia da ANPR (Ministero dell\'Interno, CC0) all\'ultimo bilancio mensile ufficiale del Centro Storico. Utile per raccontare il trend in tempo reale; indicare sempre la tilde (~) e la natura di stima.',
    pressMethod2: 'Dato ufficiale mensile Comune di Venezia: e il conteggio anagrafico ufficiale dell\'Ufficio Statistica per il solo Centro Storico, aggiornato periodicamente tramite file .ods. Se la tua redazione preferisce pubblicare solo cifre ufficiali senza stime, seleziona «Ultimo dato ufficiale Comune» nel configuratore sopra.',
    pressMethod3: 'Licenza e attribuzione: l\'integrazione e gratuita per uso editoriale e civico. Chiediamo solo di mantenere visibile il link alla fonte (ANPR + Comune di Venezia / VOD).',
    iosTitle: 'Widget su iPhone e iPad (iOS) — Home Screen e Lock Screen',
    iosLead: 'Safari non consente ai siti web di creare widget nativi, ma puoi ottenere un vero widget su schermata Home e schermata di blocco in 2 minuti con l\'app gratuita Scriptable (senza pubblicita e open-friendly).',
    iosStep1Title: 'Installa Scriptable (gratis)',
    iosStep1Desc: 'Scarica «Scriptable» dall\'App Store sul tuo iPhone o iPad.',
    iosStep2Title: 'Crea lo script',
    iosStep2Desc: 'Tocca «Copia script iOS» qui sotto (oppure scarica il file .js), apri Scriptable, premi «+» in alto a destra, incolla il codice e rinominalo «Residenti Venezia».',
    iosStep3Title: 'Aggiungi il widget',
    iosStep3Desc: 'Tieni premuto sullo sfondo della Home (o personalizza la Lock Screen), premi «+», cerca «Scriptable» e scegli il formato Piccolo, Medio o Lock Screen.',
    iosStep4Title: 'Collega lo script',
    iosStep4Desc: 'Tocca il widget appena aggiunto, scegli «Residenti Venezia» come Script e lascia «When Interacting» su «Open URL». Toccandolo si aprira la pagina completa.',
    copyScript: 'Copia script iOS',
    downloadScript: 'Scarica .js',
    androidTitle: 'Widget su Android — 3 modi gratuiti',
    androidLead: 'Su Android puoi aggiungere il contatore alla schermata Home in pochi secondi scegliendo tra immagine live, web widget o KWGT.',
    androidMethod1Title: 'Metodo A (piu veloce): Widget Immagine da URL',
    androidMethod1Desc: 'Installa una qualsiasi app gratuita che mostra immagini da URL sulla Home (es. «Image Widget» o «Photo Widget» con supporto URL) e incolla questo indirizzo diretto. Imposta il refresh automatico ogni 3 o 6 ore.',
    androidMethod2Title: 'Metodo B: Web Widget interattivo',
    androidMethod2Desc: 'Usa «Simple Web Widget» (o «Web Widget») da Google Play e incolla l\'URL dell\'embed qui sotto: ottieni il contatore HTML completo con tema personalizzato e link diretto.',
    androidMethod3Title: 'Metodo C (utenti esperti): Formula KWGT su JSON',
    androidMethod3Desc: 'Se usi gia KWGT Kustom Widget Maker, puoi leggere il numero direttamente dal feed JSON senza scaricare immagini:',
    boardTitle: 'Modalita Tabellone / Vetrina (iPad, Tablet, Uffici, E-ink)',
    boardLead: 'Vuoi ricreare fisicamente il contatore luminoso di Campo San Bortolo su un vecchio iPad, un monitor in redazione, un negozio o un\'associazione? La modalita «Tabellone» mostra le cifre a schermo intero con sfondo nero LED e si aggiorna da sola ogni ora.',
    boardCta: 'Apri Tabellone a schermo intero',
    boardTip1: 'Su iPad / iPhone: apri il link in Safari, tocca Condividi -> «Aggiungi alla schermata Home» per lanciarlo senza barra degli indirizzi.',
    boardTip2: 'Su Home Assistant, TRMNL o display e-ink: usa la card Immagine puntando a /api/widget/residenti?size=wide&theme=led (aggiornamento 1h).',
    apiTitle: 'API JSON e Server MCP per sviluppatori e data journalist',
    apiLead: 'Tutti i dati del contatore sono accessibili liberamente senza chiavi API in formato JSON (aggiornamento cache ogni ora) e tramite il server MCP di VOD per agenti AI.',
    apiDocsLink: 'Documentazione Server MCP',
    copy: 'Copia',
    copied: 'Copiato',
  },
  en: {
    siteSubtitle: 'Widget & Embed · Residents Counter',
    backToCounter: 'Back to counter',
    badge: 'Integration guide · Free and open',
    h1: 'Put the Venice residents counter on your phone or website',
    lead: 'Pick a visual style and copy ready-to-use snippets: live iframe for newsrooms and blogs, dynamic PNG image for CMSs and Android, native Scriptable widget for iPhone (Home & Lock Screen), full-screen Kiosk board, and JSON API.',
    tocPress: 'Journalists & Sites',
    tocIos: 'iPhone Widget (iOS)',
    tocAndroid: 'Android Widget',
    tocBoard: 'Display Board / Kiosk',
    tocApi: 'JSON API & MCP',
    configTitle: 'Configure style & live preview',
    configTheme: 'Visual theme',
    themeLed: 'San Bortolo LED',
    themeDark: 'Laguna Dark',
    themeLight: 'Editorial Light',
    configShow: 'Primary figure',
    showEstimate: 'Daily ANPR estimate',
    showOfficial: 'Latest official City figure',
    configMode: 'Iframe layout',
    modeCard: 'Article card',
    modeCompact: 'Compact bar',
    modeBoard: 'Full-screen board',
    configImgSize: 'PNG image size',
    sizeSquare: 'Square 2×2 (600×600)',
    sizeWide: 'Wide 4×2 (800×400)',
    sizeBadge: 'Slim badge (640×180)',
    previewIframeTab: 'Live Iframe Preview',
    previewPngTab: 'Live PNG Preview',
    openStandalone: 'Open in new tab',
    pressTitle: 'For journalists, newsrooms & local sites',
    pressLead: 'Embed the live counter inside an article, sidebar, or homepage in under a minute. Zero ad cookies, zero tracking, automatic hourly refresh, and built-in source attribution.',
    iframeHeading: '1. Embed with iframe (HTML)',
    iframeNote: 'Recommended for newsrooms, WordPress, Ghost, Webflow, and static websites. Width adapts automatically to your article column.',
    imgHeading: '2. Live PNG image (for CMSs blocking iframes, newsletters, or Notion)',
    imgNote: 'Generated server-side and refreshed every hour. Ideal for newsletters, Substack, WordPress.com, Notion, and strict-CSP sites.',
    markdownLabel: 'Markdown (GitHub / Notion / docs)',
    pressMethodTitle: 'Editorial note on citing the figure accurately',
    pressMethod1: 'VOD daily estimate (~47,082 ±70): anchors the daily municipal balance from ANPR (Italian Ministry of Interior, CC0) to the latest official monthly balance for the Historic Centre. Always keep the tilde (~) and state that it is an estimate.',
    pressMethod2: 'Official City of Venice monthly figure: the official Civil Registry count for the Historic Centre, published periodically via .ods files. If your newsroom prefers quoting strictly official figures without daily estimation, choose «Latest official City figure» above.',
    pressMethod3: 'Licence & attribution: free for editorial and civic use. Please keep the visible attribution link (ANPR + City of Venice / VOD).',
    iosTitle: 'iPhone & iPad Widget (iOS) — Home Screen & Lock Screen',
    iosLead: 'Safari does not allow web pages to register native widgets, but you can get a real Home Screen and Lock Screen widget in 2 minutes using the free Scriptable app.',
    iosStep1Title: 'Install Scriptable (free)',
    iosStep1Desc: 'Download «Scriptable» from the Apple App Store on your iPhone or iPad.',
    iosStep2Title: 'Create the script',
    iosStep2Desc: 'Tap «Copy iOS script» below (or download the .js file), open Scriptable, tap «+» at top right, paste the code, and name it «Venice Residents».',
    iosStep3Title: 'Add the widget',
    iosStep3Desc: 'Long-press your Home Screen (or customize Lock Screen), tap «+», search «Scriptable», and pick Small, Medium, or Lock Screen.',
    iosStep4Title: 'Attach the script',
    iosStep4Desc: 'Tap the widget, select «Venice Residents» as Script, and leave «When Interacting» on «Open URL». Tapping it opens the full interactive page.',
    copyScript: 'Copy iOS script',
    downloadScript: 'Download .js',
    androidTitle: 'Android Widget — 3 free methods',
    androidLead: 'Add the counter to your Android Home Screen in seconds using a live image widget, web widget, or KWGT.',
    androidMethod1Title: 'Method A (fastest): URL Image Widget',
    androidMethod1Desc: 'Install any free URL image widget app from Google Play (e.g. «Image Widget» or «Photo Widget» with URL support) and paste this direct URL. Set auto-refresh to every 3 or 6 hours.',
    androidMethod2Title: 'Method B: Interactive Web Widget',
    androidMethod2Desc: 'Install «Simple Web Widget» from Google Play and point it to the embed URL below for the full HTML counter.',
    androidMethod3Title: 'Method C (power users): KWGT JSON formula',
    androidMethod3Desc: 'If you already use KWGT Kustom Widget Maker, pull the number directly from the JSON feed:',
    boardTitle: 'Display Board / Kiosk Mode (iPad, Shop Windows, Offices, E-ink)',
    boardLead: 'Want to recreate the physical Campo San Bortolo counter on an old iPad, newsroom monitor, shop window, or civic association desk? Board mode fills the screen with high-contrast LED digits and auto-refreshes every hour.',
    boardCta: 'Open full-screen Display Board',
    boardTip1: 'On iPad / iPhone: open the link in Safari, tap Share -> «Add to Home Screen» to run it borderless.',
    boardTip2: 'On Home Assistant, TRMNL, or e-ink displays: point an image card to /api/widget/residenti?size=wide&theme=led (1h refresh).',
    apiTitle: 'JSON API & MCP Server for developers & data journalists',
    apiLead: 'All counter data is freely available with no API keys in JSON format (1-hour cache) and via VOD\'s public MCP server for AI agents.',
    apiDocsLink: 'MCP Server documentation',
    copy: 'Copy',
    copied: 'Copied',
  },
} as const;

export function ResidentsWidgetGuide() {
  const { language, toggleLanguage } = useTranslation();
  const lang = language === 'en' ? 'en' : 'it';
  const c = T[lang];

  const [theme, setTheme] = useState<ResidentsEmbedTheme>('led');
  const [show, setShow] = useState<ResidentsEmbedShow>('estimate');
  const [mode, setMode] = useState<ResidentsEmbedMode>('card');
  const [imgSize, setImgSize] = useState<ImageSize>('wide');
  const [previewTab, setPreviewTab] = useState<'iframe' | 'png'>('iframe');

  const embedQuery = useMemo(() => {
    const q = new URLSearchParams({ theme, mode, show, lang });
    return q.toString();
  }, [theme, mode, show, lang]);

  const pngQuery = useMemo(() => {
    const q = new URLSearchParams({ theme, size: imgSize, show, lang });
    return q.toString();
  }, [theme, imgSize, show, lang]);

  const squarePngUrl = `${SITE_URL}/api/widget/residenti?${new URLSearchParams({ theme, size: 'square', show, lang }).toString()}`;
  const embedUrlAbs = `${SITE_URL}/embed/residenti?${embedQuery}`;
  const embedUrlRel = `/embed/residenti?${embedQuery}`;
  const pngUrlAbs = `${SITE_URL}/api/widget/residenti?${pngQuery}`;
  const pngUrlRel = `/api/widget/residenti?${pngQuery}`;
  const boardUrlRel = `/embed/residenti?${new URLSearchParams({ theme, mode: 'board', show, lang }).toString()}`;

  const iframeHeight = mode === 'compact' ? 92 : mode === 'board' ? 380 : 212;

  const iframeSnippet = `<iframe
  src="${embedUrlAbs}"
  title="${lang === 'en' ? 'Venice Historic Centre Residents Counter – VOD' : 'Contatore Residenti Venezia Centro Storico – VOD'}"
  width="100%"
  height="${iframeHeight}"
  style="border:0;border-radius:16px;overflow:hidden;max-width:520px;display:block;"
  loading="lazy"
  referrerpolicy="no-referrer"
></iframe>`;

  const imgHtmlSnippet = `<a href="${SITE_URL}/residenti" target="_blank" rel="noopener noreferrer">
  <img src="${pngUrlAbs}" alt="${lang === 'en' ? 'Venice Historic Centre Residents Counter (VOD)' : 'Contatore Residenti Venezia Centro Storico (VOD)'}" width="${imgSize === 'square' ? 320 : imgSize === 'badge' ? 480 : 520}" style="max-width:100%;height:auto;border-radius:16px;" />
</a>`;

  const imgMarkdownSnippet = `[![${lang === 'en' ? 'Venice Residents Counter' : 'Contatore Residenti Venezia'}](${pngUrlAbs})](${SITE_URL}/residenti)`;

  const scriptableCode = useMemo(() => buildScriptableCode(theme, show, lang), [theme, show, lang]);

  const kwgtFormula =
    show === 'official'
      ? `$wg("${SITE_URL}/api/anpr-residenti", json, .estimate.anchorHistoricCentre)$`
      : `~$wg("${SITE_URL}/api/anpr-residenti", json, .estimate.estimatedResidents)$`;

  const handleDownloadScript = useCallback(() => {
    const blob = new Blob([scriptableCode], { type: 'application/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'residenti-venezia-vod.js';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [scriptableCode]);

  return (
    <div className="min-h-screen bg-[var(--ground)] text-[var(--ink)] flex flex-col justify-between select-text selection:bg-cyan-500/30">
      <SiteHeader page="metrics" subtitle={c.siteSubtitle} />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col gap-10">
        {/* Top bar + Hero */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/residenti"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono text-[var(--ink-2)] hover:text-[var(--ink)] bg-[var(--surface)] border border-[var(--rule)] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-cyan-400" aria-hidden />
              <span>{c.backToCounter}</span>
            </Link>

            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono text-[var(--ink-2)] hover:text-[var(--ink)] bg-[var(--surface)] border border-[var(--rule)] transition-colors cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-cyan-400" aria-hidden />
              <span>{lang === 'it' ? 'English guide' : 'Guida in italiano'}</span>
            </button>
          </div>

          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono text-amber-300 bg-amber-500/10 border border-amber-400/30 w-max">
            {c.badge}
          </span>

          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[var(--ink)] max-w-3xl leading-tight">
            {c.h1}
          </h1>
          <p className="text-sm sm:text-base text-[var(--ink-2)] max-w-3xl leading-relaxed">{c.lead}</p>

          {/* Indice rapido */}
          <nav aria-label="Indice guida" className="flex flex-wrap gap-2 pt-2">
            {[
              { href: '#giornalisti', icon: Newspaper, label: c.tocPress },
              { href: '#ios', icon: Smartphone, label: c.tocIos },
              { href: '#android', icon: Smartphone, label: c.tocAndroid },
              { href: '#tabellone', icon: Monitor, label: c.tocBoard },
              { href: '#api', icon: Terminal, label: c.tocApi },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono bg-[var(--surface)] hover:border-cyan-400/50 border border-[var(--rule)] text-[var(--ink-2)] hover:text-[var(--ink)] transition-colors"
                >
                  <Icon className="w-3.5 h-3.5 text-cyan-400" aria-hidden />
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>
        </section>

        {/* CONFIGURATORE + ANTEPRIMA LIVE */}
        <section className="rounded-3xl border border-cyan-500/25 bg-[var(--surface)] p-5 sm:p-7 flex flex-col gap-6 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--ink)]">{c.configTitle}</h2>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--ground)] border border-[var(--rule)]">
              <button
                type="button"
                onClick={() => setPreviewTab('iframe')}
                className={`px-3 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                  previewTab === 'iframe'
                    ? 'bg-cyan-500 text-[#04101a] font-bold'
                    : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                }`}
              >
                {c.previewIframeTab}
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab('png')}
                className={`px-3 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                  previewTab === 'png'
                    ? 'bg-cyan-500 text-[#04101a] font-bold'
                    : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                }`}
              >
                {c.previewPngTab}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Controlli */}
            <div className="lg:col-span-5 flex flex-col gap-4 text-xs">
              <div>
                <span className="block font-mono text-[11px] uppercase tracking-wider text-[var(--ink-3)] mb-2">
                  {c.configTheme}
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'led', label: c.themeLed },
                      { id: 'dark', label: c.themeDark },
                      { id: 'light', label: c.themeLight },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTheme(opt.id)}
                      className={`px-2.5 py-2 rounded-xl border text-center font-medium transition-all cursor-pointer ${
                        theme === opt.id
                          ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200 font-semibold'
                          : 'border-[var(--rule)] bg-[var(--ground)] text-[var(--ink-2)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block font-mono text-[11px] uppercase tracking-wider text-[var(--ink-3)] mb-2">
                  {c.configShow}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'estimate', label: c.showEstimate },
                      { id: 'official', label: c.showOfficial },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setShow(opt.id)}
                      className={`px-2.5 py-2 rounded-xl border text-center font-medium transition-all cursor-pointer ${
                        show === opt.id
                          ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200 font-semibold'
                          : 'border-[var(--rule)] bg-[var(--ground)] text-[var(--ink-2)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {previewTab === 'iframe' ? (
                <div>
                  <span className="block font-mono text-[11px] uppercase tracking-wider text-[var(--ink-3)] mb-2">
                    {c.configMode}
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'card', label: c.modeCard },
                        { id: 'compact', label: c.modeCompact },
                        { id: 'board', label: c.modeBoard },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMode(opt.id)}
                        className={`px-2.5 py-2 rounded-xl border text-center font-medium transition-all cursor-pointer ${
                          mode === opt.id
                            ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200 font-semibold'
                            : 'border-[var(--rule)] bg-[var(--ground)] text-[var(--ink-2)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <span className="block font-mono text-[11px] uppercase tracking-wider text-[var(--ink-3)] mb-2">
                    {c.configImgSize}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'square', label: c.sizeSquare },
                        { id: 'wide', label: c.sizeWide },
                        { id: 'badge', label: c.sizeBadge },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setImgSize(opt.id)}
                        className={`px-2.5 py-2 rounded-xl border text-center font-medium transition-all cursor-pointer ${
                          imgSize === opt.id
                            ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200 font-semibold'
                            : 'border-[var(--rule)] bg-[var(--ground)] text-[var(--ink-2)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Area anteprima live */}
            <div className="lg:col-span-7 flex flex-col gap-3">
              <div className="rounded-2xl border border-[var(--rule)] bg-[var(--ground)] p-4 sm:p-5 flex flex-col items-center justify-center min-h-[240px]">
                {previewTab === 'iframe' ? (
                  <iframe
                    key={embedUrlRel}
                    src={embedUrlRel}
                    title="Anteprima embed residenti Venezia"
                    className="w-full max-w-[520px] rounded-2xl border border-[var(--rule)] shadow-lg"
                    style={{ height: `${iframeHeight}px` }}
                  />
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    key={pngUrlRel}
                    src={pngUrlRel}
                    alt="Anteprima widget PNG residenti Venezia"
                    className={`rounded-2xl border border-[var(--rule)] shadow-lg h-auto ${
                      imgSize === 'square' ? 'w-64' : 'w-full max-w-[520px]'
                    }`}
                  />
                )}
              </div>

              <div className="flex items-center justify-end">
                <a
                  href={previewTab === 'iframe' ? embedUrlRel : pngUrlRel}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-mono text-cyan-400 hover:underline"
                >
                  <span>{c.openStandalone}</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* SEZIONE 1: GIORNALISTI E SITI LOCALI */}
        <section id="giornalisti" className="scroll-mt-24 flex flex-col gap-5">
          <div className="flex items-center gap-2.5 border-b border-[var(--rule)] pb-3">
            <Newspaper className="w-5 h-5 text-cyan-400 shrink-0" aria-hidden />
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">{c.pressTitle}</h2>
          </div>
          <p className="text-sm text-[var(--ink-2)] leading-relaxed max-w-3xl">{c.pressLead}</p>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Snippet Iframe */}
            <div className="rounded-2xl border border-[var(--rule)] bg-[var(--surface)] p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-cyan-400" aria-hidden />
                  {c.iframeHeading}
                </h3>
                <CopyButton text={iframeSnippet} label={c.copy} copiedLabel={c.copied} />
              </div>
              <p className="text-xs text-[var(--ink-3)] leading-relaxed">{c.iframeNote}</p>
              <pre className="p-3.5 rounded-xl bg-[var(--ground)] border border-[var(--rule)] text-[11px] font-mono text-cyan-200 overflow-x-auto whitespace-pre">
                {iframeSnippet}
              </pre>
            </div>

            {/* Snippet Immagine PNG */}
            <div className="rounded-2xl border border-[var(--rule)] bg-[var(--surface)] p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-amber-400" aria-hidden />
                  {c.imgHeading}
                </h3>
                <CopyButton text={imgHtmlSnippet} label={c.copy} copiedLabel={c.copied} />
              </div>
              <p className="text-xs text-[var(--ink-3)] leading-relaxed">{c.imgNote}</p>
              <pre className="p-3.5 rounded-xl bg-[var(--ground)] border border-[var(--rule)] text-[11px] font-mono text-amber-200 overflow-x-auto whitespace-pre">
                {imgHtmlSnippet}
              </pre>
              <div className="pt-2 border-t border-[var(--rule)] flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-[var(--ink-3)]">{c.markdownLabel}</span>
                <CopyButton text={imgMarkdownSnippet} label={c.copy} copiedLabel={c.copied} />
              </div>
              <pre className="p-2.5 rounded-xl bg-[var(--ground)] border border-[var(--rule)] text-[11px] font-mono text-[var(--ink-2)] overflow-x-auto whitespace-pre">
                {imgMarkdownSnippet}
              </pre>
            </div>
          </div>

          {/* Nota editoriale stampa */}
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 flex flex-col gap-2.5">
            <h3 className="text-sm font-bold text-amber-300">{c.pressMethodTitle}</h3>
            <ul className="flex flex-col gap-2 text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed list-disc pl-5">
              <li>{c.pressMethod1}</li>
              <li>{c.pressMethod2}</li>
              <li>{c.pressMethod3}</li>
            </ul>
          </div>
        </section>

        {/* SEZIONE 2: WIDGET IPHONE / IPAD (iOS) */}
        <section id="ios" className="scroll-mt-24 flex flex-col gap-5">
          <div className="flex items-center gap-2.5 border-b border-[var(--rule)] pb-3">
            <Smartphone className="w-5 h-5 text-cyan-400 shrink-0" aria-hidden />
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">{c.iosTitle}</h2>
          </div>
          <p className="text-sm text-[var(--ink-2)] leading-relaxed max-w-3xl">{c.iosLead}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { n: '01', title: c.iosStep1Title, desc: c.iosStep1Desc },
              { n: '02', title: c.iosStep2Title, desc: c.iosStep2Desc },
              { n: '03', title: c.iosStep3Title, desc: c.iosStep3Desc },
              { n: '04', title: c.iosStep4Title, desc: c.iosStep4Desc },
            ].map((step) => (
              <div
                key={step.n}
                className="rounded-2xl border border-[var(--rule)] bg-[var(--surface)] p-4 flex flex-col gap-2"
              >
                <span className="text-xs font-mono font-bold text-cyan-400">{step.n}</span>
                <h3 className="text-sm font-bold text-[var(--ink)]">{step.title}</h3>
                <p className="text-xs text-[var(--ink-2)] leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[var(--rule)] bg-[var(--surface)] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[var(--rule)] bg-[var(--ground)]/60">
              <span className="text-xs font-mono text-[var(--ink-2)]">
                residenti-venezia-vod.js · theme=&quot;{theme}&quot; · show=&quot;{show}&quot;
              </span>
              <div className="flex items-center gap-2">
                <CopyButton text={scriptableCode} label={c.copyScript} copiedLabel={c.copied} />
                <button
                  type="button"
                  onClick={handleDownloadScript}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--rule)] text-[var(--ink)] transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-400" aria-hidden />
                  <span>{c.downloadScript}</span>
                </button>
              </div>
            </div>
            <pre className="p-4 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-80 overflow-y-auto leading-relaxed">
              {scriptableCode}
            </pre>
          </div>
        </section>

        {/* SEZIONE 3: WIDGET ANDROID */}
        <section id="android" className="scroll-mt-24 flex flex-col gap-5">
          <div className="flex items-center gap-2.5 border-b border-[var(--rule)] pb-3">
            <Smartphone className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden />
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">{c.androidTitle}</h2>
          </div>
          <p className="text-sm text-[var(--ink-2)] leading-relaxed max-w-3xl">{c.androidLead}</p>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-[var(--rule)] bg-[var(--surface)] p-5 flex flex-col gap-3">
              <h3 className="text-sm font-bold text-emerald-300">{c.androidMethod1Title}</h3>
              <p className="text-xs text-[var(--ink-2)] leading-relaxed">{c.androidMethod1Desc}</p>
              <code className="p-2.5 rounded-xl bg-[var(--ground)] border border-[var(--rule)] text-[11px] font-mono text-cyan-200 break-all">
                {squarePngUrl}
              </code>
              <div className="mt-auto pt-1">
                <CopyButton text={squarePngUrl} label={c.copy} copiedLabel={c.copied} />
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--rule)] bg-[var(--surface)] p-5 flex flex-col gap-3">
              <h3 className="text-sm font-bold text-cyan-300">{c.androidMethod2Title}</h3>
              <p className="text-xs text-[var(--ink-2)] leading-relaxed">{c.androidMethod2Desc}</p>
              <code className="p-2.5 rounded-xl bg-[var(--ground)] border border-[var(--rule)] text-[11px] font-mono text-cyan-200 break-all">
                {embedUrlAbs}
              </code>
              <div className="mt-auto pt-1">
                <CopyButton text={embedUrlAbs} label={c.copy} copiedLabel={c.copied} />
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--rule)] bg-[var(--surface)] p-5 flex flex-col gap-3">
              <h3 className="text-sm font-bold text-amber-300">{c.androidMethod3Title}</h3>
              <p className="text-xs text-[var(--ink-2)] leading-relaxed">{c.androidMethod3Desc}</p>
              <code className="p-2.5 rounded-xl bg-[var(--ground)] border border-[var(--rule)] text-[11px] font-mono text-amber-200 break-all">
                {kwgtFormula}
              </code>
              <div className="mt-auto pt-1">
                <CopyButton text={kwgtFormula} label={c.copy} copiedLabel={c.copied} />
              </div>
            </div>
          </div>
        </section>

        {/* SEZIONE 4: MODALITA TABELLONE / KIOSK */}
        <section id="tabellone" className="scroll-mt-24 rounded-3xl border border-red-500/35 bg-[#060203] p-6 sm:p-8 flex flex-col gap-4 shadow-[0_0_50px_-20px_rgba(255,36,36,0.3)]">
          <div className="flex items-center gap-2.5">
            <Monitor className="w-5 h-5 text-red-400 shrink-0" aria-hidden />
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-red-100">{c.boardTitle}</h2>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">{c.boardLead}</p>

          <ul className="flex flex-col gap-1.5 text-xs sm:text-sm text-slate-400 list-disc pl-5">
            <li>{c.boardTip1}</li>
            <li>{c.boardTip2}</li>
          </ul>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <a
              href={boardUrlRel}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-500 hover:bg-red-400 text-white text-sm font-bold transition-colors shadow-[0_0_24px_rgba(255,36,36,0.35)]"
            >
              <Monitor className="w-4 h-4" aria-hidden />
              <span>{c.boardCta}</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden />
            </a>
            <CopyButton
              text={`${SITE_URL}${boardUrlRel}`}
              label={c.copy}
              copiedLabel={c.copied}
            />
          </div>
        </section>

        {/* SEZIONE 5: API JSON & MCP */}
        <section id="api" className="scroll-mt-24 flex flex-col gap-4">
          <div className="flex items-center gap-2.5 border-b border-[var(--rule)] pb-3">
            <Terminal className="w-5 h-5 text-cyan-400 shrink-0" aria-hidden />
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">{c.apiTitle}</h2>
          </div>
          <p className="text-sm text-[var(--ink-2)] leading-relaxed max-w-3xl">{c.apiLead}</p>

          <div className="rounded-2xl border border-[var(--rule)] bg-[var(--surface)] p-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <code className="text-xs font-mono text-cyan-300 break-all">
                GET {SITE_URL}/api/anpr-residenti
              </code>
              <CopyButton text={`curl -s ${SITE_URL}/api/anpr-residenti`} label={c.copy} copiedLabel={c.copied} />
            </div>
            <pre className="p-3.5 rounded-xl bg-[var(--ground)] border border-[var(--rule)] text-[11px] font-mono text-slate-300 overflow-x-auto whitespace-pre">
{`{
  "date": "2026-12-06",
  "venice": { "istatCode": "027042", "residents": 250420 },
  "estimate": {
    "isEstimate": true,
    "estimatedResidents": 47082,
    "uncertaintyMargin": 70,
    "anchorHistoricCentre": 47117,
    "anchorYear": 2026,
    "anchorMonth": 10
  }
}`}
            </pre>
            <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
              <Link href="/mcp" className="text-cyan-400 hover:underline">
                {c.apiDocsLink}
              </Link>
              <a
                href="/api/anpr-residenti"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--ink-2)] hover:text-cyan-400 transition-colors"
              >
                /api/anpr-residenti
              </a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
