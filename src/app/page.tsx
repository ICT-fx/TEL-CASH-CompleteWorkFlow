import type { Metadata } from 'next';
import { Hero } from '@/components/home/Hero';
import { FeaturesBar } from '@/components/home/FeaturesBar';
import { Categories } from '@/components/home/Categories';
import { BestOffers } from '@/components/home/BestOffers';
import { WhyRefurbished } from '@/components/home/WhyRefurbished';
import { PetitsPrix } from '@/components/home/PetitsPrix';
import { StoreStory } from '@/components/home/StoreStory';
import { Reviews } from '@/components/home/Reviews';
import { FAQ } from '@/components/home/FAQ';
import { faqPageJsonLd } from '@/lib/faq';
import { getStorefrontModels } from '@/lib/catalogServer';
import { pickMostWanted } from '@/lib/homeModels';

// Server component : la page ne fait que composer des sections (clientes pour
// celles qui sont interactives). Refonte v4 (08/10/2026) : ordre et contenu
// calqués sur les maquettes Main.dc.html (mobile) et Accueil-ordi.dc.html.

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://telandcash.fr';

export const metadata: Metadata = {
  alternates: { canonical: `${BASE_URL}/` },
};

// FAQPage : construit depuis src/lib/faq.ts, la même source que <FAQ /> →
// texte identique au caractère près à ce qui est affiché.
const faqLd = faqPageJsonLd();

// ISR : les cartes produits (« Les plus demandés », « Moins de 300 € », prix du
// héros) sont calculées côté serveur et régénérées au plus toutes les 5 min.
// Elles sont donc dans le HTML initial (liens produits lisibles par Google) et
// le navigateur ne télécharge plus le catalogue complet (~1,1 Mo de JSON).
export const revalidate = 300;

export default async function HomePage() {
  const models = await getStorefrontModels();
  // DB injoignable au rendu → undefined : les sections chargent alors côté client.
  const ok = models.length > 0;
  // Chaque section ne reçoit que ce qu'elle affiche (payload HTML minimal) ;
  // la logique de sélection des composants donne le même résultat sur ce sous-ensemble.
  const heroModels = models.filter((m) => m.brand.toLowerCase() === 'apple' && m.model.toLowerCase() === 'iphone 14');
  const topModels = pickMostWanted(models, 8);
  const cheapModels = models.filter((m) => m.minPrice < 300).sort((a, b) => a.minPrice - b.minPrice).slice(0, 10);
  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
      />
      <Hero initialModels={ok ? heroModels : undefined} />
      {/* Réassurance juste sous le héros, sur ordinateur seulement (maquette).
          Celle du layout se masque alors sur l'accueil en md+ (cf. FeaturesBar). */}
      <FeaturesBar placement="home" className="hidden md:block" />
      <Categories />
      <BestOffers initialModels={ok ? topModels : undefined} />
      <WhyRefurbished />
      <PetitsPrix initialModels={ok ? cheapModels : undefined} />
      <StoreStory />
      <Reviews />
      <FAQ />
    </div>
  );
}
