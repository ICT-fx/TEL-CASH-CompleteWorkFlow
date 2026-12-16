'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { PurchasePriceInput } from '@/components/admin/PurchasePriceInput';
import {
  ArrowLeft, FileText, Truck, PackageCheck, MapPin, CreditCard,
  ExternalLink, ChevronRight, ChevronDown, XCircle, ImagePlus, Trash2, ShieldCheck, Store,
} from 'lucide-react';
import { Avatar } from '@/components/admin/ui/Avatar';
import { StatusBadge } from '@/components/admin/ui/StatusBadge';
import { Badge } from '@/components/admin/ui/Badge';
import { useToast } from '@/components/admin/ui/Toast';
import { shortOrderHash } from '@/lib/orderNumber';
import { normalizeGradeLetter, gradeLabelFr } from '@/lib/products';
import { colorLabelFr } from '@/lib/colors';
import { PICKUP_STORE_NAME, PICKUP_STORE_ADDRESS_LINE1, PICKUP_STORE_ADDRESS_LINE2 } from '@/lib/shipping';
import { pickupAwareLabel } from '@/lib/orderStatus';
import { isGuestOrder, orderCustomerEmail, orderCustomerName, orderCustomerPhone } from '@/lib/orderCustomer';

const SHIPPING_LABELS: Record<string, string> = {
  mondial_relay: 'Mondial Relay',
  chronopost_domicile: 'Chronopost domicile',
  chronopost_relay: 'Chronopost point relais',
};

// Statuts qu'un admin peut assigner manuellement depuis le détail commande
// (en cliquant sur le badge de statut).
const MANUAL_STATUSES = [
  'pending', 'paid', 'supplier_ordered', 'shipped', 'delivered', 'cancelled', 'refunded',
];

// Status ordering for the timeline.
const STATUS_RANK: Record<string, number> = {
  pending: 0, paid: 1, supplier_ordered: 2, shipped: 3, delivered: 4, cancelled: -1,
};

interface ShippingAddress {
  firstName?: string; lastName?: string;
  address?: string; complement?: string;
  zipCode?: string; city?: string; country?: string; phone?: string;
}

interface Product {
  brand?: string | null; model?: string | null;
  images?: string[] | null; imei?: string | null;
  storage_capacity?: string | null; color?: string | null; grade?: string | null;
  category?: string | null; product_type?: string | null;
}

interface OrderItem {
  id: string;
  quantity: number;
  price_at_purchase: string;
  imei?: string | null;
  imei_shipped?: string | null;
  // Snapshots figés à l'achat — survivent à la suppression du produit.
  product_name?: string | null;
  product_sku?: string | null;
  product?: Product | null;
  // Prix d'achat réel saisi + prix fournisseur indicatif (accès « finances » seulement).
  real_cost?: number | null;
  indicative_cost?: number | null;
}

interface Order {
  id: string;
  user_id: string | null; // NULL = commande invité (sans compte)
  guest_email?: string | null;
  status: string;
  total_amount: string;
  discount_amount?: string | null;
  shipping_method: string | null;
  shipping_address: ShippingAddress | null;
  delivery_method: string | null;
  has_pickup_code?: boolean;
  pickup_code_verified_at?: string | null;
  pickup_code_verified_by_name?: string | null;
  tracking_number?: string | null;
  tracking_url?: string | null;
  shipping_photos?: string[] | null;
  shipping_confirmed_at?: string | null;
  created_at: string;
  updated_at?: string | null;
  order_number: number | null;
  profile?: { email?: string | null; full_name?: string | null; phone?: string | null } | null;
}

