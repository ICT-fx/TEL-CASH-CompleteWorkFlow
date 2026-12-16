'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Download } from 'lucide-react';
import { PurchasePriceInput } from '@/components/admin/PurchasePriceInput';

// « Ventes et marge » (maquette V2 validée) : ce que la boutique gagne vraiment.
// CA net (remboursements déduits, commandes de l'équipe exclues) et marge par
// modèle, triée en euros. Lecture seule — les prix se changent dans Catalogue › Prix.
// Données : GET /api/admin/sales.

interface Model { label: string; qty: number; revenue: number; margin: number; pct: number | null; estimated: boolean }
interface Data {
  kpis: {
    net: number; netDelta: number | null; orders: number; ordersDiff: number; avgBasket: number; refunded: number;
    margin: number; marginPct: number | null; estimatedOrders: number; unknownOrders: number; pricedOrders?: number;
  };
  byModel: Model[];
  purchasePriceReady?: boolean;
  missing?: Missing[];
}
interface Missing {
  id: string; date: string; label: string; price: number; indicative: number | null;
  items: { id: string; label: string; price: number; quantity: number; indicative: number | null; real: number | null }[];
}

const PERIODS = [{ key: '7', label: '7 jours' }, { key: '30', label: '30 jours' }, { key: '365', label: '12 mois' }];
const eur = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;
const pct = (n: number) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;
const tone = (p: number | null) => (p == null ? '' : p < 15 ? 'bo-mg-bad' : p < 20 ? 'bo-mg-warn' : 'bo-mg-ok');

