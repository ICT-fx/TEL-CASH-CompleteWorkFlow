import { CONTENT_UPDATED, frenchDate } from '@/lib/contentDates';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ServiceLinks } from '@/components/local/ServiceLinks';
import { pageSocial } from '@/lib/seoOg';
import { CLIENT_GRADES } from '@/lib/grades';
import { getStorefrontModels } from '@/lib/catalogServer';
import { fromPrice } from '@/components/local/ModelLinkGrid';
import { buildGuideRows, cheapestRow, newestUnder, type GuideRow } from '@/lib/iphoneGuide';

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://telandcash.fr';
const PATH = '/quel-iphone-reconditionne-choisir';
const TITLE = 'Quel iPhone reconditionné choisir ? Guide et prix — TEL & CASH Angers';
const DESCRIPTION =
  'Quel iPhone reconditionné choisir selon votre budget : année de sortie, compatibilité iOS 27, Apple Intelligence et prix de départ de chaque modèle.';
const UPDATED_ISO = CONTENT_UPDATED['/quel-iphone-reconditionne-choisir'];
const UPDATED = frenchDate(UPDATED_ISO);
const BUDGETS = [200, 400, 600];

// ISR : prix « dès » lus en base, régénérés toutes les heures.
export const revalidate = 3600;

export const metadata: Metadata = {
  alternates: { canonical: PATH },
  title: TITLE,
  description: DESCRIPTION,
  ...pageSocial(PATH, TITLE, DESCRIPTION),
};

// Réponses calculées depuis les vrais prix : texte affiché = texte JSON-LD.
function buildFaq(rows: GuideRow[]) {
  const cheapest = cheapestRow(rows);
  const cheapestAi = cheapestRow(rows.filter((r) => r.appleIntelligence));
  return [
    {
      q: 'Quels iPhone sont compatibles avec iOS 27 ?',
      a: 'L’iPhone 11 et tous les modèles sortis après lui, y compris les iPhone SE de 2020 et 2022. Les iPhone XR, XS et XS Max ne sont pas compatibles avec iOS 27.',
    },
    {
      q: 'Combien d’années un iPhone reconditionné sera-t-il encore mis à jour ?',
      a: 'Apple n’annonce pas de date de fin modèle par modèle. Repère concret : les iPhone XR et XS, sortis en 2018, n’ont pas accès à iOS 27, mais Apple leur a encore fourni une mise à jour de sécurité (iOS 18.7.13) le 21 décembre 2026. Plus le modèle est récent, plus il a de chances d’être mis à jour longtemps.',
    },
    {
      q: 'Quel iPhone reconditionné pour avoir Apple Intelligence ?',
      a: `L’iPhone 15 Pro, l’iPhone 15 Pro Max, ou un modèle de la gamme iPhone 16 ou plus récent. Les iPhone 15 et 15 Plus ne sont pas compatibles.${cheapestAi ? ` Chez TEL & CASH, le moins cher est l’${cheapestAi.model}, dès ${fromPrice(cheapestAi.minPrice)} (prix du jour).` : ''}`,
    },
    ...(cheapest
      ? [{
          q: 'Quel est l’iPhone reconditionné le moins cher compatible avec iOS 27 ?',
          a: `Chez TEL & CASH, c’est l’${cheapest.model}, dès ${fromPrice(cheapest.minPrice)} (prix du jour), garantie 24 mois incluse.`,
        }]
      : []),
    {
      q: 'Quel grade choisir pour un iPhone reconditionné ?',
      a: `Les trois grades ont les mêmes tests et la même garantie de 24 mois. L’aspect et la batterie minimum changent : ${CLIENT_GRADES.map((g) => `grade ${g.letter} (${g.label.toLowerCase()}) ${g.battery} %`).join(', ')}.`,
    },
  ];
}

const link = 'text-[#3b82f6] font-semibold underline underline-offset-2';

