# CRM e-mails Tel & Cash : newsletter, demande d'avis J+10, délivrabilité

Rédigé le 20/12/2026. **Statut : préparé en local, rien de commité, déployé, activé ni envoyé.** Chaque étape suivante attend le feu vert explicite de Yanis.

## 1. Ce qui existait (reconstitué depuis le code)

| Élément | Constat |
|---|---|
| `src/components/home/Newsletter.tsx` | Affiché nulle part. Formulaire sans envoi (`preventDefault`), promettait « -10 € sur la première commande » : **aucun code de ce type n'existe** dans le code (Stripe, checkout, codes de parrainage à part). |
| Bloc newsletter dans `src/components/home/FAQ.tsx` | **Affiché sur l'accueil.** Formulaire sans action ni `name` : un clic sur « S'inscrire » recharge la page et **n'enregistre rien**. Toutes les inscriptions faites jusqu'ici sont perdues. |
| Stockage / prestataire newsletter | Aucun (pas de table, pas d'audience Resend). |
| Footer, checkout, compte client | Aucune case newsletter. `profiles.marketing_opt_out` + `/desinscription` servent seulement aux relances de panier abandonné. |
| Crons | supplier-feed, abandoned-cart, daily-summary, indexnow, boxtal-tracking. Aucun envoi post-achat. |
| Date d'expédition | Aucune colonne fiable : `shipping_confirmed_at` est posé à la création du bordereau, avant que le colis ne parte. |

Envois réels vérifiés dans Resend (lecture seule, 22/11 → 20/12) : 179 e-mails, 178 livrés, 1 rebond (facture commande n°156, 17/12). Alerte SAV : jamais déclenchée car aucune demande de retour en base, pas un bug d'envoi.

## 2. Définition retenue du J+10

- **Base = expédition effective** : `orders.shipped_at`, posé au moment où le **vrai n° Chronopost** est rattaché à la commande et que l'e-mail « commande expédiée » part (route `shipping-label` si le n° est connu tout de suite, sinon cron `boxtal-tracking`). Jamais l'achat, le paiement, le bordereau seul ni la livraison.
- **Jours calendaires, fuseau Europe/Paris.** Expédiée le 05/01 à 17h30 → e-mail le 15/01, au passage du cron de 10h (Paris). Changement d'heure géré (test du 28/03).
- **Fenêtre** : envoyé de J+10 à J+14 (rattrapage si le cron a sauté un jour), jamais après.
- **Retrait en boutique** : inclus (décision de Yanis du 20/12). Base = `pickup_code_verified_at` (retrait réel en boutique), texte adapté (« vous repartiez de la boutique avec… »).
- **Lien d'avis** : Trustpilot, `https://fr.trustpilot.com/evaluate/telandcash.fr` (décision de Yanis du 20/12 : la fiche Google a déjà beaucoup d'avis, Trustpilot pas assez).
- **Exclusions** (revérifiées juste avant l'envoi) : commande annulée ou remboursée, `refunded_at` posé, litige Stripe, demande de retour ouverte, client désinscrit (compte ou liste d'exclusion), rebond définitif ou plainte, pas d'adresse.
- **Expéditions partielles** : la commande n'a qu'un n° de suivi dans le schéma actuel ; la date retenue est la première expédition réelle. Un seul e-mail par commande.
- **Pas d'envoi rétroactif** : `REVIEW_REQUESTS_START_AT` ; rien d'expédié avant cette date n'est sollicité.

## 3. Matrice des flux

| Flux | Audience | Déclencheur | Horodatage | Délai | Entrée | Sortie / exclusions | Fréquence | Gabarit | CTA | KPI | Statut |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Confirmation inscription | Visiteur qui coche la case | POST `/api/newsletter/subscribe` | `consent_at` | Immédiat | Adresse valide + case cochée | Déjà inscrit, rebond/plainte, 3 envois/24 h | 1 (max 3/24 h) | `confirmEmail` | Confirmer | Taux de confirmation | Prêt, non déployé |
| Bienvenue | Abonné confirmé | Clic sur le lien (7 j) | `confirmed_at` | Immédiat | Statut pending → subscribed | Lien expiré ou déjà utilisé | 1 seule fois | `welcomeEmail` | Voir le stock | Clics, désinscriptions | Prêt, non déployé |
| Demande d'avis J+10 | Acheteurs livrés à domicile et retraits en boutique | Cron 10h Paris | `shipped_at` | J+10 (→ J+14 max) | Expédition réelle après la date de départ | Voir §2 | 1 par commande | `reviewRequestEmail` | Donner mon avis | Avis publiés, réponses SAV, désinscriptions | **Désactivé** |
| Newsletter n°1 | Abonnés confirmés | Envoi manuel validé | — | — | status = subscribed | Exclusions marketing/all | 2/mois max | `newsletter1Email` | Voir ce qui est en stock | Ouvertures (indicatif), clics, ventes UTM | Texte prêt, aucun envoi prévu |

## 4. Conformité (CNIL, Gmail/Yahoo)

