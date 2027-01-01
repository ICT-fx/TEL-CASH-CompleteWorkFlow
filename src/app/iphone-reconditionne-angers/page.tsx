import { CONTENT_UPDATED, frenchDate } from '@/lib/contentDates';
import type { Metadata } from 'next';
import Link from 'next/link';
import { pageSocial } from '@/lib/seoOg';
import { CLIENT_GRADES } from '@/lib/grades';
import {
  PICKUP_STORE_ADDRESS_LINE1,
  PICKUP_STORE_ADDRESS_LINE2,
  PICKUP_STORE_PHONE,
  PICKUP_STORE_HOURS,
} from '@/lib/shipping';
import { getStorefrontModels } from '@/lib/catalogServer';
import { sortByModelName, type HomeModel } from '@/lib/homeModels';
import { ModelLinkGrid, fromPrice, modelItemListLd } from '@/components/local/ModelLinkGrid';
import { StoreAccess } from '@/components/local/StoreAccess';
import { GOOGLE_PLACE_URL, googleRatingLabel } from '@/lib/store';

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://telandcash.fr';
const PATH = '/iphone-reconditionne-angers';
const TITLE = 'iPhone reconditionné à Angers — boutique TEL & CASH';
const DESCRIPTION =
  'Acheter un iPhone reconditionné à Angers : boutique au 10 rue Saint-Étienne, retrait gratuit, grades A/B/C, garantie 24 mois. Ou commandez en ligne.';
const UPDATED_ISO = CONTENT_UPDATED['/iphone-reconditionne-angers'];
const UPDATED = frenchDate(UPDATED_ISO);

// ISR : liste des modèles et prix « dès » lus en base, régénérés toutes les heures.
export const revalidate = 3600;

// Titre et description avec le prix « dès » du jour (même source que la page) :
// 774 impressions pour 0,6 % de clics au 21/12/2026 dans Search Console.
export async function generateMetadata(): Promise<Metadata> {
  const iphones = (await getStorefrontModels()).filter((m) => m.brand.toLowerCase() === 'apple');
  const cheapest = [...iphones].sort((a, b) => a.minPrice - b.minPrice)[0];
  const from = cheapest ? fromPrice(cheapest.minPrice) : '';
  const title = from ? `iPhone reconditionné à Angers dès ${from}, garanti 24 mois | TEL & CASH` : TITLE;
  const description = from
    ? `iPhone reconditionnés dès ${from} à Angers, garantis 24 mois. Boutique au 10 rue Saint-Étienne, retrait gratuit ou livraison suivie. Voir les modèles et les prix.`
    : DESCRIPTION;
  return { alternates: { canonical: PATH }, title, description, ...pageSocial(PATH, title, description) };
}

const BASE_FAQ = [
  {
    q: 'Où acheter un iPhone reconditionné à Angers ?',
    a: `Chez TEL & CASH, ${PICKUP_STORE_ADDRESS_LINE1}, ${PICKUP_STORE_ADDRESS_LINE2}. La boutique est ouverte ${PICKUP_STORE_HOURS.replace('Lundi-Samedi', 'du lundi au samedi')}. Vous pouvez aussi commander sur telandcash.fr et choisir le retrait gratuit en boutique.`,
  },
  {
    q: 'Le retrait en boutique est-il gratuit ?',
    a: 'Oui. Vous commandez en ligne, puis vous retirez votre appareil gratuitement au 10 rue Saint-Étienne à Angers. La livraison à domicile avec suivi reste possible.',
  },
  {
    q: 'Quelle garantie sur un iPhone reconditionné ?',
    a: 'Tous nos appareils, grades A, B et C, sont garantis 24 mois.',
  },
  {
    q: 'Quelle est la différence entre les grades A, B et C ?',
    a: `Le grade ${CLIENT_GRADES[0].letter} (${CLIENT_GRADES[0].label.toLowerCase()}) n'a aucune marque d'usure visible, le grade ${CLIENT_GRADES[1].letter} (${CLIENT_GRADES[1].label.toLowerCase()}) a de très légères micro-rayures, le grade ${CLIENT_GRADES[2].letter} (${CLIENT_GRADES[2].label.toLowerCase()}) a des traces d'usage visibles. Le fonctionnement est identique, la batterie minimale garantie change selon le grade.`,
  },
  {
    q: 'Puis-je retourner mon achat ?',
    a: 'Les achats effectués sur le site peuvent être retournés sous 14 jours. Ce délai ne s’applique pas aux achats réalisés en boutique.',
  },
  {
    q: 'Proposez-vous aussi le rachat et la réparation ?',
    a: 'Oui, la boutique rachète et répare des smartphones. Contactez-nous au ' + PICKUP_STORE_PHONE + ' pour en parler.',
  },
];

