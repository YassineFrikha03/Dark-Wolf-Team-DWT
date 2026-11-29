import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  KeyRound,
  Mail,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Copy,
  AlertTriangle,
  Send,
  UserCheck
} from 'lucide-react';
import API from '../services/api';

const STATUS_META = {
  pending_old_email: {
    label: 'Attente code Ancien Email',
    color: '#fbbf24',
    bg: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.45)'
  },
  pending_admin: {
    label: 'Identite verifiee - Pret pour Admin',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.16)',
    border: 'rgba(56, 189, 248, 0.5)'
  },
  pending_new_email: {
    label: 'Attente verification Nouvel Email',
    color: '#a855f7',
    bg: 'rgba(168, 85, 247, 0.16)',
    border: 'rgba(168, 85, 247, 0.5)'
  },
  completed: {
    label: 'Active & Termine',
    color: '#4ade80',
    bg: 'rgba(34, 197, 94, 0.15)',
    border: 'rgba(34, 197, 94, 0.45)'
  },
  rejected: {
    label: 'Refusee',
    color: '#f87171',
    bg: 'rgba(230, 0, 0, 0.14)',
    border: 'rgba(230, 0, 0, 0.45)'
  },
  cancelled: {
    label: 'Annulee par le joueur',
    color: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.12)',
    border: 'rgba(148, 163, 184, 0.3)'
  }
};

const TYPE_LABELS = {
  both: 'Email + Mot de passe genere',
  email: "Changement d'email + mdp genere",
  password: 'Nouveau mot de passe genere'
};

