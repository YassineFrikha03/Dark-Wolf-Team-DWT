import React, { useState, useEffect, useRef } from 'react';
import {
  Film,
  Play,
  Sparkles,
  Trophy,
  ExternalLink,
  Check,
  Clock,
  Video,
  FileText,
  Eye,
  Radio,
  User,
  Plus,
  Edit3,
  Trash2,
  Upload,
  X,
  Search,
  CheckCircle2
} from 'lucide-react';
import API from '../services/api';
import { SOCIAL_LINKS } from '../config/socialLinks';
import LiveMatchModal from './LiveMatchModal';
import NativeBroadcasterModal from './NativeBroadcasterModal';

const MatchHighlightsAdminSection = ({ matches = [], onRefreshMatches, showToast, openConfirm }) => {
  const [localMatches, setLocalMatches] = useState(Array.isArray(matches) ? matches : []);
  const [selectedMatchId, setSelectedMatchId] = useState(() => (Array.isArray(matches) && matches[0]?._id) || '');
  const [analyzingMatchId, setAnalyzingMatchId] = useState(null);
  const [publishingHighlightId, setPublishingHighlightId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Modale de prévisualisation du visionnage public (3 colonnes)
  const [previewMatch, setPreviewMatch] = useState(null);

  // Modale de Studio de Diffusion Natif
  const [showBroadcasterModal, setShowBroadcasterModal] = useState(false);

  // Modale de synchronisation YouTube
  const [youtubeModal, setYoutubeModal] = useState({
    isOpen: false,
    highlight: null,
    youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
  });

  // Modale de création / édition de highlight
  const [highlightModal, setHighlightModal] = useState({
    isOpen: false,
    isEditing: false,
    highlightId: null,
    title: '',
    description: '',
    player: '',
    duration: '00:45',
    clipTimestamp: 'Action Clé',
    videoUrl: '',
    thumbnailUrl: '',
    impactScore: 95,
    category: 'Action Clé'
  });
  const [uploadingClip, setUploadingClip] = useState(false);
  const clipFileInputRef = useRef(null);
  const autoAnalyzedRef = useRef({});

  // Synchroniser la liste des matches lors du rafraîchissement des props
  useEffect(() => {
    if (Array.isArray(matches) && matches.length > 0) {
      setLocalMatches(matches);
      if (!selectedMatchId) {
        setSelectedMatchId(matches[0]._id);
      }
    }
  }, [matches]);

  // Matchs filtrés
  const safeMatches = Array.isArray(localMatches) ? localMatches : [];
  const filteredMatches = safeMatches.filter((m) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    const opp = (m?.opponent || '').toLowerCase();
    const tour = (m?.tournamentName || '').toLowerCase();
    const g = (m?.game || '').toLowerCase();
    return opp.includes(q) || tour.includes(q) || g.includes(q);
  });

  // Match actuellement sélectionné
  const currentMatch =
    safeMatches.find((m) => m?._id === selectedMatchId) ||
    filteredMatches[0] ||
    safeMatches[0] ||
    null;

  // Lancer l'analyse automatique et la création des 2 à 3 highlights
  const handleRunAnalysis = async (matchId) => {
    if (!matchId) return;
    try {
      setAnalyzingMatchId(matchId);
      const res = await API.post(`/matches/${matchId}/analyze`);
      if (res.data?.success && res.data?.match) {
        setLocalMatches((prev) =>
          prev.map((m) => (m._id === matchId ? res.data.match : m))
        );
        showToast?.('2 à 3 highlights authentiques générés avec succès', 'success');
        if (onRefreshMatches) {
          onRefreshMatches();
        }
      }
    } catch (err) {
      console.error('Erreur analyse match :', err);
      showToast?.(err.response?.data?.message || 'Erreur lors de la génération des highlights', 'error');
    } finally {
      setAnalyzingMatchId(null);
    }
  };

  // Auto-génération silencieuse si le match sélectionné n'a aucun highlight
  useEffect(() => {
    if (!currentMatch?._id) return;
    const matchId = currentMatch._id;
    const hasHighlights = Array.isArray(currentMatch.analysis?.highlights) && currentMatch.analysis.highlights.length > 0;

    if (!hasHighlights && !analyzingMatchId && !autoAnalyzedRef.current[matchId]) {
      autoAnalyzedRef.current[matchId] = true;
      handleRunAnalysis(matchId);
    }
  }, [selectedMatchId, currentMatch?._id]);

  // Ouvrir formulaire de création manuelle
  const handleOpenCreateHighlight = () => {
    if (!currentMatch) return;
    const currentCount = currentMatch?.analysis?.highlights?.length || 0;
    if (currentCount >= 3) {
      showToast?.('Ce match possède déjà le maximum de 3 highlights. Supprimez-en un pour en ajouter un autre.', 'error');
      return;
    }

    const defaultPlayer = currentMatch.mvp || (currentMatch.confirmedPlayers && currentMatch.confirmedPlayers[0]) || 'Joueur DWT';
    setHighlightModal({
      isOpen: true,
      isEditing: false,
      highlightId: null,
      title: '',
      description: '',
      player: defaultPlayer,
      duration: '00:45',
      clipTimestamp: 'Action Clé',
      videoUrl: currentMatch.vodUrl || currentMatch.streamUrl || '',
      thumbnailUrl: currentMatch.opponentLogo || '/backgrounds/bg-red-moon-pack.png',
      impactScore: 95,
      category: 'Action Clé'
    });
  };

  // Ouvrir formulaire d'édition
  const handleOpenEditHighlight = (hl) => {
    setHighlightModal({
      isOpen: true,
      isEditing: true,
      highlightId: hl.highlightId,
      title: hl.title || '',
      description: hl.description || '',
      player: hl.player || '',
      duration: hl.duration || '00:45',
      clipTimestamp: hl.clipTimestamp || 'Action Clé',
      videoUrl: hl.videoUrl || '',
      thumbnailUrl: hl.thumbnailUrl || '',
      impactScore: hl.impactScore || 90,
      category: hl.category || 'Action Clé'
    });
  };

  // Sauvegarder (Créer ou Modifier)
  const handleSaveHighlight = async (e) => {
    e.preventDefault();
    if (!currentMatch) return;

    if (!highlightModal.title || !highlightModal.title.trim()) {
      showToast?.('Le titre du highlight est obligatoire', 'error');
      return;
    }

    try {
      const payload = {
        title: highlightModal.title.trim(),
        description: highlightModal.description.trim(),
        player: highlightModal.player.trim(),
        duration: highlightModal.duration,
        clipTimestamp: highlightModal.clipTimestamp,
        videoUrl: highlightModal.videoUrl || currentMatch?.vodUrl || currentMatch?.streamUrl || '',
        thumbnailUrl: highlightModal.thumbnailUrl || currentMatch?.opponentLogo || '/backgrounds/bg-red-moon-pack.png',
        impactScore: Number(highlightModal.impactScore) || 90,
        category: highlightModal.category
      };

      let res;
      if (highlightModal.isEditing) {
        res = await API.put(`/matches/${currentMatch._id}/highlights/${highlightModal.highlightId}`, payload);
      } else {
        res = await API.post(`/matches/${currentMatch._id}/highlights`, payload);
      }

      if (res.data?.success && res.data?.match) {
        setLocalMatches((prev) =>
          prev.map((m) => (m._id === currentMatch._id ? res.data.match : m))
        );
        showToast?.(highlightModal.isEditing ? 'Highlight modifié avec succès' : 'Nouveau highlight créé avec succès', 'success');
        setHighlightModal((prev) => ({ ...prev, isOpen: false }));
        if (onRefreshMatches) {
          onRefreshMatches();
        }
      }
    } catch (err) {
      console.error('Erreur enregistrement highlight :', err);
      showToast?.(err.response?.data?.message || 'Erreur lors de l\'enregistrement', 'error');
    }
  };

  // Supprimer un highlight
  const handleDeleteHighlight = (highlightId, title) => {
    if (!currentMatch) return;

    const executeDelete = async () => {
      try {
        const res = await API.delete(`/matches/${currentMatch._id}/highlights/${highlightId}`);
        if (res.data?.success && res.data?.match) {
          setLocalMatches((prev) =>
            prev.map((m) => (m._id === currentMatch._id ? res.data.match : m))
          );
          showToast?.('Highlight supprimé avec succès', 'success');
          if (onRefreshMatches) {
            onRefreshMatches();
          }
        }
      } catch (err) {
        console.error('Erreur suppression highlight :', err);
        showToast?.(err.response?.data?.message || 'Erreur lors de la suppression', 'error');
      }
    };

    if (openConfirm) {
      openConfirm({
        title: 'SUPPRIMER CE HIGHLIGHT ?',
        message: `Voulez-vous retirer le highlight « ${title || 'Sans titre'} » ?`,
        subtext: 'Vous pourrez en créer un nouveau ou régénérer les analyses.',
        confirmText: 'Supprimer',
        type: 'danger',
        onConfirm: executeDelete
      });
    } else {
      if (window.confirm(`Supprimer le highlight « ${title} » ?`)) {
        executeDelete();
      }
    }
  };

  // Upload vidéo extrait
  const handleUploadClip = async (file) => {
    if (!file) return;
    try {
      setUploadingClip(true);
      const formData = new FormData();
      formData.append('file', file);
      const res = await API.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const url = res.data?.path || res.data?.url;
      setHighlightModal((prev) => ({ ...prev, videoUrl: url }));
      showToast?.('Extrait vidéo téléversé avec succès', 'success');
    } catch (err) {
      console.error('Erreur upload extrait :', err);
      showToast?.('Erreur lors du téléversement du clip', 'error');
    } finally {
      setUploadingClip(false);
    }
  };

  // Publier un highlight
  const handlePublishHighlight = async (highlight, options = {}) => {
    if (!currentMatch) return;
    try {
      setPublishingHighlightId(highlight.highlightId);
      const payload = {
        publishToVideos: !!options.publishToVideos,
        publishToNews: !!options.publishToNews,
        publishToYoutube: !!options.publishToYoutube,
        customYoutubeUrl: options.customYoutubeUrl || highlight.youtubeUrl
      };

      const res = await API.post(`/matches/${currentMatch._id}/highlights/${highlight.highlightId}/publish`, payload);

      if (res.data?.success && res.data?.match) {
        setLocalMatches((prev) =>
          prev.map((m) => (m._id === currentMatch._id ? res.data.match : m))
        );

        let msg = 'Highlight publié avec succès';
        if (payload.publishToVideos && payload.publishToNews && payload.publishToYoutube) {
          msg = 'Highlight publié sur Vidéos, Article News généré et lié à YouTube avec succès';
        } else if (payload.publishToVideos) {
          msg = 'Highlight publié dans l\'espace Vidéos & Trailers';
        } else if (payload.publishToNews) {
          msg = 'Article de match généré dans l\'espace Actualités';
        } else if (payload.publishToYoutube) {
          msg = 'Highlight synchronisé avec la chaîne YouTube officielle';
        }

        showToast?.(msg, 'success');
        window.dispatchEvent(new Event('dwt_videos_updated'));
        window.dispatchEvent(new Event('dwt_news_updated'));

        if (onRefreshMatches) {
          onRefreshMatches();
        }
      }
    } catch (err) {
      console.error('Erreur publication highlight :', err);
      showToast?.(err.response?.data?.message || 'Erreur lors de la publication', 'error');
    } finally {
      setPublishingHighlightId(null);
    }
  };

  const highlightsList = Array.isArray(currentMatch?.analysis?.highlights) ? currentMatch.analysis.highlights : [];
  const playerStatsList = Array.isArray(currentMatch?.analysis?.playerStats) ? currentMatch.analysis.playerStats : [];
  const matchDateFormatted = currentMatch?.matchDate
    ? new Date(currentMatch.matchDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'Date à définir';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Modale Visionnage Public */}
      {previewMatch && (
        <LiveMatchModal
          match={previewMatch}
          isOpen={Boolean(previewMatch)}
          onClose={() => setPreviewMatch(null)}
        />
      )}

      {/* Modale Studio Diffusion Directe */}
      {showBroadcasterModal && currentMatch && (
        <NativeBroadcasterModal
          match={currentMatch}
          isOpen={showBroadcasterModal}
          onClose={() => setShowBroadcasterModal(false)}
          onMatchUpdated={onRefreshMatches}
          showToast={showToast}
        />
      )}

      {/* Modale Formulaire Highlight */}
      {highlightModal.isOpen && (
        <div
          className="dash-modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(3, 5, 10, 0.94)',
            backdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 99999,
            padding: '16px'
          }}
          onClick={() => setHighlightModal((prev) => ({ ...prev, isOpen: false }))}
        >
          <div
            className="dash-modal-box"
            style={{
              maxWidth: '620px',
              width: '100%',
              background: '#0a0e17',
              border: '1px solid rgba(230, 0, 0, 0.4)',
              borderRadius: '12px',
              padding: '24px',
              boxShadow: '0 20px 60px rgba(0,0,0,0.9)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: 'rgba(230,0,0,0.2)', border: '1px solid #e60000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Film size={18} color="#ff4d4d" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontFamily: '"Orbitron", sans-serif', fontSize: '15px', color: '#fff' }}>
                    {highlightModal.isEditing ? 'MODIFIER LE HIGHLIGHT' : 'CRÉER UN HIGHLIGHT'}
                  </h3>
                  <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                    Match : DWT vs {currentMatch?.opponent} ({currentMatch?.game}) • Maximum 3 highlights
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHighlightModal((prev) => ({ ...prev, isOpen: false }))}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveHighlight} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '800', marginBottom: '6px' }}>
                  TITRE DU HIGHLIGHT *
                </label>
                <input
                  type="text"
                  required
                  value={highlightModal.title}
                  onChange={(e) => setHighlightModal({ ...highlightModal, title: e.target.value })}
                  placeholder="Ex: Parade décisive à la 89e minute face à l'adversaire"
                  style={{
                    width: '100%',
                    background: '#05070d',
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    color: '#fff',
                    fontSize: '12px'
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '800', marginBottom: '6px' }}>
                    JOUEUR CLÉ
                  </label>
                  <input
                    type="text"
                    value={highlightModal.player}
                    onChange={(e) => setHighlightModal({ ...highlightModal, player: e.target.value })}
                    placeholder="Ex: CYRSO"
                    style={{
                      width: '100%',
                      background: '#05070d',
                      border: '1px solid rgba(255,255,255,0.15)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      color: '#fff',
                      fontSize: '12px'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '800', marginBottom: '6px' }}>
                    MOMENT / HORODATAGE
                  </label>
                  <input
                    type="text"
                    value={highlightModal.clipTimestamp}
                    onChange={(e) => setHighlightModal({ ...highlightModal, clipTimestamp: e.target.value })}
                    placeholder="Ex: 89e minute - 18:40"
                    style={{
                      width: '100%',
                      background: '#05070d',
                      border: '1px solid rgba(255,255,255,0.15)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      color: '#fff',
                      fontSize: '12px'
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '800', marginBottom: '6px' }}>
                    CATÉGORIE
                  </label>
                  <input
                    type="text"
                    value={highlightModal.category}
                    onChange={(e) => setHighlightModal({ ...highlightModal, category: e.target.value })}
                    placeholder="Ex: Arrêt Décisif, But, Clutch..."
                    style={{
                      width: '100%',
                      background: '#05070d',
                      border: '1px solid rgba(255,255,255,0.15)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      color: '#fff',
                      fontSize: '12px'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '800', marginBottom: '6px' }}>
                    DURÉE
                  </label>
                  <input
                    type="text"
                    value={highlightModal.duration}
                    onChange={(e) => setHighlightModal({ ...highlightModal, duration: e.target.value })}
                    placeholder="00:45"
                    style={{
                      width: '100%',
                      background: '#05070d',
                      border: '1px solid rgba(255,255,255,0.15)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      color: '#fff',
                      fontSize: '12px'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '800', marginBottom: '6px' }}>
                    IMPACT (SUR 100)
                  </label>
                  <input
                    type="number"
                    min="70"
                    max="100"
                    value={highlightModal.impactScore}
                    onChange={(e) => setHighlightModal({ ...highlightModal, impactScore: e.target.value })}
                    style={{
                      width: '100%',
                      background: '#05070d',
                      border: '1px solid rgba(255,255,255,0.15)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      color: '#fff',
                      fontSize: '12px'
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '800', marginBottom: '6px' }}>
                  SOURCE VIDÉO (LIEN OU TÉLÉVERSEMENT FICHIER)
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    value={highlightModal.videoUrl}
                    onChange={(e) => setHighlightModal({ ...highlightModal, videoUrl: e.target.value })}
                    placeholder="URL vidéo ou téléversez un extrait local"
                    style={{
                      flex: 1,
                      background: '#05070d',
                      border: '1px solid rgba(255,255,255,0.15)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      color: '#fff',
                      fontSize: '12px'
                    }}
                  />
                  <input
                    ref={clipFileInputRef}
                    type="file"
                    accept="video/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        handleUploadClip(e.target.files[0]);
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn-secondaire"
                    onClick={() => clipFileInputRef.current?.click()}
                    disabled={uploadingClip}
                    style={{ padding: '0 14px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}
                  >
                    <Upload size={13} />
                    <span>{uploadingClip ? 'Envoi...' : 'Fichier'}</span>
                  </button>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '800', marginBottom: '6px' }}>
                  DESCRIPTION DU HIGHLIGHT
                </label>
                <textarea
                  rows={3}
                  value={highlightModal.description}
                  onChange={(e) => setHighlightModal({ ...highlightModal, description: e.target.value })}
                  placeholder="Décrivez l'action en quelques mots clairs..."
                  style={{
                    width: '100%',
                    background: '#05070d',
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    color: '#fff',
                    fontSize: '12px',
                    resize: 'vertical'
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button
                  type="button"
                  className="btn-secondaire"
                  onClick={() => setHighlightModal((prev) => ({ ...prev, isOpen: false }))}
                  style={{ padding: '8px 16px', fontSize: '12px', cursor: 'pointer' }}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="btn-rejoindre"
                  style={{ padding: '8px 20px', fontSize: '12px', cursor: 'pointer' }}
                >
                  {highlightModal.isEditing ? 'Enregistrer' : 'Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modale YouTube */}
      {youtubeModal.isOpen && (
        <div
          className="dash-modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(3, 5, 10, 0.92)',
            backdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 99999,
            padding: '16px'
          }}
          onClick={() => setYoutubeModal({ isOpen: false, highlight: null, youtubeUrl: '' })}
        >
          <div
            className="dash-modal-box"
            style={{
              maxWidth: '540px',
              width: '100%',
              background: '#0a0e17',
              border: '1px solid rgba(230, 0, 0, 0.4)',
              borderRadius: '12px',
              padding: '24px'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: 'rgba(230,0,0,0.2)', border: '1px solid #e60000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Film size={18} color="#ff4d4d" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontFamily: '"Orbitron", sans-serif', fontSize: '15px', color: '#fff' }}>
                  SYNCHRONISER AVEC LA CHAÎNE YOUTUBE
                </h3>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                  Chaîne officielle Dark Wolf Team TV
                </span>
              </div>
            </div>

            <p style={{ fontSize: '12px', color: '#cbd5e1', lineHeight: 1.5, marginBottom: '16px' }}>
              Le highlight <strong>« {youtubeModal.highlight?.title} »</strong> sera lié à la chaîne YouTube officielle de la structure.
            </p>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '700', marginBottom: '6px' }}>
                URL DU REPLAY OU VIDÉO YOUTUBE :
              </label>
              <input
                type="text"
                value={youtubeModal.youtubeUrl}
                onChange={(e) => setYoutubeModal((prev) => ({ ...prev, youtubeUrl: e.target.value }))}
                placeholder="https://www.youtube.com/watch?v=..."
                style={{
                  width: '100%',
                  background: '#05070d',
                  border: '1px solid rgba(255,255,255,0.15)',
                  borderRadius: '8px',
                  padding: '10px 12px',
                  color: '#fff',
                  fontSize: '12px'
                }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
              <a
                href="https://studio.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ/videos/upload?d=pt"
                target="_blank"
                rel="noreferrer"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: '#ff4d4d', fontWeight: '700', textDecoration: 'none' }}
              >
                <ExternalLink size={13} />
                <span>Ouvrir l'outil de mise en ligne YouTube Studio</span>
              </a>
              <a
                href={SOCIAL_LINKS.youtube}
                target="_blank"
                rel="noreferrer"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: '#38bdf8', fontWeight: '700', textDecoration: 'none' }}
              >
                <ExternalLink size={13} />
                <span>Voir la chaîne officielle DWT</span>
              </a>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="btn-secondaire"
                onClick={() => setYoutubeModal({ isOpen: false, highlight: null, youtubeUrl: '' })}
                style={{ padding: '8px 16px', fontSize: '12px', cursor: 'pointer' }}
              >
                Annuler
              </button>
              <button
                type="button"
                className="btn-rejoindre"
                onClick={() => {
                  const hl = youtubeModal.highlight;
                  const url = youtubeModal.youtubeUrl;
                  setYoutubeModal({ isOpen: false, highlight: null, youtubeUrl: '' });
                  handlePublishHighlight(hl, { publishToYoutube: true, customYoutubeUrl: url });
                }}
                style={{ padding: '8px 18px', fontSize: '12px', cursor: 'pointer' }}
              >
                Confirmer la Synchronisation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SÉLECTEUR DE MATCH CLAIR ET INTUITIF */}
      <div className="dash-card" style={{ padding: '20px 24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px', marginBottom: '16px' }}>
          <div>
            <div style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '18px', fontWeight: '900', color: '#fff', letterSpacing: '0.04em' }}>
              CENTRE D'ANALYSE & HIGHLIGHTS
            </div>
            <div style={{ color: '#94a3b8', fontSize: '12px', marginTop: '3px' }}>
              Sélectionnez un match pour consulter ses 2 à 3 meilleurs moments, les publier sur le site ou les synchroniser avec YouTube.
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {currentMatch && (
              <button
                type="button"
                className="btn-rejoindre"
                onClick={() => handleRunAnalysis(currentMatch._id)}
                disabled={analyzingMatchId === currentMatch._id}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 18px', fontSize: '12px', cursor: 'pointer' }}
              >
                <Sparkles size={15} />
                <span>{analyzingMatchId === currentMatch._id ? 'Analyse en cours...' : 'Régénérer les Highlights'}</span>
              </button>
            )}

            <button
              type="button"
              className="btn-secondaire"
              onClick={handleOpenCreateHighlight}
              disabled={!currentMatch || highlightsList.length >= 3}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 16px', fontSize: '12px', cursor: 'pointer' }}
              title={highlightsList.length >= 3 ? 'Maximum de 3 highlights déjà atteint' : 'Ajouter un extrait personnalisé'}
            >
              <Plus size={15} />
              <span>Créer un Highlight ({highlightsList.length}/3)</span>
            </button>
          </div>
        </div>

        {/* Barre de sélection directe du match */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', background: '#070910', padding: '12px 16px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.06)' }}>
          <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Choisir le match :
          </span>

          <select
            value={currentMatch?._id || ''}
            onChange={(e) => setSelectedMatchId(e.target.value)}
            style={{
              flex: '1 1 280px',
              background: '#0d101a',
              border: '1px solid rgba(230, 0, 0, 0.4)',
              borderRadius: '8px',
              padding: '10px 14px',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: '700',
              cursor: 'pointer'
            }}
          >
            {safeMatches.map((m) => {
              const hCount = Array.isArray(m.analysis?.highlights) ? m.analysis.highlights.length : 0;
              return (
                <option key={m._id} value={m._id}>
                  DWT vs {m.opponent} • {m.game} ({m.scoreDWT || 0} - {m.scoreOpponent || 0}) • {hCount} highlight{hCount > 1 ? 's' : ''}
                </option>
              );
            })}
          </select>

          <div style={{ position: 'relative', flex: '0 1 200px' }}>
            <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
            <input
              type="text"
              placeholder="Filtrer..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                background: '#0d101a',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '8px',
                padding: '8px 10px 8px 30px',
                color: '#fff',
                fontSize: '11px'
              }}
            />
          </div>
        </div>
      </div>

      {/* FICHE RÉCAPITULATIVE DU MATCH ACTIF */}
      {currentMatch && (
        <div
          className="dash-card"
          style={{
            background: 'linear-gradient(135deg, #0e1320 0%, #070910 100%)',
            border: '1px solid rgba(230, 0, 0, 0.3)',
            borderRadius: '12px',
            padding: '20px 24px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                <span style={{ fontSize: '11px', color: '#38bdf8', fontWeight: '800', textTransform: 'uppercase', background: 'rgba(56, 189, 248, 0.1)', padding: '2px 8px', borderRadius: '4px' }}>
                  {currentMatch.game}
                </span>
                <span style={{ color: '#64748b' }}>•</span>
                <span style={{ fontSize: '12px', color: '#cbd5e1' }}>
                  {currentMatch.tournamentName || 'Tournoi Officiel'}
                </span>
                <span style={{ color: '#64748b' }}>•</span>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                  {matchDateFormatted}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'baseline', gap: '14px', flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontFamily: '"Orbitron", sans-serif', fontSize: '22px', fontWeight: '900', color: '#fff' }}>
                  DARK WOLF TEAM <span style={{ color: '#e60000' }}>{currentMatch.scoreDWT || 0}</span> : <span style={{ color: '#38bdf8' }}>{currentMatch.scoreOpponent || 0}</span> {currentMatch.opponent}
                </h2>
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: '800',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    textTransform: 'uppercase',
                    background: currentMatch.status === 'live' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(34, 197, 94, 0.2)',
                    color: currentMatch.status === 'live' ? '#ff4d4d' : '#22c55e'
                  }}
                >
                  {currentMatch.status === 'live' ? 'En Direct' : 'Match Terminé'}
                </span>
              </div>

              {currentMatch.mvp && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginTop: '8px', background: 'rgba(250, 204, 21, 0.1)', border: '1px solid rgba(250, 204, 21, 0.3)', padding: '4px 10px', borderRadius: '6px', fontSize: '11px', color: '#facc15', fontWeight: '800' }}>
                  <Trophy size={13} color="#facc15" />
                  <span>Joueur MVP : {currentMatch.mvp}</span>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-secondaire"
                onClick={() => setPreviewMatch(currentMatch)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 16px', fontSize: '12px', cursor: 'pointer' }}
              >
                <Eye size={14} color="#38bdf8" />
                <span>Visionnage Public</span>
              </button>

              <button
                type="button"
                className="btn-secondaire"
                onClick={() => setShowBroadcasterModal(true)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 16px', fontSize: '12px', cursor: 'pointer', background: 'rgba(230,0,0,0.1)', borderColor: '#e60000' }}
              >
                <Radio size={14} color="#ff4d4d" />
                <span>Studio Direct</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LISTE DES HIGHLIGHTS DU MATCH (2 À 3 MAXIMUM) */}
      <div className="dash-card" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <span className="dash-card-title">
              HIGHLIGHTS DU MATCH ({highlightsList.length} / 3 MAXIMUM)
            </span>
            <div style={{ color: '#94a3b8', fontSize: '12px', marginTop: '2px' }}>
              Moments clés réels générés selon les règles et scores authentiques de la rencontre.
            </div>
          </div>

          <span style={{ fontSize: '11px', color: '#e60000', fontWeight: '800', background: 'rgba(230,0,0,0.15)', padding: '5px 12px', borderRadius: '6px' }}>
            {highlightsList.length}/3 Highlights Actifs
          </span>
        </div>

        {highlightsList.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 20px', background: 'rgba(0,0,0,0.3)', borderRadius: '10px' }}>
            <Film size={40} color="#64748b" style={{ margin: '0 auto 12px' }} />
            <div style={{ fontSize: '15px', fontWeight: '800', color: '#fff', marginBottom: '6px' }}>
              Aucun highlight pour ce match pour le moment
            </div>
            <p style={{ color: '#94a3b8', fontSize: '12px', maxWidth: '460px', margin: '0 auto 18px', lineHeight: 1.5 }}>
              Cliquez ci-dessous pour calculer automatiquement les 2 à 3 actions décisives basées sur le score et le jeu de la rencontre.
            </p>
            {currentMatch && (
              <button
                type="button"
                className="btn-rejoindre"
                onClick={() => handleRunAnalysis(currentMatch._id)}
                disabled={analyzingMatchId === currentMatch._id}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '10px 22px', fontSize: '12px', cursor: 'pointer' }}
              >
                <Sparkles size={16} />
                <span>{analyzingMatchId === currentMatch._id ? 'Calcul en cours...' : 'Générer Automatiquement (2-3 Highlights)'}</span>
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
            {highlightsList.map((hl, index) => {
              const isPublishing = publishingHighlightId === hl.highlightId;

              return (
                <div
                  key={hl.highlightId || index}
                  style={{
                    background: '#090d16',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '12px',
                    padding: '18px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '14px',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.6)'
                  }}
                >
                  {/* Haut de la carte : Numéro, Catégorie, Durée */}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                      <span
                        style={{
                          background: '#e60000',
                          color: '#fff',
                          fontSize: '10px',
                          fontWeight: '900',
                          padding: '3px 8px',
                          borderRadius: '4px',
                          fontFamily: '"Orbitron", sans-serif'
                        }}
                      >
                        HIGHLIGHT #{index + 1}
                      </span>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '10px', background: 'rgba(230,0,0,0.15)', color: '#ff4d4d', padding: '2px 6px', borderRadius: '4px', fontWeight: '800' }}>
                          {hl.category || 'Action Clé'}
                        </span>
                        <span style={{ fontSize: '10px', background: 'rgba(255,255,255,0.06)', color: '#cbd5e1', padding: '2px 6px', borderRadius: '4px', fontWeight: '700' }}>
                          {hl.duration || '00:45'}
                        </span>
                      </div>
                    </div>

                    {/* Titre */}
                    <div style={{ fontSize: '14px', fontWeight: '800', color: '#fff', marginBottom: '8px', lineHeight: 1.4 }}>
                      {hl.title}
                    </div>

                    {/* Joueur et Horodatage */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '11px', color: '#38bdf8', fontWeight: '700', marginBottom: '10px' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <User size={12} />
                        {hl.player || 'Joueur DWT'}
                      </span>
                      <span style={{ color: '#64748b' }}>•</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#cbd5e1' }}>
                        <Clock size={12} />
                        {hl.clipTimestamp || 'Action Clé'}
                      </span>
                    </div>

                    {/* Description */}
                    <p style={{ fontSize: '12px', color: '#94a3b8', lineHeight: 1.5, margin: 0 }}>
                      {hl.description}
                    </p>

                    {/* Statuts de publication */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '12px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '10px' }}>
                      <span
                        style={{
                          fontSize: '9px',
                          fontWeight: '800',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: hl.isPublishedToVideos ? 'rgba(34, 197, 94, 0.2)' : 'rgba(255,255,255,0.05)',
                          color: hl.isPublishedToVideos ? '#22c55e' : '#64748b',
                          border: hl.isPublishedToVideos ? '1px solid rgba(34, 197, 94, 0.4)' : '1px solid transparent'
                        }}
                      >
                        {hl.isPublishedToVideos ? 'VIDÉO PUBLIÉE' : 'NON PUBLIÉ VIDÉO'}
                      </span>

                      <span
                        style={{
                          fontSize: '9px',
                          fontWeight: '800',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: hl.isPublishedToNews ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255,255,255,0.05)',
                          color: hl.isPublishedToNews ? '#38bdf8' : '#64748b',
                          border: hl.isPublishedToNews ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid transparent'
                        }}
                      >
                        {hl.isPublishedToNews ? 'ARTICLE NEWS CRÉÉ' : 'AUCUN ARTICLE'}
                      </span>

                      <span
                        style={{
                          fontSize: '9px',
                          fontWeight: '800',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: hl.isPublishedToYoutube ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255,255,255,0.05)',
                          color: hl.isPublishedToYoutube ? '#ff4d4d' : '#64748b',
                          border: hl.isPublishedToYoutube ? '1px solid rgba(239, 68, 68, 0.4)' : '1px solid transparent'
                        }}
                      >
                        {hl.isPublishedToYoutube ? 'YOUTUBE LIÉ' : 'NON LIÉ YOUTUBE'}
                      </span>
                    </div>
                  </div>

                  {/* Actions de publication et gestion */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '12px' }}>
                    {/* Boutons Vidéo & Article */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn-secondaire"
                        onClick={() => handlePublishHighlight(hl, { publishToVideos: true })}
                        disabled={isPublishing}
                        style={{ padding: '7px 8px', fontSize: '11px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', cursor: 'pointer' }}
                        title="Publier cet extrait dans la galerie Vidéos du site"
                      >
                        <Video size={13} color="#22c55e" />
                        <span>{hl.isPublishedToVideos ? 'Republier Vidéo' : 'Publier Vidéo'}</span>
                      </button>

                      <button
                        type="button"
                        className="btn-secondaire"
                        onClick={() => handlePublishHighlight(hl, { publishToNews: true })}
                        disabled={isPublishing}
                        style={{ padding: '7px 8px', fontSize: '11px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', cursor: 'pointer' }}
                        title="Générer un article de match dans l'espace Actualités"
                      >
                        <FileText size={13} color="#38bdf8" />
                        <span>{hl.isPublishedToNews ? 'Régénérer Article' : 'Générer Article'}</span>
                      </button>
                    </div>

                    {/* Boutons YouTube & Tout Publier */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn-secondaire"
                        onClick={() => setYoutubeModal({ isOpen: true, highlight: hl, youtubeUrl: hl.youtubeUrl || 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ' })}
                        disabled={isPublishing}
                        style={{ padding: '7px 8px', fontSize: '11px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', cursor: 'pointer' }}
                        title="Lier à la chaîne YouTube officielle"
                      >
                        <Film size={13} color="#ff4d4d" />
                        <span>Lier YouTube</span>
                      </button>

                      <button
                        type="button"
                        className="btn-rejoindre"
                        onClick={() => handlePublishHighlight(hl, { publishToVideos: true, publishToNews: true, publishToYoutube: true })}
                        disabled={isPublishing}
                        style={{ padding: '7px 8px', fontSize: '11px', fontWeight: '800', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', cursor: 'pointer' }}
                        title="Publier sur Vidéos, Actualités et lier à YouTube d'un seul clic"
                      >
                        <Sparkles size={13} />
                        <span>Tout Publier (1 Clic)</span>
                      </button>
                    </div>

                    {/* Modifier / Supprimer */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2px' }}>
                      <button
                        type="button"
                        onClick={() => handleOpenEditHighlight(hl)}
                        style={{ background: 'transparent', border: 'none', color: '#38bdf8', fontSize: '11px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', padding: '2px 4px' }}
                      >
                        <Edit3 size={11} />
                        <span>Modifier</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteHighlight(hl.highlightId, hl.title)}
                        style={{ background: 'transparent', border: 'none', color: '#ef4444', fontSize: '11px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', padding: '2px 4px' }}
                      >
                        <Trash2 size={11} />
                        <span>Supprimer</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* STATISTIQUES TACTIQUES DES JOUEURS (SIMPLIFIÉES ET LISIBLES) */}
      {playerStatsList.length > 0 && currentMatch && (
        <div className="dash-card" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <span className="dash-card-title">
                STATISTIQUES DES JOUEURS ({playerStatsList.length} JOUEURS)
              </span>
              <div style={{ color: '#94a3b8', fontSize: '12px', marginTop: '2px' }}>
                Données individuelles issues de la confrontation {currentMatch.game} face à {currentMatch.opponent}.
              </div>
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: '#64748b', textTransform: 'uppercase', fontSize: '10px' }}>
                  <th style={{ padding: '8px 12px' }}>Joueur</th>
                  <th style={{ padding: '8px 12px' }}>Équipe</th>
                  <th style={{ padding: '8px 12px' }}>Rôle / Poste</th>
                  <th style={{ padding: '8px 12px', textAlign: 'center' }}>K / D / A</th>
                  <th style={{ padding: '8px 12px', textAlign: 'center' }}>Note Match</th>
                </tr>
              </thead>
              <tbody>
                {playerStatsList.map((p, idx) => (
                  <tr
                    key={p._id || idx}
                    style={{
                      borderBottom: '1px solid rgba(255,255,255,0.04)',
                      background: p.team === 'DWT' ? 'rgba(230,0,0,0.03)' : 'transparent'
                    }}
                  >
                    <td style={{ padding: '10px 12px', fontWeight: '800', color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span>{p.gamertag}</span>
                      {p.mvpBadge && (
                        <span style={{ background: '#e60000', color: '#fff', fontSize: '9px', padding: '1px 5px', borderRadius: '3px', fontWeight: '900' }}>
                          MVP
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '10px 12px', color: p.team === 'DWT' ? '#22c55e' : '#94a3b8', fontWeight: '700' }}>
                      {p.team === 'DWT' ? 'Dark Wolf Team' : currentMatch.opponent}
                    </td>
                    <td style={{ padding: '10px 12px', color: '#38bdf8' }}>
                      {p.agentOrChampion || 'Titulaire'}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'center', color: '#fff', fontWeight: '700' }}>
                      {p.kills || 0} / {p.deaths || 0} / {p.assists || 0}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'center', color: '#facc15', fontWeight: '800' }}>
                      {p.rating ? `${p.rating}/10` : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default MatchHighlightsAdminSection;
