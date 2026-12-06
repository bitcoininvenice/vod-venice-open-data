import type { Metadata } from 'next';
import { ResidentsWidgetGuide } from '@/components/ResidentsWidgetGuide';
import { breadcrumbJsonLd, jsonLd, pageMetadata } from '@/lib/seo';

const TITLE = 'Widget ed Embed Residenti di Venezia: iPhone, Android, siti e giornali';
const DESCRIPTION =
  'Come aggiungere il contatore live dei residenti di Venezia Centro Storico su iPhone (Scriptable), Android, siti web e testate giornalistiche: generatore iframe, immagine PNG live, modalita tabellone e API JSON.';

export const metadata: Metadata = pageMetadata({
  path: '/residenti/widget',
  title: TITLE,
  description: DESCRIPTION,
});

export default function ResidentsWidgetGuidePage() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: 'Residenti a Venezia', path: '/residenti' },
        { name: 'Widget ed Embed', path: '/residenti/widget' },
      ]),
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(structuredData)} />
      <ResidentsWidgetGuide />
    </>
  );
}
