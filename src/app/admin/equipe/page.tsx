'use client';

import { useEffect, useState } from 'react';
import { UserPlus, ShieldCheck, User, Copy, Check, Trash2, Pencil, X } from 'lucide-react';
import { PERMISSIONS, PRESETS, type Permission } from '@/lib/admin/permissions';

// Équipe et accès (réservé aux administrateurs) : Édouard choisit qui a un
// compte sur le back-office et, pour chaque employé, les rubriques qu'il voit.
// Données : /api/admin/team.

type Kind = 'admin' | 'staff';
interface Member { id: string; email: string | null; full_name: string | null; kind: Kind; permissions: Permission[]; since: string }

const LABEL = Object.fromEntries(PERMISSIONS.map((p) => [p.key, p.label])) as Record<Permission, string>;

function AccessEditor({ kind, perms, onKind, onPerms }: {
  kind: Kind; perms: Permission[]; onKind: (k: Kind) => void; onPerms: (p: Permission[]) => void;
}) {
  const toggle = (p: Permission) => onPerms(perms.includes(p) ? perms.filter((x) => x !== p) : [...perms, p]);
  return (
    <div className="eq-editor">
      <div className="eq-kinds" role="radiogroup" aria-label="Type de compte">
        <button type="button" role="radio" aria-checked={kind === 'staff'} className={kind === 'staff' ? 'on' : ''} onClick={() => onKind('staff')}>
          <User className="w-4 h-4" aria-hidden />
          <span><b>Employé</b><small>Voit seulement les rubriques cochées</small></span>
        </button>
        <button type="button" role="radio" aria-checked={kind === 'admin'} className={kind === 'admin' ? 'on' : ''} onClick={() => onKind('admin')}>
          <ShieldCheck className="w-4 h-4" aria-hidden />
          <span><b>Administrateur</b><small>Accès à tout, peut gérer l’équipe</small></span>
        </button>
      </div>
      {kind === 'staff' && (
        <>
          <div className="eq-presets">
            <span>Raccourcis :</span>
            {PRESETS.map((pr) => (
              <button key={pr.key} type="button" onClick={() => onPerms(pr.perms)}>{pr.label}</button>
            ))}
          </div>
          <div className="eq-perms">
            {PERMISSIONS.map((p) => (
              <label key={p.key} className={perms.includes(p.key) ? 'on' : ''}>
                <input type="checkbox" checked={perms.includes(p.key)} onChange={() => toggle(p.key)} />
                <span><b>{p.label}</b><small>{p.help}</small></span>
              </label>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default function TeamPage() {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [ready, setReady] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ full_name: '', email: '', password: '' });
  const [kind, setKind] = useState<Kind>('staff');
  const [perms, setPerms] = useState<Permission[]>(['pickup', 'orders']);
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<{ email: string; password: string | null; existing: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  const [editing, setEditing] = useState<string | null>(null);
  const [editKind, setEditKind] = useState<Kind>('staff');
  const [editPerms, setEditPerms] = useState<Permission[]>([]);

  const load = async () => {
    const r = await fetch('/api/admin/team', { cache: 'no-store' });
    const d = await r.json();
    if (!r.ok) { setError(d.error || 'Impossible de charger l’équipe.'); return; }
    setMembers(d.members); setMe(d.me); setReady(d.ready);
  };
  useEffect(() => { load(); }, []);

  const add = async () => {
    setSaving(true); setError(null);
    const r = await fetch('/api/admin/team', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, kind, permissions: perms }),
    });
    const d = await r.json();
    setSaving(false);
    if (!r.ok) { setError(d.error || 'Ajout impossible.'); return; }
    setCreated({ email: d.email, password: d.password, existing: d.existingAccount });
    setForm({ full_name: '', email: '', password: '' });
    setAdding(false);
    load();
  };

  const startEdit = (m: Member) => { setEditing(m.id); setEditKind(m.kind); setEditPerms(m.permissions); setError(null); };
  const saveEdit = async () => {
    if (!editing) return;
    setSaving(true); setError(null);
    const r = await fetch('/api/admin/team', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: editing, kind: editKind, permissions: editPerms }),
    });
    const d = await r.json();
    setSaving(false);
    if (!r.ok) { setError(d.error || 'Modification impossible.'); return; }
    setEditing(null);
    load();
  };

  const remove = async (m: Member) => {
    if (!window.confirm(`Retirer l’accès au back-office à ${m.full_name || m.email} ? Son compte client reste, il ne verra plus le back-office.`)) return;
    setError(null);
    const r = await fetch(`/api/admin/team?id=${encodeURIComponent(m.id)}`, { method: 'DELETE' });
    const d = await r.json();
    if (!r.ok) { setError(d.error || 'Retrait impossible.'); return; }
    load();
  };

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {}
  };

  const loginUrl = typeof window !== 'undefined' ? `${window.location.origin}/auth/login` : '/auth/login';

  return (
    <div className="bo-page eq">
      <header className="bo-head bo-head-row">
        <div>
          <h1>Équipe et accès</h1>
          <p>Qui peut ouvrir le back-office, et ce que chacun voit.</p>
        </div>
        {ready && !adding && (
          <button type="button" className="eq-primary" onClick={() => { setAdding(true); setCreated(null); setError(null); }}>
            <UserPlus className="w-4 h-4" aria-hidden /> Ajouter une personne
          </button>
        )}
      </header>

      {!ready && (
        <div className="bo-card eq-warn">
          La gestion des employés arrive dans quelques minutes (mise à jour de la base en cours). Les administrateurs actuels gardent leur accès complet.
        </div>
      )}
      {error && <div className="bo-card eq-err" role="alert">{error}</div>}

      {created && (
        <div className="bo-card eq-done">
          <div>
            <b>{created.email} a maintenant accès au back-office.</b>
            {created.password ? (
              <p>
                Donne-lui ces informations (le mot de passe ne sera plus affiché) :<br />
                Adresse : <code>{loginUrl}</code><br />
                E-mail : <code>{created.email}</code><br />
                Mot de passe provisoire : <code>{created.password}</code>
              </p>
            ) : (
              <p>Cette personne avait déjà un compte sur le site : elle se connecte avec son mot de passe habituel sur <code>{loginUrl}</code>.</p>
            )}
          </div>
          {created.password && (
            <button type="button" className="bo-btn" onClick={() => copy(`Connexion : ${loginUrl}\nE-mail : ${created.email}\nMot de passe : ${created.password}`)}>
              {copied ? <Check className="w-4 h-4" aria-hidden /> : <Copy className="w-4 h-4" aria-hidden />} {copied ? 'Copié' : 'Copier'}
            </button>
          )}
        </div>
      )}

      {adding && (
        <section className="bo-card eq-add" aria-labelledby="eq-add-t">
          <div className="bo-card-h">
            <h2 id="eq-add-t">Ajouter une personne</h2>
            <button type="button" className="eq-icon" onClick={() => setAdding(false)} aria-label="Fermer"><X className="w-4 h-4" /></button>
          </div>
          <div className="eq-fields">
            <label><span>Prénom et nom</span><input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="Ex. Lucas Martin" /></label>
            <label><span>E-mail</span><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="lucas@exemple.fr" /></label>
            <label><span>Mot de passe <small>(facultatif, sinon on en crée un)</small></span><input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="10 caractères minimum" /></label>
          </div>
          <AccessEditor kind={kind} perms={perms} onKind={setKind} onPerms={setPerms} />
          <div className="eq-actions">
            <button type="button" className="bo-btn" onClick={() => setAdding(false)}>Annuler</button>
            <button type="button" className="eq-primary" onClick={add} disabled={saving || !form.email}>{saving ? 'Création…' : 'Créer l’accès'}</button>
          </div>
        </section>
      )}

      <section className="eq-list" aria-label="Membres de l’équipe">
        {members === null ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }} aria-busy="true">
            <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : members.map((m) => (
          <article key={m.id} className="bo-card eq-member">
            <div className="eq-member-top">
              <div className="eq-avatar" aria-hidden>{(m.full_name || m.email || '?').charAt(0).toUpperCase()}</div>
              <div className="eq-who">
                <b>{m.full_name || m.email}{m.id === me ? ' (toi)' : ''}</b>
                <small>{m.email}</small>
              </div>
              <span className={`eq-badge ${m.kind}`}>{m.kind === 'admin' ? 'Administrateur' : 'Employé'}</span>
              {editing !== m.id && ready && (
                <div className="eq-tools">
                  <button type="button" className="eq-icon" onClick={() => startEdit(m)} aria-label="Modifier les accès"><Pencil className="w-4 h-4" /></button>
                  {m.id !== me && <button type="button" className="eq-icon danger" onClick={() => remove(m)} aria-label="Retirer l’accès"><Trash2 className="w-4 h-4" /></button>}
                </div>
              )}
            </div>
            {editing === m.id ? (
              <>
                <AccessEditor kind={editKind} perms={editPerms} onKind={setEditKind} onPerms={setEditPerms} />
                <div className="eq-actions">
                  <button type="button" className="bo-btn" onClick={() => setEditing(null)}>Annuler</button>
                  <button type="button" className="eq-primary" onClick={saveEdit} disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
                </div>
              </>
            ) : (
              <div className="eq-chips">
                {m.kind === 'admin'
                  ? <span className="eq-chip all">Tout le back-office + gestion de l’équipe</span>
                  : m.permissions.length
                    ? m.permissions.map((p) => <span key={p} className="eq-chip">{LABEL[p]}</span>)
                    : <span className="eq-chip none">Aucun accès</span>}
              </div>
            )}
          </article>
        ))}
      </section>

      <style jsx>{`
        .eq :global(.eq-primary) {
          display: inline-flex; align-items: center; gap: 7px; height: 38px; padding: 0 16px; border: 0; border-radius: 10px;
          background: linear-gradient(180deg, #4A7BFF, #1C46C9); color: #fff; font: 600 13.5px Inter, sans-serif; cursor: pointer;
          box-shadow: 0 6px 16px rgba(36, 87, 230, .28), inset 0 1px 0 rgba(255,255,255,.25);
        }
        .eq :global(.eq-primary:disabled) { opacity: .55; cursor: not-allowed; }
        .eq-warn { border-color: #F59E0B; background: #FFFBEB; color: #92400E; margin-bottom: 14px; }
        .eq-err { border-color: #FCA5A5; background: #FEF2F2; color: #B91C1C; margin-bottom: 14px; }
        .eq-done { display: flex; justify-content: space-between; gap: 14px; align-items: flex-start; border-color: #86EFAC; background: #F0FDF4; color: #14532D; margin-bottom: 14px; font: 400 13.5px/1.6 Inter, sans-serif; }
        .eq-done p { margin: 6px 0 0; }
        .eq-done code { background: #fff; border: 1px solid #BBF7D0; border-radius: 6px; padding: 1px 6px; font-size: 13px; }
        .eq-add { margin-bottom: 14px; }
        .eq-fields { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 14px; }
        .eq-fields label { display: flex; flex-direction: column; gap: 5px; font: 600 12.5px Inter, sans-serif; color: #334155; }
        .eq-fields small { font-weight: 400; color: #94A3B8; }
        .eq-fields input { height: 38px; border: 1px solid #DBE2EA; border-radius: 9px; padding: 0 11px; font: 400 14px Inter, sans-serif; color: #0F172A; outline: none; }
        .eq-fields input:focus { border-color: #2563EB; box-shadow: 0 0 0 3px rgba(37,99,235,.14); }
        .eq-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }
        .eq-list { display: grid; gap: 10px; }
        .eq-member-top { display: flex; align-items: center; gap: 12px; }
        .eq-avatar { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; background: #0A0F1E; color: #fff; font: 700 15px Inter, sans-serif; flex: none; }
        .eq-who { display: flex; flex-direction: column; min-width: 0; flex: 1; }
        .eq-who b { font: 600 14.5px Inter, sans-serif; color: #0F172A; }
        .eq-who small { font: 400 12.5px Inter, sans-serif; color: #64748B; overflow: hidden; text-overflow: ellipsis; }
        .eq-badge { font: 700 11.5px Inter, sans-serif; border-radius: 999px; padding: 3px 10px; white-space: nowrap; }
        .eq-badge.admin { background: #E8EEFF; color: #1C46C9; }
        .eq-badge.staff { background: #F1F5F9; color: #475569; }
        .eq-tools { display: flex; gap: 4px; }
        .eq :global(.eq-icon) { width: 32px; height: 32px; display: grid; place-items: center; border: 1px solid #E3E8F2; border-radius: 9px; background: #fff; color: #475569; cursor: pointer; }
        .eq :global(.eq-icon:hover) { border-color: #C7D2E5; color: #0F172A; }
        .eq :global(.eq-icon.danger:hover) { border-color: #FCA5A5; color: #C2263D; }
        .eq-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; padding-left: 50px; }
        .eq-chip { font: 500 12.5px Inter, sans-serif; background: #F1F5F9; color: #334155; border-radius: 999px; padding: 4px 10px; }
        .eq-chip.all { background: #E8EEFF; color: #1C46C9; }
        .eq-chip.none { background: #FEF2F2; color: #B91C1C; }
        .eq :global(.eq-editor) { margin-top: 14px; display: grid; gap: 12px; }
        .eq :global(.eq-kinds) { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .eq :global(.eq-kinds button) { display: flex; gap: 10px; align-items: flex-start; text-align: left; padding: 12px 14px; border: 1px solid #E3E8F2; border-radius: 12px; background: #fff; cursor: pointer; color: #475569; }
        .eq :global(.eq-kinds button.on) { border-color: #2563EB; background: #F5F8FF; color: #1C46C9; box-shadow: 0 0 0 3px rgba(37,99,235,.10); }
        .eq :global(.eq-kinds span), .eq :global(.eq-perms span) { display: flex; flex-direction: column; gap: 2px; }
        .eq :global(.eq-kinds b), .eq :global(.eq-perms b) { font: 600 13.5px Inter, sans-serif; color: #0F172A; }
        .eq :global(.eq-kinds small), .eq :global(.eq-perms small) { font: 400 12px/1.4 Inter, sans-serif; color: #64748B; }
        .eq :global(.eq-presets) { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font: 500 12.5px Inter, sans-serif; color: #64748B; }
        .eq :global(.eq-presets button) { border: 1px dashed #C7D2E5; background: #fff; border-radius: 999px; padding: 4px 11px; font: 600 12px Inter, sans-serif; color: #1C46C9; cursor: pointer; }
        .eq :global(.eq-perms) { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
        .eq :global(.eq-perms label) { display: flex; gap: 9px; align-items: flex-start; padding: 11px 12px; border: 1px solid #E3E8F2; border-radius: 11px; cursor: pointer; background: #fff; }
        .eq :global(.eq-perms label.on) { border-color: #93B4FF; background: #F5F8FF; }
        .eq :global(.eq-perms input) { margin-top: 3px; accent-color: #2457E6; width: 16px; height: 16px; flex: none; }
        @media (max-width: 900px) {
          .eq-fields, .eq :global(.eq-perms) { grid-template-columns: 1fr; }
          .eq :global(.eq-kinds) { grid-template-columns: 1fr; }
          .eq-chips { padding-left: 0; }
        }
      `}</style>
    </div>
  );
}
