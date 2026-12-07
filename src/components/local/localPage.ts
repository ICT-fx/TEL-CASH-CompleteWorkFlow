// Briques communes des pages locales (services de la boutique d'Angers).
// JSON-LD : WebPage + BreadcrumbList + FAQPage (texte identique à la FAQ
// visible) + éventuels nœuds spécifiques (Service, ItemList). Le magasin
// lui-même est décrit une seule fois (MobilePhoneStore, @id /#store, layout).

export const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://telandcash.fr';

export interface Faq { q: string; a: string }

export function localPageJsonLd(opts: {
  path: string;
  title: string;
  description: string;
  breadcrumb: string;
  dateModified: string;
  faq: Faq[];
  extra?: object[];
}) {
  const url = `${BASE_URL}${opts.path}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: opts.title,
        description: opts.description,
        dateModified: opts.dateModified,
        inLanguage: 'fr-FR',
        about: { '@id': `${BASE_URL}/#store` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Accueil', item: BASE_URL },
          { '@type': 'ListItem', position: 2, name: opts.breadcrumb, item: url },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: opts.faq.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
      ...(opts.extra || []),
    ],
  };
}

/** Nœud Service rattaché au magasin (pas de prix : devis / estimation en boutique). */
export function serviceLd(path: string, name: string, serviceType: string, description: string) {
  return {
    '@type': 'Service',
    '@id': `${BASE_URL}${path}#service`,
    name,
    serviceType,
    description,
    url: `${BASE_URL}${path}`,
    provider: { '@id': `${BASE_URL}/#store` },
    areaServed: { '@type': 'City', name: 'Angers' },
  };
}

export const h2 = 'text-2xl font-black text-[#0A0F1E] mb-3';
export const link = 'text-[#2457E6] font-semibold underline underline-offset-2';
