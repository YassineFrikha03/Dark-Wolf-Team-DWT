import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  KeyRound,
  Mail,
  CheckCircle2,
  Clock,
  RefreshCw,
  AlertTriangle,
  Send
} from 'lucide-react';
import API from '../services/api';

const STEP_LABELS = [
  '1. Demande',
  '2. Code Ancien Email',
  '3. Validation Admin',
  '4. Code Nouvel Email'
];

const getStepIndex = (reqItem) => {
  if (!reqItem) return 0;
  if (reqItem.status === 'pending_old_email') return 1;
  if (reqItem.status === 'pending_admin') return 2;
  if (reqItem.status === 'pending_new_email') return 3;
  if (reqItem.status === 'completed') return 4;
  return 0;
};

const PlayerCredentialRequestModal = ({ isOpen, onClose, user, onUserUpdated, showToast }) => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Formulaire nouvelle demande
  const [requestType, setRequestType] = useState('both');
  const [newEmail, setNewEmail] = useState('');
  const [reason, setReason] = useState('');

  // Verification code ancien / nouvel email
  const [oldCodeInput, setOldCodeInput] = useState('');
  const [newCodeInput, setNewCodeInput] = useState('');
  const [statusNotice, setStatusNotice] = useState(null);

  const loadMyRequests = async () => {
    setLoading(true);
    try {
      const res = await API.get('/credential-requests/my');
      if (res.data?.success) {
        setRequests(res.data.requests || []);
      }
    } catch (err) {
      showToast?.('Impossible de charger vos demandes de securite.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setStatusNotice(null);
      setOldCodeInput('');
      setNewCodeInput('');
      loadMyRequests();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const activeReq = requests.find((r) =>
    ['pending_old_email', 'pending_admin', 'pending_new_email'].includes(r.status)
  );
  const currentStep = getStepIndex(activeReq);

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    setStatusNotice(null);
    setSubmitting(true);
    try {
      const res = await API.post('/credential-requests', {
        requestType,
        newEmail: requestType === 'password' ? user?.email : newEmail.trim(),
        reason: reason.trim()
      });
      if (res.data?.success) {
        showToast?.(res.data.message, res.data.emailSent ? 'success' : 'info');
        setStatusNotice({
          type: res.data.emailSent ? 'success' : 'warning',
          text: res.data.message
        });
        setNewEmail('');
        setReason('');
        await loadMyRequests();
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Erreur creation de la demande.';
      setStatusNotice({ type: 'error', text: msg });
      showToast?.(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOldEmail = async (e) => {
    e.preventDefault();
    if (!activeReq) return;
    setStatusNotice(null);
    setSubmitting(true);
    try {
      const res = await API.post(`/credential-requests/${activeReq._id}/verify-old-email`, {
        code: oldCodeInput.trim()
      });
      if (res.data?.success) {
        showToast?.(res.data.message, 'success');
        setStatusNotice({ type: 'success', text: res.data.message });
        setOldCodeInput('');
        await loadMyRequests();
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Code ancien email invalide.';
      setStatusNotice({ type: 'error', text: msg });
      showToast?.(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOldCode = async () => {
    if (!activeReq) return;
    setSubmitting(true);
    try {
      const res = await API.post(`/credential-requests/${activeReq._id}/resend-old-code`);
      if (res.data?.success) {
        showToast?.(res.data.message, res.data.emailSent ? 'success' : 'info');
        setStatusNotice({
          type: res.data.emailSent ? 'success' : 'warning',
          text: res.data.message
        });
      }
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Erreur lors du renvoi.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyNewEmail = async (e) => {
    e.preventDefault();
    if (!activeReq) return;
    setStatusNotice(null);
    setSubmitting(true);
    try {
      const res = await API.post(`/credential-requests/${activeReq._id}/verify-new-email`, {
        code: newCodeInput.trim()
      });
      if (res.data?.success) {
        showToast?.(res.data.message, 'success');
        setStatusNotice({
          type: 'success',
          text: res.data.message
        });
        setNewCodeInput('');
        if (res.data.updatedUser) {
          onUserUpdated?.(res.data.updatedUser);
        }
        await loadMyRequests();
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Code nouvel email invalide.';
      setStatusNotice({ type: 'error', text: msg });
      showToast?.(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelRequest = async () => {
    if (!activeReq) return;
    setSubmitting(true);
    try {
      const res = await API.post(`/credential-requests/${activeReq._id}/cancel`);
      if (res.data?.success) {
        showToast?.('Demande annulee.', 'info');
        setStatusNotice({ type: 'info', text: 'Demande annulee. Vous pouvez en creer une nouvelle.' });
        await loadMyRequests();
      }
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Impossible d annuler.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dash-modal-overlay" onClick={onClose}>
      <div
        className="dash-modal-box"
        style={{ maxWidth: '680px', maxHeight: '90vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dash-modal-header">
          <div>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
              <KeyRound size={20} color="#ef4444" />
              Modification Email / Mot de Passe (Validation Admin)
            </h3>
            <p style={{ fontSize: '12px', color: '#94a3b8', margin: '4px 0 0' }}>
              Processus securise : verification par code sur votre ancien email, validation Admin + mot de passe genere, puis verification sur le nouvel email.
            </p>
          </div>
          <button type="button" className="dash-modal-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Barre de progression 4 etapes */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '18px' }}>
          {STEP_LABELS.map((label, idx) => {
            const done = currentStep > idx;
            const current = currentStep === idx;
            return (
              <div
                key={label}
                style={{
                  padding: '8px 6px',
                  borderRadius: '8px',
                  textAlign: 'center',
                  fontSize: '11px',
                  fontWeight: '800',
                  background: done
                    ? 'rgba(34, 197, 94, 0.16)'
                    : current
                      ? 'rgba(230, 0, 0, 0.2)'
                      : 'rgba(255,255,255,0.03)',
                  border: done
                    ? '1px solid rgba(34, 197, 94, 0.5)'
                    : current
                      ? '1px solid var(--red-primary)'
                      : '1px solid #1e293b',
                  color: done ? '#4ade80' : current ? '#fff' : '#64748b'
                }}
              >
                {label}
              </div>
            );
          })}
        </div>

        {statusNotice && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '8px',
              marginBottom: '16px',
              fontSize: '12px',
              fontWeight: '600',
              background:
                statusNotice.type === 'error'
                  ? 'rgba(230, 0, 0, 0.15)'
                  : statusNotice.type === 'success'
                    ? 'rgba(34, 197, 94, 0.14)'
                    : 'rgba(245, 158, 11, 0.14)',
              border:
                statusNotice.type === 'error'
                  ? '1px solid rgba(230, 0, 0, 0.5)'
                  : statusNotice.type === 'success'
                    ? '1px solid rgba(34, 197, 94, 0.45)'
                    : '1px solid rgba(245, 158, 11, 0.45)',
              color: '#f8fafc'
            }}
          >
            {statusNotice.text}
          </div>
        )}

        {loading ? (
          <div className="dash-empty-state">Chargement de votre dossier securite...</div>
        ) : !activeReq ? (
          /* ETAPE 1 : FORMULAIRE DE DEMANDE */
          <form onSubmit={handleCreateRequest} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ background: '#070a12', border: '1px solid #1e293b', borderRadius: '10px', padding: '14px' }}>
              <div style={{ fontSize: '12px', fontWeight: '800', color: '#fff', marginBottom: '10px' }}>
                Que souhaitez-vous demander a l administration ?
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '8px' }}>
                {[
                  { id: 'both', title: 'Email + Mot de passe', desc: 'Nouvel email + nouveau mdp genere' },
                  { id: 'email', title: 'Changer Email', desc: 'Validation Admin + mdp genere' },
                  { id: 'password', title: 'Mot de passe uniquement', desc: 'Nouveau mdp genere par Admin' }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRequestType(opt.id)}
                    style={{
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      background: requestType === opt.id ? 'rgba(230, 0, 0, 0.18)' : 'rgba(255,255,255,0.02)',
                      border: requestType === opt.id ? '1px solid var(--red-primary)' : '1px solid #1e293b',
                      color: '#fff'
                    }}
                  >
                    <div style={{ fontSize: '12px', fontWeight: '800' }}>{opt.title}</div>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '3px' }}>{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="dash-form-group" style={{ marginBottom: 0 }}>
              <label className="dash-form-label">Ancien Email actuel (recevra le code d identite a 6 chiffres)</label>
              <input type="text" className="dash-form-input" value={user?.email || ''} disabled style={{ opacity: 0.7 }} />
            </div>

            {requestType !== 'password' && (
              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label">Nouvel Email souhaite *</label>
                <input
                  type="email"
                  required
                  className="dash-form-input"
                  placeholder="exemple.nouveau@gmail.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                />
              </div>
            )}

            <div className="dash-form-group" style={{ marginBottom: 0 }}>
              <label className="dash-form-label">Motif de la demande (optionnel)</label>
              <textarea
                rows={2}
                className="dash-form-textarea"
                placeholder="Ex : Changement d adresse mail personnelle / securite du compte"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>

            <div className="dash-modal-btn-row">
              <button type="button" className="btn-dash-approve" onClick={onClose}>
                Fermer
              </button>
              <button type="submit" className="btn-dash-reject" disabled={submitting}>
                {submitting ? 'Envoi en cours...' : "Demander & Recevoir le Code sur l'Ancien Email"}
              </button>
            </div>
          </form>
        ) : activeReq.status === 'pending_old_email' ? (
          /* ETAPE 2 : SAISIE DU CODE RECU SUR ANCIEN EMAIL */
          <form onSubmit={handleVerifyOldEmail} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.45)', borderRadius: '10px', padding: '14px' }}>
              <div style={{ fontSize: '14px', fontWeight: '800', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                <AlertTriangle size={18} /> Verification Identite (Code envoye a l Ancien Email)
              </div>
              <p style={{ fontSize: '12px', color: '#e2e8f0', margin: 0, lineHeight: 1.5 }}>
                Un code de securite a 6 chiffres a ete envoye a <strong>{activeReq.oldEmail}</strong> pour verifier que vous etes bien le membre proprietaire.
                {activeReq.requestedNewEmail !== activeReq.oldEmail && (
                  <> Nouvel email demande : <strong style={{ color: '#38bdf8' }}>{activeReq.requestedNewEmail}</strong>.</>
                )}
              </p>
            </div>

            <div className="dash-form-group" style={{ marginBottom: 0 }}>
              <label className="dash-form-label">Code a 6 chiffres recu sur {activeReq.oldEmail} *</label>
              <input
                type="text"
                maxLength={6}
                required
                className="dash-form-input"
                placeholder="Ex : 482910"
                value={oldCodeInput}
                onChange={(e) => setOldCodeInput(e.target.value)}
                style={{ fontSize: '18px', letterSpacing: '6px', textAlign: 'center', fontWeight: '900' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" className="btn-dash-approve" onClick={handleResendOldCode} disabled={submitting}>
                  <RefreshCw size={13} /> Renvoyer le code
                </button>
                <button type="button" className="btn-dash-approve" onClick={handleCancelRequest} disabled={submitting}>
                  Annuler demande
                </button>
              </div>
              <button type="submit" className="btn-dash-reject" disabled={submitting || oldCodeInput.trim().length < 6}>
                {submitting ? 'Verification...' : 'Verifier Ancien Email'}
              </button>
            </div>
          </form>
        ) : activeReq.status === 'pending_admin' ? (
          /* ETAPE 3 : ATTENTE VALIDATION ADMIN */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.45)', borderRadius: '10px', padding: '16px' }}>
              <div style={{ fontSize: '14px', fontWeight: '900', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <Clock size={18} /> En attente de validation par l Administration
              </div>
              <p style={{ fontSize: '12px', color: '#e2e8f0', margin: 0, lineHeight: 1.55 }}>
                Votre ancien email (<strong style={{ color: '#4ade80' }}>{activeReq.oldEmail}</strong>) a bien ete verifie.
                L administration va examiner votre demande, generer votre nouveau mot de passe securise (comme lors de l inscription) et envoyer le code de confirmation vers{' '}
                <strong style={{ color: '#38bdf8' }}>{activeReq.requestedNewEmail}</strong>.
              </p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
              <button type="button" className="btn-dash-approve" onClick={handleCancelRequest} disabled={submitting}>
                Annuler la demande
              </button>
              <button type="button" className="btn-rejoindre" onClick={loadMyRequests} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <RefreshCw size={14} /> Actualiser Statut
              </button>
            </div>
          </div>
        ) : (
          /* ETAPE 4 : SAISIE CODE DU NOUVEL EMAIL */
          <form onSubmit={handleVerifyNewEmail} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ background: 'rgba(34, 197, 94, 0.1)', border: '1px solid rgba(34, 197, 94, 0.45)', borderRadius: '10px', padding: '14px' }}>
              <div style={{ fontSize: '14px', fontWeight: '900', color: '#4ade80', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                <Send size={17} /> Mot de passe genere envoye au Nouvel Email !
              </div>
              <p style={{ fontSize: '12px', color: '#e2e8f0', margin: 0, lineHeight: 1.5 }}>
                L administration a valide votre demande et envoye votre <strong>nouveau mot de passe genere</strong> ainsi qu un <strong>code de confirmation a 6 chiffres</strong> vers{' '}
                <strong style={{ color: '#38bdf8' }}>{activeReq.approvedNewEmail}</strong>.
                Saisissez ce code ci-dessous pour verifier votre nouvel email et activer vos nouveaux identifiants.
              </p>
            </div>

            <div className="dash-form-group" style={{ marginBottom: 0 }}>
              <label className="dash-form-label">Code a 6 chiffres recu sur {activeReq.approvedNewEmail} *</label>
              <input
                type="text"
                maxLength={6}
                required
                className="dash-form-input"
                placeholder="Ex : 739104"
                value={newCodeInput}
                onChange={(e) => setNewCodeInput(e.target.value)}
                style={{ fontSize: '18px', letterSpacing: '6px', textAlign: 'center', fontWeight: '900' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <button type="button" className="btn-dash-approve" onClick={handleCancelRequest} disabled={submitting}>
                Annuler demande
              </button>
              <button type="submit" className="btn-dash-reject" disabled={submitting || newCodeInput.trim().length < 6}>
                {submitting ? 'Activation...' : 'Confirmer Nouvel Email & Activer'}
              </button>
            </div>
          </form>
        )}

        {/* Historique recent */}
        {requests.length > 0 && (
          <div style={{ marginTop: '20px', borderTop: '1px solid #1e293b', paddingTop: '14px' }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '8px' }}>
              Historique de vos demandes
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {requests.slice(0, 4).map((h) => (
                <div
                  key={h._id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '8px',
                    background: '#070a12',
                    border: '1px solid #1e293b',
                    borderRadius: '8px',
                    padding: '8px 12px',
                    fontSize: '11px'
                  }}
                >
                  <div>
                    <strong style={{ color: '#fff' }}>{h.requestedNewEmail || h.oldEmail}</strong>{' '}
                    <span style={{ color: '#64748b' }}>({new Date(h.createdAt).toLocaleDateString('fr-FR')})</span>
                    {h.status === 'rejected' && h.rejectionReason ? (
                      <div style={{ color: '#f87171', marginTop: '2px' }}>Refus : {h.rejectionReason}</div>
                    ) : null}
                  </div>
                  <span
                    style={{
                      fontWeight: '800',
                      color:
                        h.status === 'completed'
                          ? '#4ade80'
                          : h.status === 'rejected'
                            ? '#f87171'
                            : h.status === 'pending_new_email'
                              ? '#a855f7'
                              : h.status === 'pending_admin'
                                ? '#38bdf8'
                                : '#fbbf24'
                    }}
                  >
                    {h.status === 'completed'
                      ? 'Active'
                      : h.status === 'rejected'
                        ? 'Refusee'
                        : h.status === 'cancelled'
                          ? 'Annulee'
                          : h.status === 'pending_new_email'
                            ? 'Code Nouvel Email'
                            : h.status === 'pending_admin'
                              ? 'Attente Admin'
                              : 'Code Ancien Email'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PlayerCredentialRequestModal;
