import { CONTENT_UPDATED, frenchDate } from '@/lib/contentDates';
import type { Metadata } from 'next';
import Link from 'next/link';
import { pageSocial } from '@/lib/seoOg';
import { CLIENT_GRADES } from '@/lib/grades';
import { PICKUP_STORE_ADDRESS_LINE1, PICKUP_STORE_ADDRESS_LINE2, STORE_HOURS_SENTENCE } from '@/lib/shipping';
import { getStorefrontModels } from '@/lib/catalogServer';
import { sortByModelName, type HomeModel } from '@/lib/homeModels';
import { ModelLinkGrid, fromPrice, modelItemListLd, modelLabel } from '@/components/local/ModelLinkGrid';
import { StoreAccess } from '@/components/local/StoreAccess';
import { LocalFaq } from '@/components/local/LocalFaq';
import { ServiceLinks } from '@/components/local/ServiceLinks';
import { BASE_URL, h2, link, localPageJsonLd, type Faq } from '@/components/local/localPage';
import { googleRatingLabel } from '@/lib/store';

// Page locale TOUTES MARQUES (cible « téléphone / smartphone reconditionné
// Angers »). Distincte de /iphone-reconditionne-angers (iPhone seulement) :
// ici Samsung, Google Pixel et Xiaomi ont chacun leur liste, rendue côté
// serveur depuis le vrai catalogue (liens + prix « dès » réels).

const PATH = '/telephone-reconditionne-angers';
const TITLE = 'Téléphone reconditionné à Angers : iPhone, Samsung, Pixel | TEL & CASH';
const DESCRIPTION =
  'Téléphones reconditionnés à Angers : iPhone, Samsung Galaxy, Google Pixel, Xiaomi. Boutique 10 rue Saint-Étienne, garantie 24 mois, retrait gratuit.';
const UPDATED_ISO = CONTENT_UPDATED['/telephone-reconditionne-angers'];
const UPDATED = frenchDate(UPDATED_ISO);

export const revalidate = 3600;

export const metadata: Metadata = {
  alternates: { canonical: PATH },
  title: TITLE,
  description: DESCRIPTION,
  ...pageSocial(PATH, TITLE, DESCRIPTION),
};

const BRANDS: { key: string; title: string; intro: string }[] = [
  { key: 'apple', title: 'iPhone reconditionnés', intro: 'Du iPhone 11 aux modèles récents.' },
  { key: 'samsung', title: 'Samsung Galaxy reconditionnés', intro: 'Gammes Galaxy S et Galaxy A.' },
  { key: 'google', title: 'Google Pixel reconditionnés', intro: 'Les Pixel récents, Android d’origine Google.' },
  { key: 'xiaomi', title: 'Xiaomi reconditionnés', intro: 'Les séries numérotées de Xiaomi.' },
];

function cheapestOf(models: HomeModel[]) {
  return [...models].sort((a, b) => a.minPrice - b.minPrice)[0];
}

function buildFaq(byBrand: Map<string, HomeModel[]>): Faq[] {
  const priceParts = BRANDS.map((b) => {
    const c = cheapestOf(byBrand.get(b.key) || []);
    return c ? `${b.key === 'apple' ? 'iPhone' : b.title.split(' ')[0]} dès ${fromPrice(c.minPrice)} (${modelLabel(c)})` : null;
  }).filter(Boolean);
  return [
    {
      q: 'Où acheter un téléphone reconditionné à Angers ?',
      a: `Chez TEL & CASH, ${PICKUP_STORE_ADDRESS_LINE1}, ${PICKUP_STORE_ADDRESS_LINE2}, ouvert ${STORE_HOURS_SENTENCE}. Vous pouvez aussi commander sur telandcash.fr et retirer gratuitement votre téléphone à la boutique.`,
    },
    ...(priceParts.length
      ? [{
          q: 'Combien coûte un téléphone reconditionné ?',
          a: `Prix de départ du jour sur le site : ${priceParts.join(', ')}. Le prix dépend du modèle, de la capacité et du grade, garantie 24 mois incluse.`,
        }]
      : []),
    {
      q: 'Quelles marques de téléphones reconditionnés proposez-vous ?',
      a: 'Apple (iPhone), Samsung (Galaxy), Google (Pixel) et Xiaomi. La liste à jour des modèles est sur cette page et dans le catalogue.',
    },
    {
      q: 'Quelle garantie sur un téléphone reconditionné ?',
      a: 'Tous les téléphones vendus par TEL & CASH, quels que soient la marque et le grade, sont garantis 24 mois.',
    },
    {
      q: 'Reconditionné ou occasion : quelle différence ?',
      a: 'Un téléphone d’occasion est revendu en l’état. Un téléphone reconditionné est diagnostiqué, réparé si nécessaire, nettoyé puis testé sur plus de 60 points de contrôle avant la vente.',
    },
    {
      q: 'Puis-je voir le téléphone avant de l’acheter ?',
      a: 'Oui, en boutique. Pour un achat en ligne, les achats peuvent être retournés sous 14 jours ; ce délai ne s’applique pas aux achats faits en boutique.',
    },
  ];
}

