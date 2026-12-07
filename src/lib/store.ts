// Fiche Google de la boutique + note publique — SOURCE UNIQUE.
//
// Note et nombre d'avis : relevés sur la fiche Google publique « Tel and Cash
// Angers » (10 rue Saint-Étienne), via reparation-de-telephone.fr qui reprend
// les données Google (mise à jour du 04/12/2026) : 4,9/5, 615 avis.
// À mettre à jour à la main (≈ 1 fois par mois). Si la valeur n'est plus
// vérifiable, passer GOOGLE_RATING à null : le site affiche alors « Avis Google »
// avec le lien vers la fiche, sans aucun chiffre.
//
// PAS d'aggregateRating en JSON-LD : Google interdit de baliser des avis
// collectés sur une autre plateforme (avis « self-serving »).

export const GOOGLE_PLACE_URL =
  'https://www.google.com/maps/place/Tel+and+Cash+Angers/@47.4734511,-0.5521127,17z/data=!3m1!4b1!4m6!3m5!1s0x480879224532671b:0x482a7e7aeb686dcb!8m2!3d47.4734475!4d-0.5495324!16s%2Fg%2F11y6p17ml6';

export const GOOGLE_MAPS_EMBED_URL =
  'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2700.4!2d-0.5521073!3d47.4734511!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x480879224532671b%3A0x482a7e7aeb686dcb!2sTel%20and%20Cash%20Angers!5e0!3m2!1sfr!2sfr!4v1711630000000!5m2!1sfr!2sfr';

export const GOOGLE_MAPS_DIRECTIONS_URL =
  'https://www.google.com/maps/dir/?api=1&destination=Tel+and+Cash+Angers,+10+rue+Saint-%C3%89tienne,+49100+Angers';

export interface GoogleRating {
  average: number;
  count: number;
  /** Date du relevé (AAAA-MM-JJ). */
  checkedOn: string;
}

export const GOOGLE_RATING: GoogleRating | null = {
  average: 4.9,
  count: 615,
  checkedOn: '2026-12-04',
};

const fr1 = (n: number) => n.toFixed(1).replace('.', ',');

/** « 4,9/5 » ou null si la note n'est pas vérifiée. */
export function googleRatingShort(): string | null {
  return GOOGLE_RATING ? `${fr1(GOOGLE_RATING.average)}/5` : null;
}

/** « 615 avis » ou null. */
export function googleReviewCountLabel(): string | null {
  return GOOGLE_RATING ? `${GOOGLE_RATING.count.toLocaleString('fr-FR')} avis` : null;
}

/** « 4,9/5 sur Google (615 avis) » ou « Avis Google ». */
export function googleRatingLabel(): string {
  return GOOGLE_RATING
    ? `${googleRatingShort()} sur Google (${googleReviewCountLabel()})`
    : 'Avis Google';
}
