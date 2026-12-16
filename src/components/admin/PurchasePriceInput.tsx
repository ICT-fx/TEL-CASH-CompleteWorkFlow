'use client';

import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';

// Champ « prix d'achat réel » d'un article vendu. Enregistre tout seul quand
// on quitte le champ ou qu'on appuie sur Entrée (PUT /api/admin/orders/[id]/purchase-price).
// Le prix fournisseur actuel est affiché en indication, jamais utilisé dans la marge.

interface Props {
  orderId: string;
  itemId: string;
  value: number | null;
  indicative?: number | null;
  compact?: boolean;
  onSaved?: (value: number | null) => void;
}

const fmt = (n: number | null | undefined) =>
  n == null ? '' : (Math.round(n * 100) / 100).toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2, useGrouping: false });

export function PurchasePriceInput({ orderId, itemId, value, indicative, compact, onSaved }: Props) {
  const [text, setText] = useState(fmt(value));
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { setText(fmt(value)); }, [value]);

  const save = async () => {
    const clean = text.trim();
    if (clean === fmt(value)) return;
    setState('saving'); setError(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/purchase-price`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: [{ id: itemId, price: clean === '' ? null : clean }] }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Enregistrement impossible');
      const saved = data.saved?.[0]?.price ?? null;
      setText(fmt(saved));
      setState('saved');
      onSaved?.(saved);
      setTimeout(() => setState((s) => (s === 'saved' ? 'idle' : s)), 1800);
    } catch (e) {
      setState('error');
      setError(e instanceof Error ? e.message : 'Erreur');
    }
  };

  const empty = text.trim() === '';
  return (
    <span className={`ppi ${compact ? 'ppi-c' : ''}`} onClick={(e) => e.stopPropagation()}>
      <span className={`ppi-box ${empty ? 'ppi-empty' : ''} ${state === 'error' ? 'ppi-err' : ''}`}>
        <input
          inputMode="decimal"
          aria-label="Prix d'achat réel"
          placeholder={indicative != null ? `≈ ${Math.round(indicative)}` : 'à saisir'}
          value={text}
          onChange={(e) => { setText(e.target.value); if (state !== 'saving') setState('idle'); }}
          onBlur={save}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
          disabled={state === 'saving'}
        />
        <span className="ppi-eur">€</span>
        {state === 'saved' && <Check className="ppi-ok" aria-label="Enregistré" />}
      </span>
      {!compact && indicative != null && (
        <small className="ppi-hint">Prix fournisseur indicatif : {Math.round(indicative)} €</small>
      )}
      {error && <small className="ppi-msg">{error}</small>}
      <style jsx>{`
        .ppi { display: inline-flex; flex-direction: column; gap: 3px; align-items: flex-end; }
        .ppi-box {
          display: inline-flex; align-items: center; gap: 4px; position: relative;
          border: 1px solid #dbe2ea; background: #fff; border-radius: 9px; padding: 0 9px;
          transition: border-color .15s ease, box-shadow .15s ease;
        }
        .ppi-box:focus-within { border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37,99,235,.14); }
        .ppi-empty { border-style: dashed; border-color: #f59e0b; background: #fffbeb; }
        .ppi-err { border-color: #dc2626; }
        input {
          width: 72px; border: 0; outline: 0; background: transparent; text-align: right;
          font-family: inherit; font-weight: 600; font-size: 0.88rem; line-height: 1; color: #0f172a; padding: 8px 0; font-variant-numeric: tabular-nums;
        }
        .ppi-c input { width: 60px; padding: 6px 0; font-size: 0.84rem; }
        input::placeholder { color: #b45309; font-weight: 500; }
        .ppi-eur { font-size: 0.8rem; color: #94a3b8; }
        :global(.ppi-ok) { width: 14px; height: 14px; color: #15803d; position: absolute; right: -18px; }
        .ppi-hint { font-size: 0.72rem; color: #94a3b8; }
        .ppi-msg { font-size: 0.72rem; color: #dc2626; max-width: 200px; text-align: right; }
      `}</style>
    </span>
  );
}
