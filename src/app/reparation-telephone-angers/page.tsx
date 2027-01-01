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

// Page « réparation de téléphone à Angers ». Le service existe déjà : FAQ de
// /iphone-reconditionne-angers (« la boutique rachète et répare des
// smartphones »), llms.txt, et de nombreux avis Google portent sur des
// réparations (écran, batterie, connecteur, iPhone 13).
// AUCUN prix ni délai inventé : devis en boutique ou par téléphone.
// À compléter avec Édouard : liste des réparations, délais, garantie pièce.

const PATH = '/reparation-telephone-angers';
const TITLE = 'Réparation téléphone à Angers — iPhone, smartphone | TEL & CASH';
const DESCRIPTION =
  'Réparation de téléphone à Angers, 10 rue Saint-Étienne : écran, batterie, connecteur de charge. Diagnostic et devis en boutique avant toute intervention.';
const UPDATED_ISO = CONTENT_UPDATED['/reparation-telephone-angers'];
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
    q: 'Où faire réparer son téléphone à Angers ?',
    a: `Chez TEL & CASH, ${PICKUP_STORE_ADDRESS_LINE1}, ${PICKUP_STORE_ADDRESS_LINE2}, ouvert ${STORE_HOURS_SENTENCE}. Venez avec votre téléphone ou appelez le ${PICKUP_STORE_PHONE} pour décrire la panne.`,
  },
  {
    q: 'Combien coûte la réparation d’un téléphone ?',
    a: 'Le prix dépend du modèle et de la panne. Il est donné sur devis, en boutique ou par téléphone, avant toute intervention : rien n’est réparé sans votre accord.',
  },
  {
    q: 'Quelles réparations faites-vous ?',
    a: 'Les pannes les plus courantes : écran cassé, batterie usée, problème de charge (connecteur obstrué ou abîmé). Pour une autre panne, décrivez-la en boutique ou par téléphone.',
  },
  {
    q: 'Réparez-vous les iPhone et les autres marques ?',
    a: 'Oui, les iPhone et les autres smartphones. Appelez avant de venir pour vérifier que la pièce est disponible pour votre modèle.',
  },
  {
    q: 'Combien de temps dure une réparation ?',
    a: 'Cela dépend de la panne et de la disponibilité de la pièce. Le délai vous est indiqué au moment du devis.',
  },
  {
    q: 'Faut-il réparer ou remplacer son téléphone ?',
    a: 'Si la réparation coûte presque le prix d’un modèle reconditionné équivalent, comparez avec notre catalogue : un téléphone reconditionné est garanti 24 mois. La boutique peut aussi racheter l’ancien.',
  },
];

const jsonLd = localPageJsonLd({
  path: PATH,
  title: TITLE,
  description: DESCRIPTION,
  breadcrumb: 'Réparation de téléphone à Angers',
  dateModified: UPDATED_ISO,
  faq: FAQ,
  extra: [
    serviceLd(
      PATH,
      'Réparation de téléphone à Angers',
      'Réparation de smartphone',
      'Diagnostic et réparation de téléphones (écran, batterie, connecteur de charge) en boutique à Angers, sur devis.',
    ),
  ],
});

export default function ReparationTelephoneAngersPage() {
  return (
    <main className="bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="container mx-auto px-4 max-w-3xl py-16 md:py-24 text-slate-600 leading-relaxed">
        <h1 className="text-4xl md:text-5xl font-black tracking-tight text-[#0A0F1E] mb-6 leading-[1.1]">
          Réparation de téléphone à Angers
        </h1>
        <p className="text-lg font-medium text-slate-700 mb-6">
          TEL &amp; CASH répare les téléphones dans sa boutique du {PICKUP_STORE_ADDRESS_LINE1} à Angers : écran cassé,
          batterie usée, problème de charge. Le diagnostic et le devis sont faits avant toute intervention.
        </p>
        <p className="mb-10">
          <a href={TEL_HREF} className="inline-flex items-center min-h-[48px] px-6 rounded-full bg-[#2457E6] text-white font-bold no-underline hover:bg-[#163DAA]">
            Appeler la boutique : {PICKUP_STORE_PHONE}
          </a>
        </p>

        <h2 className={h2}>Comment ça se passe</h2>
        <ol className="list-decimal pl-6 mb-10 space-y-1">
          <li>Vous venez en boutique (ou vous appelez) et vous décrivez la panne.</li>
          <li>Le téléphone est examiné et vous recevez un devis.</li>
          <li>Vous acceptez ou non : rien n’est réparé sans votre accord.</li>
          <li>Vous récupérez votre téléphone en boutique.</li>
        </ol>

        <h2 className={h2}>Les pannes les plus courantes</h2>
        <ul className="list-disc pl-6 mb-4 space-y-1">
          <li><strong>Écran cassé</strong> ou tactile qui ne répond plus</li>
          <li><strong>Batterie</strong> qui se vide vite ou téléphone qui s’éteint</li>
          <li><strong>Charge</strong> impossible : connecteur obstrué ou abîmé</li>
        </ul>
        <p className="mb-10">
          Avant de venir, sauvegardez vos données si le téléphone s’allume encore.
        </p>

        <ReviewQuotes ids={['2', '6', '3', '7']} title="Ils ont fait réparer leur téléphone chez nous" />

        <h2 className={h2}>Réparer ou passer au reconditionné ?</h2>
        <p className="mb-10">
          Si la réparation n’en vaut plus la peine, la boutique vend des{' '}
          <Link href="/telephone-reconditionne-angers" className={link}>téléphones reconditionnés</Link> garantis 24 mois
          et peut <Link href="/rachat-telephone-angers" className={link}>racheter votre ancien téléphone</Link>.
        </p>

        <StoreAccess />
        <LocalFaq faq={FAQ} />
        <ServiceLinks current={PATH} />
        <p className="text-sm text-slate-400">Dernière mise à jour : {UPDATED}</p>
      </article>
    </main>
  );
}
