import Link from 'next/link';

// Maillage entre les pages de la boutique d'Angers (hub-and-spoke), repris sous
// le catalogue et les guides.
const LINKS = [
  { href: '/magasin-telephone-angers', label: 'La boutique à Angers' },
  { href: '/telephone-reconditionne-angers', label: 'Téléphones reconditionnés' },
  { href: '/iphone-reconditionne-angers', label: 'iPhone reconditionnés' },
  { href: '/reparation-telephone-angers', label: 'Réparation de téléphone' },
  { href: '/rachat-telephone-angers', label: 'Rachat de téléphone' },
];

export function ServiceLinks({ current }: { current: string }) {
  return (
    <nav aria-label="Nos services à Angers" className="mb-6">
      <h2 className="text-lg font-black text-[#0A0F1E] mb-2">Nos services à Angers</h2>
      <ul className="flex flex-wrap gap-2 list-none p-0">
        {LINKS.filter((l) => l.href !== current).map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="inline-flex items-center min-h-[40px] px-4 rounded-full border border-slate-200 text-sm font-semibold text-[#0A0F1E] hover:border-[#9FB0CF]">
              {l.label}
            </Link>
          </li>
        ))}
        {current !== '/products' && <li>
          <Link href="/products" className="inline-flex items-center min-h-[40px] px-4 rounded-full border border-slate-200 text-sm font-semibold text-[#0A0F1E] hover:border-[#9FB0CF]">
            Tout le catalogue
          </Link>
        </li>}
      </ul>
    </nav>
  );
}
