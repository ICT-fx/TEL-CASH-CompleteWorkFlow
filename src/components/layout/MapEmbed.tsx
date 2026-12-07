'use client';

// Carte Google Maps chargée AU CLIC (façade).
//
// Avant : <iframe loading="lazy"> dans le pied de page de TOUTES les pages →
// ~450 Kio de scripts Google Maps (main.js, places.js, util.js, init_embed.js…)
// téléchargés dès que le pied de page approche de l'écran, sur mobile surtout.
// Désormais : un aplat léger + un bouton « Afficher le plan » ; l'iframe n'est
// créée qu'à la demande. Le lien d'itinéraire et l'adresse texte restent
// toujours visibles (NAP dans le HTML).

import { useState } from 'react';

interface Props {
  src: string;
  title: string;
  className?: string;
}

export function MapEmbed({ src, title, className = '' }: Props) {
  const [open, setOpen] = useState(false);

  if (open) {
    return (
      <iframe
        src={src}
        className={`block w-full border-0 ${className}`}
        allowFullScreen={false}
        loading="eager"
        referrerPolicy="no-referrer-when-downgrade"
        title={title}
      />
    );
  }

  return (
    <div
      className={`relative block w-full ${className}`}
      style={{
        background:
          'repeating-linear-gradient(35deg,rgba(255,255,255,.05) 0 2px,transparent 2px 46px),repeating-linear-gradient(-55deg,rgba(255,255,255,.04) 0 3px,transparent 3px 62px),linear-gradient(160deg,#1B2440 0%,#121A33 55%,#0E1530 100%)',
      }}
    >
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="absolute right-3 top-3 md:right-6 md:top-1/2 md:-translate-y-1/2 inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full bg-white text-[#0A0F1E] text-sm font-bold shadow-[0_10px_24px_-12px_rgba(0,0,0,.8)] hover:bg-[#F1F4FB] transition-colors"
        aria-label={`Afficher le plan Google Maps : ${title}`}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 22s-7-6.4-7-12a7 7 0 0 1 14 0c0 5.6-7 12-7 12Z" />
          <circle cx="12" cy="10" r="2.6" />
        </svg>
        Afficher le plan
      </button>
    </div>
  );
}
