import Link from 'next/link';
import { verifyEmailToken } from '@/lib/crm/newsletter';

export const dynamic = 'force-dynamic';

function mask(email: string): string {
  const [u, d] = email.split('@');
  return `${u.slice(0, 1)}${'•'.repeat(Math.max(2, Math.min(6, u.length - 1)))}@${d}`;
}

export default async function Page({ searchParams }: { searchParams: Promise<{ t?: string; l?: string; done?: string; e?: string }> }) {
  const { t, l, done, e } = await searchParams;
  const list = l === 'review' ? 'review' : 'newsletter';
  const email = t ? verifyEmailToken(t) : null;
  const what = list === 'review' ? "les demandes d'avis après achat" : 'la newsletter';

  let body: React.ReactNode;
  if (done) {
    body = (
      <>
        <h1 className="mt-3 text-2xl md:text-3xl font-black text-[#0B1437]">C&apos;est fait.</h1>
        <p className="mt-4 text-slate-600 leading-relaxed">
          Vous ne recevrez plus {what}. Les e-mails liés à une commande en cours (confirmation, suivi, facture) continuent, eux, d&apos;arriver normalement.
        </p>
      </>
    );
  } else if (!email) {
    body = (
      <>
        <h1 className="mt-3 text-2xl md:text-3xl font-black text-[#0B1437]">Ce lien ne fonctionne pas.</h1>
        <p className="mt-4 text-slate-600 leading-relaxed">
          Il est peut-être incomplet. Écrivez-nous à <a className="underline" href="mailto:infos@telandcash.fr?subject=desinscription">infos@telandcash.fr</a> ou appelez le 02 85 35 95 32 : on vous retire de la liste à la main.
        </p>
      </>
    );
  } else {
    body = (
      <>
        <h1 className="mt-3 text-2xl md:text-3xl font-black text-[#0B1437]">Ne plus recevoir {what}&nbsp;?</h1>
        <p className="mt-4 text-slate-600 leading-relaxed">Adresse concernée : <strong>{mask(email)}</strong>. Un clic suffit, sans compte ni mot de passe.</p>
        {e === 'temporary' && <p role="alert" className="mt-4 text-red-700">Petit souci technique, réessayez dans un instant.</p>}
        <form method="post" action="/api/newsletter/unsubscribe" className="mt-8">
          <input type="hidden" name="t" value={t} />
          <input type="hidden" name="l" value={list} />
          <button type="submit" className="rounded-xl bg-[#0B1437] text-white font-bold px-6 py-3 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2563eb]/40">
            Me désinscrire
          </button>
        </form>
      </>
    );
  }

  return (
    <main className="min-h-[60vh] flex items-center justify-center px-5 py-20">
      <div className="max-w-md w-full text-center" role="status">
        <p className="text-sm font-semibold tracking-wide text-[#2563eb] uppercase">TEL &amp; CASH</p>
        {body}
        <Link href="/" className="inline-block mt-8 text-sm text-slate-500 underline">Retour au site</Link>
      </div>
    </main>
  );
}