export default function AdminSalesPage() {
  const [period, setPeriod] = useState('30');
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (tick === 0) setData(null);
    fetch(`/api/admin/sales?period=${period}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setData)
      .catch(() => setError(true));
  }, [period, tick]);

  const label = PERIODS.find((p) => p.key === period)?.label.toLowerCase() ?? '';
  const k = data?.kpis;
  const rows = data?.byModel ?? [];
  const totalMargin = rows.reduce((s, r) => s + Math.max(0, r.margin), 0) || 1;
  const top = Math.max(1, ...rows.map((r) => r.margin));
  const weak = rows.filter((r) => r.pct != null && r.pct < 15);

  return (
    <div className="bo-page">
      <header className="bo-head bo-head-row">
        <div>
          <h1>Ventes et marge</h1>
          <p>Ce que la boutique gagne vraiment · {label}</p>
        </div>
        <div className="bo-head-tools">
          <div className="bo-seg" role="group" aria-label="Période">
            {PERIODS.map((p) => (
              <button key={p.key} type="button" aria-pressed={period === p.key} onClick={() => setPeriod(p.key)}>{p.label}</button>
            ))}
          </div>
          <a className="bo-btn" href="/api/admin/orders/export" title="Fichier des commandes payées, expédiées et livrées, pour Excel">
            <Download className="w-4 h-4" aria-hidden /> Export pour le comptable
          </a>
        </div>
      </header>

      {error && <div className="bo-card" role="alert">Impossible de charger les ventes. Recharge la page dans un instant.</div>}

      <section className="bo-grid bo-g4" aria-label="Chiffres clés">
        <div className="bo-card"><p className="bo-kpi-l">CA net</p><p className="bo-kpi-v">{k ? eur(k.net) : '—'}</p>
          <p className={`bo-kpi-d ${k?.netDelta != null && k.netDelta < 0 ? 'bo-down' : 'bo-up'}`}>{k?.netDelta != null ? `${k.netDelta > 0 ? '+' : ''}${Math.round(k.netDelta)} % vs avant` : ' '}</p></div>
        <div className="bo-card"><p className="bo-kpi-l">Marge brute</p><p className="bo-kpi-v">{k && k.pricedOrders ? eur(k.margin) : '—'}</p>
          <p className="bo-kpi-d bo-muted">{k?.marginPct != null ? `${pct(k.marginPct)} · sur ${k.pricedOrders} vente${(k.pricedOrders ?? 0) > 1 ? 's' : ''} avec prix d’achat` : 'avec les prix d’achat saisis'}</p></div>
        <div className="bo-card"><p className="bo-kpi-l">Ventes</p><p className="bo-kpi-v">{k ? k.orders : '—'}</p>
          <p className={`bo-kpi-d ${k && k.ordersDiff < 0 ? 'bo-down' : 'bo-up'}`}>{k ? (k.ordersDiff === 0 ? 'comme avant' : `${k.ordersDiff > 0 ? '+' : ''}${k.ordersDiff} vs avant`) : ' '}</p></div>
        <div className="bo-card"><p className="bo-kpi-l">Marge moyenne par vente</p><p className="bo-kpi-v">{k && k.pricedOrders ? eur(k.margin / k.pricedOrders) : '—'}</p>
          <p className="bo-kpi-d bo-muted">panier moyen {k ? eur(k.avgBasket) : '—'}</p></div>
      </section>

      {data?.purchasePriceReady === false && (
        <div className="bo-card" style={{ marginTop: 14, borderColor: '#F59E0B', background: '#FFFBEB', color: '#92400E' }}>
          La saisie du prix d’achat réel arrive dans quelques minutes (mise à jour de la base en cours). D’ici là, aucune marge n’est affichée pour ne pas te montrer de faux chiffres.
        </div>
      )}

      {data?.purchasePriceReady && (data.missing?.length ?? 0) > 0 && (
        <section className="bo-card bo-flush bo-todo-pp" style={{ marginTop: 14 }} id="a-completer" aria-labelledby="bo-missing">
          <div className="bo-card-h" style={{ padding: '16px 20px 4px' }}>
            <h2 id="bo-missing">Prix d’achat à saisir · {data.missing!.length} vente{data.missing!.length > 1 ? 's' : ''}</h2>
            <span className="bo-muted">pas comptées dans la marge tant que le prix manque</span>
          </div>
          <table className="bo-otable bo-stable">
            <thead><tr><th>Vente</th><th className="bo-hide-m">Date</th><th className="r">Prix de vente</th><th className="r">Prix d’achat réel</th></tr></thead>
            <tbody>
              {data.missing!.flatMap((o) => o.items.map((it, i) => (
                <tr key={it.id}>
                  <td><Link href={`/admin/orders/${o.id}`}><b>{it.label}</b></Link>{it.quantity > 1 ? ` ×${it.quantity}` : ''}</td>
                  <td className="bo-hide-m">{i === 0 ? new Date(o.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : ''}</td>
                  <td className="r">{eur(it.price)}</td>
                  <td className="r"><PurchasePriceInput compact orderId={o.id} itemId={it.id} value={it.real} indicative={it.indicative} onSaved={() => setTick((t) => t + 1)} /></td>
                </tr>
              )))}
            </tbody>
          </table>
          <p className="bo-muted" style={{ padding: '4px 20px 16px' }}>« ≈ » dans le champ : prix fournisseur actuel, juste pour t’aider. Tape ce que tu as vraiment payé, puis Entrée.</p>
        </section>
      )}

      <section className="bo-card bo-flush" style={{ marginTop: 14 }} aria-labelledby="bo-models">
        <div className="bo-card-h" style={{ padding: '16px 20px 4px' }}>
          <h2 id="bo-models">Ce qui rapporte vraiment</h2>
          <span className="bo-muted">trié par marge en euros, pas par nombre de ventes</span>
        </div>
        {data === null && !error ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }} aria-busy="true" aria-label="Chargement">
            <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : rows.length === 0 ? (
          <p className="bo-muted" style={{ padding: '8px 20px 20px' }}>{k && k.orders > 0 ? 'Aucune vente avec prix d’achat saisi sur la période.' : 'Aucune vente sur la période.'}</p>
        ) : (
          <table className="bo-otable bo-stable">
            <thead><tr><th>Modèle</th><th className="r">Ventes</th><th className="r bo-hide-m">CA</th><th className="r">Marge</th><th className="r">Marge %</th><th className="bo-hide-m" style={{ width: '26%' }}>Part de la marge totale</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label}>
                  <td><b>{r.label}</b></td>
                  <td className="r">{r.qty}</td>
                  <td className="r bo-hide-m">{eur(r.revenue)}</td>
                  <td className="r"><b>{eur(r.margin)}</b></td>
                  <td className="r"><span className={`bo-mg ${tone(r.pct)}`}><b>{r.pct != null ? pct(r.pct) : '—'}</b></span></td>
                  <td className="bo-hide-m">
                    <span className="bo-share"><i style={{ width: `${Math.max(0, (r.margin / top) * 100)}%` }} /></span>
                    <small className="bo-share-n">{Math.round((Math.max(0, r.margin) / totalMargin) * 100)} %</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {weak.length > 0 && (
          <div className="bo-weak">
            <span><b>{weak.map((w) => w.label).join(', ')}</b> : moins de 15 % de marge. À vérifier dans Catalogue › Prix.</span>
            <Link href="/admin/prix" className="bo-btn">Voir les prix</Link>
          </div>
        )}
      </section>
      <p className="bo-muted" style={{ marginTop: 10 }}>
        Marge brute = prix de vente − prix d’achat réel que tu as saisi. Une vente sans prix d’achat n’est pas comptée dans la marge.
        Remboursements déduits du CA, commandes de l’équipe exclues.
        {k && k.unknownOrders > 0 ? ` ${k.unknownOrders} vente${k.unknownOrders > 1 ? 's' : ''} à compléter sur la période.` : ''}
      </p>
    </div>
  );
}
