import React, { useState, useEffect, useRef } from 'react';
import {
  Gift,
  Crown,
  Trophy,
  Award,
  Plus,
  Send,
  Edit3,
  Trash2,
  RefreshCw,
  Upload,
  CheckCircle2,
  Clock,
  X,
  Calendar
} from 'lucide-react';
import API from '../services/api';
import { getImageUrl } from '../utils/imageUrl';

const RULE_LABELS = {
  both_firsts: 'Les Deux Règles (#1 Classement du Mois + #1 Détermination des Quêtes)',
  monthly_leaderboard_first: '1er du Classement Mensuel',
  quests_first: '1er de Détermination des Quêtes'
};

const getDefaultMonthKey = () => {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
};

const GiftsAdminSection = ({ showToast, openConfirm }) => {
  const [selectedMonth, setSelectedMonth] = useState(getDefaultMonthKey());
  const [giftsList, setGiftsList] = useState([]);
  const [rankings, setRankings] = useState(null);
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [editingGift, setEditingGift] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const fileInputRef = useRef(null);

  const [formData, setFormData] = useState({
    title: '',
    giftName: '',
    questsGiftName: '',
    description: '',
    ruleType: 'both_firsts',
    monthKey: getDefaultMonthKey(),
    imageUrl: '',
    bonusPoints: 200,
    bonusXP: 150,
    plannedPublishDate: new Date().toISOString().slice(0, 10)
  });

  const loadGiftData = async (month = selectedMonth) => {
    setLoading(true);
    try {
      const [gRes, rRes] = await Promise.all([
        API.get('/gifts').catch(() => ({ data: { gifts: [] } })),
        API.get(`/gifts/rankings?month=${encodeURIComponent(month)}`).catch(() => ({ data: null }))
      ]);
      setGiftsList(gRes.data?.gifts || []);
      if (rRes.data?.success) setRankings(rRes.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGiftData(selectedMonth);
  }, [selectedMonth]);

  const handleOpenCreate = () => {
    setEditingGift(null);
    setFormData({
      title: `Récompenses Officielle ${rankings?.monthLabel || selectedMonth}`,
      giftName: 'Casque Gaming Pro + Pack Wolf Alpha',
      questsGiftName: 'Maillot DWT Pro Collector + Pack Wolf',
      description: 'Récompenses officielles attribuées au #1 du classement mensuel ainsi qu au #1 du classement de détermination des quêtes.',
      ruleType: 'both_firsts',
      monthKey: selectedMonth,
      imageUrl: '',
      bonusPoints: 250,
      bonusXP: 200,
      plannedPublishDate: new Date().toISOString().slice(0, 10)
    });
    setShowModal(true);
  };

  const handleOpenEdit = (gift) => {
    setEditingGift(gift);
    setFormData({
      title: gift.title || '',
      giftName: gift.giftName || '',
      questsGiftName: gift.questsGiftName || '',
      description: gift.description || '',
      ruleType: gift.ruleType || 'both_firsts',
      monthKey: gift.monthKey || selectedMonth,
      imageUrl: gift.imageUrl || '',
      bonusPoints: gift.bonusPoints ?? 200,
      bonusXP: gift.bonusXP ?? 150,
      plannedPublishDate: gift.plannedPublishDate
        ? new Date(gift.plannedPublishDate).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10)
    });
    setShowModal(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await API.post('/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const url = res.data?.fileUrl || res.data?.filePath || res.data?.url;
      if (url) {
        setFormData((prev) => ({ ...prev, imageUrl: url }));
        showToast('Image du gift téléversée !', 'success');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors du téléversement de l image', 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveGift = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingGift) {
        const res = await API.put(`/gifts/${editingGift._id}`, formData);
        showToast(res.data?.message || 'Planification mise à jour', 'success');
      } else {
        const res = await API.post('/gifts', formData);
        showToast(res.data?.message || 'Gift planifié avec succès', 'success');
      }
      setShowModal(false);
      setEditingGift(null);
      await loadGiftData(selectedMonth);
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de la sauvegarde du gift', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishGift = (gift) => {
    openConfirm({
      title: 'Publier ce Gift aux Espaces Joueurs ?',
      message: `Annoncer officiellement "${gift.title}" (${gift.monthLabel || gift.monthKey}) dans tous les Espaces Joueurs ?`,
      subtext: 'Le #1 du Classement du Mois et le #1 des Quêtes seront calculés en temps réel, annoncés dans chaque Espace Joueur et notifiés par email.',
      confirmText: 'Publier & Annoncer aux Joueurs',
      type: 'info',
      onConfirm: async () => {
        try {
          const res = await API.post(`/gifts/${gift._id}/publish`);
          showToast(res.data?.message || 'Gift publié dans tous les espaces joueurs !', 'success', 6000);
          window.dispatchEvent(new Event('dwt_gifts_updated'));
          await loadGiftData(selectedMonth);
        } catch (err) {
          showToast(err.response?.data?.message || 'Erreur lors de la publication du gift', 'error');
        }
      }
    });
  };

  const handleDeleteGift = (gift) => {
    openConfirm({
      title: 'Supprimer cette planification ?',
      message: `Supprimer "${gift.title}" ?`,
      confirmText: 'Supprimer',
      type: 'danger',
      onConfirm: async () => {
        try {
          await API.delete(`/gifts/${gift._id}`);
          showToast('Plan de gift supprimé.', 'success');
          await loadGiftData(selectedMonth);
        } catch (err) {
          showToast(err.response?.data?.message || 'Erreur lors de la suppression', 'error');
        }
      }
    });
  };

  const monthlyTop5 = rankings?.monthlyTop5 || [];
  const questsTop5 = rankings?.questsTop5 || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* En-tête Planification Gifts */}
      <div className="dash-card">
        <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <span className="dash-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Gift size={20} color="#f59e0b" /> Planification des Gifts & Récompenses Mensuelles
            </span>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
              Règles officielles : récompensez le <strong>1er du Classement Mensuel</strong> et le <strong>1er de Détermination des Quêtes</strong>, puis publiez l'annonce dans chaque Espace Joueur.
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#070a12', border: '1px solid #1e293b', borderRadius: '8px', padding: '5px 10px' }}>
              <Calendar size={14} color="#38bdf8" />
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                style={{ background: 'none', border: 'none', color: '#fff', fontSize: '12px', fontWeight: '700' }}
              />
            </div>
            <button
              type="button"
              className="btn-dash-approve"
              onClick={() => loadGiftData(selectedMonth)}
              style={{ padding: '7px 10px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <RefreshCw size={13} />
              <span>Actualiser</span>
            </button>
            <button
              type="button"
              className="btn-rejoindre"
              onClick={handleOpenCreate}
              style={{ padding: '8px 16px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <Plus size={15} />
              <span>Planifier un Gift</span>
            </button>
          </div>
        </div>
      </div>

      {/* Aperçu Temps Réel des Deux #1 Éligibles pour le mois sélectionné */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
        {/* Règle 1 : 1er du Classement du Mois */}
        <div className="dash-card" style={{ borderColor: 'rgba(245, 158, 11, 0.35)' }}>
          <div className="dash-card-header">
            <span className="dash-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#fbbf24' }}>
              <Crown size={18} color="#f59e0b" /> Règle 1 : #1 Classement ({rankings?.monthLabel || selectedMonth})
            </span>
          </div>

          {rankings?.monthlyFirst ? (
            <div style={{ background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '10px', padding: '12px', marginTop: '10px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <img
                src={getImageUrl(rankings.monthlyFirst.avatar) || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(rankings.monthlyFirst.gamertag)}`}
                alt={rankings.monthlyFirst.gamertag}
                style={{ width: '44px', height: '44px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #f59e0b' }}
              />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '14px', fontWeight: '900', color: '#fff' }}>{rankings.monthlyFirst.gamertag}</div>
                <div style={{ fontSize: '11px', color: '#fbbf24', fontWeight: '700' }}>
                  {rankings.monthlyFirst.metricLabel} • Rang {rankings.monthlyFirst.wolfRank}
                </div>
              </div>
              <span style={{ fontSize: '10px', background: '#f59e0b', color: '#000', fontWeight: '900', padding: '3px 8px', borderRadius: '6px' }}>
                #1 MOIS
              </span>
            </div>
          ) : (
            <div className="dash-empty-state">Aucun joueur classé ce mois.</div>
          )}

          {monthlyTop5.length > 1 && (
            <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', color: '#94a3b8' }}>
              {monthlyTop5.slice(1, 5).map((u, idx) => (
                <div key={String(u.userId)} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 8px', background: '#070a12', borderRadius: '5px' }}>
                  <span>#{idx + 2} {u.gamertag}</span>
                  <strong style={{ color: '#cbd5e1' }}>{u.wolfPoints} pts ({u.pointsWon} prono)</strong>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Règle 2 : 1er Classement Détermination des Quêtes */}
        <div className="dash-card" style={{ borderColor: 'rgba(34, 197, 94, 0.35)' }}>
          <div className="dash-card-header">
            <span className="dash-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#4ade80' }}>
              <Award size={18} color="#22c55e" /> Règle 2 : #1 Détermination des Quêtes
            </span>
          </div>

          {rankings?.questsFirst ? (
            <div style={{ background: 'rgba(34, 197, 94, 0.08)', border: '1px solid rgba(34, 197, 94, 0.3)', borderRadius: '10px', padding: '12px', marginTop: '10px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <img
                src={getImageUrl(rankings.questsFirst.avatar) || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(rankings.questsFirst.gamertag)}`}
                alt={rankings.questsFirst.gamertag}
                style={{ width: '44px', height: '44px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #22c55e' }}
              />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '14px', fontWeight: '900', color: '#fff' }}>{rankings.questsFirst.gamertag}</div>
                <div style={{ fontSize: '11px', color: '#4ade80', fontWeight: '700' }}>
                  {rankings.questsFirst.metricLabel}
                </div>
              </div>
              <span style={{ fontSize: '10px', background: '#22c55e', color: '#000', fontWeight: '900', padding: '3px 8px', borderRadius: '6px' }}>
                #1 QUÊTES
              </span>
            </div>
          ) : (
            <div className="dash-empty-state">Aucune quête complétée ce mois.</div>
          )}

          {questsTop5.length > 1 && (
            <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', color: '#94a3b8' }}>
              {questsTop5.slice(1, 5).map((u, idx) => (
                <div key={String(u.userId)} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 8px', background: '#070a12', borderRadius: '5px' }}>
                  <span>#{idx + 2} {u.gamertag}</span>
                  <strong style={{ color: '#cbd5e1' }}>{u.questsMonthCount} quête(s) mois ({u.questsTotalCount} total)</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Liste des Campagnes & Planifications Gifts */}
      <div className="dash-card">
        <div className="dash-card-header">
          <span className="dash-card-title">Plans de Gifts & Annonces ({giftsList.length})</span>
        </div>

        {loading ? (
          <div className="dash-empty-state">Chargement des planifications...</div>
        ) : giftsList.length === 0 ? (
          <div className="dash-empty-state">
            Aucun gift planifié pour le moment. Cliquez sur "Planifier un Gift" pour configurer les récompenses du mois.
          </div>
        ) : (
          <div className="dash-list-col" style={{ marginTop: '12px' }}>
            {giftsList.map((g) => {
              const isPublished = g.status === 'published';
              const mWin = g.winners?.monthlyLeaderboardFirst;
              const qWin = g.winners?.questsFirst;
              return (
                <div
                  key={g._id}
                  className="dash-list-item-row"
                  style={{
                    borderLeft: isPublished ? '4px solid #22c55e' : '4px solid #f59e0b',
                    alignItems: 'flex-start'
                  }}
                >
                  <div className="dash-item-left" style={{ flex: 1 }}>
                    <div className="dash-wolf-badge-tiny" style={{ background: isPublished ? 'rgba(34,197,94,0.16)' : 'rgba(245,158,11,0.16)', overflow: 'hidden' }}>
                      {g.imageUrl ? (
                        <img src={getImageUrl(g.imageUrl)} alt={g.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        <Gift size={18} color={isPublished ? '#22c55e' : '#f59e0b'} />
                      )}
                    </div>

                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span className="dash-item-title">{g.title}</span>
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: '800',
                            padding: '2px 8px',
                            borderRadius: '10px',
                            background: isPublished ? 'rgba(34,197,94,0.16)' : 'rgba(245,158,11,0.16)',
                            border: isPublished ? '1px solid #22c55e' : '1px solid #f59e0b',
                            color: isPublished ? '#4ade80' : '#fbbf24'
                          }}
                        >
                          {isPublished ? 'PUBLIÉ AUX ESPACES JOUEURS' : 'PLANIFIÉ (BROUILLON)'}
                        </span>
                        <span style={{ fontSize: '11px', color: '#38bdf8', fontWeight: '700' }}>
                          {g.monthLabel || g.monthKey}
                        </span>
                      </div>

                      <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '4px' }}>
                        Règle : <strong>{RULE_LABELS[g.ruleType] || g.ruleType}</strong> • Cadeau principal : <strong style={{ color: '#fbbf24' }}>{g.giftName}</strong>
                        {g.questsGiftName && g.ruleType === 'both_firsts' && ` • Cadeau Quêtes : ${g.questsGiftName}`}
                        {' '}• Bonus : <strong style={{ color: '#38bdf8' }}>+{g.bonusPoints} pts / +{g.bonusXP} XP</strong>
                      </div>

                      {g.description && (
                        <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '3px' }}>{g.description}</div>
                      )}

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
                        {mWin?.gamertag && (
                          <span style={{ fontSize: '11px', padding: '4px 10px', borderRadius: '8px', background: 'rgba(245,158,11,0.14)', border: '1px solid rgba(245,158,11,0.45)', color: '#fbbf24', fontWeight: '700' }}>
                            #1 Mois : {mWin.gamertag} ({mWin.claimed ? 'Réclamé ✓' : isPublished ? 'Annoncé' : 'Pressenti'})
                          </span>
                        )}
                        {qWin?.gamertag && (
                          <span style={{ fontSize: '11px', padding: '4px 10px', borderRadius: '8px', background: 'rgba(34,197,94,0.14)', border: '1px solid rgba(34,197,94,0.45)', color: '#4ade80', fontWeight: '700' }}>
                            #1 Quêtes : {qWin.gamertag} ({qWin.claimed ? 'Réclamé ✓' : isPublished ? 'Annoncé' : 'Pressenti'})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={() => handlePublishGift(g)}
                      style={{
                        padding: '7px 14px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: '800',
                        cursor: 'pointer',
                        background: isPublished ? 'rgba(56, 189, 248, 0.14)' : 'rgba(34, 197, 94, 0.2)',
                        border: isPublished ? '1px solid #38bdf8' : '1px solid #22c55e',
                        color: isPublished ? '#38bdf8' : '#4ade80',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px'
                      }}
                    >
                      {isPublished ? <CheckCircle2 size={13} /> : <Send size={13} />}
                      <span>{isPublished ? 'Republier Annonce' : 'Publier aux Espaces Joueurs'}</span>
                    </button>

                    <button
                      type="button"
                      className="btn-dash-approve"
                      style={{ padding: '6px 10px', fontSize: '11px' }}
                      onClick={() => handleOpenEdit(g)}
                    >
                      <Edit3 size={13} />
                    </button>

                    <button
                      type="button"
                      className="dash-more-btn"
                      onClick={() => handleDeleteGift(g)}
                      title="Supprimer ce gift"
                    >
                      <Trash2 size={15} color="#ff4d4d" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Planification / Édition d'un Gift */}
      {showModal && (
        <div
          className="dash-modal-backdrop"
          style={{ zIndex: 9999 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModal(false);
          }}
        >
          <div className="dash-modal-box" style={{ maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 className="dash-modal-title" style={{ margin: 0 }}>
                {editingGift ? `Modifier Gift : ${editingGift.title}` : 'Planifier un Gift Mensuel'}
              </h3>
              <button type="button" className="dash-more-btn" onClick={() => setShowModal(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveGift} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label">Titre de la campagne / annonce *</label>
                <input
                  type="text"
                  className="dash-form-input"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="dash-form-group" style={{ marginBottom: 0 }}>
                  <label className="dash-form-label">Règle d attribution *</label>
                  <select
                    className="dash-form-select"
                    value={formData.ruleType}
                    onChange={(e) => setFormData({ ...formData, ruleType: e.target.value })}
                  >
                    <option value="both_firsts">Les Deux (#1 Classement Mois + #1 Quêtes)</option>
                    <option value="monthly_leaderboard_first">Uniquement #1 Classement du Mois</option>
                    <option value="quests_first">Uniquement #1 Détermination des Quêtes</option>
                  </select>
                </div>

                <div className="dash-form-group" style={{ marginBottom: 0 }}>
                  <label className="dash-form-label">Mois concerné *</label>
                  <input
                    type="month"
                    className="dash-form-input"
                    value={formData.monthKey}
                    onChange={(e) => setFormData({ ...formData, monthKey: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label">
                  {formData.ruleType === 'quests_first' ? 'Cadeau pour le #1 des Quêtes *' : 'Cadeau principal (#1 Classement du Mois) *'}
                </label>
                <input
                  type="text"
                  className="dash-form-input"
                  value={formData.giftName}
                  onChange={(e) => setFormData({ ...formData, giftName: e.target.value })}
                  placeholder="Ex : Souris Esport Pro, Carte Cadeau 50 EUR, Maillot Flocage Or..."
                  required
                />
              </div>

              {formData.ruleType === 'both_firsts' && (
                <div className="dash-form-group" style={{ marginBottom: 0 }}>
                  <label className="dash-form-label">Cadeau dédié au #1 de Détermination des Quêtes</label>
                  <input
                    type="text"
                    className="dash-form-input"
                    value={formData.questsGiftName}
                    onChange={(e) => setFormData({ ...formData, questsGiftName: e.target.value })}
                    placeholder="Laissez vide pour attribuer le même cadeau ou précisez un lot dédié..."
                  />
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                <div className="dash-form-group" style={{ marginBottom: 0 }}>
                  <label className="dash-form-label">Bonus Points Meute</label>
                  <input
                    type="number"
                    min="0"
                    className="dash-form-input"
                    value={formData.bonusPoints}
                    onChange={(e) => setFormData({ ...formData, bonusPoints: e.target.value })}
                  />
                </div>
                <div className="dash-form-group" style={{ marginBottom: 0 }}>
                  <label className="dash-form-label">Bonus XP</label>
                  <input
                    type="number"
                    min="0"
                    className="dash-form-input"
                    value={formData.bonusXP}
                    onChange={(e) => setFormData({ ...formData, bonusXP: e.target.value })}
                  />
                </div>
                <div className="dash-form-group" style={{ marginBottom: 0 }}>
                  <label className="dash-form-label">Date prévue remise</label>
                  <input
                    type="date"
                    className="dash-form-input"
                    value={formData.plannedPublishDate}
                    onChange={(e) => setFormData({ ...formData, plannedPublishDate: e.target.value })}
                  />
                </div>
              </div>

              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label">Image du Cadeau (Optionnel)</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="file"
                    accept="image/*"
                    ref={fileInputRef}
                    style={{ display: 'none' }}
                    onChange={handleImageUpload}
                  />
                  <button
                    type="button"
                    className="btn-dash-approve"
                    disabled={uploadingImg}
                    onClick={() => fileInputRef.current?.click()}
                    style={{ padding: '7px 12px', fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                  >
                    <Upload size={13} />
                    <span>{uploadingImg ? 'Envoi...' : 'Importer Image'}</span>
                  </button>
                  <input
                    type="text"
                    className="dash-form-input"
                    value={formData.imageUrl}
                    onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                    placeholder="Ou URL d image..."
                    style={{ flex: 1 }}
                  />
                </div>
              </div>

              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label">Description & Détails d'attribution</label>
                <textarea
                  rows={3}
                  className="dash-form-textarea"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div className="dash-modal-btn-row">
                <button type="button" className="btn-dash-approve" onClick={() => setShowModal(false)}>
                  Annuler
                </button>
                <button type="submit" className="btn-dash-reject" disabled={submitting}>
                  {submitting ? 'Enregistrement...' : editingGift ? 'Mettre à jour' : 'Enregistrer la Planification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GiftsAdminSection;