- Consentement explicite (case non pré-cochée), texte exact et version stockés (`consent_text`, `consent_version`, `consent_at`, empreinte IP salée), double opt-in.
- Réponse identique que l'adresse soit nouvelle ou déjà inscrite : on ne révèle jamais si une adresse existe.
- Pot de miel + 5 tentatives / 15 min / IP + 3 e-mails de confirmation / 24 h / adresse.
- Désinscription sans connexion : jeton signé HMAC dans chaque e-mail, page `/newsletter/preferences` (bouton POST : les antivirus qui ouvrent les liens ne désinscrivent personne), en-têtes `List-Unsubscribe` + `List-Unsubscribe-Post: One-Click` (RFC 8058).
- Notifications de commande (confirmation, expédition, facture) **séparées** : une désinscription marketing ne les coupe jamais.
- Demande d'avis : envoyée aux clients au titre de l'intérêt légitime (produit analogue acheté), désinscription dans chaque e-mail. Lien d'avis donné à **tout le monde**, avant l'offre d'aide : pas de tri des avis positifs (interdit par Trustpilot, Google et la DGCCRF). Aucune contrepartie.
- Conservation : prospects 3 ans sans activité (purge à planifier).

## 5. Délivrabilité

- Webhook `/api/webhooks/resend` : signature Svix vérifiée (HMAC, 5 min de tolérance), idempotent par `svix-id`, rebond définitif ou plainte → liste d'exclusion `all`.
- **DNS contrôlé le 20/12 depuis le PC de Yanis (lecture seule)** : SPF principal `v=spf1 include:spf.infomaniak.ch -all` ; envoi Resend via `send.telandcash.fr` (SPF amazonses + MX feedback, vérifiés) ; DKIM `resend._domainkey` vérifié ; DMARC `v=DMARC1; p=reject;` **sans rua** (aucun rapport reçu) ; MX principal Infomaniak (boîte infos@ d'Édouard). Conclusion : les e-mails du site sont alignés et passent DMARC.
- From marketing : garder `infos@telandcash.fr` via Resend (déjà aligné). Un sous-domaine dédié (`MARKETING_EMAIL_FROM`) demanderait d'abord de l'ajouter dans Resend et dans le DNS : pas prioritaire.
- Avec `p=reject`, tout autre outil qui enverrait « au nom de » @telandcash.fr (plateforme newsletter, invitations Trustpilot automatiques) serait rejeté s'il n'est pas déclaré : nos demandes d'avis partent donc de notre propre envoi Resend, avec un simple lien Trustpilot.
- Recommandé (changement DNS, feu vert requis) : ajouter `rua=mailto:…` au DMARC pour recevoir les rapports.

## 6. Tests (horloge simulée, données fictives)

`npx vitest run src/lib/crm` : **36/36** ; suite complète : **148/148** ; `tsc --noEmit` OK ; `next build` OK.

| Scénario | Résultat attendu | Résultat |
|---|---|---|
| J+9 | Rien | OK |
| 14/01 23h59 Paris (veille de l'échéance) | Rien | OK |
| J+10 | 1 envoi | OK |
| Cron relancé le même jour, J+11, J+12 | Toujours 1 seul envoi | OK |
| Événement en double / deux crons en parallèle | 1 seul envoi | OK |
| Désinscription entre la sélection et l'envoi | Rien (revérification) | OK |
| Retour ouvert, remboursement, statut remboursé, litige | Rien | OK |
| Expédié avant la date de départ | Rien | OK |
| Au-delà de J+14 | Rien | OK |
| Retrait boutique (option off / on) | Rien / envoi sur la date de retrait | OK |
| Pas de `shipped_at` | Rien | OK |
| Échec d'envoi | Reprise +1 h, sans doublon | OK |
| Mode à blanc | Rien réservé ni envoyé | OK |
| Passage à l'heure d'été (28/03) | Jours calendaires Paris | OK |
| Webhook : signature valide / corps modifié / rejeu > 5 min / sans secret | Accepté / refusé / refusé / refusé | OK |
| Rebond temporaire | Pas d'exclusion | OK |
| Jeton de désinscription falsifié | Refusé | OK |
| Prénom ou produit absent | Formulations de repli, pas de « null » | OK |
| Aucun e-mail ne mentionne de réduction | Vrai | OK |
| UTM : seulement sur telandcash.fr, sans donnée perso | Vrai (bug trouvé et corrigé : Trustpilot recevait des UTM) | OK |

## 7. Surveillance quotidienne

`GET /api/health/email` (public, sans donnée personnelle, cache 10 min) : dernier envoi livré par type, échecs, alertes. ROUGE si aucun « Ta journée » livré depuis 26 h ; ORANGE si rebond/plainte sur 24 h ou si confirmations client ≠ alertes « Nouvelle commande ».

## 8. Mise en service (dans l'ordre, chaque étape sur feu vert)

1. Appliquer la migration 046 (après 044 et 045) dans Supabase.
2. Variables Vercel : `UNSUBSCRIBE_SECRET`, `CONSENT_IP_SALT`, `RESEND_WEBHOOK_SECRET`, `MARKETING_EMAIL_FROM` (facultatif).
3. Commit + push + déploiement (vérifier le build Vercel). Le cron J+10 tourne alors **à blanc**.
4. Resend → Webhooks : `https://www.telandcash.fr/api/webhooks/resend`, événements `email.bounced`, `email.complained`.
5. Test réel sur une adresse interne (inscription, confirmation, désinscription).
6. Activation J+10 : `REVIEW_REQUESTS_START_AT`, puis `REVIEW_REQUESTS_ENABLED=true` (lien Trustpilot par défaut).

Retour arrière : remettre `REVIEW_REQUESTS_ENABLED` à false (effet immédiat) ; bloc DOWN en bas de la migration 046.
