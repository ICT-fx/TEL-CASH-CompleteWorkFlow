import type { Metadata } from 'next';
import { Inter, Caveat } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/contexts/AuthContext';
import { PublicLayout } from '@/components/layout/PublicLayout';
import Script from 'next/script';
import { AnalyticsGate } from '@/components/consent/AnalyticsGate';
import { CookieConsent } from '@/components/consent/CookieConsent';
import { Toaster } from '@/components/ui/Toaster';
import { DEFAULT_OG_IMAGES } from '@/lib/seoOg';
import {
  PICKUP_STORE_NAME,
  PICKUP_STORE_ADDRESS_LINE1,
  PICKUP_STORE_ADDRESS_LINE2,
  PICKUP_STORE_PHONE,
  STORE_OPENING_DAYS,
  STORE_OPENS,
  STORE_CLOSES,
} from '@/lib/shipping';
import { GOOGLE_PLACE_URL } from '@/lib/store';

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://telandcash.fr';

// Fonts auto-hébergées par next/font : plus d'@import Google Fonts bloquant,
// pas de FOUT inter-domaine, et la police part du même CDN que la page.
const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-inter',
  display: 'swap',
});

const caveat = Caveat({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-caveat',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: 'iPhone & smartphones reconditionnés à Angers | TEL & CASH',
    template: '%s',
  },
  description: 'Boutique de smartphones reconditionnés à Angers (10 rue Saint-Étienne) et en ligne : iPhone, Samsung, Xiaomi testés et certifiés en France, garantie 24 mois, retrait gratuit en boutique.',
  openGraph: {
    title: 'iPhone & smartphones reconditionnés à Angers | TEL & CASH',
    description: 'Smartphones reconditionnés testés et certifiés en France. Garantie 24 mois, retour 14 jours.',
    url: BASE_URL,
    siteName: 'TEL & CASH',
    locale: 'fr_FR',
    type: 'website',
    images: DEFAULT_OG_IMAGES,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'iPhone & smartphones reconditionnés à Angers | TEL & CASH',
    description: 'Smartphones reconditionnés testés et certifiés en France. Garantie 24 mois.',
    images: ['/boutique.jpg'],
  },
  // Favicons : auto-détectés par Next via src/app/icon.png (onglet) et
  // src/app/apple-icon.png (apple-touch-icon / écran d'accueil iOS). Le manifest
  // (src/app/manifest.ts) fournit les icônes PWA pour l'ajout à l'écran Android.
};

// Store (boutique réelle à Angers, retrait en magasin) — affiché une fois,
// sur tout le site. Type "Store" plutôt qu'"Organization" générique : c'est
// ce qui alimente le pack local / knowledge panel Google (adresse, horaires,
// téléphone), utile pour un commerce avec pignon sur rue. Source unique des
// coordonnées : lib/shipping.ts (mêmes constantes que les emails de retrait).
// Politique de retour : délai légal de rétractation de 14 jours pour les achats
// en ligne (le 30 jours commercial a été retiré le 14/10/2026 à la demande du
// client ; ne s'applique pas aux achats en boutique). Qui paie le renvoi : non confirmé,
// returnFees conservé tel quel en attendant l'arbitrage.
const MERCHANT_RETURN_POLICY_LD = {
  '@type': 'MerchantReturnPolicy',
  applicableCountry: 'FR',
  returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
  merchantReturnDays: 14,
  returnMethod: 'https://schema.org/ReturnByMail',
  returnFees: 'https://schema.org/ReturnShippingFees',
  merchantReturnLink: `${BASE_URL}/retours`,
};

const organizationLd = {
  '@context': 'https://schema.org',
  '@type': 'MobilePhoneStore',
  '@id': `${BASE_URL}/#store`,
  name: 'TEL & CASH',
  // « Tel and Cash Angers » = nom exact de la fiche Google (cohérence NAP).
  alternateName: [PICKUP_STORE_NAME, 'Tel and Cash Angers'],
  url: BASE_URL,
  logo: `${BASE_URL}/logo-telcash.png`,
  image: [`${BASE_URL}/boutique.jpg`, `${BASE_URL}/logo-telcash.png`],
  email: 'infos@telandcash.fr',
  telephone: `+33 ${PICKUP_STORE_PHONE.replace(/^0/, '')}`,
  address: {
    '@type': 'PostalAddress',
    streetAddress: PICKUP_STORE_ADDRESS_LINE1,
    postalCode: PICKUP_STORE_ADDRESS_LINE2.split(' ')[0],
    addressLocality: 'Angers',
    addressCountry: 'FR',
  },
  openingHoursSpecification: [
    {
      '@type': 'OpeningHoursSpecification',
      // Source unique : lib/shipping.ts (horaires à confirmer avec Édouard).
      dayOfWeek: [...STORE_OPENING_DAYS],
      opens: STORE_OPENS,
      closes: STORE_CLOSES,
    },
  ],
  // Coordonnées et lien Maps repris de Footer.tsx / StoreStory.tsx (Place ID g/11y6p17ml6).
  geo: { '@type': 'GeoCoordinates', latitude: 47.4734475, longitude: -0.5495324 },
  hasMap: GOOGLE_PLACE_URL,
  areaServed: { '@type': 'City', name: 'Angers' },
  // Services réellement proposés en boutique (cf. accueil « On rachète votre
  // ancien téléphone », avis Google sur les réparations). Pas de prix : devis
  // ou estimation en boutique.
  hasOfferCatalog: {
    '@type': 'OfferCatalog',
    name: 'Services TEL & CASH à Angers',
    itemListElement: [
      { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Vente de smartphones reconditionnés', url: `${BASE_URL}/telephone-reconditionne-angers` } },
      { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Réparation de téléphones', url: `${BASE_URL}/reparation-telephone-angers` } },
      { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Rachat de téléphones', url: `${BASE_URL}/rachat-telephone-angers` } },
    ],
  },
  hasMerchantReturnPolicy: MERCHANT_RETURN_POLICY_LD,
  sameAs: [
    'https://www.instagram.com/angers.telandcash/',
    'https://www.tiktok.com/@telandcash',
    'https://www.snapchat.com/add/telandcash49',
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${caveat.variable}`}>
      <body className="font-sans">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationLd) }}
        />
        <AuthProvider>
          <PublicLayout>
            {children}
          </PublicLayout>
        </AuthProvider>
        {/* Umami : sans cookies, exempté de consentement → toujours actif. */}
        <Script
          defer
          src="https://cloud.umami.is/script.js"
          data-website-id="c86da298-85af-468e-9451-928fc9cd493a"
          strategy="afterInteractive"
        />
        {/* Vercel Analytics + tracking maison : chargés SEULEMENT après consentement. */}
        <AnalyticsGate />
        <CookieConsent />
        <Toaster />
      </body>
    </html>
  );
}
