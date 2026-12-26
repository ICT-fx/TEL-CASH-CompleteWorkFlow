// Interrupteur général des e-mails marketing (newsletter + demande d'avis).
// Mis en pause le 26/12/2026 à la demande de Yanis (style et copywriting à
// refaire). Tant que c'est `true` :
//  - le bloc newsletter est retiré de l'accueil et l'inscription est refusée ;
//  - aucun mail de bienvenue n'est envoyé ;
//  - le cron de demande d'avis J+10 tourne à blanc (rien n'est réservé ni envoyé).
// Les e-mails de commande (confirmation, expédition, facture, SAV) ne sont PAS concernés.
// Remettre à `false` seulement sur le « oui » explicite de Yanis.
export const MARKETING_PAUSED = true;
