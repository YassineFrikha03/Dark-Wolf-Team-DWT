import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  XCircle,
  Clock,
  Send,
  ShieldCheck,
  AlertTriangle,
  UserX,
  Ban
} from 'lucide-react';
import API from '../services/api';
import MatchCandidatePicker from './MatchCandidatePicker';
import { formatMatchTitle } from '../utils/gameStatsLabels';

const MatchInvitationsModal = ({
  isOpen,
  onClose,
  match,
  playersList = [],
  usersList = [],
  onMatchUpdated,
  showToast
}) => {
  const [draftInvites, setDraftInvites] = useState([]);
  const [cancelReason, setCancelReason] = useState('Effectif incomplet / joueurs indisponibles');
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && match) {
      setDraftInvites(Array.isArray(match.invitedPlayers) ? match.invitedPlayers.map((i) => ({ ...i })) : []);
      setShowCancelForm(false);
    }
  }, [isOpen, match]);

  if (!isOpen || !match) return null;

  const acceptedPlayers = draftInvites.filter((i) => i.status === 'accepted');
  const pendingPlayers = draftInvites.filter((i) => i.status === 'pending');
  const declinedPlayers = draftInvites.filter((i) => i.status === 'declined');

  const handleSaveInvitations = async (renotifyPending = false) => {
    setSubmitting(true);
    try {
      const res = await API.put(`/matches/${match._id}/invitations`, {
        invitedPlayers: draftInvites,
        renotifyPending
      });
      if (res.data?.success) {
        showToast?.(res.data.message || 'Invitations envoyées aux joueurs !', 'success', 5000);
        onMatchUpdated?.(res.data.match);
        setDraftInvites(res.data.match?.invitedPlayers || []);
      }
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Erreur lors de la mise à jour des invitations', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleValidateMatch = async () => {
    setSubmitting(true);
    try {
      const res = await API.post(`/matches/${match._id}/validate-lineup`);
      if (res.data?.success) {
        showToast?.(res.data.message || 'Match validé ! Les joueurs acceptés sont notifiés.', 'success', 5000);
        onMatchUpdated?.(res.data.match);
        onClose?.();
      }
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Impossible de valider le match sans joueur accepté', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelMatch = async () => {
    setSubmitting(true);
    try {
      const res = await API.post(`/matches/${match._id}/cancel`, { reason: cancelReason });
      if (res.data?.success) {
        showToast?.(res.data.message || 'Match annulé et joueurs notifiés.', 'info', 5000);
        onMatchUpdated?.(res.data.match);
        onClose?.();
      }
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Erreur lors de l annulation du match', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const removeInviteByTag = (tag) => {
    const key = String(tag || '').trim().toLowerCase();
    setDraftInvites((prev) =>
      prev.filter((i) => String(i.gamertag || '').trim().toLowerCase() !== key)
    );
  };

  return (
    <div
      className="dash-modal-backdrop"
      style={{ zIndex: 9999, padding: '16px', overflowY: 'auto', alignItems: 'flex-start' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className="dash-modal-box"
        style={{ width: '100%', maxWidth: '780px', margin: '24px auto', maxHeight: '90vh', overflowY: 'auto', padding: '24px' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', borderBottom: '1px solid #1e293b', paddingBottom: '12px' }}>
          <div>
            <h3 className="dash-modal-title" style={{ margin: 0 }}>
              Confirmations & Remplacements — {match.game} : {formatMatchTitle(match)}
            </h3>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
              {match.tournamentName} • {new Date(match.matchDate).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} • Format {match.format || 'BO3'}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid #1e293b', borderRadius: '8px', width: '34px', height: '34px', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Compteurs de confirmation */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '16px' }}>
          <div style={{ background: 'rgba(34, 197, 94, 0.1)', border: '1px solid rgba(34, 197, 94, 0.45)', borderRadius: '8px', padding: '10px 12px' }}>
            <div style={{ fontSize: '10px', color: '#4ade80', fontWeight: '800', textTransform: 'uppercase' }}>Acceptés (Vert)</div>
            <div style={{ fontSize: '20px', fontWeight: '900', color: '#4ade80', marginTop: '2px' }}>{acceptedPlayers.length}</div>
          </div>
          <div style={{ background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.4)', borderRadius: '8px', padding: '10px 12px' }}>
            <div style={{ fontSize: '10px', color: '#fbbf24', fontWeight: '800', textTransform: 'uppercase' }}>En Attente</div>
            <div style={{ fontSize: '20px', fontWeight: '900', color: '#fbbf24', marginTop: '2px' }}>{pendingPlayers.length}</div>
          </div>
          <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.4)', borderRadius: '8px', padding: '10px 12px' }}>
            <div style={{ fontSize: '10px', color: '#f87171', fontWeight: '800', textTransform: 'uppercase' }}>Refusés / Absents</div>
            <div style={{ fontSize: '20px', fontWeight: '900', color: '#f87171', marginTop: '2px' }}>{declinedPlayers.length}</div>
          </div>
        </div>

        {/* Liste détaillée des joueurs actuellement convoqués */}
        <div style={{ marginBottom: '16px' }}>
          <div style={{ fontSize: '12px', fontWeight: '800', color: '#fff', marginBottom: '8px' }}>
            État actuel des joueurs convoqués ({draftInvites.length}) :
          </div>
          {draftInvites.length === 0 ? (
            <div style={{ padding: '12px', background: '#070a12', border: '1px dashed #1e293b', borderRadius: '8px', fontSize: '12px', color: '#94a3b8' }}>
              Aucun joueur sélectionné pour le moment. Utilisez le sélecteur ci-dessous pour inviter ou remplacer des membres.
            </div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {draftInvites.map((inv) => {
                const isAcc = inv.status === 'accepted';
                const isDec = inv.status === 'declined';
                return (
                  <div
                    key={inv.gamertag}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      padding: '6px 11px',
                      borderRadius: '8px',
                      background: isAcc ? 'rgba(34, 197, 94, 0.2)' : isDec ? 'rgba(239, 68, 68, 0.18)' : 'rgba(245, 158, 11, 0.14)',
                      border: isAcc ? '1px solid #22c55e' : isDec ? '1px solid #ef4444' : '1px solid #f59e0b',
                      color: isAcc ? '#4ade80' : isDec ? '#f87171' : '#fbbf24',
                      fontSize: '12px',
                      fontWeight: '800'
                    }}
                  >
                    {isAcc ? <CheckCircle2 size={14} /> : isDec ? <XCircle size={14} /> : <Clock size={14} />}
                    <span>{inv.gamertag}</span>
                    {inv.originGame && (
                      <span style={{ fontSize: '10px', opacity: 0.8 }}>({inv.originGame})</span>
                    )}
                    <span style={{ fontSize: '10px', textTransform: 'uppercase' }}>
                      [{isAcc ? 'Accepté' : isDec ? 'Refusé' : 'En attente'}]
                    </span>
                    <button
                      type="button"
                      onClick={() => removeInviteByTag(inv.gamertag)}
                      title={isDec ? 'Retirer ce refus pour le remplacer' : 'Retirer de la convocation'}
                      style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', padding: '0 2px', display: 'inline-flex', alignItems: 'center' }}
                    >
                      <UserX size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sélecteur d'ajout / remplacement */}
        <div style={{ marginBottom: '16px' }}>
          <div style={{ fontSize: '12px', fontWeight: '800', color: '#38bdf8', marginBottom: '6px' }}>
            Inviter d'autres joueurs / Remplacer les refus (toutes divisions incluses) :
          </div>
          <MatchCandidatePicker
            matchGame={match.game}
            playersList={playersList}
            usersList={usersList}
            selectedInvites={draftInvites}
            onChangeInvites={setDraftInvites}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSaveInvitations(true)}
              style={{
                padding: '7px 14px',
                borderRadius: '6px',
                background: 'rgba(245, 158, 11, 0.14)',
                border: '1px solid #f59e0b',
                color: '#fbbf24',
                fontSize: '11px',
                fontWeight: '800',
                cursor: 'pointer'
              }}
            >
              Relancer En Attente
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSaveInvitations(false)}
              className="btn-rejoindre"
              style={{ padding: '8px 16px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <Send size={13} />
              <span>Enregistrer & Envoyer aux Nouveaux (Email + Espace)</span>
            </button>
          </div>
        </div>

        {/* Formulaire optionnel d'annulation si aucun remplaçant trouvé */}
        {showCancelForm && (
          <div style={{ marginBottom: '14px', padding: '12px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid #ef4444', borderRadius: '8px' }}>
            <div style={{ fontSize: '12px', fontWeight: '800', color: '#f87171', marginBottom: '6px' }}>
              Motif d'annulation (envoyé aux joueurs convoqués) :
            </div>
            <input
              type="text"
              className="dash-form-input"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              style={{ marginBottom: '8px' }}
            />
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button type="button" className="btn-dash-approve" onClick={() => setShowCancelForm(false)}>
                Retour
              </button>
              <button type="button" className="btn-dash-reject" disabled={submitting} onClick={handleCancelMatch}>
                Confirmer l'Annulation du Match
              </button>
            </div>
          </div>
        )}

        {/* Barre Validation / Annulation */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', borderTop: '1px solid #1e293b', paddingTop: '14px' }}>
          <button
            type="button"
            disabled={submitting || match.status === 'finished' || match.status === 'cancelled'}
            onClick={() => setShowCancelForm(!showCancelForm)}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              background: 'rgba(239, 68, 68, 0.14)',
              border: '1px solid rgba(239, 68, 68, 0.5)',
              color: '#f87171',
              fontSize: '12px',
              fontWeight: '800',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Ban size={14} />
            <span>Aucun remplaçant : Annuler ce Match</span>
          </button>

          <button
            type="button"
            disabled={submitting || (draftInvites.length > 0 && acceptedPlayers.length === 0)}
            onClick={handleValidateMatch}
            style={{
              padding: '9px 18px',
              borderRadius: '8px',
              background: acceptedPlayers.length > 0 || draftInvites.length === 0 ? '#16a34a' : '#1e293b',
              border: 'none',
              color: '#fff',
              fontSize: '12px',
              fontWeight: '800',
              cursor: acceptedPlayers.length > 0 || draftInvites.length === 0 ? 'pointer' : 'not-allowed',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
            title={acceptedPlayers.length === 0 && draftInvites.length > 0 ? 'Attendez au moins une acceptation en vert avant de valider' : 'Valider la feuille pour effectuer le match'}
          >
            {acceptedPlayers.length > 0 ? <ShieldCheck size={15} /> : <AlertTriangle size={15} />}
            <span>Valider le Match pour le Jouer ({acceptedPlayers.length} accepté(s))</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default MatchInvitationsModal;
