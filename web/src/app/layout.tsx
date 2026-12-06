import type { Metadata, Viewport } from "next";
// Font self-hosted (nessuna richiesta a server terzi): i nomi restano "DM Mono" e
// "Bricolage Grotesque" perché il canvas della mappa li richiama per nome.
import "@fontsource/bricolage-grotesque/latin-400.css";
import "@fontsource/bricolage-grotesque/latin-500.css";
import "@fontsource/bricolage-grotesque/latin-600.css";
import "@fontsource/bricolage-grotesque/latin-700.css";
import "@fontsource/dm-mono/latin-400.css";
import "@fontsource/dm-mono/latin-500.css";
import "./globals.css";
import { SITE_DESCRIPTION, SITE_NAME, jsonLd } from "@/lib/seo";
import { SITE_URL, SOURCE_CODE_URL } from "@/lib/site";
import { Analytics } from "@vercel/analytics/next";

export const metadata: Metadata = {
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico", type: "image/x-icon" },
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon-96.png", type: "image/png", sizes: "96x96" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" }
    ],
    shortcut: [{ url: "/favicon.ico", type: "image/x-icon" }],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }
    ]
  },
  appleWebApp: {
    capable: true,
    title: "VOD",
    statusBarStyle: "black-translucent"
  },
  title: {
    default: "VOD – Venice Open Data | Mappa di Venezia: vaporetti in tempo reale, marea e open data",
    template: "%s | VOD – Venice Open Data"
  },
  description: SITE_DESCRIPTION,
  applicationName: "VOD - Venice Open Data",
  authors: [{ name: "Venice Open Data Initiative" }],
  generator: "Next.js",
  // Google non usa le parole chiave: poche e pertinenti, per gli altri motori
  keywords: [
    "Venezia", "Venice", "Venice Open Data", "open data Venezia", "mappa Venezia",
    "vaporetti ACTV tempo reale", "ritardi vaporetti", "orari vaporetti", "come arrivare Venezia",
    "acqua alta", "marea Venezia", "MOSE", "numeri civici Venezia", "sestieri", "laguna di Venezia",
  ],

  creator: "Venice Open Data Community",
  publisher: "Venice Open Data",
  formatDetection: {
    email: false,
    address: false,
    telephone: false
  },
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: "/"
  },
  openGraph: {
    title: "VOD – Venice Open Data | Mappa di Venezia: vaporetti in tempo reale, marea e open data",
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    siteName: "VOD - Venice Open Data",
    locale: "it_IT",
    type: "website"
  },
  twitter: {
    card: "summary_large_image",
    title: "VOD – Venice Open Data | Mappa di Venezia: vaporetti in tempo reale, marea e open data",
    description: SITE_DESCRIPTION
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1
    }
  },
  category: "travel",
  // Verifica della proprietà in Google Search Console e Bing Webmaster Tools (variabili del progetto su Vercel)
  verification: {
    ...(process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : {}),
    ...(process.env.BING_SITE_VERIFICATION ? { other: { 'msvalidate.01': process.env.BING_SITE_VERIFICATION } } : {}),
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Nessun maximumScale: lo zoom del browser resta disponibile (accessibilità); la mappa gestisce da sé i gesti
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#090d16" },
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" }
  ]
};

import { THEME_BOOT_SCRIPT } from '@/lib/themeBoot';
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="it" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: THEME_BOOT_SCRIPT,
          }}
        />
      </head>
      <body className="min-h-screen flex flex-col bg-[var(--ground)] text-[var(--ink)] antialiased select-none">
        {/* Dati strutturati: sito e applicazione web gratuita (schema.org) */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLd({
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'Organization',
                '@id': `${SITE_URL}/#organization`,
                name: SITE_NAME,
                url: SITE_URL,
                logo: `${SITE_URL}/icon-512.png`,
                sameAs: [SOURCE_CODE_URL],
              },
              {
                '@type': 'WebSite',
                '@id': `${SITE_URL}/#website`,
                url: SITE_URL,
                name: SITE_NAME,
                description: SITE_DESCRIPTION,
                inLanguage: ['it', 'en'],
                publisher: { '@id': `${SITE_URL}/#organization` },
              },
              {
                '@type': 'WebApplication',
                '@id': `${SITE_URL}/#app`,
                publisher: { '@id': `${SITE_URL}/#organization` },
                name: SITE_NAME,
                url: `${SITE_URL}/map`,
                description: SITE_DESCRIPTION,
                applicationCategory: 'TravelApplication',
                operatingSystem: 'Web',
                isAccessibleForFree: true,
                offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
                inLanguage: ['it', 'en'],
                featureList: [
                  'Vaporetti ACTV in tempo reale con ritardo verificato',
                  'Come arrivare a piedi e in vaporetto',
                  'Marea in tempo reale e simulatore di acqua alta',
                  'Contatore residenti 1871–2026 e flussi demografici',
                  'Ricerca dei numeri civici per sestiere',
                  'Open data di Venezia con fonte e licenza e server MCP',
                ],
              },
            ],
          })}
        />
        {/* LanguageProvider sta in (mappa)/layout.tsx: le guide non scaricano il dizionario della mappa */}
        <ServiceWorkerRegister />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
