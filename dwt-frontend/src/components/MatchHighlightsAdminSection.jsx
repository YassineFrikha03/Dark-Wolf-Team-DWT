import React, { useState, useEffect, useRef } from 'react';
import {
  Film,
  Play,
  Sparkles,
  Trophy,
  ExternalLink,
  Clock,
  Video,
  FileText,
  Eye,
  Radio,
  User,
  Users,
  Calendar,
  Plus,
  Edit3,
  Trash2,
  Upload,
  X,
  Search,
  Award,
  CheckCircle2
} from 'lucide-react';
import API from '../services/api';
import { SOCIAL_LINKS } from '../config/socialLinks';
import LiveMatchModal from './LiveMatchModal';
import NativeBroadcasterModal from './NativeBroadcasterModal';
import { getCleanEmbedUrl } from './VideoPlayerModal';

const isNativeMediaUrl = (url = '') => {
  const clean = (url || '').trim().toLowerCase();
  return (
    clean.startsWith('blob:') ||
    clean.startsWith('data:video') ||
    clean.includes('/uploads/') ||
    /\.(mp4|webm|mkv|mov|m4v|ogg)(\?.*)?$/i.test(clean)
  );
};

const MatchHighlightsAdminSection = ({ matches = [], onRefreshMatches, showToast, openConfirm }) => {
  const [localMatches, setLocalMatches] = useState(Array.isArray(matches) ? matches : []);
  const [selectedMatchId, setSelectedMatchId] = useState(() => (Array.isArray(matches) && matches[0]?._id) || '');
  const [analyzingMatchId, setAnalyzingMatchId] = useState(null);
  const [publishingHighlightId, setPublishingHighlightId] = useState(null);
  const [closingMvpVoteId, setClosingMvpVoteId] = useState(null);
  const [activeVideoHighlightId, setActiveVideoHighlightId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Modale de prévisualisation du visionnage public (3 colonnes + Vote MVP)
  const [previewMatch, setPreviewMatch] = useState(null);

  // Modale de Studio de Diffusion Natif (Enregistrement Auto Live -> VOD)
  const [showBroadcasterModal, setShowBroadcasterModal] = useState(false);

  // Modale de synchronisation YouTube
  const [youtubeModal, setYoutubeModal] = useState({
    isOpen: false,
    highlight: null,
    youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
  });

  // Modale de création / édition manuelle de highlight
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

  // Déverrouiller systématiquement le scroll dès qu'aucune modale n'est ouverte ou au démontage
  useEffect(() => {
    if (!previewMatch && !showBroadcasterModal && !highlightModal.isOpen && !youtubeModal.isOpen) {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, [previewMatch, showBroadcasterModal, highlightModal.isOpen, youtubeModal.isOpen]);

  // Synchroniser la liste des matches avec les props
  useEffect(() => {
    if (Array.isArray(matches) && matches.length > 0) {
      setLocalMatches(matches);
      if (!selectedMatchId || !matches.some((m) => m._id === selectedMatchId)) {
        setSelectedMatchId(matches[0]._id);
      }
    }
  }, [matches]);

  const safeMatches = Array.isArray(localMatches) ? localMatches : [];
  const filteredMatches = safeMatches.filter((m) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    const opp = (m?.opponent || '').toLowerCase();
    const tour = (m?.tournamentName || '').toLowerCase();
    const g = (m?.game || '').toLowerCase();
    return opp.includes(q) || tour.includes(q) || g.includes(q);
  });

  const currentMatch =
    safeMatches.find((m) => m?._id === selectedMatchId) ||
    filteredMatches[0] ||
    safeMatches[0] ||
    null;

  // Lancer la génération automatique de l'analyse et des 2 à 3 highlights
  const handleRunAnalysis = async (matchId) => {
    if (!matchId) return;
    try {
      setAnalyzingMatchId(matchId);
      const res = await API.post(`/matches/${matchId}/analyze`);
      if (res.data?.success && res.data?.match) {
        setLocalMatches((prev) =>
          prev.map((m) => (m._id === matchId ? res.data.match : m))
        );
        showToast?.('2 à 3 highlights créés avec les données réelles du match', 'success');
        onRefreshMatches?.();
      }
    } catch (err) {
      console.error('Erreur analyse match :', err);
      showToast?.(err.response?.data?.message || 'Erreur lors de la génération des highlights', 'error');
    } finally {
      setAnalyzingMatchId(null);
    }
  };

  // Générer automatiquement si le match terminé sélectionné n'a pas encore de highlights
  useEffect(() => {
    if (!currentMatch?._id) return;
    const matchId = currentMatch._id;
    const hasHighlights = Array.isArray(currentMatch.analysis?.highlights) && currentMatch.analysis.highlights.length > 0;

    if (!hasHighlights && !analyzingMatchId && !autoAnalyzedRef.current[matchId]) {
      autoAnalyzedRef.current[matchId] = true;
      handleRunAnalysis(matchId);
    }
  }, [selectedMatchId, currentMatch?._id]);

  // Terminer le vote MVP (Joueurs + Visionnages) et afficher le MVP final
  const handleCloseMvpVote = async (matchId) => {
    if (!matchId) return;
    try {
      setClosingMvpVoteId(matchId);
      const res = await API.post(`/matches/${matchId}/mvp-vote/close`);
      if (res.data?.success && res.data?.match) {
        setLocalMatches((prev) =>
          prev.map((m) => (m._id === matchId ? res.data.match : m))
        );
        showToast?.(res.data.message || 'Vote MVP clôturé et MVP officiel affiché', 'success');
        onRefreshMatches?.();
      }
    } catch (err) {
      console.error('Erreur clôture vote MVP :', err);
      showToast?.(err.response?.data?.message || 'Erreur lors de la clôture du vote MVP', 'error');
    } finally {
      setClosingMvpVoteId(null);
    }
  };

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

      const res = highlightModal.isEditing
        ? await API.put(`/matches/${currentMatch._id}/highlights/${highlightModal.highlightId}`, payload)
        : await API.post(`/matches/${currentMatch._id}/highlights`, payload);

      if (res.data?.success && res.data?.match) {
        setLocalMatches((prev) =>
          prev.map((m) => (m._id === currentMatch._id ? res.data.match : m))
        );
        showToast?.(highlightModal.isEditing ? 'Highlight modifié avec succès' : 'Nouveau highlight créé avec succès', 'success');
        setHighlightModal((prev) => ({ ...prev, isOpen: false }));
        onRefreshMatches?.();
      }
    } catch (err) {
      console.error('Erreur enregistrement highlight :', err);
      showToast?.(err.response?.data?.message || 'Erreur lors de l\'enregistrement', 'error');
    }
  };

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
          onRefreshMatches?.();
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
    } else if (window.confirm(`Supprimer le highlight « ${title} » ?`)) {
      executeDelete();
    }
  };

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
        onRefreshMatches?.();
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
  const dwtMatchPlayers = playerStatsList.filter((p) => p.team === 'DWT').map((p) => p.gamertag);
  const matchPlayedBy =
    dwtMatchPlayers.length > 0
      ? dwtMatchPlayers
      : (Array.isArray(currentMatch?.confirmedPlayers) ? currentMatch.confirmedPlayers : []);

  const matchDateFormatted = currentMatch?.matchDate
    ? new Date(currentMatch.matchDate).toLocaleString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : 'Date à définir';

  const isMvpVoteClosed = currentMatch?.mvpVoting?.status === 'closed';
  const mvpVotes = Array.isArray(currentMatch?.mvpVoting?.votes) ? currentMatch.mvpVoting.votes : [];
  const playerVotesCount = mvpVotes.filter((v) => v.voterType === 'player').length;
  const viewerVotesCount = mvpVotes.filter((v) => v.voterType !== 'player').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Modale Visionnage Public (avec Vote MVP Joueurs & Visionnages) */}
      {previewMatch && (
        <LiveMatchModal
          match={previewMatch}
          isOpen={Boolean(previewMatch)}
          onClose={() => {
            setPreviewMatch(null);
            onRefreshMatches?.();
          }}
        />
      )}

      {/* Modale Studio Diffusion Directe (Enregistrement Auto du Match Live) */}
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
            padding: '16px',
            overflowY: 'auto'
          }}
          onClick={() => setHighlightModal((prev) => ({ ...prev, isOpen: false }))}
        >
          <div
            className="dash-modal-box"
            style={{
              maxWidth: '620px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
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
                  style={{ width: '100%', background: '#05070d', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', padding: '10px 12px', color: '#fff', fontSize: '12px' }}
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
                    style={{ width: '100%', background: '#05070d', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', padding: '10px 12px', color: '#fff', fontSize: '12px' }}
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
                    style={{ width: '100%', background: '#05070d', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', padding: '10px 12px', color: '#fff', fontSize: '12px' }}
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
                    placeholder="Ex: Arrêt Décisif, But, Clutch"
                    style={{ width: '100%', background: '#05070d', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', padding: '10px 12px', color: '#fff', fontSize: '12px' }}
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
                    style={{ width: '100%', background: '#05070d', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', padding: '10px 12px', color: '#fff', fontSize: '12px' }}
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
                    style={{ width: '100%', background: '#05070d', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', padding: '10px 12px', color: '#fff', fontSize: '12px' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '800', marginBottom: '6px' }}>
                  SOURCE VIDÉO (LIEN OU FICHIER ENREGISTRÉ)
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    value={highlightModal.videoUrl}
                    onChange={(e) => setHighlightModal({ ...highlightModal, videoUrl: e.target.value })}
                    placeholder="URL vidéo ou téléversez un extrait local"
                    style={{ flex: 1, background: '#05070d', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', padding: '10px 12px', color: '#fff', fontSize: '12px' }}
                  />
                  <input
                    ref={clipFileInputRef}
                    type="file"
                    accept="video/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      if (e.target.files?.[0]) handleUploadClip(e.target.files[0]);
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
                  style={{ width: '100%', background: '#05070d', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', padding: '10px 12px', color: '#fff', fontSize: '12px', resize: 'vertical' }}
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
            padding: '16px',
            overflowY: 'auto'
          }}
          onClick={() => setYoutubeModal({ isOpen: false, highlight: null, youtubeUrl: '' })}
        >
          <div
            className="dash-modal-box"
            style={{
              maxWidth: '540px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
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
              Le highlight <strong>« {youtubeModal.highlight?.title} »</strong> sera lié et publié sur la chaîne YouTube officielle.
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
                style={{ width: '100%', background: '#05070d', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', padding: '10px 12px', color: '#fff', fontSize: '12px' }}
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
                <span>Ouvrir YouTube Studio (Upload)</span>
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

      {/* BARRE COMPACTE : SÉLECTION DU MATCH & ENREGISTREMENT DIRECT */}
      <div className="dash-card" style={{ padding: '16px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: '1 1 320px', flexWrap: 'wrap' }}>
            <span style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '15px', fontWeight: '900', color: '#fff' }}>
              ESPACE HIGHLIGHTS & ANALYSE
            </span>

            <select
              value={currentMatch?._id || ''}
              onChange={(e) => {
                setSelectedMatchId(e.target.value);
                setActiveVideoHighlightId(null);
              }}
              style={{
                flex: '1 1 260px',
                background: '#0d101a',
                border: '1px solid rgba(230, 0, 0, 0.45)',
                borderRadius: '8px',
                padding: '8px 12px',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: '700',
                cursor: 'pointer'
              }}
            >
              {(filteredMatches.length > 0 ? filteredMatches : safeMatches).map((m) => {
                const hCount = Array.isArray(m.analysis?.highlights) ? m.analysis.highlights.length : 0;
                return (
                  <option key={m._id} value={m._id}>
                    DWT vs {m.opponent} • {m.game} ({m.scoreDWT || 0} - {m.scoreOpponent || 0}) • {hCount}/3 highlights
                  </option>
                );
              })}
            </select>

            <div style={{ position: 'relative', width: '160px' }}>
              <Search size={13} style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
              <input
                type="text"
                placeholder="Rechercher..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ width: '100%', background: '#0d101a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', padding: '7px 8px 7px 28px', color: '#fff', fontSize: '11px' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {currentMatch && (
              <>
                <button
                  type="button"
                  className="btn-secondaire"
                  onClick={() => setShowBroadcasterModal(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 12px', fontSize: '11px', cursor: 'pointer', background: 'rgba(230,0,0,0.12)', borderColor: '#e60000' }}
                  title="Lancer le direct et enregistrer automatiquement le match"
                >
                  <Radio size={13} color="#ff4d4d" />
                  <span>Direct & Record</span>
                </button>

                <button
                  type="button"
                  className="btn-secondaire"
                  onClick={() => setPreviewMatch(currentMatch)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 12px', fontSize: '11px', cursor: 'pointer' }}
                  title="Ouvrir le visionnage public avec vote MVP"
                >
                  <Eye size={13} color="#38bdf8" />
                  <span>Visionnage & Vote</span>
                </button>

                <button
                  type="button"
                  className="btn-rejoindre"
                  onClick={() => handleRunAnalysis(currentMatch._id)}
                  disabled={analyzingMatchId === currentMatch._id}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', fontSize: '11px', cursor: 'pointer' }}
                >
                  <Sparkles size={13} />
                  <span>{analyzingMatchId === currentMatch._id ? 'Création...' : 'Régénérer Highlights'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* INFORMATIONS COMPLÈTES DU MATCH : DATE, ENREGISTREMENT, JOUEURS, VOTE MVP */}
        {currentMatch && (
          <div
            style={{
              marginTop: '14px',
              paddingTop: '14px',
              borderTop: '1px solid rgba(255,255,255,0.06)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '12px',
              alignItems: 'center'
            }}
          >
            {/* Score + Date */}
            <div>
              <div style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '17px', fontWeight: '900', color: '#fff' }}>
                DWT <span style={{ color: '#e60000' }}>{currentMatch.scoreDWT || 0}</span> : <span style={{ color: '#38bdf8' }}>{currentMatch.scoreOpponent || 0}</span> {currentMatch.opponent}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>
                <Calendar size={12} color="#38bdf8" />
                <span>{matchDateFormatted}</span>
                <span>•</span>
                <span style={{ color: '#cbd5e1', fontWeight: '700' }}>{currentMatch.game}</span>
              </div>
              {(currentMatch.vodUrl || currentMatch.isRecorded) && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '10px', color: '#22c55e', fontWeight: '800', marginTop: '4px' }}>
                  <CheckCircle2 size={11} />
                  <span>Match enregistré sur le serveur</span>
                </div>
              )}
            </div>

            {/* Joueurs qui ont joué le match */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '10px', color: '#94a3b8', fontWeight: '800', textTransform: 'uppercase', marginBottom: '5px' }}>
                <Users size={12} color="#38bdf8" />
                <span>Joueurs ayant disputé le match :</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                {matchPlayedBy.length > 0 ? (
                  matchPlayedBy.map((playerTag, i) => (
                    <span
                      key={i}
                      style={{
                        fontSize: '11px',
                        fontWeight: '700',
                        color: '#fff',
                        background: 'rgba(255,255,255,0.06)',
                        border: '1px solid rgba(255,255,255,0.12)',
                        padding: '2px 8px',
                        borderRadius: '4px'
                      }}
                    >
                      {playerTag}
                    </span>
                  ))
                ) : (
                  <span style={{ fontSize: '11px', color: '#64748b' }}>Liste en cours de synchronisation</span>
                )}
              </div>
            </div>

            {/* Statut MVP (Affiché après fin du vote Joueurs & Visionnages) */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', background: '#070910', padding: '10px 12px', borderRadius: '8px', border: isMvpVoteClosed ? '1px solid rgba(250,204,21,0.35)' : '1px solid rgba(56,189,248,0.3)' }}>
              {isMvpVoteClosed ? (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '10px', color: '#facc15', fontWeight: '800' }}>
                    <Trophy size={12} color="#facc15" />
                    <span>MVP OFFICIEL DU MATCH</span>
                  </div>
                  <div style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '14px', fontWeight: '900', color: '#fff', marginTop: '2px' }}>
                    {currentMatch.mvp || matchPlayedBy[0] || 'Non défini'}
                  </div>
                  <div style={{ fontSize: '10px', color: '#94a3b8' }}>
                    Vote terminé ({mvpVotes.length} vote{mvpVotes.length > 1 ? 's' : ''})
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '10px', color: '#38bdf8', fontWeight: '800' }}>
                      <Award size={12} color="#38bdf8" />
                      <span>VOTE MVP EN COURS</span>
                    </div>
                    <div style={{ fontSize: '11px', color: '#cbd5e1', marginTop: '2px' }}>
                      {playerVotesCount} joueur{playerVotesCount > 1 ? 's' : ''} • {viewerVotesCount} visionnage{viewerVotesCount > 1 ? 's' : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-rejoindre"
                    onClick={() => handleCloseMvpVote(currentMatch._id)}
                    disabled={closingMvpVoteId === currentMatch._id}
                    style={{ padding: '6px 10px', fontSize: '10px', fontWeight: '800', cursor: 'pointer', whiteSpace: 'nowrap' }}
                    title="Terminer le vote des joueurs et visionnages pour afficher le MVP"
                  >
                    {closingMvpVoteId === currentMatch._id ? 'Clôture...' : 'Clôturer Vote & Afficher MVP'}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* LISTE DES HIGHLIGHTS CRÉÉS (IMMÉDIATEMENT VISIBLE SANS SCROLLER) */}
      <div className="dash-card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <span className="dash-card-title">
              HIGHLIGHTS CRÉÉS POUR CE MATCH ({highlightsList.length} / 3)
            </span>
            <div style={{ color: '#94a3b8', fontSize: '12px', marginTop: '2px' }}>
              Choisissez un highlight créé puis sélectionnez où le publier (Vidéos du site, Article News ou YouTube).
            </div>
          </div>

          <button
            type="button"
            className="btn-secondaire"
            onClick={handleOpenCreateHighlight}
            disabled={!currentMatch || highlightsList.length >= 3}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 14px', fontSize: '11px', cursor: 'pointer' }}
          >
            <Plus size={14} />
            <span>Ajouter Manuellement ({highlightsList.length}/3)</span>
          </button>
        </div>

        {highlightsList.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '36px 20px', background: 'rgba(0,0,0,0.3)', borderRadius: '10px' }}>
            <Film size={36} color="#64748b" style={{ margin: '0 auto 10px' }} />
            <div style={{ fontSize: '14px', fontWeight: '800', color: '#fff', marginBottom: '6px' }}>
              Aucun highlight encore généré pour ce match
            </div>
            <p style={{ color: '#94a3b8', fontSize: '12px', maxWidth: '460px', margin: '0 auto 16px' }}>
              À la fin du match live ou en un clic ci-dessous, le système génère automatiquement les 2 à 3 meilleurs moments du match.
            </p>
            {currentMatch && (
              <button
                type="button"
                className="btn-rejoindre"
                onClick={() => handleRunAnalysis(currentMatch._id)}
                disabled={analyzingMatchId === currentMatch._id}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 20px', fontSize: '12px', cursor: 'pointer' }}
              >
                <Sparkles size={15} />
                <span>{analyzingMatchId === currentMatch._id ? 'Génération...' : 'Créer les 2 à 3 Highlights'}</span>
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '16px' }}>
            {highlightsList.map((hl, index) => {
              const isPublishing = publishingHighlightId === hl.highlightId;
              const isPlayingPreview = activeVideoHighlightId === hl.highlightId;
              const videoSrc = hl.videoUrl || currentMatch?.vodUrl || currentMatch?.streamUrl || '';
              const nativeVideo = isNativeMediaUrl(videoSrc);
              const embedSrc = !nativeVideo ? getCleanEmbedUrl(videoSrc) : '';

              return (
                <div
                  key={hl.highlightId || index}
                  style={{
                    background: '#090d16',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '12px',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '12px',
                    boxShadow: '0 8px 20px rgba(0,0,0,0.5)'
                  }}
                >
                  <div>
                    {/* En-tête Highlight */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                      <span style={{ background: '#e60000', color: '#fff', fontSize: '10px', fontWeight: '900', padding: '3px 8px', borderRadius: '4px', fontFamily: '"Orbitron", sans-serif' }}>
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

                    {/* Aperçu vidéo intégré si demandé */}
                    {isPlayingPreview && videoSrc && (
                      <div style={{ marginBottom: '10px', borderRadius: '8px', overflow: 'hidden', background: '#000', border: '1px solid rgba(255,255,255,0.12)' }}>
                        {nativeVideo ? (
                          <video
                            src={embedSrc || videoSrc}
                            controls
                            autoPlay
                            style={{ width: '100%', maxHeight: '190px', display: 'block' }}
                          />
                        ) : embedSrc && embedSrc.includes('youtube') ? (
                          <iframe
                            src={embedSrc}
                            title={hl.title}
                            style={{ width: '100%', height: '180px', border: 'none' }}
                            allowFullScreen
                          />
                        ) : (
                          <div style={{ padding: '14px', fontSize: '11px', color: '#94a3b8', textAlign: 'center' }}>
                            Source externe : <a href={videoSrc} target="_blank" rel="noreferrer" style={{ color: '#38bdf8' }}>Ouvrir la vidéo</a>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Titre */}
                    <div style={{ fontSize: '14px', fontWeight: '800', color: '#fff', marginBottom: '6px', lineHeight: 1.4 }}>
                      {hl.title}
                    </div>

                    {/* Joueur & Horodatage */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '11px', color: '#38bdf8', fontWeight: '700', marginBottom: '8px' }}>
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

                    {videoSrc && (
                      <button
                        type="button"
                        onClick={() => setActiveVideoHighlightId(isPlayingPreview ? null : hl.highlightId)}
                        style={{
                          marginTop: '10px',
                          background: 'rgba(56,189,248,0.1)',
                          border: '1px solid rgba(56,189,248,0.3)',
                          color: '#38bdf8',
                          fontSize: '11px',
                          fontWeight: '700',
                          padding: '5px 10px',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px'
                        }}
                      >
                        <Play size={11} />
                        <span>{isPlayingPreview ? 'Masquer la vidéo' : 'Lire l\'extrait du match'}</span>
                      </button>
                    )}

                    {/* Statuts de publication */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '12px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '10px' }}>
                      <span
                        style={{
                          fontSize: '9px',
                          fontWeight: '800',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: hl.isPublishedToVideos ? 'rgba(34, 197, 94, 0.2)' : 'rgba(255,255,255,0.05)',
                          color: hl.isPublishedToVideos ? '#22c55e' : '#64748b'
                        }}
                      >
                        {hl.isPublishedToVideos ? 'PUBLIÉ VIDÉOS' : 'NON PUBLIÉ VIDÉO'}
                      </span>
                      <span
                        style={{
                          fontSize: '9px',
                          fontWeight: '800',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: hl.isPublishedToNews ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255,255,255,0.05)',
                          color: hl.isPublishedToNews ? '#38bdf8' : '#64748b'
                        }}
                      >
                        {hl.isPublishedToNews ? 'ARTICLE CRÉÉ' : 'AUCUN ARTICLE'}
                      </span>
                      <span
                        style={{
                          fontSize: '9px',
                          fontWeight: '800',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: hl.isPublishedToYoutube ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255,255,255,0.05)',
                          color: hl.isPublishedToYoutube ? '#ff4d4d' : '#64748b'
                        }}
                      >
                        {hl.isPublishedToYoutube ? 'YOUTUBE LIÉ' : 'NON LIÉ YOUTUBE'}
                      </span>
                    </div>
                  </div>

                  {/* Choix des canaux de publication par l'admin */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '12px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn-secondaire"
                        onClick={() => handlePublishHighlight(hl, { publishToVideos: true })}
                        disabled={isPublishing}
                        style={{ padding: '7px 8px', fontSize: '11px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', cursor: 'pointer' }}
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
                      >
                        <FileText size={13} color="#38bdf8" />
                        <span>{hl.isPublishedToNews ? 'Régénérer Article' : 'Générer Article'}</span>
                      </button>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn-secondaire"
                        onClick={() => setYoutubeModal({ isOpen: true, highlight: hl, youtubeUrl: hl.youtubeUrl || 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ' })}
                        disabled={isPublishing}
                        style={{ padding: '7px 8px', fontSize: '11px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', cursor: 'pointer' }}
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
                      >
                        <Sparkles size={13} />
                        <span>Tout Publier</span>
                      </button>
                    </div>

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

      {/* STATISTIQUES DES JOUEURS DU MATCH */}
      {playerStatsList.length > 0 && currentMatch && (
        <div className="dash-card" style={{ padding: '20px' }}>
          <div style={{ marginBottom: '12px' }}>
            <span className="dash-card-title">
              STATISTIQUES DES JOUEURS ({playerStatsList.length} JOUEURS)
            </span>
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
                    <td style={{ padding: '9px 12px', fontWeight: '800', color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span>{p.gamertag}</span>
                      {isMvpVoteClosed && p.mvpBadge && (
                        <span style={{ background: '#e60000', color: '#fff', fontSize: '9px', padding: '1px 5px', borderRadius: '3px', fontWeight: '900' }}>
                          MVP
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '9px 12px', color: p.team === 'DWT' ? '#22c55e' : '#94a3b8', fontWeight: '700' }}>
                      {p.team === 'DWT' ? 'Dark Wolf Team' : currentMatch.opponent}
                    </td>
                    <td style={{ padding: '9px 12px', color: '#38bdf8' }}>
                      {p.agentOrChampion || 'Titulaire'}
                    </td>
                    <td style={{ padding: '9px 12px', textAlign: 'center', color: '#fff', fontWeight: '700' }}>
                      {p.kills || 0} / {p.deaths || 0} / {p.assists || 0}
                    </td>
                    <td style={{ padding: '9px 12px', textAlign: 'center', color: '#facc15', fontWeight: '800' }}>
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