const CredentialRequestsAdminSection = ({ showToast, onPendingCountChange }) => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [processingId, setProcessingId] = useState(null);
  const [emailOverrides, setEmailOverrides] = useState({});
  const [adminNotesMap, setAdminNotesMap] = useState({});
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [lastIssuedCreds, setLastIssuedCreds] = useState(null);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const res = await API.get(`/credential-requests?status=${statusFilter}`);
      if (res.data?.success) {
        const rows = res.data.requests || [];
        setRequests(rows);
        onPendingCountChange?.(res.data.pendingAdminCount || 0);
        const initOverrides = {};
        rows.forEach((r) => {
          initOverrides[r._id] = r.approvedNewEmail || r.requestedNewEmail || r.oldEmail || '';
        });
        setEmailOverrides((prev) => ({ ...initOverrides, ...prev }));
      }
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Erreur chargement demandes securite', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, [statusFilter]);

  const handleApproveAndGenerate = async (reqItem) => {
    const targetEmail = (emailOverrides[reqItem._id] ?? reqItem.requestedNewEmail ?? reqItem.oldEmail).trim();
    if (!targetEmail) {
      showToast?.('Veuillez renseigner une adresse email cible valide.', 'error');
      return;
    }

    setProcessingId(reqItem._id);
    try {
      const res = await API.post(`/credential-requests/${reqItem._id}/admin-approve`, {
        newEmail: targetEmail,
        adminNotes: adminNotesMap[reqItem._id] || ''
      });
      if (res.data?.success) {
        setLastIssuedCreds({
          gamertag: reqItem.gamertag,
          oldEmail: reqItem.oldEmail,
          newEmail: res.data.request?.approvedNewEmail || targetEmail,
          generatedPassword: res.data.generatedPassword,
          newEmailSent: res.data.newEmailSent,
          emailError: res.data.emailError
        });
        showToast?.(
          res.data.newEmailSent
            ? `Nouveau mot de passe genere et envoye vers ${targetEmail} !`
            : 'Mot de passe genere (voir details SMTP ci-dessous).',
          res.data.newEmailSent ? 'success' : 'info'
        );
        await fetchRequests();
      }
    } catch (err) {
      showToast?.(err.response?.data?.message || "Erreur lors de l'approbation", 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (reqItem) => {
    setProcessingId(reqItem._id);
    try {
      const res = await API.post(`/credential-requests/${reqItem._id}/reject`, {
        rejectionReason: rejectReason.trim() || 'Demande refusee par l administration.'
      });
      if (res.data?.success) {
        showToast?.('Demande refusee et joueur notifie.', 'info');
        setRejectingId(null);
        setRejectReason('');
        await fetchRequests();
      }
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Erreur lors du refus', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleCopyText = (text, label) => {
    navigator.clipboard?.writeText(text || '');
    showToast?.(`${label} copie dans le presse-papiers.`, 'success');
  };

  const pendingOldCount = requests.filter((r) => r.status === 'pending_old_email').length;
  const pendingAdminCount = requests.filter((r) => r.status === 'pending_admin').length;
  const pendingNewCount = requests.filter((r) => r.status === 'pending_new_email').length;
  const completedCount = requests.filter((r) => r.status === 'completed').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* En-tete & Resume */}
      <div className="dash-card">
        <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: 'rgba(230, 0, 0, 0.15)',
                border: '1px solid rgba(230, 0, 0, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <ShieldCheck size={20} color="#ef4444" />
            </div>
            <div>
              <span className="dash-card-title" style={{ display: 'block' }}>
                Securite & Demandes Email / Mot de Passe
              </span>
              <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                Double verification obligatoire : code a 6 chiffres sur l ancien email, generation mot de passe Admin, confirmation sur le nouvel email.
              </span>
            </div>
          </div>

          <button
            type="button"
            className="btn-rejoindre"
            style={{ padding: '7px 14px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            onClick={fetchRequests}
          >
            <RefreshCw size={14} /> Actualiser
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', marginTop: '10px' }}>
          <div style={{ background: '#070a12', border: '1px solid rgba(56, 189, 248, 0.35)', borderRadius: '10px', padding: '12px 14px' }}>
            <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>A Valider (Identite OK)</div>
            <div style={{ fontSize: '22px', fontWeight: '900', color: '#38bdf8', marginTop: '4px' }}>{pendingAdminCount}</div>
          </div>
          <div style={{ background: '#070a12', border: '1px solid rgba(168, 85, 247, 0.35)', borderRadius: '10px', padding: '12px 14px' }}>
            <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>Attente Nouvel Email</div>
            <div style={{ fontSize: '22px', fontWeight: '900', color: '#a855f7', marginTop: '4px' }}>{pendingNewCount}</div>
          </div>
          <div style={{ background: '#070a12', border: '1px solid rgba(245, 158, 11, 0.35)', borderRadius: '10px', padding: '12px 14px' }}>
            <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>Code Ancien Email</div>
            <div style={{ fontSize: '22px', fontWeight: '900', color: '#fbbf24', marginTop: '4px' }}>{pendingOldCount}</div>
          </div>
          <div style={{ background: '#070a12', border: '1px solid rgba(34, 197, 94, 0.35)', borderRadius: '10px', padding: '12px 14px' }}>
            <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>Finalisees</div>
            <div style={{ fontSize: '22px', fontWeight: '900', color: '#4ade80', marginTop: '4px' }}>{completedCount}</div>
          </div>
        </div>

        {/* Filtres */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '16px' }}>
          {[
            { id: 'all', label: 'Toutes' },
            { id: 'pending_admin', label: 'A Valider (Admin)' },
            { id: 'pending_new_email', label: 'Attente Nouvel Email' },
            { id: 'pending_old_email', label: 'Attente Ancien Email' },
            { id: 'completed', label: 'Finalisees' },
            { id: 'rejected', label: 'Refusees' }
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                background: statusFilter === f.id ? 'rgba(230, 0, 0, 0.2)' : 'rgba(255,255,255,0.03)',
                border: statusFilter === f.id ? '1px solid var(--red-primary)' : '1px solid #1e293b',
                color: statusFilter === f.id ? '#fff' : '#94a3b8'
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Recapitulatif du dernier mot de passe genere */}
      {lastIssuedCreds && (
        <div
          className="dash-card"
          style={{
            borderColor: lastIssuedCreds.newEmailSent ? 'rgba(34, 197, 94, 0.6)' : 'rgba(245, 158, 11, 0.6)',
            background: 'rgba(13, 18, 30, 0.96)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: '14px', fontWeight: '900', color: '#4ade80', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <KeyRound size={18} />
                Nouveaux Identifiants Generes pour {lastIssuedCreds.gamertag}
              </div>
              <p style={{ fontSize: '12px', color: '#cbd5e1', margin: '6px 0 10px' }}>
                {lastIssuedCreds.newEmailSent
                  ? `Le nouveau mot de passe ainsi que le code de confirmation a 6 chiffres ont ete envoyes vers ${lastIssuedCreds.newEmail}.`
                  : `Mot de passe genere, mais l envoi SMTP vers ${lastIssuedCreds.newEmail} a echoue (${lastIssuedCreds.emailError || 'SMTP non configure'}).`}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '13px' }}>
                <div>
                  <span style={{ color: '#94a3b8' }}>Nouvel Email : </span>
                  <strong style={{ color: '#fff' }}>{lastIssuedCreds.newEmail}</strong>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ color: '#94a3b8' }}>Mot de passe genere : </span>
                  <code style={{ background: '#070a12', border: '1px solid #22c55e', padding: '2px 8px', borderRadius: '6px', color: '#4ade80', fontWeight: '800' }}>
                    {lastIssuedCreds.generatedPassword}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopyText(lastIssuedCreds.generatedPassword, 'Mot de passe genere')}
                    style={{ background: 'transparent', border: 'none', color: '#38bdf8', cursor: 'pointer', padding: '2px' }}
                    title="Copier le mot de passe"
                  >
                    <Copy size={14} />
                  </button>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLastIssuedCreds(null)}
              style={{ background: 'transparent', border: '1px solid #334155', color: '#94a3b8', borderRadius: '6px', padding: '4px 10px', fontSize: '11px', cursor: 'pointer' }}
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* Liste des demandes */}
      <div className="dash-card">
        {loading ? (
          <div className="dash-empty-state">Chargement des demandes de securite...</div>
        ) : requests.length === 0 ? (
          <div className="dash-empty-state">
            Aucune demande Email / Mot de passe pour ce filtre.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {requests.map((r) => {
              const meta = STATUS_META[r.status] || STATUS_META.pending_old_email;
              const isActionable = r.status === 'pending_admin' || r.status === 'pending_new_email';

              return (
                <div
                  key={r._id}
                  style={{
                    background: '#070a12',
                    border: `1px solid ${meta.border}`,
                    borderRadius: '12px',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '16px', fontWeight: '900', color: '#fff' }}>
                          {r.gamertag}
                        </span>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: '800',
                            padding: '3px 10px',
                            borderRadius: '999px',
                            background: meta.bg,
                            color: meta.color,
                            border: `1px solid ${meta.border}`
                          }}
                        >
                          {meta.label}
                        </span>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: '700',
                            padding: '3px 8px',
                            borderRadius: '6px',
                            background: 'rgba(255,255,255,0.04)',
                            color: '#cbd5e1',
                            border: '1px solid #1e293b'
                          }}
                        >
                          {TYPE_LABELS[r.requestType] || r.requestType}
                        </span>
                      </div>
                      <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                        Demande creee le {new Date(r.createdAt).toLocaleString('fr-FR')}
                        {r.user?.favoriteGame ? ` | Roster : ${r.user.favoriteGame}` : ''}
                      </div>
                    </div>

                    {/* Indicateurs Double Verification */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: '700',
                          padding: '4px 10px',
                          borderRadius: '6px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          background: r.oldEmailVerified ? 'rgba(34, 197, 94, 0.15)' : 'rgba(245, 158, 11, 0.14)',
                          color: r.oldEmailVerified ? '#4ade80' : '#fbbf24',
                          border: `1px solid ${r.oldEmailVerified ? 'rgba(34, 197, 94, 0.45)' : 'rgba(245, 158, 11, 0.4)'}`
                        }}
                      >
                        {r.oldEmailVerified ? <CheckCircle2 size={13} /> : <Clock size={13} />}
                        {r.oldEmailVerified ? 'Ancien Email Verifie (Code OK)' : 'Ancien Email Non Verifie'}
                      </span>

                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: '700',
                          padding: '4px 10px',
                          borderRadius: '6px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          background: r.newEmailVerified ? 'rgba(34, 197, 94, 0.15)' : 'rgba(148, 163, 184, 0.1)',
                          color: r.newEmailVerified ? '#4ade80' : '#94a3b8',
                          border: `1px solid ${r.newEmailVerified ? 'rgba(34, 197, 94, 0.45)' : 'rgba(148, 163, 184, 0.25)'}`
                        }}
                      >
                        {r.newEmailVerified ? <UserCheck size={13} /> : <Mail size={13} />}
                        {r.newEmailVerified ? 'Nouvel Email Confirme' : 'Nouvel Email En Attente'}
                      </span>
                    </div>
                  </div>

                  {/* Details Emails & Motif */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', padding: '10px 12px', fontSize: '12px' }}>
                    <div>
                      <span style={{ color: '#64748b', display: 'block', fontSize: '11px' }}>Ancien Email (Identite)</span>
                      <strong style={{ color: '#e2e8f0' }}>{r.oldEmail}</strong>
                    </div>
                    <div>
                      <span style={{ color: '#64748b', display: 'block', fontSize: '11px' }}>Nouvel Email Souhaite</span>
                      <strong style={{ color: '#38bdf8' }}>{r.requestedNewEmail || r.oldEmail}</strong>
                    </div>
                    {r.reason && (
                      <div>
                        <span style={{ color: '#64748b', display: 'block', fontSize: '11px' }}>Motif du joueur</span>
                        <span style={{ color: '#cbd5e1' }}>{r.reason}</span>
                      </div>
                    )}
                  </div>

                  {/* Avertissement si ancien email pas encore verifie */}
                  {r.status === 'pending_old_email' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#fbbf24', background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '8px', padding: '8px 12px' }}>
                      <AlertTriangle size={15} />
                      <span>
                        Le joueur doit d abord saisir le code a 6 chiffres recu sur {r.oldEmail} pour prouver son identite avant que vous puissiez generer son nouveau mot de passe.
                      </span>
                    </div>
                  )}

                  {/* Actions Admin lorsque Identite Verifiee */}
                  {isActionable && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', borderTop: '1px solid #1e293b', paddingTop: '12px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '10px' }}>
                        <div className="dash-form-group" style={{ marginBottom: 0 }}>
                          <label className="dash-form-label">Nouvel Email a confirmer & activer</label>
                          <input
                            type="email"
                            className="dash-form-input"
                            value={emailOverrides[r._id] ?? r.requestedNewEmail ?? ''}
                            onChange={(e) => setEmailOverrides((prev) => ({ ...prev, [r._id]: e.target.value }))}
                          />
                        </div>
                        <div className="dash-form-group" style={{ marginBottom: 0 }}>
                          <label className="dash-form-label">Note Administration (optionnel)</label>
                          <input
                            type="text"
                            className="dash-form-input"
                            placeholder="Ex : Identite verifiee, nouveau mdp transmis"
                            value={adminNotesMap[r._id] || ''}
                            onChange={(e) => setAdminNotesMap((prev) => ({ ...prev, [r._id]: e.target.value }))}
                          />
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                        <button
                          type="button"
                          disabled={processingId === r._id}
                          onClick={() => handleApproveAndGenerate(r)}
                          style={{
                            background: 'linear-gradient(135deg, #16a34a, #22c55e)',
                            color: '#fff',
                            border: 'none',
                            padding: '9px 16px',
                            borderRadius: '8px',
                            fontSize: '12px',
                            fontWeight: '800',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '7px'
                          }}
                        >
                          <Send size={14} />
                          {processingId === r._id
                            ? 'Generation et envoi...'
                            : r.status === 'pending_new_email'
                              ? 'Regenerer Mot de Passe & Renvoyer au Nouvel Email'
                              : 'Generer Mot de Passe & Envoyer au Nouvel Email'}
                        </button>

                        {rejectingId === r._id ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: '260px' }}>
                            <input
                              type="text"
                              className="dash-form-input"
                              placeholder="Motif du refus..."
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              style={{ padding: '7px 10px' }}
                            />
                            <button
                              type="button"
                              className="btn-dash-reject"
                              disabled={processingId === r._id}
                              onClick={() => handleReject(r)}
                            >
                              Confirmer Refus
                            </button>
                            <button
                              type="button"
                              className="btn-dash-approve"
                              onClick={() => {
                                setRejectingId(null);
                                setRejectReason('');
                              }}
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingId(r._id);
                              setRejectReason('');
                            }}
                            style={{
                              background: 'rgba(230, 0, 0, 0.14)',
                              border: '1px solid rgba(230, 0, 0, 0.45)',
                              color: '#f87171',
                              padding: '9px 14px',
                              borderRadius: '8px',
                              fontSize: '12px',
                              fontWeight: '800',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px'
                            }}
                          >
                            <XCircle size={14} /> Refuser
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {r.status === 'rejected' && r.rejectionReason && (
                    <div style={{ fontSize: '12px', color: '#f87171' }}>
                      Motif du refus : {r.rejectionReason}
                    </div>
                  )}

                  {r.status === 'completed' && (
                    <div style={{ fontSize: '12px', color: '#4ade80', fontWeight: '700' }}>
                      Activation terminee le {new Date(r.completedAt || r.updatedAt).toLocaleString('fr-FR')} vers {r.approvedNewEmail}.
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default CredentialRequestsAdminSection;
