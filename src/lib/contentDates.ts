// Date de dernière mise à jour éditoriale des pages de contenu (AAAA-MM-JJ).
// Source unique : date affichée sur la page, dateModified du JSON-LD et <lastmod>
// du sitemap. À changer uniquement quand le contenu de la page change vraiment :
// Google ignore les lastmod qui bougent sans raison.
export const CONTENT_UPDATED = {
  '/iphone-reconditionne-angers': '2026-12-07',
  '/telephone-reconditionne-angers': '2026-12-07',
  '/magasin-telephone-angers': '2026-12-07',
  '/reparation-telephone-angers': '2026-12-07',
  '/rachat-telephone-angers': '2026-12-07',
  '/reconditionne-ou-occasion': '2026-10-15',
  '/quel-iphone-reconditionne-choisir': '2026-12-22',
} as const;

/** « 2026-12-07 » → « 7 décembre 2026 ». */
export function frenchDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