export default async function TelephoneReconditionneAngersPage() {
  const models = await getStorefrontModels();
  const byBrand = new Map<string, HomeModel[]>();
  for (const b of BRANDS) {
    byBrand.set(b.key, sortByModelName(models.filter((m) => m.brand.toLowerCase() === b.key)));
  }
  const listed = BRANDS.flatMap((b) => byBrand.get(b.key) || []);
  const cheapest = cheapestOf(listed);
  const faq = buildFaq(byBrand);
  const jsonLd = localPageJsonLd({
    path: PATH,
    title: TITLE,
    description: DESCRIPTION,
    breadcrumb: 'Téléphone reconditionné à Angers',
    dateModified: UPDATED_ISO,
    faq,
    extra: listed.length ? [modelItemListLd(listed, BASE_URL, 'Téléphones reconditionnés disponibles chez TEL & CASH Angers')] : [],
  });

  return (
    <main className="bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="container mx-auto px-4 max-w-3xl py-16 md:py-24 text-slate-600 leading-relaxed">
        <h1 className="text-4xl md:text-5xl font-black tracking-tight text-[#0A0F1E] mb-6 leading-[1.1]">
          Téléphone reconditionné à Angers
        </h1>
        <p className="text-lg font-medium text-slate-700 mb-6">
          TEL &amp; CASH vend des téléphones reconditionnés de quatre marques (iPhone, Samsung Galaxy, Google Pixel et
          Xiaomi) dans sa boutique du {PICKUP_STORE_ADDRESS_LINE1} à Angers et sur telandcash.fr. Chaque téléphone est
          garanti 24 mois{cheapest ? <>, à partir de {fromPrice(cheapest.minPrice)} aujourd’hui</> : null}, et une commande
          en ligne peut être retirée gratuitement en boutique.
        </p>
        <p className="mb-10">
          Boutique notée {googleRatingLabel()}. Pour les iPhone seuls, voir aussi{' '}
          <Link href="/iphone-reconditionne-angers" className={link}>iPhone reconditionné à Angers</Link>.
        </p>

        {BRANDS.map((b) => {
          const list = byBrand.get(b.key) || [];
          if (list.length === 0) return null;
          const c = cheapestOf(list);
          return (
            <section key={b.key} aria-labelledby={`marque-${b.key}`} className="mb-10">
              <h2 id={`marque-${b.key}`} className={h2}>{b.title}</h2>
              <p className="mb-4">
                {b.intro} {list.length} modèle{list.length > 1 ? 's' : ''} en catalogue, à partir de{' '}
                {fromPrice(c.minPrice)} ({modelLabel(c)}).
              </p>
              <ModelLinkGrid models={list} />
            </section>
          );
        })}

        <h2 className={h2}>Les mêmes grades pour toutes les marques</h2>
        <ul className="list-disc pl-6 mb-4 space-y-1">
          {CLIENT_GRADES.map((g) => (
            <li key={g.letter}>
              <strong>Grade {g.letter} — {g.label}</strong> : {g.sub} Batterie ≥ {g.battery} %, garantie 24 mois.
            </li>
          ))}
        </ul>
        <p className="mb-10">
          Le détail des contrôles est sur <Link href="/reconditionnement" className={link}>le reconditionnement</Link> et
          la différence avec l’occasion sur <Link href="/reconditionne-ou-occasion" className={link}>reconditionné ou occasion</Link>.
        </p>

        <h2 className={h2}>Votre ancien téléphone : rachat ou réparation</h2>
        <p className="mb-10">
          La boutique rachète aussi les téléphones (<Link href="/rachat-telephone-angers" className={link}>rachat de
          téléphone à Angers</Link>, estimation sur place) et les répare (
          <Link href="/reparation-telephone-angers" className={link}>réparation de téléphone à Angers</Link>, devis en boutique).
        </p>

        <StoreAccess />
        <LocalFaq faq={faq} />
        <ServiceLinks current={PATH} />
        <p className="text-sm text-slate-400">Dernière mise à jour : {UPDATED}</p>
      </article>
    </main>
  );
}
