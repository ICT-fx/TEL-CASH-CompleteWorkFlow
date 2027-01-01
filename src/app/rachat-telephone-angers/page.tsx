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
import { StoreAccess } from '@/components/local/StoreAccess';
import { LocalFaq } from '@/components/local/LocalFaq';
import { ServiceLinks } from '@/components/local/ServiceLinks';
import { ReviewQuotes } from '@/components/local/ReviewQuotes';
import { h2, link, localPageJsonLd, serviceLd, type Faq } from '@/components/local/localPage';

// Page « rachat de téléphone à Angers ». Service déjà annoncé sur l'accueil
// (« On rachète votre ancien téléphone — estimation sur place ») et dans la FAQ
// de /iphone-reconditionne-angers. AUCUN prix de rachat inventé.
// À compléter avec Édouard : mode de paiement, modèles acceptés, téléphones HS.

const PATH = '/rachat-telephone-angers';
const TITLE = 'Rachat de téléphone à Angers — estimation en boutique | TEL & CASH';
const DESCRIPTION =
  'Vendez votre téléphone à Angers : TEL & CASH rachète iPhone et smartphones au 10 rue Saint-Étienne. Estimation sur place, sans engagement.';
const UPDATED_ISO = CONTENT_UPDATED['/rachat-telephone-angers'];
const UPDATED = frenchDate(UPDATED_ISO);

export const metadata: Metadata = {
  alternates: { canonical: PATH },
  title: TITLE,
  description: DESCRIPTION,
  ...pageSocial(PATH, TITLE, DESCRIPTION),
};

const TEL_HREF = `tel:${PICKUP_STORE_PHONE.replace(/\s+/g, '')}`;

const FAQ: Faq[] = [
  {
    q: 'Où vendre son téléphone à Angers ?',
    a: `Chez TEL & CASH, ${PICKUP_STORE_ADDRESS_LINE1}, ${PICKUP_STORE_ADDRESS_LINE2}, ouvert ${STORE_HOURS_SENTENCE}. Le téléphone est estimé sur place.`,
  },
  {
    q: 'Combien vaut mon ancien téléphone ?',
    a: 'Le prix de rachat dépend du modèle, de la capacité, de l’état de l’écran et de la coque, et de la santé de la batterie. Il est fixé lors de l’estimation en boutique, sans engagement de votre part.',
  },
  {
    q: 'Que faire avant de vendre son téléphone ?',
    a: 'Sauvegardez vos données, déconnectez votre compte (Localiser mon iPhone / identifiant Apple, ou compte Google sur Android), retirez la carte SIM et la carte mémoire, puis réinitialisez le téléphone. Un téléphone encore verrouillé par un compte ne peut pas être racheté.',
  },
  {
    q: 'Faut-il une pièce d’identité ?',
    a: 'Oui, prévoyez une pièce d’identité : un professionnel qui achète des objets d’occasion doit tenir un registre avec l’identité du vendeur.',
  },
  {
    q: 'Puis-je faire estimer mon téléphone par téléphone ?',
    a: `Vous pouvez appeler le ${PICKUP_STORE_PHONE} pour savoir si votre modèle est racheté. Le prix définitif est donné après examen du téléphone en boutique.`,
  },
];

const jsonLd = localPageJsonLd({
  path: PATH,
  title: TITLE,
  description: DESCRIPTION,
  breadcrumb: 'Rachat de téléphone à Angers',
  dateModified: UPDATED_ISO,
  faq: FAQ,
  extra: [
    serviceLd(
      PATH,
      'Rachat de téléphone à Angers',
      'Rachat de smartphone d’occasion',
      'Rachat de téléphones et smartphones en boutique à Angers, avec estimation sur place.',
    ),
  ],
});

export default function RachatTelephoneAngersPage() {
  return (
    <main className="bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="container mx-auto px-4 max-w-3xl py-16 md:py-24 text-slate-600 leading-relaxed">
        <h1 className="text-4xl md:text-5xl font-black tracking-tight text-[#0A0F1E] mb-6 leading-[1.1]">
          Rachat de téléphone à Angers
        </h1>
        <p className="text-lg font-medium text-slate-700 mb-6">
          TEL &amp; CASH rachète les iPhone et les smartphones dans sa boutique du {PICKUP_STORE_ADDRESS_LINE1} à Angers.
          Le téléphone est estimé sur place, sans engagement : vous acceptez le prix ou vous repartez avec.
        </p>
        <p className="mb-10">
          <a href={TEL_HREF} className="inline-flex items-center min-h-[48px] px-6 rounded-full bg-[#2457E6] text-white font-bold no-underline hover:bg-[#163DAA]">
            Appeler la boutique : {PICKUP_STORE_PHONE}
          </a>
        </p>

        <h2 className={h2}>Comment vendre votre téléphone</h2>
        <ol className="list-decimal pl-6 mb-10 space-y-1">
          <li>Préparez le téléphone : sauvegarde, compte déconnecté, réinitialisation.</li>
          <li>Venez en boutique avec le téléphone, son chargeur si vous l’avez, et une pièce d’identité.</li>
          <li>Le téléphone est examiné et vous recevez une proposition de prix.</li>
          <li>Si vous acceptez, la vente est conclue sur place.</li>
        </ol>

        <h2 className={h2}>Ce qui fait varier le prix</h2>
        <ul className="list-disc pl-6 mb-10 space-y-1">
          <li>Le modèle et la capacité de stockage</li>
          <li>L’état de l’écran et de la coque (rayures, fissures)</li>
          <li>La santé de la batterie</li>
          <li>Le bon fonctionnement (boutons, caméras, charge, réseau)</li>
        </ul>

        <ReviewQuotes ids={['5', '4']} title="Ce qu’en disent nos clients" />

        <h2 className={h2}>Racheter puis s’équiper</h2>
        <p className="mb-10">
          Vous changez de téléphone ? La boutique vend des{' '}
          <Link href="/telephone-reconditionne-angers" className={link}>téléphones reconditionnés</Link> et des{' '}
          <Link href="/iphone-reconditionne-angers" className={link}>iPhone reconditionnés</Link> garantis 24 mois. Et si
          votre téléphone est simplement en panne, pensez à la{' '}
          <Link href="/reparation-telephone-angers" className={link}>réparation</Link>.
        </p>

        <StoreAccess />
        <LocalFaq faq={FAQ} />
        <ServiceLinks current={PATH} />
        <p className="text-sm text-slate-400">Dernière mise à jour : {UPDATED}</p>
      </article>
    </main>
  );
}
