import { REAL_REVIEWS } from '@/lib/realReviews';
import { GOOGLE_PLACE_URL, googleRatingLabel } from '@/lib/store';

// Extraits d'avis Google RÉELS (lib/realReviews.ts), choisis par id pour leur
// pertinence avec la page. Présentés comme avis de la boutique, jamais balisés
// en JSON-LD (avis collectés sur Google = non balisables par le site).
export function ReviewQuotes({ ids, title }: { ids: string[]; title: string }) {
  const reviews = ids
    .map((id) => REAL_REVIEWS.find((r) => r.id === id))
    .filter((r): r is (typeof REAL_REVIEWS)[number] => Boolean(r));
  if (reviews.length === 0) return null;
  return (
    <section aria-labelledby="avis" className="mb-10">
      <h2 id="avis" className="text-2xl font-black text-[#0A0F1E] mb-3">{title}</h2>
      <div className="space-y-3 mb-3">
        {reviews.map((r) => (
          <figure key={r.id} className="m-0 rounded-xl border border-slate-200 p-4">
            <blockquote className="m-0 text-slate-700">« {r.text} »</blockquote>
            <figcaption className="mt-2 text-sm font-semibold text-slate-500">{r.name} · avis Google</figcaption>
          </figure>
        ))}
      </div>
      <p className="text-sm">
        <a href={GOOGLE_PLACE_URL} target="_blank" rel="noopener noreferrer" className="text-[#2457E6] font-semibold underline underline-offset-2">
          Tous les avis : {googleRatingLabel()}
        </a>
      </p>
    </section>
  );
}