// Question prix : réponse calculée depuis les vraies données (même source que
// la grille visible) → texte FAQ affiché = texte JSON-LD, au caractère près.
function buildFaq(iphones: HomeModel[]) {
  const cheapest = [...iphones].sort((a, b) => a.minPrice - b.minPrice)[0];
  const priceQ = cheapest
    ? [{
        q: 'Quel est le prix d’un iPhone reconditionné à Angers ?',
        a: `Chez TEL & CASH, les iPhone reconditionnés commencent à ${fromPrice(cheapest.minPrice)} (${cheapest.model}, prix du jour sur le site). Le prix dépend du modèle, de la capacité et du grade, garantie 24 mois incluse.`,
      }]
    : [];
  return [BASE_FAQ[0], ...priceQ, ...BASE_FAQ.slice(1)];
}

function buildJsonLd(FAQ: { q: string; a: string }[], iphones: HomeModel[]) {
  return {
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
      about: { '@id': `${BASE_URL}/#store` },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Accueil', item: BASE_URL },
        { '@type': 'ListItem', position: 2, name: 'iPhone reconditionné à Angers', item: `${BASE_URL}${PATH}` },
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
    ...(iphones.length ? [modelItemListLd(iphones, BASE_URL, 'iPhone reconditionnés disponibles chez TEL & CASH Angers')] : []),
  ],
  };
}

const link = 'text-[#3b82f6] font-semibold underline underline-offset-2';

