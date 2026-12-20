'use client';

import { useId, useRef, useState } from 'react';

// Formulaire newsletter (double opt-in). États : vide, invalide, envoi,
// succès (identique que l'adresse soit nouvelle ou déjà inscrite : on ne
// révèle jamais si une adresse existe), trop d'essais, erreur récupérable.
type State = 'idle' | 'invalid' | 'consent' | 'loading' | 'success' | 'rate_limited' | 'error';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function NewsletterForm({ tone = 'dark', source = 'home' }: { tone?: 'dark' | 'light'; source?: string }) {
  const id = useId();
  const [state, setState] = useState<State>('idle');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dark = tone === 'dark';

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === 'loading') return;
    if (!EMAIL_RE.test(email.trim())) { setState('invalid'); inputRef.current?.focus(); return; }
    if (!consent) { setState('consent'); return; }
    setState('loading');
    const honeypot = (e.currentTarget.elements.namedItem('website') as HTMLInputElement | null)?.value || '';
    try {
      const r = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), consent: true, source, website: honeypot }),
      });
      if (r.ok) { setState('success'); return; }
      const j = await r.json().catch(() => ({}));
      if (j?.error === 'invalid_email') { setState('invalid'); inputRef.current?.focus(); return; }
      setState(r.status === 429 ? 'rate_limited' : 'error');
    } catch {
      setState('error');
    }
  }

  const errId = `${id}-err`;
  const hintCls = dark ? 'text-white/70' : 'text-slate-600';

  if (state === 'success') {
    return (
      <div role="status" aria-live="polite" className={`rounded-xl p-5 ${dark ? 'bg-white/10 text-white' : 'bg-blue-50 text-[#0B1437]'}`}>
        <p className="font-bold text-lg">Regardez votre boîte mail.</p>
        <p className={`mt-1 ${hintCls}`}>
          Si cette adresse n&apos;est pas déjà inscrite, un e-mail de confirmation vient de partir. Un clic dessus et c&apos;est bon
          (pensez aux spams ou à l&apos;onglet Promotions).
        </p>
      </div>
    );
  }

  const fieldErr = state === 'invalid' ? 'Cette adresse e-mail ne semble pas complète (exemple : prenom@gmail.com).'
    : state === 'consent' ? 'Cochez la case pour confirmer que vous voulez recevoir la newsletter.'
    : state === 'rate_limited' ? 'Beaucoup d’essais depuis cette connexion. Réessayez dans un quart d’heure.'
    : state === 'error' ? 'Petit souci de notre côté, rien n’a été enregistré. Réessayez dans un instant.'
    : null;

  return (
    <form onSubmit={onSubmit} noValidate aria-describedby={fieldErr ? errId : undefined}>
      <div className="flex flex-col sm:flex-row gap-3">
        <label htmlFor={`${id}-email`} className="sr-only">Votre adresse e-mail</label>
        <input
          ref={inputRef}
          id={`${id}-email`}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          placeholder="Votre adresse e-mail"
          value={email}
          onChange={(e) => { setEmail(e.target.value); if (state === 'invalid') setState('idle'); }}
          aria-invalid={state === 'invalid'}
          disabled={state === 'loading'}
          className={dark
            ? 'flex-grow rounded-xl px-5 py-4 bg-white/10 border border-white/20 text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-blue-400'
            : 'flex-grow rounded-xl px-5 py-4 bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-blue-200'}
        />
        <button
          type="submit"
          disabled={state === 'loading'}
          aria-busy={state === 'loading'}
          className="rounded-xl bg-[#2563eb] text-white font-bold px-7 py-4 hover:bg-blue-700 disabled:opacity-70 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-300"
        >
          {state === 'loading' ? 'Envoi…' : "S'inscrire"}
        </button>
      </div>

      {/* Pot de miel anti-robots : invisible pour les humains et les lecteurs d'écran. */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
        <label>Ne pas remplir<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>

      <label className={`mt-4 flex items-start gap-3 text-sm leading-snug cursor-pointer ${hintCls}`}>
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => { setConsent(e.target.checked); if (state === 'consent') setState('idle'); }}
          className="mt-0.5 h-5 w-5 shrink-0 accent-[#2563eb]"
        />
        <span>
          J&apos;accepte de recevoir la newsletter de TEL &amp; CASH (arrivages, conseils, nouvelles de la boutique, 2 e-mails par mois au plus).
          Désinscription en un clic dans chaque e-mail. Détails : <a href="/confidentialite" className="underline">page Confidentialité</a>.
        </span>
      </label>

      <p id={errId} role="alert" aria-live="assertive" className={`mt-3 text-sm font-medium ${dark ? 'text-red-300' : 'text-red-700'}`}>
        {fieldErr}
      </p>
    </form>
  );
}