export default function AdminOrderDetailPage() {
  const params = useParams();
  const id = params?.id as string;
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast, toastElement } = useToast();

  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [showShipModal, setShowShipModal] = useState(false);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [boxtalConfigured, setBoxtalConfigured] = useState(true);
  const [boxtalError, setBoxtalError] = useState<string | null>(null);
  const [labelLoading, setLabelLoading] = useState(false);
  const [pickupCodeInput, setPickupCodeInput] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{ valid: boolean; message: string } | null>(null);
  const [margin, setMargin] = useState<{ amount: number | null; pct: number | null; status: 'ok' | 'missing' | 'unavailable'; missing: number; cost: number | null; indicativeCost: number | null } | null>(null);
  const [canSeeMoney, setCanSeeMoney] = useState(false);

  const load = async () => {
    const res = await fetch(`/api/admin/orders/${id}`);
    const data = await res.json();
    if (data.error || !data.order) { setNotFound(true); return; }
    setOrder(data.order);
    setItems(data.items || []);
    setBoxtalConfigured(data.boxtalConfigured !== false);
    setBoxtalError(data.boxtalError || null);
    setMargin(data.margin || null);
    setCanSeeMoney(Boolean(data.canSeeMoney));
  };

  // Génère (ou régénère) le bordereau Boxtal/Chronopost pour cette commande.
  const generateLabel = async (regenerate = false) => {
    setLabelLoading(true);
    try {
      const res = await fetch(`/api/admin/orders/${id}/shipping-label${regenerate ? '?regenerate=true' : ''}`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Erreur lors de la génération du bordereau.');
        return;
      }
      if (data.alreadyGenerated) {
        showToast('Bordereau déjà généré — ouvrez-le ou régénérez-le.');
      } else {
        const emailNote = data.email?.sent ? ' · email client envoyé' : '';
        const labelNote = data.label_available ? '' : ' (PDF indisponible côté transporteur)';
        showToast(data.tracking_pending
          ? `Bordereau généré${labelNote} — le client recevra son n° Chronopost par email dès la prise en charge du colis.`
          : `Bordereau généré — suivi ${data.tracking_number || '—'}${emailNote}${labelNote}`);
        // Ouvre le PDF si stocké.
        if (data.label_stored) window.open(`/api/admin/orders/${id}/shipping-label`, '_blank');
      }
      await load();
    } catch {
      showToast('Erreur réseau lors de la génération du bordereau.');
    } finally {
      setLabelLoading(false);
    }
  };

  // Actions email client (facture, code de retrait, suivi Chronopost).
  const [mailBusy, setMailBusy] = useState<string | null>(null);
  const postAction = async (key: string, path: string, okMsg: string, body?: unknown) => {
    setMailBusy(key);
    try {
      const res = await fetch(`/api/admin/orders/${id}/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      showToast(res.ok ? okMsg : (data.error || 'Échec de l\'envoi.'));
      if (res.ok) await load();
    } catch {
      showToast('Erreur réseau.');
    } finally {
      setMailBusy(null);
    }
  };
  const sendInvoice = () => postAction('invoice', 'send-invoice', 'Facture envoyée au client ✓');
  const resendPickupCode = () => postAction('pickup', 'resend-pickup-code', 'Code de retrait renvoyé au client ✓');
  const resendTracking = () => {
    const current = order?.tracking_number || '';
    const valid = /^[A-Z]{2}\d{9}[A-Z]{2}$/.test(current);
    let manual: string | undefined;
    if (!valid && !current.startsWith('BX:')) {
      const v = window.prompt('N° de colis Chronopost (écrit sur le bordereau, ex. XN200208964JB) :');
      if (!v) return;
      manual = v;
    }
    postAction('tracking', 'resend-tracking', 'Email de suivi Chronopost envoyé au client ✓', manual ? { tracking_number: manual } : undefined);
  };

  // Vérification du code de retrait — la comparaison est TOUJOURS côté
  // serveur (le code n'est jamais connu de l'admin, cf. l'API). On rafraîchit
  // la commande après un succès pour faire apparaître le bouton "retirée".
  const verifyPickupCode = async () => {
    if (!pickupCodeInput.trim()) return;
    setVerifyingCode(true);
    setVerifyResult(null);
    try {
      const res = await fetch(`/api/admin/orders/${id}/verify-pickup-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: pickupCodeInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVerifyResult({ valid: false, message: data.error || 'Erreur' });
        return;
      }
      setVerifyResult({ valid: Boolean(data.valid), message: data.message || (data.valid ? 'Code valide' : 'Code invalide') });
      if (data.valid) {
        setPickupCodeInput('');
        await load();
      }
    } catch {
      setVerifyResult({ valid: false, message: 'Erreur réseau' });
    } finally {
      setVerifyingCode(false);
    }
  };

  useEffect(() => {
    if (!id) return;
    load().catch(() => setNotFound(true)).finally(() => setLoading(false));
  }, [id]);

  // Ouvre directement la modale d'expédition quand on arrive depuis le tableau
  // kanban (glisser une carte vers "Prête/Expédiée") — on ne saute jamais la
  // capture IMEI/photos ni la case de confirmation retrait, juste le clic
  // intermédiaire sur le bouton. Le paramètre est retiré une fois consommé
  // pour ne pas rouvrir la modale sur un simple rechargement de page.
  useEffect(() => {
    if (!order || loading) return;
    if (searchParams.get('openShip') === '1' && (order.status === 'paid' || order.status === 'supplier_ordered')) {
      setShowShipModal(true);
      router.replace(`/admin/orders/${id}`);
    }
  }, [order, loading, searchParams, id, router]);

  // Status change — reuses the existing PUT route. tracking_url is never written.
  const updateStatus = async (newStatus: string) => {
    // « Prête / Expédiée » passe TOUJOURS par la modale : c'est elle qui
    // déclenche l'email du code de retrait (ou capture IMEI + photos).
    if (newStatus === 'shipped' && order && order.status !== 'shipped') {
      setShowShipModal(true);
      return;
    }
    setUpdating(true);
    try {
      const res = await fetch(`/api/admin/orders/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        showToast(data.error || 'Mise à jour impossible.');
      }
      await load();
    } finally {
      setUpdating(false);
    }
  };

  const totals = useMemo(() => {
    const subtotal = items.reduce(
      (s, i) => s + parseFloat(i.price_at_purchase || '0') * (i.quantity || 1), 0,
    );
    const total = order ? parseFloat(order.total_amount || '0') : 0;
    const discount = order ? parseFloat(order.discount_amount || '0') : 0;
    const shipping = total - subtotal + discount;
    return { subtotal, total, discount, shipping };
  }, [items, order]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (notFound || !order) {
    return (
      <div>
        <BackLink />
        <div className="admin-empty">Commande introuvable</div>
      </div>
    );
  }

  const rank = STATUS_RANK[order.status] ?? 0;
  const isCancelled = order.status === 'cancelled';
  const isPickup = order.delivery_method === 'pickup';
  const createdLabel = new Date(order.created_at).toLocaleString('fr-FR', {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

  return (
    <div>
      <BackLink />

      {/* Header */}
      <div className="admin-ui-card" style={{ padding: 22, marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '1.4rem', fontWeight: 500, color: '#0f172a' }}>
                Commande {order.order_number != null ? `n°${order.order_number}` : ''}
              </h1>
              {/* Statut cliquable → menu de changement manuel */}
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => setStatusMenuOpen(o => !o)}
                  disabled={updating}
                  title="Changer le statut manuellement"
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 4,
                    border: 'none', background: 'transparent', padding: 0,
                    cursor: updating ? 'wait' : 'pointer',
                  }}
                >
                  <StatusBadge status={order.status} label={pickupAwareLabel(order.status, isPickup)} />
                  <ChevronDown className="w-3.5 h-3.5" style={{ color: '#94a3b8' }} />
                </button>
                {statusMenuOpen && (
                  <>
                    <div
                      onClick={() => setStatusMenuOpen(false)}
                      style={{ position: 'fixed', inset: 0, zIndex: 40 }}
                    />
                    <div style={{
                      position: 'absolute', top: '100%', left: 0, marginTop: 6, zIndex: 50,
                      background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10,
                      boxShadow: '0 8px 24px rgba(15,23,42,0.12)', padding: 6, minWidth: 210,
                    }}>
                      <div style={{ fontSize: '0.7rem', color: '#94a3b8', padding: '4px 8px 6px', fontWeight: 500 }}>
                        Changer le statut
                      </div>
                      {MANUAL_STATUSES.map(s => {
                        const isCurrent = s === order.status;
                        return (
                          <button
                            key={s}
                            type="button"
                            disabled={updating || isCurrent}
                            onClick={() => { setStatusMenuOpen(false); updateStatus(s); }}
                            style={{
                              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                              width: '100%', textAlign: 'left', border: 'none',
                              background: isCurrent ? '#f1f5f9' : 'transparent',
                              borderRadius: 7, padding: '7px 8px',
                              cursor: isCurrent ? 'default' : 'pointer',
                            }}
                            onMouseEnter={(e) => { if (!isCurrent) e.currentTarget.style.background = '#f8fafc'; }}
                            onMouseLeave={(e) => { if (!isCurrent) e.currentTarget.style.background = 'transparent'; }}
                          >
                            <StatusBadge status={s} label={pickupAwareLabel(s, isPickup)} />
                            {isCurrent && <span style={{ fontSize: '0.68rem', color: '#94a3b8' }}>actuel</span>}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
              {isPickup && (
                <span style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  fontSize: '0.75rem', fontWeight: 600, color: '#0f766e',
                  background: '#ccfbf1', padding: '4px 10px', borderRadius: 999,
                }}>
                  <Store className="w-3.5 h-3.5" /> Retrait magasin
                </span>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
              <span style={{ fontFamily: 'monospace', fontSize: '0.78rem', color: '#a8b3c2' }}>
                #{shortOrderHash(order.id)}
              </span>
              <span style={{ fontSize: '0.82rem', color: '#64748b' }}>· {createdLabel}</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(order.status === 'paid' || order.status === 'supplier_ordered') && (
              <button className="admin-btn admin-btn-primary" disabled={updating}
                onClick={() => setShowShipModal(true)}
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {isPickup
                  ? (<><Store className="w-4 h-4" /> Marquer prête à retirer</>)
                  : (<><Truck className="w-4 h-4" /> Expédier (IMEI + photos)</>)}
              </button>
            )}
            {(order.status === 'paid' || order.status === 'supplier_ordered') && (
              <button className="admin-btn admin-btn-danger" disabled={updating}
                onClick={() => setShowRefundModal(true)}
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <XCircle className="w-4 h-4" /> Annuler + rembourser
              </button>
            )}
            {/* Retrait boutique : ce bouton n'apparaît qu'après vérification
                réussie du code — c'est le cœur du dispositif anti-fraude. */}
            {order.status === 'shipped' && (!isPickup || order.pickup_code_verified_at) && (
              <button className="admin-btn admin-btn-primary" disabled={updating}
                onClick={() => updateStatus('delivered')}
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <PackageCheck className="w-4 h-4" /> {isPickup ? 'Marquer comme retirée' : 'Marquer comme livrée'}
              </button>
            )}
            {/* Bordereau Boxtal / Chronopost express — jamais pour un retrait boutique
                (pas d'adresse à transmettre, rien à expédier). */}
            {!isPickup && (!boxtalConfigured ? (
              <button className="admin-btn admin-btn-ghost" disabled
                title={boxtalError || 'Renseignez BOXTAL_ACCESS_KEY et BOXTAL_SECRET_KEY'}
                style={{ display: 'flex', alignItems: 'center', gap: 6, opacity: 0.6, cursor: 'not-allowed' }}>
                <Truck className="w-4 h-4" /> Configurer Boxtal
              </button>
            ) : order.tracking_number ? (
              <>
                <a className="admin-btn admin-btn-ghost"
                  href={`/api/admin/orders/${id}/shipping-label`} target="_blank" rel="noopener noreferrer"
                  style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <FileText className="w-4 h-4" /> Voir le bordereau
                </a>
                <button className="admin-btn admin-btn-ghost" disabled={labelLoading}
                  onClick={() => generateLabel(true)}
                  style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Truck className="w-4 h-4" /> {labelLoading ? 'Régénération…' : 'Régénérer'}
                </button>
              </>
            ) : (
              <button className="admin-btn admin-btn-primary" disabled={labelLoading}
                onClick={() => generateLabel(false)}
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Truck className="w-4 h-4" /> {labelLoading ? 'Génération…' : 'Générer le bordereau'}
              </button>
            ))}
            {isPickup && order.status === 'shipped' && !order.pickup_code_verified_at && (
              <button className="admin-btn admin-btn-ghost" disabled={mailBusy !== null}
                onClick={resendPickupCode}
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Store className="w-4 h-4" /> {mailBusy === 'pickup' ? 'Envoi…' : 'Renvoyer le code de retrait'}
              </button>
            )}
            {!isPickup && (order.status === 'shipped' || order.status === 'delivered' || Boolean(order.tracking_number)) && (
              <button className="admin-btn admin-btn-ghost" disabled={mailBusy !== null}
                onClick={resendTracking}
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Truck className="w-4 h-4" /> {mailBusy === 'tracking' ? 'Envoi…' : 'Envoyer le suivi Chronopost'}
              </button>
            )}
            <button className="admin-btn admin-btn-ghost" disabled={mailBusy !== null}
              onClick={sendInvoice}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <FileText className="w-4 h-4" /> {mailBusy === 'invoice' ? 'Envoi…' : 'Envoyer la facture'}
            </button>
          </div>
        </div>

        {/* Timeline */}
        <div style={{ marginTop: 22 }}>
          {isCancelled ? (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              background: '#fee2e2', color: '#b91c1c', borderRadius: 10,
              padding: '12px 16px', fontSize: '0.88rem', fontWeight: 500,
            }}>
              <XCircle className="w-4 h-4" />
              Commande annulée
            </div>
          ) : (
            <Timeline rank={rank} createdAt={order.created_at} updatedAt={order.updated_at} status={order.status} isPickup={isPickup} />
          )}
        </div>
      </div>

      <NextStep
        status={order.status}
        isPickup={isPickup}
        codeVerified={Boolean(order.pickup_code_verified_at)}
        createdAt={order.created_at}
        onShip={() => setShowShipModal(true)}
        onDelivered={() => updateStatus('delivered')}
        busy={updating}
      />

      {canSeeMoney && margin?.status === 'missing' && ['paid', 'supplier_ordered', 'shipped', 'delivered'].includes(order.status) && (
        <a href="#prix-achat" className="bo-pp-nudge">
          <b>Prix d&apos;achat à saisir</b>
          <span>
            Note ce que tu as vraiment payé l&apos;appareil{order.status === 'delivered' ? '' : isPickup ? ' avant le retrait' : ' avant l’expédition'}.
            Tant qu&apos;il manque, cette vente n&apos;est pas comptée dans tes marges.
          </span>
        </a>
      )}

      {/* Two-column body */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 16 }} className="admin-order-grid">
        {/* LEFT: items + totals */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Section title={`Articles commandés (${items.length})`}>
            {items.length === 0 ? (
              <div style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Aucun article</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {items.map((item, idx) => {
                  const p = item.product;
                  const grade = normalizeGradeLetter(p?.grade);
                  const imei = item.imei || p?.imei;
                  return (
                    <div key={item.id} style={{
                      display: 'flex', gap: 14, padding: '14px 0',
                      borderTop: idx === 0 ? 'none' : '0.5px solid #f1f5f9',
                    }}>
                      <img
                        src={p?.images?.[0] || 'https://placehold.co/96x96/f8fafc/cbd5e1?text=📱'}
                        alt={p?.model || ''}
                        style={{ width: 56, height: 56, borderRadius: 8, objectFit: 'cover', border: '0.5px solid #e2e8f0', flexShrink: 0 }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 500, color: '#0f172a', fontSize: '0.9rem' }}>
                          {[p?.brand, p?.model].filter(Boolean).join(' ') || item.product_name || '—'}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 3 }}>
                          {[
                            p?.storage_capacity || null,
                            grade ? `Grade ${grade}` : null,
                            p?.color ? colorLabelFr(p.color) : null,
                          ].filter(Boolean).join(' · ') || '—'}
                        </div>
                        {imei && (
                          <div style={{ fontSize: '0.72rem', color: '#a8b3c2', marginTop: 3, fontFamily: 'monospace' }}>
                            IMEI : {imei}
                          </div>
                        )}
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontWeight: 500, color: '#0f172a', fontSize: '0.9rem' }}>
                          {parseFloat(item.price_at_purchase || '0').toFixed(2)} €
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: 2 }}>
                          Quantité : {item.quantity}
                        </div>
                        {canSeeMoney && margin?.status !== 'unavailable' && (
                          <div style={{ marginTop: 10 }}>
                            <div style={{ fontSize: '0.72rem', color: '#64748b', marginBottom: 4, fontWeight: 500 }}>Prix d&apos;achat réel{item.quantity > 1 ? ' (à l’unité)' : ''}</div>
                            <PurchasePriceInput
                              orderId={order.id}
                              itemId={item.id}
                              value={item.real_cost ?? null}
                              indicative={item.indicative_cost ?? null}
                              onSaved={() => load()}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Section>

          <Section title="Récapitulatif">
            <TotalRow label="Sous-total" value={`${totals.subtotal.toFixed(2)} €`} />
            {totals.discount > 0 && (
              <TotalRow label="Remise" value={`− ${totals.discount.toFixed(2)} €`} accent="#15803d" />
            )}
            <TotalRow
              label="Livraison"
              value={totals.shipping <= 0.01 ? 'Offerte' : `${totals.shipping.toFixed(2)} €`}
              accent={totals.shipping <= 0.01 ? '#15803d' : undefined}
            />
            <div style={{ borderTop: '0.5px solid #e2e8f0', marginTop: 6, paddingTop: 10 }}>
              <TotalRow label="Total" value={`${totals.total.toFixed(2)} €`} strong />
            </div>
            {/* Marge = prix de vente − prix d'achat RÉEL saisi (lib/admin/purchasePrice). */}
            {canSeeMoney && (
              <div className="bo-od-margin" id="prix-achat">
                <span>Marge</span>
                {margin && margin.amount != null ? (
                  <b className={margin.pct != null && margin.pct < 15 ? 'bad' : margin.pct != null && margin.pct < 20 ? 'warn' : 'ok'}>
                    {margin.amount.toFixed(2).replace('.', ',')} €{margin.pct != null ? ` · ${margin.pct.toLocaleString('fr-FR')} %` : ''}
                  </b>
                ) : margin?.status === 'unavailable'
                  ? <b className="none">bientôt disponible</b>
                  : <b className="none" style={{ color: '#b45309' }}>saisis le prix d&apos;achat</b>}
              </div>
            )}
          </Section>
        </div>

        {/* RIGHT: client + delivery + payment */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Section title="Client">
            <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
              <Avatar name={orderCustomerName(order)} email={orderCustomerEmail(order)} size={42} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 500, color: '#0f172a', fontSize: '0.88rem' }}>
                  {orderCustomerName(order) || (isGuestOrder(order) ? 'Client invité' : 'Client')}
                </div>
                <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                  {orderCustomerEmail(order) || '—'}
                </div>
              </div>
            </div>
            {orderCustomerPhone(order) && (
              <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 10 }}>{orderCustomerPhone(order)}</div>
            )}
            {isGuestOrder(order) ? (
              // Invité : pas de compte → pas de fiche client (/admin/clients/null).
              <div style={{ marginTop: 12, fontSize: '0.78rem', color: '#64748b' }}>
                Commande sans compte (invité)
              </div>
            ) : (
              <Link
                href={`/admin/clients/${order.user_id}`}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 3, marginTop: 12,
                  fontSize: '0.8rem', color: '#1d4ed8', textDecoration: 'none', fontWeight: 500,
                }}
              >
                Voir la fiche client <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </Section>

          <Section title="Livraison">
            {isPickup ? (
              <div style={{ display: 'flex', gap: 9 }}>
                <Store className="w-4 h-4" style={{ color: '#94a3b8', flexShrink: 0, marginTop: 2 }} />
                <div style={{ fontSize: '0.83rem', color: '#0f172a', lineHeight: 1.55 }}>
                  Retrait en boutique<br />
                  {PICKUP_STORE_NAME}<br />
                  {PICKUP_STORE_ADDRESS_LINE1}, {PICKUP_STORE_ADDRESS_LINE2}
                </div>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', gap: 9 }}>
                  <MapPin className="w-4 h-4" style={{ color: '#94a3b8', flexShrink: 0, marginTop: 2 }} />
                  <div style={{ fontSize: '0.83rem', color: '#0f172a', whiteSpace: 'pre-line', lineHeight: 1.55 }}>
                    {formatAddress(order.shipping_address)}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginTop: 12 }}>
                  <Truck className="w-4 h-4" style={{ color: '#94a3b8', flexShrink: 0 }} />
                  <span style={{ fontSize: '0.83rem', color: '#0f172a' }}>
                    {order.shipping_method
                      ? (SHIPPING_LABELS[order.shipping_method] || order.shipping_method.replace(/_/g, ' '))
                      : '—'}
                  </span>
                </div>
                {order.tracking_number && (
                  <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 8 }}>
                    {order.tracking_number.startsWith('BX:')
                      ? <>Suivi : <em>n° Chronopost en attente de prise en charge</em> <span style={{ fontFamily: 'monospace', opacity: 0.6 }}>(réf. Boxtal {order.tracking_number.slice(3)})</span></>
                      : <>Suivi : <span style={{ fontFamily: 'monospace' }}>{order.tracking_number}</span></>}
                  </div>
                )}
                {/* Defensive: tracking_url may not exist on every row. */}
                {order.tracking_url ? (
                  <a
                    href={order.tracking_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 10,
                      fontSize: '0.8rem', color: '#1d4ed8', textDecoration: 'none', fontWeight: 500,
                    }}
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Voir le suivi
                  </a>
                ) : null}
              </>
            )}
          </Section>

          <Section title="Paiement">
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <CreditCard className="w-4 h-4" style={{ color: '#94a3b8', flexShrink: 0 }} />
              <span style={{ fontSize: '0.83rem', color: '#0f172a' }}>Carte bancaire via Stripe</span>
            </div>
            <div style={{ marginTop: 10 }}>
              {['paid', 'supplier_ordered', 'shipped', 'delivered'].includes(order.status) ? (
                <Badge variant="success">Paiement confirmé</Badge>
              ) : order.status === 'cancelled' ? (
                <Badge variant="danger">Annulé</Badge>
              ) : (
                <Badge variant="warning">En attente de paiement</Badge>
              )}
            </div>
          </Section>
        </div>
      </div>

      {/* Vérification du code de retrait — cœur du dispositif anti-fraude
          comptoir. Le code lui-même n'est jamais affiché ici : seul le
          serveur sait s'il est correct (cf. verify-pickup-code/route.ts). */}
      {isPickup && !isCancelled && order.status !== 'delivered' && (
        <div style={{ marginTop: 16 }} id="verification-retrait">
          <Section title="Vérification du retrait">
            {order.pickup_code_verified_at ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#15803d', fontSize: '0.85rem', fontWeight: 500 }}>
                <ShieldCheck className="w-4 h-4" />
                Code vérifié le {new Date(order.pickup_code_verified_at).toLocaleString('fr-FR', {
                  day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
                })}{order.pickup_code_verified_by_name ? ` par ${order.pickup_code_verified_by_name}` : ''}
              </div>
            ) : (
              <>
                <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: 10 }}>
                  Demandez au client le code reçu par email et saisissez-le ici (ou scannez-le avec une douchette) —
                  jamais de validation à l'œil, c'est le serveur qui vérifie.
                </p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    value={pickupCodeInput}
                    onChange={(e) => { setPickupCodeInput(e.target.value); setVerifyResult(null); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') verifyPickupCode(); }}
                    placeholder="Ex: 7K4M-QW2X"
                    className="admin-form-input"
                    style={{ flex: 1, minWidth: 180, fontFamily: 'monospace', textTransform: 'uppercase' }}
                  />
                  <button
                    className="admin-btn admin-btn-primary"
                    disabled={verifyingCode || !pickupCodeInput.trim()}
                    onClick={verifyPickupCode}
                  >
                    {verifyingCode ? 'Vérification…' : 'Vérifier'}
                  </button>
                </div>
                {verifyResult && (
                  <div style={{
                    marginTop: 12, padding: 10, borderRadius: 8, fontSize: '0.85rem', fontWeight: 500,
                    background: verifyResult.valid ? '#dcfce7' : '#fee2e2',
                    color: verifyResult.valid ? '#15803d' : '#b91c1c',
                  }}>
                    {verifyResult.valid ? '✅ ' : '❌ '}{verifyResult.message}
                  </div>
                )}
              </>
            )}
          </Section>
        </div>
      )}

      {/* Shipping evidence section (visible once shipped) */}
      {order.shipping_photos && order.shipping_photos.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <Section title="Preuves d'expédition (dossier anti-fraude)">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, fontSize: '0.78rem', color: '#15803d' }}>
              <ShieldCheck className="w-4 h-4" />
              <span>IMEI verrouillés sur {items.filter(i => i.imei_shipped).length} article(s) · {order.shipping_photos.length} photo(s) horodatées</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 8 }}>
              {order.shipping_photos.map((url, i) => (
                <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                  <img src={url} alt={`Preuve ${i + 1}`}
                    style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 6, border: '0.5px solid #e2e8f0' }} />
                </a>
              ))}
            </div>
          </Section>
        </div>
      )}

      {showRefundModal && order && (
        <RefundModal
          total={parseFloat(order.total_amount || '0')}
          onClose={() => setShowRefundModal(false)}
          onConfirm={async ({ reason, amount }) => {
            const res = await fetch(`/api/admin/orders/${id}/refund`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ reason, amount }),
            });
            const data = await res.json();
            if (!res.ok) {
              showToast(data.error || 'Erreur lors du remboursement');
              return false;
            }
            setShowRefundModal(false);
            await load();
            showToast(
              data.emailSent
                ? 'Commande annulée et remboursée — client prévenu par email'
                : 'Commande annulée et remboursée (email client non envoyé)'
            );
            return true;
          }}
        />
      )}

      {showShipModal && (
        <ShipModal
          items={items}
          isPickup={isPickup}
          existingTracking={order.tracking_number || ''}
          existingTrackingUrl={order.tracking_url || ''}
          onClose={() => setShowShipModal(false)}
          onConfirm={async (payload) => {
            setUpdating(true);
            try {
              const res = await fetch(`/api/admin/orders/${id}/ship`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
              });
              const data = await res.json();
              if (!res.ok) {
                showToast(data.error || 'Erreur expédition');
                return;
              }
              setShowShipModal(false);
              await load();
              showToast(
                isPickup
                  ? (data.email?.sent ? 'Marquée prête à retirer — client prévenu par email' : 'Marquée prête à retirer (email client non envoyé)')
                  : 'Commande expédiée, preuves enregistrées'
              );
            } finally {
              setUpdating(false);
            }
          }}
        />
      )}

      {toastElement}
    </div>
  );
}

// =====================================================================
// SHIP MODAL — captures IMEI per item + shipping photos + tracking.
// =====================================================================
function ShipModal({
  items, isPickup, existingTracking, existingTrackingUrl, onClose, onConfirm,
}: {
  items: OrderItem[];
  isPickup?: boolean;
  existingTracking: string;
  existingTrackingUrl: string;
  onClose: () => void;
  onConfirm: (payload: {
    item_imeis: Record<string, string>;
    shipping_photos: string[];
    tracking_number?: string;
    tracking_url?: string;
  }) => Promise<void>;
}) {
  // Les ACCESSOIRES (verre, protection posée, câbles…) n'ont pas d'IMEI : seuls
  // les téléphones en exigent un. On ne capture donc l'IMEI que pour ces derniers.
  const imeiItems = items.filter((it) => (it.product?.category || '') !== 'accessoires');

  // Default each item's IMEI to the product's catalog IMEI (admin can correct).
  const [imeis, setImeis] = useState<Record<string, string>>(() =>
    imeiItems.reduce((acc, item) => {
      acc[item.id] = item.imei_shipped || item.product?.imei || '';
      return acc;
    }, {} as Record<string, string>)
  );
  const [photos, setPhotos] = useState<string[]>([]);
  const [trackingNumber, setTrackingNumber] = useState(existingTracking);
  const [trackingUrl, setTrackingUrl] = useState(existingTrackingUrl);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Retrait boutique : rien n'empêchait de confirmer d'un clic réflexe, sans
  // avoir vraiment préparé l'article — cette case force une vérification
  // explicite avant l'envoi (irréversible) de l'email + code au client.
  const [pickupPrepared, setPickupPrepared] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      const uploads = await Promise.all(
        Array.from(files).map(async (file) => {
          const fd = new FormData();
          fd.append('file', file);
          fd.append('folder', 'shipping');
          const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Upload échoué');
          return data.url as string;
        })
      );
      setPhotos((prev) => [...prev, ...uploads]);
    } catch (e: any) {
      setError(e.message || 'Upload échoué');
    } finally {
      setUploading(false);
    }
  };

  // Retrait boutique : remise en main propre, pièce d'identité vérifiée sur
  // place — IMEI et photos restent saisissables mais ne bloquent plus l'envoi.
  const canSubmit = isPickup
    ? pickupPrepared && !submitting
    : imeiItems.every((it) => /^\d{14,17}$/.test((imeis[it.id] || '').trim())) &&
      photos.length > 0 &&
      !submitting;

  const submit = async () => {
    setSubmitting(true);
    try {
      await onConfirm({
        item_imeis: imeis,
        shipping_photos: photos,
        tracking_number: trackingNumber.trim() || undefined,
        tracking_url: trackingUrl.trim() || undefined,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', zIndex: 1000,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: 'white', borderRadius: 16, maxWidth: 640, width: '100%',
        maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
      }}>
        <div style={{ padding: 22, borderBottom: '0.5px solid #e2e8f0' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 600, color: '#0f172a' }}>
            {isPickup ? 'Confirmer le retrait' : "Confirmer l'expédition"}
          </h2>
          <p style={{ fontSize: '0.82rem', color: '#64748b', marginTop: 4 }}>
            {isPickup
              ? "Retrait en boutique — l'IMEI et les photos sont optionnels ici (remise en main propre, pièce d'identité vérifiée sur place)."
              : "Saisis l'IMEI exact envoyé et ajoute des photos (téléphone allumé avec IMEI affiché, emballage scellé). Ces preuves sont indispensables en cas de chargeback."}
          </p>
        </div>

        <div style={{ padding: 22 }}>
          <div style={{ fontSize: '0.85rem', fontWeight: 500, color: '#0f172a', marginBottom: 10 }}>
            IMEI verrouillé par article
          </div>
          {imeiItems.map((item) => (
            <div key={item.id} style={{ marginBottom: 10 }}>
              <label style={{ fontSize: '0.78rem', color: '#64748b', display: 'block', marginBottom: 4 }}>
                {[item.product?.brand, item.product?.model].filter(Boolean).join(' ') || item.product_name || '—'}
                {item.product?.imei && (
                  <span style={{ marginLeft: 6, fontFamily: 'monospace', fontSize: '0.72rem', color: '#a8b3c2' }}>
                    (catalogue : {item.product.imei})
                  </span>
                )}
              </label>
              <input
                value={imeis[item.id] || ''}
                onChange={(e) => setImeis({ ...imeis, [item.id]: e.target.value })}
                placeholder="14 à 17 chiffres"
                className="admin-form-input"
                style={{ fontFamily: 'monospace', width: '100%' }}
              />
            </div>
          ))}

          <div style={{ marginTop: 18, fontSize: '0.85rem', fontWeight: 500, color: '#0f172a', marginBottom: 10 }}>
            {isPickup ? 'Photos (optionnel)' : "Photos d'expédition (au moins 1) *"}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 8, marginBottom: 10 }}>
            {photos.map((url, i) => (
              <div key={i} style={{ position: 'relative' }}>
                <img src={url} alt="" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 8, border: '0.5px solid #e2e8f0' }} />
                <button
                  type="button"
                  onClick={() => setPhotos(photos.filter((_, idx) => idx !== i))}
                  style={{
                    position: 'absolute', top: 4, right: 4, background: 'rgba(0,0,0,0.6)',
                    color: 'white', border: 'none', borderRadius: 6, padding: 4, cursor: 'pointer',
                  }}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
            <label style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              gap: 4, aspectRatio: '1', border: '1px dashed #cbd5e1', borderRadius: 8,
              color: '#64748b', fontSize: '0.72rem', cursor: 'pointer', background: '#f8fafc',
            }}>
              <ImagePlus className="w-5 h-5" />
              <span>{uploading ? 'Upload…' : 'Ajouter'}</span>
              <input
                type="file" accept="image/*" multiple
                onChange={(e) => { handleFiles(e.target.files); e.target.value = ''; }}
                style={{ display: 'none' }}
              />
            </label>
          </div>

          {isPickup && (
            <label style={{
              display: 'flex', alignItems: 'flex-start', gap: 10, marginTop: 18,
              padding: 12, borderRadius: 10, background: '#fffbeb', border: '0.5px solid #fde68a',
              cursor: 'pointer',
            }}>
              <input
                type="checkbox"
                checked={pickupPrepared}
                onChange={(e) => setPickupPrepared(e.target.checked)}
                style={{ marginTop: 2, flexShrink: 0 }}
              />
              <span style={{ fontSize: '0.82rem', color: '#78350f' }}>
                Je confirme avoir vérifié et préparé physiquement cet article — prêt pour le
                retrait en boutique. Le client reçoit le code de retrait dès la confirmation.
              </span>
            </label>
          )}

          <div style={{ marginTop: 18 }}>
            <label style={{ fontSize: '0.78rem', color: '#64748b', display: 'block', marginBottom: 4 }}>
              Numéro de suivi (optionnel)
            </label>
            <input
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              className="admin-form-input"
              style={{ width: '100%', marginBottom: 10 }}
            />
            <label style={{ fontSize: '0.78rem', color: '#64748b', display: 'block', marginBottom: 4 }}>
              URL de suivi (optionnel)
            </label>
            <input
              value={trackingUrl}
              onChange={(e) => setTrackingUrl(e.target.value)}
              className="admin-form-input"
              style={{ width: '100%' }}
            />
          </div>

          {error && (
            <div style={{ marginTop: 12, padding: 10, background: '#fee2e2', color: '#b91c1c', borderRadius: 8, fontSize: '0.82rem' }}>
              {error}
            </div>
          )}
        </div>

        <div style={{
          padding: 16, borderTop: '0.5px solid #e2e8f0',
          display: 'flex', gap: 8, justifyContent: 'flex-end',
        }}>
          <button onClick={onClose} className="admin-btn admin-btn-ghost">Annuler</button>
          <button
            onClick={submit}
            disabled={!canSubmit}
            className="admin-btn admin-btn-primary"
            style={{ opacity: canSubmit ? 1 : 0.5 }}
          >
            {isPickup
              ? <Store className="w-4 h-4" style={{ display: 'inline', marginRight: 6 }} />
              : <Truck className="w-4 h-4" style={{ display: 'inline', marginRight: 6 }} />}
            {submitting ? 'Enregistrement…' : (isPickup ? 'Confirmer le retrait' : "Confirmer l'expédition")}
          </button>
        </div>
      </div>
    </div>
  );
}

// =====================================================================
// REFUND MODAL — message au client + montant, déclenche annulation + remboursement.
// =====================================================================
function RefundModal({
  total, onClose, onConfirm,
}: {
  total: number;
  onClose: () => void;
  onConfirm: (payload: { reason: string; amount: number }) => Promise<boolean>;
}) {
  const [reason, setReason] = useState('');
  const [amount, setAmount] = useState(total.toFixed(2));
  const [submitting, setSubmitting] = useState(false);

  const amountNum = parseFloat(amount.replace(',', '.'));
  const amountValid = Number.isFinite(amountNum) && amountNum > 0 && amountNum <= total + 0.001;
  const canSubmit = reason.trim().length > 0 && amountValid && !submitting;
  const totalFr = total.toFixed(2).replace('.', ',');

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    const ok = await onConfirm({ reason: reason.trim(), amount: amountNum });
    if (!ok) setSubmitting(false); // échec → garder la modale ouverte
  };

  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', zIndex: 1000,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: 'white', borderRadius: 16, maxWidth: 520, width: '100%',
        maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
      }}>
        <div style={{ padding: 22, borderBottom: '0.5px solid #e2e8f0' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 600, color: '#0f172a' }}>Annuler &amp; rembourser la commande</h2>
          <p style={{ fontSize: '0.82rem', color: '#64748b', marginTop: 4 }}>
            Le client est remboursé immédiatement via Stripe et reçoit un email avec votre message. Action irréversible.
          </p>
        </div>

        <div style={{ padding: 22 }}>
          <label style={{ fontSize: '0.85rem', fontWeight: 500, color: '#0f172a', display: 'block', marginBottom: 6 }}>
            Message au client (raison) *
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={4}
            placeholder="Bonjour, nous sommes désolés mais le produit commandé n'est finalement plus disponible…"
            className="admin-form-input"
            style={{ width: '100%', resize: 'vertical' }}
          />

          <label style={{ fontSize: '0.85rem', fontWeight: 500, color: '#0f172a', display: 'block', margin: '16px 0 6px' }}>
            Montant à rembourser (€) *
          </label>
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            className="admin-form-input"
            style={{ width: '100%' }}
          />
          <p style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: 4 }}>
            Total payé (frais de port inclus) : {totalFr} €. Vous pouvez rembourser moins.
          </p>
          {amount.trim() !== '' && !amountValid && (
            <p style={{ fontSize: '0.78rem', color: '#dc2626', marginTop: 6 }}>
              Le montant doit être compris entre 0,01 € et {totalFr} €.
            </p>
          )}
        </div>

        <div style={{ padding: 22, borderTop: '0.5px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="admin-btn admin-btn-ghost" onClick={onClose} disabled={submitting}>
            Annuler
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className="admin-btn"
            style={{
              background: canSubmit ? '#dc2626' : '#fca5a5',
              color: '#fff', cursor: canSubmit ? 'pointer' : 'not-allowed',
            }}
          >
            {submitting
              ? 'Remboursement…'
              : `Confirmer le remboursement de ${amountValid ? amountNum.toFixed(2).replace('.', ',') : '—'} €`}
          </button>
        </div>
      </div>
    </div>
  );
}

function Timeline({
  rank, createdAt, updatedAt, status, isPickup,
}: { rank: number; createdAt: string; updatedAt?: string | null; status: string; isPickup?: boolean }) {
  const steps = [
    { key: 'paid', label: 'Payée', rank: 1 },
    { key: 'supplier_ordered', label: 'Cmd. fournisseur', rank: 2 },
    { key: 'shipped', label: isPickup ? 'Prête à retirer' : 'Expédiée', rank: 3 },
    { key: 'delivered', label: isPickup ? 'Retirée' : 'Livrée', rank: 4 },
  ];
  const fmt = (d?: string | null) =>
    d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : null;

  return (
    <div style={{ display: 'flex', alignItems: 'flex-start' }}>
      {steps.map((step, i) => {
        const reached = rank >= step.rank;
        const isCurrent = status === step.key;
        // We only have two reliable timestamps: order creation and last update.
        const date = step.key === 'paid' ? fmt(createdAt) : isCurrent ? fmt(updatedAt) : null;
        return (
          <div key={step.key} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}>
            {/* Connector line to next step */}
            {i < steps.length - 1 && (
              <div style={{
                position: 'absolute', top: 13, left: '50%', width: '100%', height: 2,
                background: rank > step.rank ? '#16a34a' : '#e2e8f0',
              }} />
            )}
            <div style={{
              width: 28, height: 28, borderRadius: '50%', zIndex: 1,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: reached ? '#16a34a' : '#f1f5f9',
              color: reached ? '#fff' : '#94a3b8',
              fontSize: '0.78rem', fontWeight: 500,
              border: reached ? 'none' : '0.5px solid #e2e8f0',
            }}>
              {reached ? '✓' : i + 1}
            </div>
            <div style={{
              fontSize: '0.8rem', marginTop: 7,
              fontWeight: isCurrent ? 500 : 400,
              color: reached ? '#0f172a' : '#94a3b8',
            }}>
              {step.label}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#a8b3c2', marginTop: 2, minHeight: 14 }}>
              {date || ''}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// « Prochaine étape » : dit en une phrase ce qu'il reste à faire et propose le
// bouton qui le fait. N'ajoute aucune action : réutilise celles de la page.
const WARRANTY_MONTHS = 24;
function NextStep({ status, isPickup, codeVerified, createdAt, onShip, onDelivered, busy }: {
  status: string; isPickup: boolean; codeVerified: boolean; createdAt: string;
  onShip: () => void; onDelivered: () => void; busy: boolean;
}) {
  let title = '', text = '';
  let action: React.ReactNode = null;
  if (status === 'paid') {
    title = 'Commander le téléphone';
    text = 'Payée. Passe la commande chez le fournisseur avec le bouton « Commander chez le fournisseur » de la liste. Si le téléphone est déjà en boutique, prépare-le directement.';
    action = (
      <>
        <Link href="/admin/orders?status=paid" className="admin-btn admin-btn-primary bo-ns-btn">Aller à « À commander »</Link>
        <button type="button" className="admin-btn admin-btn-ghost bo-ns-btn" onClick={onShip} disabled={busy}>Déjà en boutique : {isPickup ? 'préparer' : 'expédier'}</button>
      </>
    );
  } else if (status === 'supplier_ordered') {
    title = isPickup ? 'À réception : préparer pour le retrait' : 'À réception : expédier';
    text = isPickup
      ? 'Commandé chez le fournisseur. Quand le téléphone arrive : vérifie-le, note l’IMEI, puis marque la commande prête. Le client reçoit son code de retrait par e-mail.'
      : 'Commandé chez le fournisseur. Quand le téléphone arrive : vérifie-le, note l’IMEI, prends les photos, puis expédie. Le client reçoit le suivi par e-mail.';
    action = <button type="button" className="admin-btn admin-btn-primary bo-ns-btn" onClick={onShip} disabled={busy}>{isPickup ? 'Marquer prête à retirer' : 'Expédier (IMEI + photos)'}</button>;
  } else if (status === 'shipped' && isPickup && !codeVerified) {
    title = 'Le client vient chercher son téléphone';
    text = 'Demande-lui le code reçu par e-mail et vérifie-le. Ne remets jamais le téléphone sans code vérifié.';
    action = <a href="#verification-retrait" className="admin-btn admin-btn-primary bo-ns-btn">Vérifier le code</a>;
  } else if (status === 'shipped') {
    title = isPickup ? 'Code vérifié : remettre le téléphone' : 'Colis en route';
    text = isPickup ? 'Le code est bon. Remets le téléphone puis marque la commande comme retirée.' : 'Quand le client l’a reçu, marque la commande comme livrée.';
    action = <button type="button" className="admin-btn admin-btn-primary bo-ns-btn" onClick={onDelivered} disabled={busy}>{isPickup ? 'Marquer comme retirée' : 'Marquer comme livrée'}</button>;
  } else if (status === 'delivered') {
    // Même règle que la fiche client : 24 mois à partir de l'achat.
    const end = new Date(createdAt);
    end.setMonth(end.getMonth() + WARRANTY_MONTHS);
    title = 'Terminée';
    text = `Rien à faire. Garantie jusqu’au ${end.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })} (24 mois à partir de l’achat).`;
  } else {
    return null;
  }
  return (
    <section className={`bo-ns ${status === 'delivered' ? 'bo-ns-done' : ''}`} aria-label="Prochaine étape">
      <div>
        <p className="bo-ns-k">{status === 'delivered' ? 'Commande' : 'Prochaine étape'}</p>
        <h2>{title}</h2>
        <p className="bo-ns-t">{text}</p>
      </div>
      {action && <div className="bo-ns-a">{action}</div>}
    </section>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="admin-ui-card" style={{ padding: 18 }}>
      <div style={{ fontSize: '0.82rem', fontWeight: 500, color: '#64748b', marginBottom: 12 }}>
        {title}
      </div>
      {children}
    </div>
  );
}

function TotalRow({ label, value, strong, accent }: { label: string; value: string; strong?: boolean; accent?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0' }}>
      <span style={{ fontSize: strong ? '0.95rem' : '0.85rem', color: strong ? '#0f172a' : '#64748b', fontWeight: strong ? 500 : 400 }}>
        {label}
      </span>
      <span style={{ fontSize: strong ? '1.05rem' : '0.88rem', fontWeight: 500, color: accent || '#0f172a' }}>
        {value}
      </span>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/admin/orders"
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        fontSize: '0.85rem', color: '#64748b', marginBottom: 18, textDecoration: 'none',
      }}
    >
      <ArrowLeft className="w-4 h-4" />
      Retour aux commandes
    </Link>
  );
}

function formatAddress(a: ShippingAddress | null): string {
  if (!a) return '—';
  const name = [a.firstName, a.lastName].filter(Boolean).join(' ');
  const line1 = [a.address, a.complement].filter(Boolean).join(', ');
  const line2 = [a.zipCode, a.city].filter(Boolean).join(' ');
  const line3 = a.country && a.country !== 'FR' ? a.country : '';
  const out = [name, line1, line2, line3, a.phone].filter(Boolean).join('\n');
  return out || '—';
}