export default async function QuelIphoneReconditionnePage() {
  const rows = buildGuideRows(await getStorefrontModels());
  const FAQ = buildFaq(rows);
  const cheapestAi = cheapestRow(rows.filter((r) => r.appleIntelligence));
  const picks = BUDGETS.flatMap((budget) => {
    const row = newestUnder(rows, budget);
    return row ? [{ budget, row }] : [];
  }).filter((p, i, all) => all.findIndex((x) => x.row.model === p.row.model) === i);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${BASE_URL}${PATH}#webpage`,
        url: `${BASE_URL}${PATH}`,
        name: TITLE,
        description: DESCRIPTION,
        dateModified: UPDATED_ISO,
        inLanguage: 'fr-FR',
        publisher: { '@id': `${BASE_URL}/#store` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Accueil', item: BASE_URL },
          { '@type': 'ListItem', position: 2, name: 'Quel iPhone reconditionné choisir', item: `${BASE_URL}${PATH}` },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: FAQ.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
    ],
  };

  return (
    <main className="bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="container mx-auto px-4 max-w-3xl py-16 md:py-24 text-slate-600 leading-relaxed">
        <h1 className="text-4xl md:text-5xl font-black tracking-tight text-[#0A0F1E] mb-6 leading-[1.1]">
          Quel iPhone reconditionné choisir ?
        </h1>

        <p className="text-lg font-medium text-slate-700 mb-10">
          Prenez le modèle le plus récent que votre budget permet : c’est lui qui a le plus de chances d’être mis à jour
          longtemps. Pour avoir iOS 27, il faut au minimum un iPhone 11 ou un iPhone SE de 2020 ; pour Apple
          Intelligence, un iPhone 15 Pro ou un modèle de la gamme iPhone 16 ou plus récent.
        </p>

        {picks.length > 0 && (
          <>
            <h2 className="text-2xl font-black text-[#0A0F1E] mb-3">Selon votre budget</h2>
            <ul className="list-disc pl-6 mb-4 space-y-1">
              {picks.map(({ budget, row }) => (
                <li key={budget}>
                  <strong>Moins de {budget} €</strong> : le plus récent est l’
                  <Link href={row.href} prefetch={false} className={link}>{row.model}</Link>, sorti en {row.year}, dès{' '}
                  {fromPrice(row.minPrice)}.
                </li>
              ))}
              {cheapestAi && (
                <li>
                  <strong>Pour Apple Intelligence</strong> : le moins cher est l’
                  <Link href={cheapestAi.href} prefetch={false} className={link}>{cheapestAi.model}</Link>, dès{' '}
                  {fromPrice(cheapestAi.minPrice)}.
                </li>
              )}
            </ul>
            <p className="mb-10 text-sm text-slate-500">
              À année de sortie égale, nous indiquons le modèle le plus haut de gamme qui tient dans le budget. Prix de départ du jour, tous grades
              confondus.
            </p>
          </>
        )}

        {rows.length > 0 && (
          <>
            <h2 className="text-2xl font-black text-[#0A0F1E] mb-3">Les modèles comparés</h2>
            <div className="overflow-x-auto mb-4">
              <table className="w-full text-left text-sm border border-slate-200">
                <thead className="bg-slate-50 text-[#0A0F1E]">
                  <tr>
                    <th className="p-3">Modèle</th>
                    <th className="p-3">Sortie</th>
                    <th className="p-3">iOS 27</th>
                    <th className="p-3">Apple Intelligence</th>
                    <th className="p-3">Prix dès</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {rows.map((r) => (
                    <tr key={r.model}>
                      <th className="p-3 font-semibold">
                        <Link href={r.href} prefetch={false} className={link}>{r.model}</Link>
                      </th>
                      <td className="p-3">{r.year}</td>
                      <td className="p-3">Oui</td>
                      <td className="p-3">{r.appleIntelligence ? 'Oui' : 'Non'}</td>
                      <td className="p-3 whitespace-nowrap">{fromPrice(r.minPrice)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <p className="mb-10 text-sm text-slate-500">
          Sources Apple, relevées le {UPDATED} :{' '}
          <a href="https://support.apple.com/fr-fr/108044" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">années de sortie</a>,{' '}
          <a href="https://www.apple.com/fr/os/ios/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">compatibilité iOS 27</a>,{' '}
          <a href="https://support.apple.com/fr-fr/121115" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Apple Intelligence</a>,{' '}
          <a href="https://support.apple.com/en-us/100100" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">mises à jour de sécurité</a>.
          Les prix viennent de notre catalogue.
        </p>

        <h2 className="text-2xl font-black text-[#0A0F1E] mb-3">Choisir le grade</h2>
        <ul className="list-disc pl-6 mb-10 space-y-1">
          {CLIENT_GRADES.map((g) => (
            <li key={g.letter}>
              <strong>Grade {g.letter} — {g.label}</strong> : {g.sub} Batterie ≥ {g.battery} %, garantie 24 mois.
            </li>
          ))}
        </ul>

        <h2 className="text-2xl font-black text-[#0A0F1E] mb-4">Questions fréquentes</h2>
        <div className="space-y-5 mb-10">
          {FAQ.map((f) => (
            <div key={f.q}>
              <h3 className="font-bold text-[#0A0F1E]">{f.q}</h3>
              <p>{f.a}</p>
            </div>
          ))}
        </div>

        <p className="mb-6">
          <Link href="/iphone-reconditionne-angers" className={link}>iPhone reconditionné à Angers</Link>
          {' · '}
          <Link href="/reconditionne-ou-occasion" className={link}>Reconditionné ou occasion</Link>
          {' · '}
          <Link href="/reconditionnement" className={link}>Le reconditionnement en détail</Link>
          {' · '}
          <Link href="/engagements" className={link}>Nos engagements</Link>
          {' · '}
          <Link href="/products" className={link}>Voir le catalogue</Link>
        </p>
        <ServiceLinks current="/quel-iphone-reconditionne-choisir" />
        <p className="text-sm text-slate-400">Dernière mise à jour : {UPDATED}</p>
      </article>
    </main>
  );
}