export default async function IphoneReconditionneAngersPage() {
  const models = await getStorefrontModels();
  const iphones = sortByModelName(models.filter((m) => m.brand.toLowerCase() === 'apple'));
  const cheapest = [...iphones].sort((a, b) => a.minPrice - b.minPrice)[0];
  const FAQ = buildFaq(iphones);
  const jsonLd = buildJsonLd(FAQ, iphones);
  return (
    <main className="bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="container mx-auto px-4 max-w-3xl py-16 md:py-24 text-slate-600 leading-relaxed">
        <h1 className="text-4xl md:text-5xl font-black tracking-tight text-[#0A0F1E] mb-6 leading-[1.1]">
          iPhone reconditionné à Angers
        </h1>

        <p className="text-lg font-medium text-slate-700 mb-10">
          TEL &amp; CASH vend des iPhone reconditionnés au {PICKUP_STORE_ADDRESS_LINE1}, {PICKUP_STORE_ADDRESS_LINE2},
          avec une garantie de 24 mois sur tous les grades. Vous pouvez venir les voir en boutique ou les commander
          en ligne et les retirer gratuitement à Angers.
        </p>

        {/* Ajout 07/12/2026 : l'essentiel chiffré (vraies données) + les modèles
            réellement en catalogue, rendus côté serveur (liens dans le HTML). */}
        <ul className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mb-10 list-none p-0 text-sm">
          {cheapest && (
            <li className="rounded-xl bg-[#F6F2E9] p-3"><b className="block text-[#0A0F1E] text-base">dès {fromPrice(cheapest.minPrice)}</b>prix du jour, {cheapest.model}</li>
          )}
          <li className="rounded-xl bg-[#F6F2E9] p-3"><b className="block text-[#0A0F1E] text-base">24 mois</b>de garantie, tous grades</li>
          <li className="rounded-xl bg-[#F6F2E9] p-3"><b className="block text-[#0A0F1E] text-base">Retrait gratuit</b>en boutique à Angers</li>
          <li className="rounded-xl bg-[#F6F2E9] p-3"><b className="block text-[#0A0F1E] text-base">{googleRatingLabel().split(' (')[0]}</b><a href={GOOGLE_PLACE_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">avis de la boutique</a></li>
        </ul>

        {iphones.length > 0 && (
          <>
            <h2 className="text-2xl font-black text-[#0A0F1E] mb-3">Les iPhone reconditionnés disponibles</h2>
            <p className="mb-4">
              {iphones.length} modèles d’iPhone sont proposés aujourd’hui, avec le prix de départ de chacun. Chaque fiche
              détaille les capacités, les couleurs et les grades disponibles.
            </p>
            <ModelLinkGrid models={iphones} />
            <p className="mb-10 text-sm text-slate-500">
              Prix « dès » = variante la moins chère du modèle, mis à jour automatiquement depuis le catalogue.
            </p>
          </>
        )}

        <h2 className="text-2xl font-black text-[#0A0F1E] mb-3">La boutique</h2>
        <ul className="list-disc pl-6 mb-10 space-y-1">
          <li>Adresse : {PICKUP_STORE_ADDRESS_LINE1}, {PICKUP_STORE_ADDRESS_LINE2}</li>
          <li>Téléphone : <a className={link} href={`tel:${PICKUP_STORE_PHONE.replace(/\s+/g, '')}`}>{PICKUP_STORE_PHONE}</a></li>
          <li>Horaires : {PICKUP_STORE_HOURS}</li>
          <li>Retrait gratuit des commandes passées sur le site</li>
          <li>Rachat et réparation de smartphones</li>
        </ul>

        <h2 className="text-2xl font-black text-[#0A0F1E] mb-3">Boutique ou achat 100 % en ligne</h2>
        <div className="overflow-x-auto mb-10">
          <table className="w-full text-left text-sm border border-slate-200">
            <thead className="bg-slate-50 text-[#0A0F1E]">
              <tr>
                <th className="p-3">&nbsp;</th>
                <th className="p-3">En boutique</th>
                <th className="p-3">En ligne</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr><th className="p-3 font-semibold">Récupération</th><td className="p-3">Sur place, à Angers</td><td className="p-3">Retrait gratuit en boutique ou livraison à domicile avec suivi</td></tr>
              <tr><th className="p-3 font-semibold">Garantie</th><td className="p-3">24 mois</td><td className="p-3">24 mois</td></tr>
              <tr><th className="p-3 font-semibold">Retour</th><td className="p-3">Pas de délai de retour</td><td className="p-3">Retour sous 14 jours</td></tr>
              <tr><th className="p-3 font-semibold">Voir l’appareil avant</th><td className="p-3">Oui</td><td className="p-3">Non (photos de la fiche)</td></tr>
            </tbody>
          </table>
        </div>

        <h2 className="text-2xl font-black text-[#0A0F1E] mb-3">Les grades et la batterie minimum</h2>
        <ul className="list-disc pl-6 mb-4 space-y-1">
          {CLIENT_GRADES.map((g) => (
            <li key={g.letter}>
              <strong>Grade {g.letter} — {g.label}</strong> : {g.sub} Batterie ≥ {g.battery} %, garantie 24 mois.
            </li>
          ))}
        </ul>
        <p className="mb-10">
          Chaque appareil passe plus de 60 points de contrôle avant la mise en vente. Le détail est sur la page{' '}
          <Link href="/reconditionnement" className={link}>le reconditionnement</Link>, nos garanties sur{' '}
          <Link href="/engagements" className={link}>nos engagements</Link>.
        </p>

        <StoreAccess />

        <h2 className="text-2xl font-black text-[#0A0F1E] mb-4">Questions fréquentes</h2>
        <div className="space-y-5 mb-10">
          {FAQ.map((f) => (
            <div key={f.q}>
              <h3 className="font-bold text-[#0A0F1E]">{f.q}</h3>
              <p>{f.a}</p>
            </div>
          ))}
        </div>

        <p className="mb-2">
          <Link href="/products" className={link}>Voir tous les smartphones reconditionnés</Link>
          {' · '}
          <Link href="/telephone-reconditionne-angers" className={link}>Samsung, Pixel et autres marques</Link>
          {' · '}
          <Link href="/reparation-telephone-angers" className={link}>Réparation</Link>
          {' · '}
          <Link href="/rachat-telephone-angers" className={link}>Rachat de votre ancien téléphone</Link>
          {' · '}
          <Link href="/contact" className={link}>Nous contacter</Link>
        </p>
        <p className="text-sm text-slate-400">Dernière mise à jour : {UPDATED}</p>
      </article>
    </main>
  );
}
