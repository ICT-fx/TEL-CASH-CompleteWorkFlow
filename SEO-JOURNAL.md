# SEO-JOURNAL — TEL & CASH (telandcash.fr)

Journal tenu par la routine quotidienne SEO/GEO. À lire en premier à chaque run, à compléter en dernier.
Zone interdite (jamais touchée) : panier, checkout, webhooks Stripe, `/api/v1/*`, `useCart.ts`, `groupByModel`.

## État des lieux — 2026-10-04 (run 1)
Les 10 correctifs préparés par l'audit Cowork ont été vérifiés dans le code réel : aucun n'était présent sur `main`
(seul `alternateName` existait, avec une seule valeur « TEL & CASH — PC Angers »). Tous appliqués, un commit par point
(les points 2 et 8 partagent un commit sur la fiche produit, car ils modifient le même bloc JSON-LD).

## Chantiers faits
1. `public/llms.txt` + `alternateName` = [« TEL & CASH — PC Angers », « Phone Cash Angers », « PC Angers Phone Cash »]
2. `hasMerchantReturnPolicy` (Store + offres produit) : **14 jours** (délai légal), retour par courrier, frais à la charge du client
3. `/google-shopping.xml` : flux Merchant Center (1 entrée par SKU vendable de `v_catalog_products`)
4. FAQPage JSON-LD sur la home (4 Q/R sur 5, texte identique à `<FAQ />`)
5. `canonical` ajouté sur 8 pages statiques
6. `sameAs` Snapchat
7. `geo` + `hasMap`
8. `priceValidUntil` (aujourd'hui + 30 j) + `shippingDetails` (9,90 €, 5-10 j ouvrés, France)
9. `/accessoires` : 308 permanent, retiré du sitemap
10. FAQ : « délai légal de rétractation de 30 jours » → « délai de rétractation de 30 jours »

## À vérifier par Yanis / le développeur
- **Flux Google Shopping : jamais testé sur les vraies données** (pas d'accès à la base depuis la routine). Ouvrir `/google-shopping.xml`
  après déploiement, vérifier titres/prix/images, puis seulement le brancher dans Merchant Center. Un SKU = une URL (pas de regroupement par modèle).
- **Incohérence de texte à trancher (non modifiée)** : `/engagements` promet « retour 30 jours, gratuit » ; `/retours` dit « frais de retour à votre
  charge » pour la rétractation de 14 jours ; CGV 12.2 présente le 30 jours comme avantage commercial. Le JSON-LD ne déclare que le légal (14 j).
- **Incohérence garantie (non modifiée)** : `Grades.tsx` et `/reconditionnement` indiquent 24 mois pour le grade A mais 12 mois pour B et C,
  alors que le reste du site (metadata, FAQ, engagements) dit « 24 mois » pour tous. Pour cette raison, `warranty` n'a PAS été ajouté au JSON-LD produit
  (il aurait déclaré une durée fausse pour certains grades). À corriger côté contenu, puis ajouter `warranty`.
- Branche : le correctif est poussé sur `seo/run-2026-10-04` (branche imposée par la session) et non `seo/AAAA-MM-JJ`.
  Cette branche contenait déjà un commit du dépôt (`81700ea`, checkout) non présent sur `main`, inclus dans la PR.

## Chantiers en attente
- ProductGroup + hasVariant (recommandation Google) : restructuration, **ne pas lancer sans validation de Yanis**.
- Axe GEO/contenu (prochains runs) : recherche réelle des requêtes « smartphone reconditionné Angers », concurrents locaux, contenu avec chiffres propres au magasin en tête de page.

## Décisions déjà prises (ne pas rouvrir)
Pas de Review/AggregateRating ; pas de gtin/mpn ; pas de WebSite+SearchAction ; pas d'ItemList sur /products.

## Erreurs commises et corrigées
- (run 1) Tentative d'export d'une constante depuis `layout.tsx` : interdit par Next (exports de layout restreints) — retiré avant commit.

## Techniques apprises
- `npm ci` puis `npx tsc --noEmit` (en ignorant `scripts/` et `tools/`) sert de vérification rapide ; pas de tests configurés.

## Run 2026-10-05 (branche seo/quotidien, créée depuis main)
- [x] P0.1 `sitemap.ts` : lecture de `v_catalog_products` paginée par `.range()` (tranches de 1000), 1 URL/modèle = variante au plus petit id (tri `id` asc), images de fiche ajoutées. Vérifié : `tsc --noEmit` OK. Non testé sur données réelles (pas d'accès DB) → ouvrir `/sitemap.xml` après déploiement.
- [ ] P0.2 à P0.3 : prochains runs (un sujet par commit).

## Run 2026-10-06 (branche seo/quotidien recréée depuis main : PR #6 déjà mergée)
- [x] P0.0 `alternateName` JSON-LD et `llms.txt` : mentions « Phone Cash » retirées. « PC ANGERS » (raison sociale légale : mentions, CGV, confidentialité) et `PICKUP_STORE_NAME` (« TEL & CASH — PC Angers », lib/shipping.ts, zone paiement) laissés tels quels : ce n'est pas la marque Phone Cash — à confirmer avec Édouard.
- [x] P0.1 déjà fait le 05/10 (PR #6, mergée).
- [x] P0.2 titles « Angers » : home, /products, /qui-sommes-nous, /contact, fiches (modèles + accessoires). Descriptions existantes conservées (elles citent « retour 30 jours » : en attente d'arbitrage).
- [x] P0.3 `llms.txt` : URLs https://www.telandcash.fr, retrait gratuit, rachat/réparation, Android. Page Angers à ajouter quand elle existera (P1.7). `BASE_URL` du code reste `https://telandcash.fr` (env `NEXT_PUBLIC_APP_URL`) : vérifier que la variable Vercel vaut bien l'URL canonique.
- [ ] P1.4 à P1.7 : prochains runs.

## Run 2026-10-07 (branche seo/quotidien, PR #7 ouverte)
- [x] P1.4 JSON-LD : Store → `MobilePhoneStore` + `@id` `BASE_URL/#store`, `email` infos@telandcash.fr (adresse affichée sur tout le site), `image` = /boutique.jpg + logo ; `seller` des fiches = `{ '@id': BASE_URL/#store }` ; `sku` + `BreadcrumbList` (Accueil > Accessoires > fiche) sur les fiches accessoires. `tsc --noEmit` OK.
- [ ] P1.5 à P1.8 : prochains runs.

## Run 2026-10-08 (branche seo/quotidien, PR #7)
- [x] P1 ajouté : garantie alignée à 24 mois pour A/B/C (`Grades.tsx`, `/reconditionnement` + son layout) ; retours 30 jours en ligne (`merchantReturnDays` 14 → 30 dans layout.tsx et fiches produit, `/retours`, `llms.txt`). `tsc --noEmit` OK.
- Écart à signaler : CGV art. 12 (et 12.2) parlent encore de rétractation 14 jours / « 30 jours » conditionnel — non modifiées (document juridique). `/retours` : la ligne « frais de retour à votre charge sauf accord » est conservée (qui paie le renvoi = non confirmé) ; `returnFees` du JSON-LD idem. Le formulaire `account/orders/[id]/return` (zone compte) cite aussi 14 j / 30 j : non touché.
- [ ] P1.5 (OG), P1.6 (noindex), P1.7 (page Angers) : prochains runs.

## Run 2026-10-11 (branche claude/tel-cash-seo recréée depuis main ; PR #7 déjà fermée/intégrée)
- [x] P1.6 `robots: { index: false, follow: false }` via layouts serveur sur `/auth`, `/account`, `/desinscription` (cart/checkout non touchés). Note : `/auth` et `/account` sont aussi en `Disallow` dans robots.ts ; le noindex complète pour les URLs connues par des liens externes.
- [x] P1.5 OG : `src/lib/seoOg.ts` (`pageSocial`) — image par défaut `/boutique.jpg`, og:url/og:title/description + twitter sur /products, /engagements, /contact, /qui-sommes-nous, /reconditionnement, /accessoires ; image ajoutée au layout racine (Next ne fusionne pas openGraph entre layout et page). `tsc --noEmit` OK.
- [ ] P1.7 (page /iphone-reconditionne-angers), P1.8 (liens modèles côté serveur) : prochains runs.

## Run 2026-10-12 (branche claude/tel-cash-seo, PR #9)
- [x] P1.7 page `/iphone-reconditionne-angers` : réponse directe en tête, infos boutique (constantes `lib/shipping.ts`), tableau boutique vs en ligne, grades/batterie (`lib/grades.ts`), FAQ 6 Q/R + FAQPage/BreadcrumbList/WebPage JSON-LD, liens /products /reconditionnement /engagements /contact. Lien footer (Services), sitemap, llms.txt. `tsc --noEmit` OK ; `next build` local impossible (clé Stripe absente, route admin refund), Vercel fait foi.
- Points : batterie grade A (95 %) est marquée « provisoire » dans `lib/grades.ts` ; accès tram/parking non ajouté (non vérifiable) ; qui paie le renvoi non mentionné.
- [ ] P1.8 (liens modèles côté serveur), P1.9 (IndexNow) : prochains runs.

## Run 2026-10-13 (branche claude/tel-cash-seo recréée depuis main ; PR #9 mergée)
- [x] P1.8 `/products` : liste serveur « Tous nos modèles » (1 lien par modèle, `src/lib/catalogModelLinks.ts`, mêmes règles que le sitemap : v_catalog_products paginée, iPhone < 11 exclus, variante au plus petit id, `prefetch={false}`), revalidée 1 h. Lien Categories `/accessoires` → `/products?category=accessoires` (Footer déjà ok). `tsc --noEmit` OK. Non testé sur données réelles : ouvrir /products après déploiement, vérifier la liste en bas de page.
- [ ] P1.9 (IndexNow), P1.10 (jetons vérification) : prochains runs.

## Run 2026-10-14 (branche claude/tel-cash-seo recréée depuis main ; PR #10 mergée)
- [x] P1.9 IndexNow : clé `d2e84bc7adb9e80b68bdb84ee5cfecd2` (fichier `public/d2e84bc7adb9e80b68bdb84ee5cfecd2.txt`, clé publique par conception), route `/api/cron/indexnow` (auth CRON_SECRET ou admin, comme les autres crons) qui envoie pages statiques + un lien par modèle à api.indexnow.org, planifiée chaque jour 06:30 UTC dans `vercel.json`. `tsc --noEmit` OK. Non testé en live (réseau/DB) : après déploiement, ouvrir `/<clé>.txt` et lancer la route une fois.
- [ ] P1.10 (jetons Search Console/Bing) : en attente des jetons de Yanis. Prochain : P2.11 (contenu GEO).

## Run 2026-10-15 (branche claude/tel-cash-seo recréée depuis main ; PR #11 mergée)
- Constat : main (commit Yanis 5b34d4c du 14/10) a ramené les retours à **14 jours** partout (rétractation légale) et retiré le 30 jours des CGV. Le « 30 jours » du brief du 07/10 est donc supplanté ; le journal du 08/10 est obsolète sur ce point. Je n'y touche pas.
- [x] P2.11 (1/4) nouvelle page `/reconditionne-ou-occasion` : réponse directe en tête, tableau occasion vs reconditionné, grades (`lib/grades.ts`), FAQ 5 Q/R + FAQPage/BreadcrumbList/WebPage JSON-LD, date de mise à jour. Lien footer, sitemap, IndexNow, llms.txt. Faits tirés uniquement de /reconditionnement, lib/grades.ts et du décret cité dans le code. La colonne « Occasion (en général) » est une généralité, pas un chiffre. `tsc --noEmit` OK.
- [ ] P2.11 restant : guide « quel iPhone choisir en 2026 » (besoin des durées de mises à jour iOS : non vérifiable ici), « boutique ou en ligne » (déjà couvert par le tableau de la page Angers), /reconditionnement enrichie. P1.10 : toujours en attente des jetons.

## Run 2026-10-16 (branche claude/tel-cash-seo recréée depuis main ; PR #12 mergée)
- [x] P2.12 (1/3) H1 non animés au premier affichage : `initial={false}` sur le `motion.h1` de `/qui-sommes-nous` et `/reconditionnement` (le H1 est visible dès le rendu serveur, plus de opacity 0 initial). Le H1 de la home n'est pas animé. next/image et prefetch des cartes : prochains runs (cartes catalogue = zone proche du panier, à regarder avec soin).
- [ ] P1.10 toujours en attente des jetons ; P2.11 restant : guide « quel iPhone choisir en 2026 » (durées iOS non vérifiables).

## Run 2026-10-17 (branche claude/tel-cash-seo recréée depuis main ; PR #13 mergée)
- Constat P2.12 : images du Hero déjà optimisées (`fetchPriority="high"` sur les images LCP, `loading="lazy"` sur le reste) ; les `<img>` du catalogue/panier sont en zone sensible, et un passage à `next/image` demande une config de domaines distants impossible à valider sans build local (node_modules absent). Rien patché.
- Rien d'autre d'actionnable sans donnée externe : P1.10 attend les jetons Search Console/Bing de Yanis ; guide « quel iPhone choisir » attend des durées iOS vérifiables.

## Run 2026-10-24 (branche claude/tel-cash-seo recréée depuis main ; PR #14 mergée)
- [x] OUTILLAGE : sous-skills MIT de AgriciDaniel/claude-seo copiés dans `.claude/skills/` (seo-local, seo-schema, seo-geo, seo-technical, seo-ecommerce). Relus avant copie : uniquement du Markdown de consignes SEO, aucun script. Aucun code du site touché.
- Backlog P0 à P2 : tout est fait sauf P1.10 (jetons Search Console/Bing de Yanis) et le guide « quel iPhone choisir » (durées iOS non vérifiables).

## Run 2026-10-26 (branche claude/tel-cash-seo recréée depuis main ; PR #15 mergée)
- Rien d'actionnable : backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing de Yanis) et guide « quel iPhone choisir » (durées iOS non vérifiables). Arbitrages Yanis/Édouard toujours ouverts : qui paie le renvoi, avis Google affichés comme avis produit, prix barrés, chiffres « 500K / +15 000 clients », pages rachat/réparation (prix), ProductGroup.

## Run 2026-10-28 (branche claude/tel-cash-seo recréée depuis main ; PR #16 mergée)
- Rien d'actionnable : backlog P0 à P2 terminé, aucun changement de code. En attente : P1.10 (jetons Search Console/Bing de Yanis), guide « quel iPhone choisir » (durées iOS non vérifiables). Arbitrages Yanis/Édouard inchangés.

## Run 2026-10-29 (branche claude/tel-cash-seo recréée depuis main ; PR #17 mergée)
- Rien d'actionnable : aucun changement sur main depuis le 28/10, backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing de Yanis), guide « quel iPhone choisir » (durées iOS non vérifiables). Arbitrages Yanis/Édouard inchangés.

## Run 2026-11-01 (branche claude/tel-cash-seo recréée depuis main ; PR #18 mergée)
- Rien d'actionnable : aucun changement sur main depuis le 29/10, backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing de Yanis), guide « quel iPhone choisir » (durées iOS non vérifiables). Arbitrages Yanis/Édouard inchangés.

## Run 2026-11-02 (branche claude/tel-cash-seo recréée depuis main ; PR #19 mergée)
- Rien d'actionnable : aucun changement sur main depuis le 01/11, backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing de Yanis), guide « quel iPhone choisir » (durées iOS non vérifiables). Arbitrages Yanis/Édouard inchangés.

## Run 2026-11-03 (PR #20 réutilisée)
- Rien d'actionnable : aucun changement sur main depuis le 01/11, backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-04 (branche claude/tel-cash-seo)
- Rien d'actionnable : aucun changement de code sur main depuis le 01/11, backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-08 (branche claude/tel-cash-seo recréée depuis main)
- Rien d'actionnable : seul changement sur main depuis le 04/11 = commande/facture/suivi Chronopost (PR #22, hors SEO). Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-11 (branche claude/tel-cash-seo recréée depuis main ; PR #23 mergée)
- Rien d'actionnable : aucun changement de code sur main depuis le 08/11 ; aucune mention « Phone Cash », garantie 24 mois toujours alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-12 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 11/11 ; aucune mention « Phone Cash », garantie 24 mois toujours alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-13 (branche claude/tel-cash-seo recréée depuis main)
- Rien d'actionnable : aucun changement de code sur main depuis le 11/11 ; aucune mention « Phone Cash » ; garantie 24 mois et retours 14 jours (choix Yanis du 14/10) cohérents. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-14 (branche claude/tel-cash-seo recréée depuis main)
- Rien d'actionnable : aucun changement de code sur main depuis le 11/11 ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-15 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 11/11 ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-16 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 11/11 ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-17 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 11/11 ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-19 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 11/11 ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-20 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 11/11 ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-21 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 11/11 ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-22 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 06/11 ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-23 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : seul changement sur main depuis le 22/11 = pagination de la purge du miroir fournisseur (9d8e40b, hors SEO) ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-24 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 23/11 ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-25 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 23/11 (branche claude/fix-factures-suivi-retrait non mergée, hors SEO) ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-26 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 23/11 (claude/fix-factures-suivi-retrait toujours non mergée, hors SEO) ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-27 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 23/11 (claude/fix-factures-suivi-retrait toujours non mergée, hors SEO) ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-28 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 23/11 ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-29 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 23/11 (claude/fix-factures-suivi-retrait toujours non mergée, hors SEO) ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-11-30 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 23/11 ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-12-01 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 23/11 ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-12-02 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 23/11 ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-12-03 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 23/11 ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-12-04 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 23/11 ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-12-06 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : aucun changement de code sur main depuis le 23/11 ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-12-07 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : seul changement sur main depuis le 06/12 = journal SEO (PR #47) ; aucun changement de code depuis le 23/11 ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé. En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-12-07 (branche claude/seo-premiere-place-angers, PR dédiée)
- Positions google.fr relevées par Yanis le 07/12 (IP Haute-Savoie) : 1er sur « iphone reconditionné angers », « smartphone reconditionné angers », « iphone occasion angers », « samsung reconditionné angers » ; 3e « téléphone reconditionné angers » ; 4e « rachat téléphone angers » ; absent (>10) « réparation téléphone angers » et « magasin téléphone angers ». Bing FR (relevé auto) : Phone Doctor 1er, telandcash 2e/3e sur « iphone reconditionné angers ».
- [x] Accueil : « Les plus demandés », « Moins de 300 € » et prix du héros calculés côté serveur (ISR 5 min, lib/catalogServer.ts) → liens produits dans le HTML, plus de JSON catalogue de 1,1 Mo côté client.
- [x] /iphone-reconditionne-angers : ajouts seulement (titre/H1/intro inchangés) : modèles en catalogue + prix « dès » réels (SSR), bloc chiffré, plan d'accès, question prix dans la FAQ, ItemList.
- [x] Nouvelles pages : /telephone-reconditionne-angers, /reparation-telephone-angers, /rachat-telephone-angers, /magasin-telephone-angers (sans prix inventé), footer, sitemap, IndexNow, llms.txt.
- [x] Avis : « 5/5 », « 10 avis », « +15 000 clients », « 500K », « +5 ans » remplacés par la note publique (4,9/5, 615 avis au 04/12/2026, lib/store.ts). Pas d'aggregateRating.
- [x] Perf : carte Google Maps au clic (pied de page), logo/boutique/accessoires en WebP, 4 premières images de /products non lazy.
- [x] Flux Merchant : pagination (772 → ~1 700 articles), backorder + availability_date pour le stock 0 ; JSON-LD fiche aligné (BackOrder).
- [x] Horaires en constantes uniques (lib/shipping.ts), NON modifiés.
- [ ] Édouard : horaires réels (fiche Google = lundi fermé + pause 13h-14h), délai réel « sur commande », détails réparation/rachat.
- [ ] Fantin : redirection apex → www en 307 (domaine Vercel, passer en 308/301) ; formulaire /contact qui n'envoie rien (setTimeout simulé).

## Run 2026-12-08 (branche claude/tel-cash-seo = main)
- Rien d'actionnable sur main : aucun changement de code depuis le 23/11 ; aucune mention « Phone Cash » ; garantie 24 mois alignée. Backlog P0 à P2 terminé.
- Constat : PR #49 ouverte (branche claude/seo-premiere-place-angers, session de Yanis, 07/12) — pages rachat/réparation/magasin/téléphone reconditionné Angers, catalogue rendu serveur, flux Merchant, formulaire contact (Resend), 55 fichiers. Pas de « Phone Cash », pas d'AggregateRating. Aucun patch SEO ici pour éviter les conflits avec #49 ; à relire après son merge (doublons possibles avec /iphone-reconditionne-angers, sitemap, llms.txt).
- En attente : P1.10 (jetons Search Console/Bing), guide « quel iPhone choisir » (durées iOS non vérifiables), arbitrages Yanis/Édouard inchangés.

## Run 2026-12-09 (branche claude/tel-cash-seo = main après merge de la PR #49)
- Relecture de la PR #49 fusionnée le 08/12 (55 fichiers) : aucune mention « Phone Cash », pas d'AggregateRating, garantie 24 mois et retours 14 jours (choix Yanis du 14/10) cohérents sur les nouvelles pages ; les 4 pages Angers ont canonical + title + JSON-LD, sont dans le sitemap, IndexNow et llms.txt ; `tsc --noEmit` OK, tests seoLocal 7/7. Aucun doublon à corriger, rien à patcher.
- En attente : Édouard (horaires réels vs fiche Google, détails réparation/rachat, OnePlus encore au catalogue ? — absent de la liste de marques de /telephone-reconditionne-angers et llms.txt), Fantin (redirection apex → www en 307), P1.10 (jetons Search Console/Bing), arbitrages Yanis/Édouard inchangés.

## Run 2026-12-10 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : seul changement sur main depuis le 09/12 = journal SEO (PR #51) ; aucune mention « Phone Cash » ; aucune garantie « 12 mois » restante. Constat : PR #52 ouverte (fix/security-next-15.5.29, montée Next.js 15.5.29 + npm audit fix) — hors périmètre SEO, non touchée.
- En attente inchangé : Édouard (horaires réels vs fiche Google, détails réparation/rachat, OnePlus), Fantin (redirection apex → www en 307), P1.10 (jetons Search Console/Bing), arbitrages Yanis/Édouard.

## Run 2026-12-11 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : seul changement sur main depuis le 10/12 = journal SEO (PR #53) ; aucune mention « Phone Cash » ; aucune garantie « 12 mois » (seules occurrences = filtres de période de l'admin). PR #52 (montée Next.js) toujours ouverte, hors périmètre SEO, non touchée.
- En attente inchangé : Édouard (horaires réels vs fiche Google, détails réparation/rachat, OnePlus), Fantin (redirection apex → www en 307), P1.10 (jetons Search Console/Bing), arbitrages Yanis/Édouard.

## Run 2026-12-12 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : seul changement sur main depuis le 11/12 = journal SEO (PR #54) ; aucune mention « Phone Cash » ; aucune garantie « 12 mois » (seules occurrences = filtres de période de l'admin). PR #52 (montée Next.js) toujours ouverte, hors périmètre SEO, non touchée.
- En attente inchangé : Édouard (horaires réels vs fiche Google, détails réparation/rachat, OnePlus), Fantin (redirection apex → www en 307), P1.10 (jetons Search Console/Bing), arbitrages Yanis/Édouard.

## Run 2026-12-13 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : seul changement sur main depuis le 12/12 = journal SEO (PR #55) ; aucun changement de code depuis le 07/12 ; aucune mention « Phone Cash » ; aucune garantie « 12 mois » hors admin. PR #52 (montée Next.js) toujours ouverte, hors périmètre SEO, non touchée.
- En attente inchangé : Édouard (horaires réels vs fiche Google, détails réparation/rachat, OnePlus), Fantin (redirection apex → www en 307), P1.10 (jetons Search Console/Bing), arbitrages Yanis/Édouard.

## Run 2026-12-14 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : seul changement sur main depuis le 13/12 = journal SEO (PR #56) ; aucun changement de code depuis le 08/12 ; aucune mention « Phone Cash » ; aucune garantie « 12 mois » hors admin. PR #52 (montée Next.js) toujours ouverte, hors périmètre SEO, non touchée.
- En attente inchangé : Édouard (horaires réels vs fiche Google, détails réparation/rachat, OnePlus), Fantin (redirection apex → www en 307), P1.10 (jetons Search Console/Bing), arbitrages Yanis/Édouard.

## Run 2026-12-15 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : seul changement sur main depuis le 14/12 = journal SEO (PR #57) ; aucun changement de code depuis le 08/12 ; aucune mention « Phone Cash » ; aucune garantie « 12 mois » hors admin et données de test (supabase/seed.sql). PR #52 (montée Next.js) toujours ouverte, hors périmètre SEO, non touchée.
- En attente inchangé : Édouard (horaires réels vs fiche Google, détails réparation/rachat, OnePlus), Fantin (redirection apex → www en 307), P1.10 (jetons Search Console/Bing), arbitrages Yanis/Édouard.

## Run 2026-12-16 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : seul changement sur main depuis le 15/12 = journal SEO (PR #58) ; aucun changement de code depuis le 08/12 ; aucune mention « Phone Cash » ; aucune garantie « 12 mois » hors admin. PR #52 (montée Next.js) toujours ouverte, hors périmètre SEO, non touchée.
- En attente inchangé : Édouard (horaires réels vs fiche Google, détails réparation/rachat, OnePlus), Fantin (redirection apex → www en 307), P1.10 (jetons Search Console/Bing), arbitrages Yanis/Édouard.

## Run 2026-12-17 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : changement de code sur main depuis le 16/12 = commit d692bfc (back-office : prix d'achat réel, comptes employés « staff », middleware admin) — zone admin interdite, aucun impact SEO (/admin reste en Disallow dans robots.ts, aucune page publique modifiée hors bandeau admin du Header). Aucune mention « Phone Cash » ; aucune garantie « 12 mois » hors admin ; `tsc --noEmit` OK.
- En attente inchangé : Édouard (horaires réels vs fiche Google, détails réparation/rachat, OnePlus), Fantin (redirection apex → www en 307), P1.10 (jetons Search Console/Bing), arbitrages Yanis/Édouard.

## Run 2026-12-18 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : changements de code sur main depuis le 17/12 = factures (webhook Stripe, src/lib/email.ts, nouvelle route /api/cron/send-missing-invoices) — zone paiements interdite, aucun impact SEO (/api reste en Disallow dans robots.ts, aucune page publique modifiée). Aucune mention « Phone Cash » ; aucune garantie « 12 mois » hors admin. PR #52 (montée Next.js) toujours ouverte, hors périmètre SEO, non touchée.
- En attente inchangé : Édouard (horaires réels vs fiche Google, détails réparation/rachat, OnePlus), Fantin (redirection apex → www en 307), P1.10 (jetons Search Console/Bing), arbitrages Yanis/Édouard.

## Run 2026-12-19 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : changements de code sur main depuis le 18/12 = PR #62 (messages clients en base, boîte back-office, alerte SAV : /admin/messages, /api/admin/*, /api/contact, /api/orders/[id]/return, src/lib/email.ts, migration 045) — zone admin/API, aucune page publique modifiée, aucun impact SEO (/admin et /api restent en Disallow dans robots.ts). Aucune mention « Phone Cash » ; aucune garantie « 12 mois » hors admin. PR #52 (montée Next.js) toujours ouverte, hors périmètre SEO, non touchée.
- En attente inchangé : Édouard (horaires réels vs fiche Google, détails réparation/rachat, OnePlus), Fantin (redirection apex → www en 307), P1.10 (jetons Search Console/Bing), arbitrages Yanis/Édouard.

## Run 2026-12-20 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : seul changement sur main depuis le 19/12 = journal SEO (PR #63) ; aucun changement de code ; aucune mention « Phone Cash » ; aucune garantie « 12 mois » hors admin. PR #52 (montée Next.js) toujours ouverte, hors périmètre SEO, non touchée.
- En attente inchangé : Édouard (horaires réels vs fiche Google, détails réparation/rachat, OnePlus), Fantin (redirection apex → www en 307), P1.10 (jetons Search Console/Bing), arbitrages Yanis/Édouard.

## Run 2026-12-21 (branche claude/tel-cash-seo = main)
- Rien d'actionnable : seul changement sur main depuis le 20/12 = journal SEO (PR #64) ; aucun changement de code ; aucune mention « Phone Cash » ; aucune garantie « 12 mois » hors admin. Nouvelle PR #65 (CRM newsletter / avis J+10, non mergée) relue côté SEO : pages /newsletter/* déjà en noindex via leur layout, FAQ home = seul le bloc newsletter change (aucun impact garantie/retours) → rien à corriger. PR #52 (montée Next.js) toujours ouverte, hors périmètre SEO, non touchée.
- En attente inchangé : Édouard (horaires réels vs fiche Google, détails réparation/rachat, OnePlus), Fantin (redirection apex → www en 307), P1.10 (jetons Search Console/Bing), arbitrages Yanis/Édouard.

## Run 2026-12-22 (branche claude/tel-cash-seo)
- Audit du site en ligne (accès réseau disponible) : les 104 URL du sitemap répondent 200, canonical corrects, aucun JSON-LD invalide, aucun noindex, aucune mention « Phone Cash ».
- [x] /products : aucun H1 dans le HTML servi (catalogue rendu côté client, seul l'indicateur de chargement était envoyé) → H1 ajouté dans le fallback de CatalogClient, même texte que le catalogue.
- [x] Fiches iPhone SE : titles « (2nd generation) » / « (3rd generation) » → « (2020) » / « (2022) » via prettyModelName (title, description, OG, liste « Tous nos modèles »). URL et JSON-LD inchangés.
- [x] P2.11 : guide /quel-iphone-reconditionne-choisir. Durées iOS : Apple ne publie pas de date de fin, donc aucune durée annoncée ; à la place, compatibilité iOS 27, année de sortie et Apple Intelligence relevées sur apple.com/support.apple.com le 22/12/2026 (src/lib/iphoneGuide.ts, à revérifier à chaque iOS majeur). Prix « dès » = catalogue réel (ISR 1 h). Footer, sitemap, IndexNow, llms.txt.
- Constat : redirection telandcash.fr → www désormais en 308 (le point « Fantin, 307 » est réglé).
- En attente : Édouard (horaires réels vs fiche Google, détails réparation/rachat, OnePlus), P1.10 (jetons Search Console/Bing), arbitrages Yanis/Édouard. PR #52 (Next.js) et #65 (CRM) ouvertes, hors périmètre, non touchées.

## Session du 2026-12-22 avec Yanis — données Search Console réelles (à utiliser AVANT de conclure « rien à patcher »)
- 28 j (22/11→19/12) : 682 clics (+8 %), 11 970 impressions (+16 %), position 6,6 stable ; semaine du 13 au 19/12 : 140 clics (−18 %).
- **/reparation-telephone-angers : INCONNUE de Google** (inspection d'URL du 22/12, alors qu'elle est en ligne et dans le sitemap). Seul l'accueil sort sur « réparation téléphone » (540 impressions, 6 clics sur les 3 requêtes principales). Indexation demandée le 22/12 dans Search Console. Si elle est toujours inconnue dans 10 jours : proposer à Yanis un lien visible vers elle dans le corps de l'accueil.
- [x] /iphone-reconditionne-angers : titre et description avec le prix « dès » du jour (774 impressions, 0,6 % de clics ; Google classe surtout l'accueil sur cette requête). Ne pas retoucher avant fin janvier.
- Pistes suivantes, par impact : liens internes vers /reparation et /rachat (4e sur google.fr) depuis les pages qui ont du trafic ; /products (1 123 impressions, position 11,3) ; 467 URL en 404 (rediriger seulement celles qui ont un équivalent proche).
- Next.js est passé en 15.5.31 (Fantin, 22/12) ; PR #65 fusionnée. P1.10 : Search Console et Bing Webmaster sont validés.


## Run 2026-12-23 (branche claude/tel-cash-seo, PR #68)
- [x] Liens internes vers /reparation-telephone-angers et /rachat-telephone-angers (jusqu'ici surtout dans le pied de page) : bloc « Nos services à Angers » (composant ServiceLinks existant) ajouté sous le catalogue /products et en bas des guides /reconditionne-ou-occasion et /quel-iphone-reconditionne-choisir. Accueil et /iphone-reconditionne-angers non touchés.
- Contrôle en ligne : 105 URL du sitemap, toutes en 200 ; aucune mention « Phone Cash » dans src/ et public/.
- À faire vers le 01/01/2027 : revérifier dans Search Console si /reparation-telephone-angers est indexée ; sinon proposer un lien dans le corps de l'accueil (pas d'accès Search Console depuis la routine).
- En attente : liste des 467 URL en 404 (export Search Console, à fournir par Yanis) ; Édouard (horaires réels vs fiche Google, détails réparation/rachat, OnePlus) ; retours : 14 jours sur le site (choix Yanis du 14/10) alors que la consigne de la routine dit encore 30 jours.


## Run 2026-12-24 (branche claude/tel-cash-seo)
- [x] 404 des fiches produit : une variante retirée du catalogue (URL slug, ou ancien UUID encore en base) redirige en 308 vers le MÊME modèle s'il est encore vendu, à son URL du sitemap ; sinon 404 comme avant (`src/lib/retiredProduct.ts`, 5 tests). Aucune redirection si la base ne répond pas. Constaté en ligne avant correctif : /products/iphone-13-512go-comme-neuf-ffff01 = 404 alors que l'iPhone 13 est en vente. Part des 467 URL en 404 concernée : inconnue sans l'export Search Console.
- Erreur corrigée le même jour : la 1re version (PR #70) restait en 404 en ligne, car la page appelait notFound() avant la fin de generateMetadata. Les deux passent maintenant par la même recherche ; testé en local avec une base simulée (308 / 200 / 404 attendus). À retenir : sur une fiche, toute redirection doit être décidée dans generateMetadata ET dans la page.
- Contrôle en ligne : 105 URL du sitemap en 200, titles et descriptions tous uniques, 1 seul H1 par page, aucun JSON-LD invalide, aucune image sans alt ; aucune mention « Phone Cash » dans src/ et public/.
- Constat à arbitrer (non modifié, contenu visible) : les fiches smartphone vérifiées (3) n'ont aucun lien vers une autre fiche dans leur HTML (« Vous aimerez aussi » est chargé côté client). Proposition : bloc « Autres modèles {marque} » rendu côté serveur en bas de fiche.
- En attente inchangé : export des 404 (Yanis) ; Édouard (horaires réels vs fiche Google, détails réparation/rachat, OnePlus) ; indexation de /reparation-telephone-angers à revérifier vers le 01/01/2027.

## Run 2026-12-25 (branche claude/tel-cash-seo)
- Vérifié en ligne : la redirection du 24/12 fonctionne (/products/iphone-13-512go-comme-neuf-ffff01 → 308 vers la fiche iPhone 13 du sitemap). 105 URL du sitemap en 200, titles uniques, 1 H1 par page, canonical corrects, aucun JSON-LD invalide, aucun noindex, aucune mention « Phone Cash ».
- [x] P2.11 (liens internes) : les fiches smartphone ne pointaient vers /reconditionnement et /engagements que depuis le pied de page → deux liens ajoutés sous « Quel état choisir ? » (`GradeExplainer.tsx`).
- [x] Fiches accessoires : « Angers » ajouté au title (P0.2 le disait fait le 06/10, il manquait sur ces fiches) ; meta description limitée à 160 caractères par phrases entières (`src/lib/metaDescription.ts`, 3 tests) : la protection ScreenArmor en avait 445. Texte affiché inchangé.
- Constat pour Édouard (donnée du catalogue, non modifiée) : la fiche « Chargeur secteur 20W USB-C (+ câble Type-C) » est décrite comme un « pack de charge rapide 25 W ». Quelle est la bonne puissance ?
- En attente inchangé : export des 404 (Yanis) ; bloc « Autres modèles {marque} » sur les fiches (proposé le 24/12) ; Édouard (horaires réels vs fiche Google, détails réparation/rachat, OnePlus) ; indexation de /reparation-telephone-angers à revérifier vers le 01/01/2027.

## Relevé Search Console du 2026-12-25 au soir (session avec Yanis) — l'export des 404 n'est PLUS en attente
- **Les 467 URL en 404 ont été lues puis testées en ligne une par une : rien à corriger.** 440 sont d'anciennes adresses à identifiant (`/products/<uuid>`), toutes en 404 ; 24 sont des fiches dont le modèle exact n'est plus dans le sitemap (Nord 5, 15R, Z Flip6, Z Flip7 FE, Z Fold7, S22 Plus, S23, S23 Plus, Pixel 9 Pro Fold, Xiaomi 13, produit test) ; 3 redirigent déjà vers le bon modèle grâce au correctif du 24/12. Un 404 est la bonne réponse pour un produit retiré : ne pas les rediriger vers un autre modèle ni vers l'accueil. Chantier clos.
- /reparation-telephone-angers : toujours inconnue de Google le 25/12, 3 jours après la demande d'indexation. Elle est bien en 200, dans le sitemap, avec un lien depuis l'accueil. Ne pas redemander ; revérifier vers le 01/01/2027.
- Rapport d'indexation (mis à jour par Google le 21/12) : 303 pages indexées, 687 non indexées (467 en 404, 106 en double, 96 explorées non indexées, 8 détectées, 5 redirections, 3 canoniques, 2 robots.txt).

## Run 2026-12-26 (branche claude/tel-cash-seo)
- [x] P1.5 (complément) : /retours, /cgv, /mentions et /confidentialite servaient l'og:title et l'og:url de l'ACCUEIL (constaté en ligne) → balises propres à chaque page via `pageSocial`. Fiches accessoires : twitter:title et image de l'accueil → ceux de l'accessoire. Aucun texte visible modifié.
- Contrôle en ligne : 105 URL du sitemap en 200, titles uniques, 1 H1 par page, canonical corrects, aucun JSON-LD invalide, aucun noindex, aucune mention « Phone Cash ». Flux /google-shopping.xml en 200.
- Constat : le sitemap ne contient plus aucun OnePlus (derniers modèles retirés du catalogue), alors que llms.txt cite encore la marque. Non modifié : ne pas retirer une marque Android sans l'accord d'Édouard.
- Constat mesuré : la plupart des fiches ne reçoivent un lien que de 2 à 4 pages du sitemap. Le bloc « Autres modèles {marque} » proposé le 24/12 reste la piste interne la plus utile ; il attend l'accord de Yanis (contenu visible).
- En attente inchangé : Édouard (horaires réels vs fiche Google, réparation/rachat, OnePlus, puissance du chargeur 20W/25W) ; indexation de /reparation-telephone-angers à revérifier vers le 01/01/2027.

## Run 2026-12-27 (branche claude/tel-cash-seo)
- Constat mesuré en ligne : le flux Shopping expose 2 187 URL de variantes pour environ 85 modèles (54 pour l'iPhone 13). Les 12 variantes d'iPhone 13 ouvertes ont le même title et se déclarent chacune canonique ; les pages Angers et l'accueil lient souvent une autre variante que celle du sitemap. Google devait donc choisir seul entre des pages quasi identiques (cause possible, non prouvée, des 106 « en double » et 96 « explorées non indexées » du 21/12).
- [x] Fiches smartphone : canonical et og:url = URL du modèle dans le sitemap (variante au plus petit id, `modelCanonicalPath` dans `src/lib/productUrl.ts`, 2 tests). Les variantes restent en 200, sans redirection ; flux Merchant, prix et JSON-LD inchangés. À suivre fin janvier dans Search Console : une baisse des pages indexées est ATTENDUE (regroupement), ce n'est pas une panne ; surveiller plutôt clics et positions des fiches.
- Contrôle en ligne : 105 URL du sitemap en 200, titles et descriptions uniques, 1 H1 par page, aucun JSON-LD invalide, aucun noindex, aucune mention « Phone Cash ». Changements du 26/12 sur main (e-mails CRM, texte newsletter) : aucun impact SEO.
- À arbitrer (texte visible, non modifié) : sur les fiches Xiaomi, le H1 est « 14 5G reconditionné » et le lien de /products « 14 5G », sans la marque. Proposition : ajouter « Xiaomi » aux deux.
- En attente inchangé : bloc « Autres modèles {marque} » ; Édouard (horaires réels vs fiche Google, réparation/rachat, OnePlus, puissance du chargeur 20W/25W) ; indexation de /reparation-telephone-angers à revérifier vers le 01/01/2027.

## Run 2026-12-28 (branche claude/tel-cash-seo)
- [x] Meta description de l'accueil : 186 → 154 caractères (« garantie 24 mois » et « retrait gratuit », placés à la fin, risquaient d'être coupés dans Google) et ajout de « Réparation et rachat de téléphones », services confirmés. Raison : l'accueil est la seule page du site qui sort sur « réparation téléphone » (540 impressions, 6 clics, relevé du 22/12) et sa description n'en parlait pas. Title et texte visible inchangés. À juger fin janvier sur le taux de clic.
- Vérifié en ligne : le canonical par modèle du 27/12 fonctionne (12 variantes liées depuis l'accueil et les pages Angers testées, toutes désignent la fiche du sitemap).
- Contrôle en ligne : 105 URL du sitemap en 200, titles et descriptions uniques, 1 H1 par page, canonical corrects, aucun lien interne cassé, aucun JSON-LD invalide, aucun noindex, aucune mention « Phone Cash ».
- Constat mesuré : l'adresse de référence d'environ 70 fiches sur 88 n'est liée que par une seule page du sitemap (la liste de /products). Le bloc « Autres modèles {marque} » reste la piste interne la plus utile ; il attend l'accord de Yanis.
- En attente inchangé : marque « Xiaomi » dans le H1 des fiches ; Édouard (horaires réels vs fiche Google, réparation/rachat, OnePlus, puissance du chargeur 20W/25W) ; indexation de /reparation-telephone-angers à revérifier vers le 01/01/2027.

## Run 2026-12-29 (branche claude/tel-cash-seo)
- [x] Flux /google-shopping.xml : les couleurs partaient en anglais (« Black », « Product Red », « Midnight »…) dans le titre et `g:color`, alors que la fiche liée les affiche en français → même traduction que la fiche (`colorLabelFr` ; les 36 couleurs présentes dans le flux y sont toutes). « iPhone SE (2nd / 3rd generation) » → « (2020) / (2022) », comme sur les fiches. Identifiants, prix, liens et disponibilités inchangés.
- Contrôle en ligne : 105 URL du sitemap en 200, titles et descriptions uniques, 1 H1 par page, canonical corrects, aucun lien interne cassé, aucun JSON-LD invalide, aucun noindex, aucune mention « Phone Cash ».
- En attente inchangé : bloc « Autres modèles {marque} » et marque « Xiaomi » dans le H1 des fiches (accord de Yanis) ; Édouard (horaires réels vs fiche Google, réparation/rachat, OnePlus, puissance du chargeur 20W/25W) ; indexation de /reparation-telephone-angers à revérifier vers le 01/01/2027.

## Run 2026-12-30 (branche claude/tel-cash-seo)
- [x] Flux /google-shopping.xml : les 2 187 articles partaient sans `item_group_id`, que Google exige en France pour les variantes d'un même produit (support.google.com/merchants/answer/6324507, relu ce jour). Ajout de `item_group_id`, `item_group_title` et `variant_option` (couleur, stockage, état) : 79 groupes (`src/lib/merchantFeed.ts`, 3 tests). 5 doublons exacts retirés (iPhone 17 256 Go Parfait état, présent deux fois en base au même prix dans 5 couleurs). Simulé sur les articles du flux en ligne : identifiants, titres, prix, liens et disponibilités des 2 182 autres inchangés. L'identifiant de groupe vient de la marque et du modèle : ne plus le changer.
- [x] Fiche accessoire sans photo (Chargeur secteur 25W + câble Lightning) : aucune image de partage → photo de la boutique par défaut. Pas d'image ajoutée au JSON-LD : il faut une vraie photo du produit (à demander à Édouard).
- Contrôle en ligne : 105 URL du sitemap en 200, titles et descriptions uniques, 1 H1 par page, canonical corrects, aucun lien interne cassé, aucun JSON-LD invalide, aucun noindex, aucune mention « Phone Cash ».
- Constat (texte visible, non modifié) : le H1 des deux fiches iPhone SE affiche encore « (2nd generation) » / « (3rd generation) », alors que le title dit « (2020) » / « (2022) ».
- En attente inchangé : bloc « Autres modèles {marque} » et marque « Xiaomi » dans le H1 des fiches (accord de Yanis) ; Édouard (horaires réels vs fiche Google, réparation/rachat, OnePlus, puissance du chargeur 20W/25W) ; indexation de /reparation-telephone-angers à revérifier vers le 01/01/2027.

## Run 2026-12-31 (branche claude/tel-cash-seo)
- [x] Données structurées des 2 fiches iPhone SE : le nom du produit et le fil d'Ariane disaient encore « (2nd generation) » / « (3rd generation) » alors que le title dit « (2020) » / « (2022) » → même nom partout. Texte visible (H1) non modifié.
- [x] Données structurées des accessoires : aucune n'avait de `description` (constaté en ligne) → ajout du texte déjà affiché sur la fiche ; rien si la fiche n'en a pas.
- Contrôle en ligne : 105 URL du sitemap en 200, titles et descriptions uniques, 1 H1 par page, canonical corrects, aucun JSON-LD invalide, aucun noindex, aucune mention « Phone Cash ». Le changement du 30/12 sur main (réponse aux messages dans l'admin) n'a aucun impact SEO.
- Méthode : 6 requêtes en parallèle déclenchent la protection anti-robots de Vercel (48 pages en 403 pour la routine). Contrôler page par page, environ 1 requête par seconde ; ces 403 ne sont pas une panne du site.
- En attente inchangé : bloc « Autres modèles {marque} », marque « Xiaomi » et années des iPhone SE dans le H1 des fiches (accord de Yanis) ; Édouard (horaires réels vs fiche Google, réparation/rachat, OnePlus, puissance du chargeur 20W/25W, photo du chargeur 25W Lightning) ; **demain 01/01/2027 : revérifier dans Search Console si /reparation-telephone-angers est indexée** (pas d'accès depuis la routine).

## Run 2027-01-01 (branche claude/tel-cash-seo)
- [x] Sitemap : les 88 fiches avaient une date `<lastmod>`, mais aucune des 17 pages fixes (constaté en ligne) → ajoutée sur les 7 pages de contenu (5 pages Angers et 2 guides). La date vient de `src/lib/contentDates.ts`, désormais source unique pour la date affichée, le `dateModified` du JSON-LD et le sitemap (2 tests). Dates inchangées. À modifier seulement quand le contenu change vraiment. Pages sans date de contenu fiable (accueil, /products, /engagements, pages légales…) : rien ajouté.
- Contrôle en ligne : 105 URL du sitemap en 200 ; 6 pages ont d'abord répondu « Vercel Security Checkpoint » (403) à 1 requête par seconde, puis 200 à 3 s d'intervalle (cadence à préférer). Titles et descriptions uniques, 1 H1 par page, canonical corrects, aucun JSON-LD invalide, aucun noindex, aucune mention « Phone Cash ».
- Échéance du 01/01 : l'indexation de /reparation-telephone-angers n'a PAS pu être vérifiée (pas d'accès Search Console depuis la routine) → à regarder par Yanis.
- En attente inchangé : bloc « Autres modèles {marque} », marque « Xiaomi » et années des iPhone SE dans le H1 des fiches (accord de Yanis) ; Édouard (horaires réels vs fiche Google, réparation/rachat, OnePlus, puissance du chargeur 20W/25W, photo du chargeur 25W Lightning).

## Complément 2027-01-01 (session de Yanis, mail Search Console du jour « Fiches de marchand »)
- [x] Données structurées des accessoires : `hasMerchantReturnPolicy`, `shippingDetails` et `priceValidUntil` manquaient dans `offers` (les téléphones les avaient déjà) → mêmes valeurs que les téléphones : retour 14 jours, livraison 9,90 € en 5 à 10 jours ouvrés. Troisième point du mail (`description`) : déjà ajouté le 31/12. À contrôler dans Search Console > Fiches de marchand d'ici 1 à 2 semaines.

## Run 2027-01-02 (branche claude/tel-cash-seo, PR #86)
- [x] IndexNow : `/accessoires` était envoyée chaque jour alors qu'elle redirige (308) vers /products?category=accessoires → retirée de la liste. Le reste est inchangé.
- Vérifié en ligne : les correctifs accessoires du 31/12 et du 01/01 sont actifs (retour, livraison, `description` présents sur toutes les fiches accessoires ; seule l'image manque sur le chargeur 25W Lightning, faute de photo).
- Contrôle en ligne (3 s entre chaque page) : 105 URL du sitemap en 200, aucun blocage ; titles et descriptions uniques, 1 H1 par page, canonical et og:url corrects, aucun JSON-LD invalide, aucun noindex, aucune mention « Phone Cash ». Flux Shopping : 1 705 articles (2 182 le 30/12), aucun identifiant en double ; le code du flux n'a pas changé entre-temps, l'écart vient donc des données du catalogue (cause exacte non vérifiée, pas d'accès à la base).
- Les chiffres « 500K » et « +500 références » ne sont plus affichés : ils ne restent que dans deux composants inutilisés (WhyChooseUs, HowItWorks). Ce point n'est plus à arbitrer.
- En attente inchangé : indexation de /reparation-telephone-angers (Yanis, Search Console) ; bloc « Autres modèles {marque} », marque « Xiaomi » et années des iPhone SE dans le H1 des fiches (accord de Yanis) ; Édouard (horaires réels vs fiche Google, réparation/rachat, OnePlus, puissance du chargeur 20W/25W, photo du chargeur 25W Lightning).
