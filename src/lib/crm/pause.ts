// Interrupteurs des e-mails marketing. Les e-mails de commande (confirmation,
// expédition, facture, SAV) ne sont JAMAIS concernés.
//
// 1. Newsletter : en pause depuis le 26/12/2026 à la demande de Yanis (style et
//    sujets à valider). Tant que c'est `true` : bloc newsletter retiré de
//    l'accueil, inscription refusée, aucune newsletter envoyée.
//    Remettre à `false` seulement sur le « oui » explicite de Yanis.
export const MARKETING_PAUSED = true;

// 2. Demande d'avis Trustpilot J+10 : activée le 26/12/2026 sur le « oui » de
//    Yanis, pour les PROCHAINES commandes uniquement (rien d'expédié ou retiré
//    avant cette date n'est sollicité ; pas d'envoi aux anciens clients).
//    `true` ici, ou REVIEW_REQUESTS_ENABLED=false dans Vercel, coupe tout.
export const REVIEW_REQUESTS_PAUSED = false;
export const REVIEW_REQUESTS_LIVE_SINCE = '2026-12-26T15:30:00+01:00';
