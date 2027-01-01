import { CONTENT_UPDATED, frenchDate } from '@/lib/contentDates';
import type { Metadata } from 'next';
import Link from 'next/link';
import { pageSocial } from '@/lib/seoOg';
import {
  PICKUP_STORE_ADDRESS_LINE1,
  PICKUP_STORE_ADDRESS_LINE2,
  PICKUP_STORE_PHONE,
  STORE_HOURS_SENTENCE,
} from '@/lib/shipping';
import { getStorefrontModels } from '@/lib/catalogServer';
import { pickMostWanted } from '@/lib/homeModels';
import { ModelLinkGrid, fromPrice } from '@/components/local/ModelLinkGrid';
import { StoreAccess } from '@/components/local/StoreAccess';
import { LocalFaq } from '@/components/local/LocalFaq';
import { ServiceLinks } from '@/components/local/ServiceLinks';
import { ReviewQuotes } from '@/components/local/ReviewQuotes';
import { h2, link, localPageJsonLd, type Faq } from '@/components/local/localPage';
import { googleRatingLabel } from '@/lib/store';

// Page « magasin de téléphone à Angers » : la page de la BOUTIQUE (hub des
// services). Une seule adresse → pas de page « ville » dupliquée : tout le
// contenu décrit ce magasin précis (adresse, horaires, services, photo réelle).

const PATH = '/magasin-telephone-angers';
const TITLE = 'Magasin de téléphone à Angers — TEL & CASH, rue Saint-Étienne';
const DESCRIPTION =
  'Magasin de téléphones à Angers centre, 10 rue Saint-Étienne : smartphones reconditionnés garantis 24 mois, accessoires, réparation et rachat.';
const UPDATED_ISO = CONTENT_UPDATED['/magasin-telephone-angers'];
const UPDATED = frenchDate(UPDATED_ISO);

export const revalidate = 3600;

export const metadata: Metadata = {
  alternates: { canonical: PATH },
  title: TITLE,
  description: DESCRIPTION,
  ...pageSocial(PATH, TITLE, DESCRIPTION),
};

const FAQ: Faq[] = [
  {
    q: 'Où se trouve le magasin TEL & CASH à Angers ?',
    a: `Au ${PICKUP_STORE_ADDRESS_LINE1}, ${PICKUP_STORE_ADDRESS_LINE2}, dans le centre-ville d’Angers.`,
  },
  {
    q: 'Quels sont les horaires du magasin ?',
    a: `Le magasin est ouvert ${STORE_HOURS_SENTENCE}, fermé le dimanche. Téléphone : ${PICKUP_STORE_PHONE}.`,
  },
  {
    q: 'Que trouve-t-on dans le magasin ?',
    a: 'Des smartphones reconditionnés (iPhone, Samsung, Google Pixel, Xiaomi) garantis 24 mois, des accessoires (chargeurs, câbles, batteries externes, protections d’écran), la réparation de téléphones et le rachat de votre ancien téléphone.',
  },
  {
    q: 'Puis-je commander en ligne et retirer au magasin ?',
    a: 'Oui. Choisissez le retrait gratuit en boutique au moment de la commande : vous êtes prévenu par email dès que votre commande est prête.',
  },
];

const jsonLd = localPageJsonLd({
  path: PATH,
  title: TITLE,
  description: DESCRIPTION,
  breadcrumb: 'Magasin de téléphone à Angers',
  dateModified: UPDATED_ISO,
  faq: FAQ,
});

export default async function MagasinTelephoneAngersPage() {
  const models = await getStorefrontModels();
  const top = pickMostWanted(models, 6);
  const cheapest = [...models].sort((a, b) => a.minPrice - b.minPrice)[0];
  return (
    <main className="bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="container mx-auto px-4 max-w-3xl py-16 md:py-24 text-slate-600 leading-relaxed">
        <h1 className="text-4xl md:text-5xl font-black tracking-tight text-[#0A0F1E] mb-6 leading-[1.1]">
          Magasin de téléphone à Angers
        </h1>
        <p className="text-lg font-medium text-slate-700 mb-6">
          TEL &amp; CASH est un magasin de téléphones au {PICKUP_STORE_ADDRESS_LINE1}, dans le centre d’Angers. On y
          achète un smartphone reconditionné garanti 24 mois, des accessoires, on y fait réparer ou racheter son
          téléphone, et on y retire gratuitement ses commandes passées sur le site.
        </p>
        <img
          src="/boutique.webp"
          alt="Intérieur du magasin TEL & CASH, 10 rue Saint-Étienne à Angers"
          width={920}
          height={690}
          loading="lazy"
          decoding="async"
          className="w-full h-auto rounded-2xl mb-3"
        />
        <p className="text-sm mb-10">Magasin noté {googleRatingLabel()}.</p>

        <h2 className={h2}>Ce que vous trouvez au magasin</h2>
        <ul className="list-disc pl-6 mb-10 space-y-1">
          <li>
            <Link href="/telephone-reconditionne-angers" className={link}>Téléphones reconditionnés</Link> : iPhone,
            Samsung, Google Pixel, Xiaomi{cheapest ? <>, dès {fromPrice(cheapest.minPrice)}</> : null}, garantis 24 mois
          </li>
          <li><Link href="/products?category=accessoires" className={link}>Accessoires</Link> : chargeurs, câbles, batteries externes, protection d’écran posée en magasin</li>
          <li><Link href="/reparation-telephone-angers" className={link}>Réparation</Link> : écran, batterie, charge, sur devis</li>
          <li><Link href="/rachat-telephone-angers" className={link}>Rachat</Link> de votre ancien téléphone, estimation sur place</li>
          <li>Retrait gratuit des commandes passées sur telandcash.fr</li>
        </ul>

        {top.length > 0 && (
          <>
            <h2 className={h2}>Les modèles les plus demandés</h2>
            <ModelLinkGrid models={top} />
            <p className="mb-10"><Link href="/products" className={link}>Voir tout le catalogue</Link></p>
          </>
        )}

        <ReviewQuotes ids={['4', '9', '10']} title="L’accueil en boutique, selon nos clients" />
        <StoreAccess title="Venir au magasin" />
        <LocalFaq faq={FAQ} />
        <ServiceLinks current={PATH} />
        <p className="text-sm text-slate-400">Dernière mise à jour : {UPDATED}</p>
      </article>
    </main>
  );
}
