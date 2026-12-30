'use client';

import { useEffect, useState } from 'react';
import { Mail, Clock, Check, RotateCcw, AlertTriangle, Send, CornerDownRight } from 'lucide-react';

// Boîte « Messages clients » : chaque message du formulaire /contact, gardé en
// base (migration 045) en plus de l'e-mail envoyé à la boutique. Rien ne se
// perd, même si l'e-mail tombe en spam ou n'a pas pu partir.

interface Msg {
  id: string;
  created_at: string;
  name: string;
  email: string;
  order_ref: string | null;
  message: string;
  email_sent: boolean;
  email_error: string | null;
  handled_at: string | null;
  replies?: Reply[];
}

interface Reply {
  id: string;
  created_at: string;
  body: string;
  author_name: string | null;
}

const fmtDate = (d: string) =>
  new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

type TabKey = 'todo' | 'done';

export default function AdminMessagesPage() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(true);
  const [setupMissing, setSetupMissing] = useState(false);
  const [tab, setTab] = useState<TabKey>('todo');
  const [busy, setBusy] = useState<string | null>(null);
  // Réponse en cours d'écriture : un seul message à la fois.
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = () =>
    fetch('/api/admin/messages')
      .then((r) => r.json())
      .then((d) => { setMsgs(d.messages || []); setSetupMissing(Boolean(d.setupMissing)); })
      .finally(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const toggle = async (m: Msg) => {
    setBusy(m.id);
    await fetch(`/api/admin/messages/${m.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handled: !m.handled_at }),
    }).catch(() => {});
    await load();
    setBusy(null);
  };

  const openReply = (m: Msg) => {
    if (replyTo !== m.id) setDraft('');
    setReplyTo(m.id);
    setReplyError(null);
    setNotice(null);
  };

  const sendReply = async (m: Msg) => {
    if (!draft.trim()) { setReplyError('Écrivez votre réponse avant de l’envoyer.'); return; }
    setSending(true);
    setReplyError(null);
    try {
      const r = await fetch(`/api/admin/messages/${m.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: draft }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setReplyError(d.error || 'Envoi impossible, réessayez.'); return; }
      setReplyTo(null);
      setDraft('');
      setNotice(`Réponse envoyée à ${m.name} (${m.email}). Le message est rangé dans « Traités ».`);
      await load();
    } catch {
      setReplyError('Connexion perdue, la réponse n’est pas partie. Réessayez.');
    } finally {
      setSending(false);
    }
  };

  const todo = msgs.filter((m) => !m.handled_at);
  const done = msgs.filter((m) => m.handled_at);
  const shown = tab === 'todo' ? todo : done;

  return (
    <div>
      <header className="bo-head">
        <h1>Messages clients</h1>
        <p>Tout ce que les clients écrivent depuis la page Contact du site · une copie arrive aussi par e-mail</p>
      </header>

      {setupMissing && (
        <div className="admin-ui-card" style={{ padding: 14, marginBottom: 14, background: '#FFFAEB', color: '#7A5A0B', fontSize: 14 }}>
          La boîte n’est pas encore activée (migration 045 à appliquer dans Supabase). En attendant, les messages arrivent uniquement par e-mail.
        </div>
      )}

      {notice && (
        <div role="status" className="admin-ui-card" style={{ padding: 14, marginBottom: 14, background: '#ECFDF3', color: '#166534', fontSize: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Check className="w-4 h-4" /> {notice}
        </div>
      )}

      <div className="bo-seg" role="group" aria-label="Messages" style={{ marginBottom: 14 }}>
        <button type="button" aria-pressed={tab === 'todo'} onClick={() => setTab('todo')}>
          À traiter <span className={`bo-seg-n ${todo.length > 0 ? 'hot' : ''}`}>{todo.length}</span>
        </button>
        <button type="button" aria-pressed={tab === 'done'} onClick={() => setTab('done')}>
          Traités <span className="bo-seg-n">{done.length}</span>
        </button>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : shown.length === 0 ? (
        <div className="admin-empty">{tab === 'todo' ? 'Aucun message en attente' : 'Aucun message traité'}</div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {shown.map((m) => {
            const replies = m.replies || [];
            const composing = replyTo === m.id;
            return (
              <article key={m.id} className="admin-ui-card" style={{ padding: '16px 18px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <Mail className="w-4 h-4" style={{ color: '#94a3b8' }} />
                  <strong style={{ color: '#0f172a' }}>{m.name}</strong>
                  <span style={{ fontSize: '0.82rem', color: '#64748b' }}>{m.email}</span>
                  {m.order_ref && (
                    <span style={{ fontFamily: 'monospace', fontSize: '0.78rem', padding: '2px 8px', borderRadius: 999, background: '#f1f5f9', color: '#475569' }}>
                      {m.order_ref}
                    </span>
                  )}
                  {!m.email_sent && (
                    <span title={m.email_error || ''} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.72rem', padding: '2px 8px', borderRadius: 999, background: '#fee2e2', color: '#b91c1c' }}>
                      <AlertTriangle className="w-3 h-3" /> e-mail non parti, visible seulement ici
                    </span>
                  )}
                  <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', color: '#94a3b8' }}>
                    <Clock className="w-3 h-3" />
                    {fmtDate(m.created_at)}
                  </span>
                </div>
                <p style={{ margin: '10px 0 0', whiteSpace: 'pre-wrap', fontSize: '0.95rem', lineHeight: 1.55, color: '#1e293b' }}>{m.message}</p>
                {replies.map((r) => (
                  <div key={r.id} style={{ marginTop: 12, marginLeft: 18, padding: '10px 14px', borderLeft: '3px solid #2F6BFF', background: '#F7F9FF', borderRadius: '0 10px 10px 0' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: '#64748b' }}>
                      <CornerDownRight className="w-3 h-3" />
                      <strong style={{ color: '#1e3a8a' }}>Réponse{r.author_name ? ` de ${r.author_name}` : ''}</strong>
                      <span>· envoyée par e-mail le {fmtDate(r.created_at)}</span>
                    </div>
                    <p style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap', fontSize: '0.92rem', lineHeight: 1.5, color: '#1e293b' }}>{r.body}</p>
                  </div>
                ))}
                {composing && (
                  <div style={{ marginTop: 12 }}>
                    <label htmlFor={`reply-${m.id}`} style={{ display: 'block', fontSize: '0.8rem', color: '#475569', marginBottom: 6 }}>
                      Votre réponse à {m.name} — elle part par e-mail à {m.email}
                    </label>
                    <textarea
                      id={`reply-${m.id}`}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      rows={6}
                      autoFocus
                      disabled={sending}
                      placeholder="Bonjour, merci pour votre message…"
                      style={{ width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 10, fontSize: '0.95rem', lineHeight: 1.5, fontFamily: 'inherit', resize: 'vertical' }}
                    />
                    {replyError && (
                      <p role="alert" style={{ margin: '6px 0 0', fontSize: '0.85rem', color: '#b91c1c' }}>{replyError}</p>
                    )}
                  </div>
                )}
                <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                  {composing ? (
                    <>
                      <button type="button" className="admin-btn admin-btn-primary admin-btn-sm" disabled={sending} onClick={() => sendReply(m)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Send className="w-4 h-4" /> {sending ? 'Envoi…' : 'Envoyer la réponse'}
                      </button>
                      <button type="button" className="admin-btn admin-btn-outline admin-btn-sm" disabled={sending} onClick={() => { setReplyTo(null); setReplyError(null); }}>
                        Annuler
                      </button>
                    </>
                  ) : (
                    <button type="button" className="admin-btn admin-btn-primary admin-btn-sm" onClick={() => openReply(m)}>
                      {replies.length ? 'Répondre à nouveau' : 'Répondre'}
                    </button>
                  )}
                  <button type="button" className="admin-btn admin-btn-outline admin-btn-sm" disabled={busy === m.id} onClick={() => toggle(m)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {m.handled_at ? <><RotateCcw className="w-4 h-4" /> Remettre à traiter</> : <><Check className="w-4 h-4" /> Marquer comme traité</>}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
