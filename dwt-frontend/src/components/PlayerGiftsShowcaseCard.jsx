import React, { useState } from 'react';
import { Gift, Crown, Award, CheckCircle2, Sparkles } from 'lucide-react';
import API from '../services/api';
import { getImageUrl } from '../utils/imageUrl';

const PlayerGiftsShowcaseCard = ({
  user,
  publishedGifts = [],
  giftRankings = null,
  onGiftClaimed,
  showToast,
  compact = false
}) => {
  const [claimingId, setClaimingId] = useState(null);
  const uid = String(user?._id || user?.id || '');

  const handleClaim = async (giftId) => {
    setClaimingId(giftId);
    try {
      const res = await API.post(`/gifts/${giftId}/claim`);
      if (res.data?.success) {
        showToast?.(res.data.message || 'Gift réclamé avec succès !', 'success', 6000);
        await onGiftClaimed?.();
      }
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Impossible de réclamer ce gift', 'error');
    } finally {
      setClaimingId(null);
    }
  };

  if (compact && publishedGifts.length === 0) {
    return null;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {publishedGifts.length > 0 && (
        <div className="dash-card" style={{ borderColor: 'rgba(245, 158, 11, 0.45)', background: 'linear-gradient(145deg, rgba(245, 158, 11, 0.06), rgba(9, 13, 22, 0.96))' }}>
          <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
            <span className="dash-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#fbbf24' }}>
              <Gift size={20} color="#f59e0b" /> Annonces Officielles : Gifts & Récompenses DWT ({publishedGifts.length})
            </span>
            <span style={{ fontSize: '11px', fontWeight: '800', color: '#4ade80', background: 'rgba(34, 197, 94, 0.14)', padding: '4px 10px', borderRadius: '10px' }}>
              PUBLIÉ PAR L'ADMINISTRATION
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
            {publishedGifts.map((g) => {
              const mWin = g.winners?.monthlyLeaderboardFirst;
              const qWin = g.winners?.questsFirst;
              const isMonthlyWinner = Boolean(uid && mWin?.userId && String(mWin.userId) === uid);
              const isQuestsWinner = Boolean(uid && qWin?.userId && String(qWin.userId) === uid);
              const canClaim = (isMonthlyWinner && !mWin?.claimed) || (isQuestsWinner && !qWin?.claimed);
              const alreadyClaimed =
                (isMonthlyWinner || isQuestsWinner) &&
                (!isMonthlyWinner || mWin?.claimed) &&
                (!isQuestsWinner || qWin?.claimed);

              return (
                <div
                  key={g._id}
                  style={{
                    background: '#070a12',
                    border: (isMonthlyWinner || isQuestsWinner) ? '1px solid #22c55e' : '1px solid #1e293b',
                    borderRadius: '10px',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      {g.imageUrl ? (
                        <img
                          src={getImageUrl(g.imageUrl)}
                          alt={g.title}
                          style={{ width: '48px', height: '48px', borderRadius: '8px', objectFit: 'cover', border: '1px solid rgba(245, 158, 11, 0.5)' }}
                        />
                      ) : (
                        <div style={{ width: '48px', height: '48px', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Sparkles size={22} color="#f59e0b" />
                        </div>
                      )}
                      <div>
                        <div style={{ fontSize: '15px', fontWeight: '900', color: '#fff' }}>
                          {g.title} • <span style={{ color: '#fbbf24' }}>{g.monthLabel || g.monthKey}</span>
                        </div>
                        <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                          {g.description || 'Récompenses officielles Dark Wolf Team pour les premiers du mois.'}
                        </div>
                        <div style={{ fontSize: '11px', color: '#38bdf8', fontWeight: '700', marginTop: '2px' }}>
                          Bonus attribué : +{g.bonusPoints || 0} Points Meute & +{g.bonusXP || 0} XP
                        </div>
                      </div>
                    </div>

                    {canClaim && (
                      <button
                        type="button"
                        disabled={claimingId === g._id}
                        onClick={() => handleClaim(g._id)}
                        className="btn-rejoindre"
                        style={{ padding: '8px 16px', fontSize: '12px', background: '#16a34a', borderColor: '#22c55e' }}
                      >
                        {claimingId === g._id ? 'Réclamation...' : 'Réclamer mon Gift !'}
                      </button>
                    )}

                    {alreadyClaimed && (
                      <span style={{ fontSize: '11px', fontWeight: '800', color: '#4ade80', background: 'rgba(34, 197, 94, 0.14)', border: '1px solid rgba(34, 197, 94, 0.45)', padding: '6px 12px', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <CheckCircle2 size={14} /> Gift Réclamé
                      </span>
                    )}
                  </div>

                  {/* Cartes des Vainqueurs #1 par Règle */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
                    {mWin?.gamertag && (
                      <div style={{ background: 'rgba(245, 158, 11, 0.08)', border: isMonthlyWinner ? '1px solid #22c55e' : '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '8px', padding: '10px 12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <Crown size={20} color="#f59e0b" style={{ flexShrink: 0 }} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '10px', fontWeight: '800', color: '#fbbf24', textTransform: 'uppercase' }}>
                            #1 Classement du Mois — {g.giftName}
                          </div>
                          <div style={{ fontSize: '14px', fontWeight: '900', color: '#fff' }}>
                            {mWin.gamertag} {isMonthlyWinner && '(VOUS)'}
                          </div>
                          <div style={{ fontSize: '11px', color: '#cbd5e1' }}>
                            {mWin.metricLabel}
                          </div>
                        </div>
                      </div>
                    )}

                    {qWin?.gamertag && (
                      <div style={{ background: 'rgba(34, 197, 94, 0.08)', border: isQuestsWinner ? '1px solid #22c55e' : '1px solid rgba(34, 197, 94, 0.3)', borderRadius: '8px', padding: '10px 12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <Award size={20} color="#22c55e" style={{ flexShrink: 0 }} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '10px', fontWeight: '800', color: '#4ade80', textTransform: 'uppercase' }}>
                            #1 Détermination des Quêtes — {g.questsGiftName || g.giftName}
                          </div>
                          <div style={{ fontSize: '14px', fontWeight: '900', color: '#fff' }}>
                            {qWin.gamertag} {isQuestsWinner && '(VOUS)'}
                          </div>
                          <div style={{ fontSize: '11px', color: '#cbd5e1' }}>
                            {qWin.metricLabel}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Course au #1 du Mois (visible dans Classement & Quêtes) */}
      {!compact && giftRankings && (
        <div className="dash-card">
          <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
            <span className="dash-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Award size={18} color="#22c55e" /> Classement Détermination des Quêtes — {giftRankings.monthLabel}
            </span>
            <span style={{ fontSize: '11px', color: '#94a3b8' }}>
              Le #1 remporte le Gift Quêtes lorsque l'admin le publie
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '10px' }}>
            {(giftRankings.questsTop5 || []).map((q, idx) => {
              const isMe = uid && String(q.userId) === uid;
              return (
                <div
                  key={String(q.userId)}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: isMe ? 'rgba(230, 0, 0, 0.12)' : '#070a12',
                    border: idx === 0 ? '1px solid rgba(34, 197, 94, 0.45)' : '1px solid #1e293b'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <strong style={{ color: idx === 0 ? '#4ade80' : '#94a3b8', fontSize: '13px' }}>#{idx + 1}</strong>
                    <span style={{ color: '#fff', fontWeight: '800', fontSize: '13px' }}>{q.gamertag}</span>
                    {isMe && <span style={{ fontSize: '9px', background: '#e60000', color: '#fff', padding: '1px 6px', borderRadius: '4px', fontWeight: '800' }}>MOI</span>}
                  </div>
                  <div style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: '700' }}>
                    {q.questsMonthCount} quête(s) ce mois • {q.questsTotalCount} total • {q.wolfXP} XP
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default PlayerGiftsShowcaseCard;
