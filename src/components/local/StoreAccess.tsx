import {
  PICKUP_STORE_ADDRESS_LINE1,
  PICKUP_STORE_ADDRESS_LINE2,
  PICKUP_STORE_PHONE,
  PICKUP_STORE_HOURS,
} from '@/lib/shipping';
import {
  GOOGLE_MAPS_EMBED_URL,
  GOOGLE_MAPS_DIRECTIONS_URL,
  GOOGLE_PLACE_URL,
  googleRatingLabel,
} from '@/lib/store';
import { MapEmbed } from '@/components/layout/MapEmbed';

// Bloc « Plan d'accès » des pages locales : NAP en texte (lisible par Google),
// note Google réelle avec lien vers la fiche, itinéraire, et carte chargée au
// clic (aucun script Google Maps tant qu'on ne la demande pas).

const link = 'text-[#2457E6] font-semibold underline underline-offset-2';

export function StoreAccess({ headingId = 'plan-acces', title = "Plan d'accès" }: { headingId?: string; title?: string }) {
  const tel = `tel:${PICKUP_STORE_PHONE.replace(/\s+/g, '')}`;
  return (
    <section aria-labelledby={headingId} className="mb-10">
      <h2 id={headingId} className="text-2xl font-black text-[#0A0F1E] mb-3">{title}</h2>
      <address className="not-italic mb-3">
        <strong className="text-[#0A0F1E]">TEL &amp; CASH</strong>, {PICKUP_STORE_ADDRESS_LINE1}, {PICKUP_STORE_ADDRESS_LINE2}
        <br />
        Téléphone : <a className={link} href={tel}>{PICKUP_STORE_PHONE}</a>
        <br />
        Horaires : {PICKUP_STORE_HOURS}
      </address>
      <p className="mb-4">
        <a className={link} href={GOOGLE_MAPS_DIRECTIONS_URL} target="_blank" rel="noopener noreferrer">Itinéraire Google Maps</a>
        {' · '}
        <a className={link} href={GOOGLE_PLACE_URL} target="_blank" rel="noopener noreferrer">{googleRatingLabel()}</a>
      </p>
      <div className="rounded-2xl overflow-hidden">
        <MapEmbed
          src={GOOGLE_MAPS_EMBED_URL}
          className="h-[240px]"
          title={`Plan : TEL & CASH, ${PICKUP_STORE_ADDRESS_LINE1} à Angers`}
        />
      </div>
    </section>
  );
}
