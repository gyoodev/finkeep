import type { Metadata } from 'next';
import { origin, pages, publicMetadata } from '@/lib/seo';
import { getServerAppSettings } from '@/lib/app-settings-server';
import { PLAN_CATALOG, PLAN_ORDER } from '@/lib/plans';
import LandingPage from './welcome';

export async function generateMetadata(): Promise<Metadata> {
  return publicMetadata('/', await getServerAppSettings());
}

export default async function Home() {
  const settings = await getServerAppSettings();
  const siteName = settings.siteName || 'FinKeep';
  const description = settings.seo.home.description || pages['/'].description;
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: siteName,
        url: origin,
        inLanguage: 'en',
        publisher: { '@id': `${origin}/#organization` },
      },
      {
        '@type': 'Organization',
        '@id': `${origin}/#organization`,
        name: siteName,
        url: origin,
        logo: `${origin}/apple-icon.png`,
      },
      {
        '@type': 'WebApplication',
        name: siteName,
        url: origin,
        description,
        applicationCategory: 'FinanceApplication',
        operatingSystem: 'Web',
        publisher: { '@id': `${origin}/#organization` },
        offers: PLAN_ORDER.map((tier) => ({
          '@type': 'Offer',
          name: `${siteName} ${PLAN_CATALOG[tier].name}`,
          price: PLAN_CATALOG[tier].price,
          priceCurrency: 'USD',
          url: `${origin}/pricing`,
        })),
      },
    ],
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
      <LandingPage />
    </>
  );
}
