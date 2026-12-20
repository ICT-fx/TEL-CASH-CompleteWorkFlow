import Link from 'next/link';

export const dynamic = 'force-dynamic';

const MSG: Record<string, { title: string; body: string; ok: boolean }> = {
  confirmed: { ok: true, title: "C'est confirmé, bienvenue.", body: "Vous allez recevoir un petit mot de bienvenue. Ensuite, deux e-mails par mois au plus : arrivages, conseils, nouvelles de la boutique." },
  already: { ok: true, title: 'Vous êtes déjà inscrit.', body: "Ce lien a déjà servi : il n'y a rien d'autre à faire." },
  expired: { ok: false, title: 'Ce lien a expiré.', body: "Il était valable 7 jours. Réinscrivez-vous depuis le site, on vous renverra un lien tout neuf." },
  invalid: { ok: false, title: 'Ce lien ne fonctionne pas.', body: "Il est peut-être incomplet (copié en deux morceaux ?). Vous pouvez vous réinscrire depuis le site." },
  error: { ok: false, title: 'Petit souci de notre côté.', body: 'Réessayez dans quelques minutes en recliquant sur le lien reçu.' },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r } = await searchParams;
  const m = MSG[r || ''] || MSG.invalid;
  return (
    <main className="min-h-[60vh] flex items-center justify-center px-5 py-20">
      <div className="max-w-md w-full text-center" role="status">
        <p className="text-sm font-semibold tracking-wide text-[#2563eb] uppercase">Newsletter TEL &amp; CASH</p>
        <h1 className="mt-3 text-2xl md:text-3xl font-black text-[#0B1437]">{m.title}</h1>
        <p className="mt-4 text-slate-600 leading-relaxed">{m.body}</p>
        <Link href="/" className="inline-block mt-8 rounded-xl bg-[#0B1437] text-white font-bold px-6 py-3 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2563eb]/40">
          Retour au site
        </Link>
      </div>
    </main>
  );
}
