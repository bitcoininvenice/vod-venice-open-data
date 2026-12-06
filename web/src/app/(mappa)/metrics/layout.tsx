import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  path: '/metrics',
  title: 'Metriche urbane, turismo e ambiente di Venezia',
  description: 'Indicatori open data su Venezia: pressione turistica e affitti brevi, qualità dell’aria e della laguna ARPAV, rifiuti, opere pubbliche, defibrillatori e censimento ISTAT.',
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
