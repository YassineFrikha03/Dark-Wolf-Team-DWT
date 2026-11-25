import React, { useState, useEffect, useRef } from 'react';
import {
  Film,
  Play,
  Sparkles,
  Trophy,
  ExternalLink,
  Check,
  Clock,
  Flame,
  Award,
  Video,
  FileText,
  Share2,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Eye,
  Radio,
  ChevronRight,
  User,
  Crosshair,
  Plus,
  Edit3,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import API from '../services/api';
import { SOCIAL_LINKS } from '../config/socialLinks';
import LiveMatchModal from './LiveMatchModal';
import NativeBroadcasterModal from './NativeBroadcasterModal';
import { getImageUrl } from '../utils/imageUrl';

const MatchHighlightsAdminSection = ({ matches = [], onRefreshMatches, showToast, openConfirm }) => {
  const [localMatches, setLocalMatches] = useState(matches);
  const [selectedMatchId, setSelectedMatchId] = useState(matches[0]?._id || '');
  const [analyzingMatchId, setAnalyzingMatchId] = useState(null);
  const [publishingHighlightId, setPublishingHighlightId] = useState(null);
  const [gameFilter, setGameFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modale de prévisualisation du visionnage public
  const [previewMatch, setPreviewMatch] = useState(null);

  // Modale de Studio de Diffusion Natif (sans app externe)
  const [showBroadcasterModal, setShowBroadcasterModal] = useState(false);

  // Modale de synchronisation YouTube
  const [youtubeModal, setYoutubeModal] = useState({
    isOpen: false,
    highlight: null,
    youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
  });

  // Modale de Création / Modification Manuelle d'un Highlight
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
    category: 'Clutch'
  });
  const [uploadingClip, setUploadingClip] = useState(false);
  const clipFileInputRef = useRef(null);

  // Jeux uniques
  const uniqueGames = Array.from(new Set(localMatches.map((m) => m.game).filter(Boolean)));

  // Matchs filtrés
  const filteredMatches = localMatches.filter((m) => {
    if (gameFilter !== 'all' && (m.game || '').toLowerCase() !== gameFilter.toLowerCase()) return false;
    if (statusFilter !== 'all' && m.status !== statusFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const opp = (m.opponent || '').toLowerCase();
      const tour = (m.tournamentName || '').toLowerCase();
      const g = (m.game || '').toLowerCase();
      if (!opp.includes(q) && !tour.includes(q) && !g.includes(q)) return false;
    }
    return true;
  });

  // Match sélectionné
  const currentMatch = localMatches.find((m) => m._id === selectedMatchId) || filteredMatches[0] || localMatches[0] || null;

  // Référence pour éviter les boucles d'analyse automatique
  const autoAnalyzedRef = useRef({});

  // Déclencher l'analyse complète et automatique du match (2 à 3 highlights)
  const handleRunAnalysis = async (matchId) => {
    if (!matchId) return;
    try {
      setAnalyzingMatchId(matchId);
      const res = await API.post(`/matches/${matchId}/analyze`);
      if (res.data?.success && res.data?.match) {
        setLocalMatches((prev) =>
          prev.map((m) => (m._id === matchId ? res.data.match : m))
        );
        showToast?.('Analyse complète et 2 à 3 highlights générés avec succès', 'success');
      }
    } catch (err) {
      console.error('Erreur analyse match :', err);
      showToast?.(err.response?.data?.message || 'Erreur lors de la génération de l\'analyse', 'error');
    } finally {
      setAnalyzingMatchId(null);
    }
  };

  // Synchronisation des matches locaux lorsque les props changent
  useEffect(() => {
    if (Array.isArray(matches) && matches.length > 0) {
      setLocalMatches(matches);
      if (!selectedMatchId) {
        setSelectedMatchId(matches[0]._id);
      }
    }
  }, [matches]);

  // Génération automatique des highlights si le match sélectionné n'en a pas encore (exécuté 1 seule fois par match)
  useEffect(() => {
    if (!currentMatch?._id) return;
    const matchId = currentMatch._id;
    const hasHighlights = currentMatch.analysis?.highlights && currentMatch.analysis.highlights.length > 0;

    if (!hasHighlights && !analyzingMatchId && !autoAnalyzedRef.current[matchId]) {
      autoAnalyzedRef.current[matchId] = true;
      handleRunAnalysis(matchId);
    }
  }, [selectedMatchId, currentMatch?._id, currentMatch?.analysis?.highlights?.length]);

  // Ouvrir le formulaire de création manuelle d'un highlight
  const handleOpenCreateHighlight = () => {
    if (!currentMatch) return;
    const currentCount = currentMatch?.analysis?.highlights?.length || 0;
    if (currentCount >= 3) {
      showToast?.('Ce match possède déjà le maximum de 3 highlights. Supprimez-en un pour en ajouter un autre.', 'error');
      return;
    }

    setHighlightModal({
      isOpen: true,
      isEditing: false,
      highlightId: null,
      title: '',
      description: '',
      player: currentMatch.mvp || (currentMatch.confirmedPlayers && currentMatch.confirmedPlayers[0]) || 'Joueur DWT',
      duration: '00:45',
      clipTimestamp: 'Manche 11 - 18:20',
      videoUrl: currentMatch.vodUrl || currentMatch.streamUrl || '',
      thumbnailUrl: currentMatch.opponentLogo || '/backgrounds/bg-red-moon-pack.png',
      impactScore: 95,
      category: 'Clutch'
    });
  };

  // Ouvrir le formulaire de modification d'un highlight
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
      category: hl.category || 'Clutch'
    });
  };

  // Enregistrer (Créer ou Modifier) un highlight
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
          await onRefreshMatches();
        }
      }
    } catch (err) {
      console.error('Erreur sauvegarde highlight :', err);
      showToast?.(err.response?.data?.message || 'Erreur lors de l\'enregistrement du highlight', 'error');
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
            await onRefreshMatches();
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
        message: `Voulez-vous vraiment retirer le highlight « ${title || 'Sans titre'} » de ce match ?`,
        subtext: 'Vous pourrez en créer un nouveau ou régénérer les analyses à tout moment.',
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

  // Téléversement d'extrait vidéo pour le highlight
  const handleUploadHighlightClip = async (file) => {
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
      showToast?.('Extrait vidéo téléversé avec succès !', 'success');
    } catch (err) {
      console.error('Erreur upload clip highlight :', err);
      showToast?.('Erreur lors du téléversement du clip vidéo', 'error');
    } finally {
      setUploadingClip(false);
    }
  };

  // Publier un highlight (Vidéos, News, YouTube)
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

        // Notifier les autres composants
        window.dispatchEvent(new Event('dwt_videos_updated'));
        window.dispatchEvent(new Event('dwt_news_updated'));

        if (onRefreshMatches) {
          await onRefreshMatches();
        }
      }
    } catch (err) {
      console.error('Erreur publication highlight :', err);
      showToast?.(err.response?.data?.message || 'Erreur lors de la publication du highlight', 'error');
    } finally {
      setPublishingHighlightId(null);
    }
  };

  const highlightsList = currentMatch?.analysis?.highlights || [];
  const playerStatsList = currentMatch?.analysis?.playerStats || [];
  const hasAnalysis = highlightsList.length > 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Modale de prévisualisation du visionnage public */}
      {previewMatch && (
        <LiveMatchModal
          match={previewMatch}
          isOpen={Boolean(previewMatch)}
          onClose={() => setPreviewMatch(null)}
        />
      )}

      {/* Modale de Studio de Diffusion Natif */}
      {showBroadcasterModal && currentMatch && (
        <NativeBroadcasterModal
          match={currentMatch}
          isOpen={showBroadcasterModal}
          onClose={() => setShowBroadcasterModal(false)}
          onMatchUpdated={onRefreshMatches}
          showToast={showToast}
        />
      )}

      {/* Modale de Création / Modification d'un Highlight */}
      {highlightModal.isOpen && (
        <div
          className="dash-modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(3, 5, 10, 0.94)',
            backdropFilter: 'blur(12px)',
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
              maxWidth: '650px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              background: '#0a0e17',
              border: '1px solid rgba(230, 0, 0, 0.4)',
              borderRadius: '14px',
              padding: '24px',
              position: 'relative',
              boxShadow: '0 25px 70px rgba(0,0,0,0.9), 0 0 35px rgba(230,0,0,0.2)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '8px', background: 'rgba(230,0,0,0.2)', border: '1px solid #e60000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Film size={20} color="#ff4d4d" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontFamily: '"Orbitron", sans-serif', fontSize: '16px', color: '#fff' }}>
                    {highlightModal.isEditing ? 'MODIFIER LE HIGHLIGHT' : 'CRÉER UN NOUVEAU HIGHLIGHT'}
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
              {/* Titre du Highlight */}
              <div>
                <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '800', marginBottom: '6px' }}>
                  TITRE DU HIGHLIGHT *
                </label>
                <input
                  type="text"
                  required
                  value={highlightModal.title}
                  onChange={(e) => setHighlightModal({ ...highlightModal, title: e.target.value })}
                  placeholder="Ex: Clutch 1v3 décisif au sniper sur le site B"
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

              {/* Joueur impliqué & Moment clé */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '800', marginBottom: '6px' }}>
                    JOUEUR CLÉ IMPLIQUÉ
                  </label>
                  <input
                    type="text"
                    value={highlightModal.player}
                    onChange={(e) => setHighlightModal({ ...highlightModal, player: e.target.value })}
                    placeholder="Ex: ShadowFang"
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
                    placeholder="Ex: Manche 14 - 28:15"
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

              {/* Catégorie & Score d'impact */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '800', marginBottom: '6px' }}>
                    CATÉGORIE
                  </label>
                  <select
                    value={highlightModal.category}
                    onChange={(e) => setHighlightModal({ ...highlightModal, category: e.target.value })}
                    style={{
                      width: '100%',
                      background: '#05070d',
                      border: '1px solid rgba(255,255,255,0.15)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      color: '#fff',
                      fontSize: '12px'
                    }}
                  >
                    <option value="Clutch">Clutch 1vX</option>
                    <option value="Ace">Ace / Élimination Totale</option>
                    <option value="Teamfight">Action Collective</option>
                    <option value="Play of the Match">Action du Match</option>
                    <option value="Sniper Shot">Tir Chirurgical Sniper</option>
                    <option value="Defuse">Désamorçage In-Extremis</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '800', marginBottom: '6px' }}>
                    DURÉE DU CLIP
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

              {/* Source Vidéo du Clip (Upload MP4 ou Lien) */}
              <div>
                <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '800', marginBottom: '6px' }}>
                  SOURCE VIDÉO DU CLIP (MP4 LOCAL OU LIEN VIDÉO)
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    value={highlightModal.videoUrl}
                    onChange={(e) => setHighlightModal({ ...highlightModal, videoUrl: e.target.value })}
                    placeholder="/uploads/clip-clutch.mp4 ou URL vidéo"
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
                        handleUploadHighlightClip(e.target.files[0]);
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
                    <span>{uploadingClip ? 'Téléversement...' : 'Fichier MP4'}</span>
                  </button>
                </div>
              </div>

              {/* Description tactique */}
              <div>
                <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '800', marginBottom: '6px' }}>
                  DESCRIPTION TACTIQUE DE L'ACTION
                </label>
                <textarea
                  rows={3}
                  value={highlightModal.description}
                  onChange={(e) => setHighlightModal({ ...highlightModal, description: e.target.value })}
                  placeholder="Décrivez l'impact de ce round, le placement tactique et l'importance de ce highlight..."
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

              {/* Boutons d'Action */}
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
                  {highlightModal.isEditing ? 'Enregistrer les Modifications' : 'Créer le Highlight'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modale de Synchronisation YouTube */}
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
              maxWidth: '560px',
              width: '100%',
              background: '#0a0e17',
              border: '1px solid rgba(230, 0, 0, 0.4)',
              borderRadius: '14px',
              padding: '24px',
              position: 'relative',
              boxShadow: '0 20px 60px rgba(0,0,0,0.9), 0 0 30px rgba(230,0,0,0.2)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: 'rgba(230,0,0,0.2)', border: '1px solid #e60000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Film size={20} color="#ff4d4d" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontFamily: '"Orbitron", sans-serif', fontSize: '15px', color: '#fff' }}>
                  SYNCHRONISATION CHAÎNE YOUTUBE OFFICIELLE
                </h3>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                  Dark Wolf Team TV • Export & publication du highlight
                </span>
              </div>
            </div>

            <p style={{ fontSize: '12px', color: '#cbd5e1', lineHeight: 1.5, marginBottom: '16px' }}>
              Le highlight <strong>« {youtubeModal.highlight?.title} »</strong> sera relié à la chaîne YouTube officielle de la structure. Vous pouvez également accéder directement à YouTube Studio pour le téléversement ou coller l'URL spécifique de la vidéo.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '700', marginBottom: '6px' }}>
                  URL DU REPLAY OU DE LA VIDÉO YOUTUBE :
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

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <a
                  href="https://studio.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ/videos/upload?d=pt"
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '11px',
                    color: '#ff4d4d',
                    textDecoration: 'none',
                    fontWeight: '700'
                  }}
                >
                  <ExternalLink size={13} />
                  <span>Ouvrir l'outil de mise en ligne YouTube Studio</span>
                </a>

                <a
                  href={SOCIAL_LINKS.youtube}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '11px',
                    color: '#38bdf8',
                    textDecoration: 'none',
                    fontWeight: '700'
                  }}
                >
                  <ExternalLink size={13} />
                  <span>Voir la chaîne officielle DWT</span>
                </a>
              </div>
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
                Confirmer la Synchronisation YouTube
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header Principal du Centre d'Analyse */}
      <div className="dash-card">
        <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <span className="dash-card-title">CENTRE D'ANALYSE & HIGHLIGHTS ESPORT</span>
            <div style={{ color: '#94a3b8', fontSize: '13px', marginTop: '4px' }}>
              Générez ou créez manuellement les 2 à 3 highlights majeurs par match. Publiez-les en un clic vers la section Vidéos, créez un article de match et synchronisez avec la chaîne YouTube.
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {currentMatch && (
              <>
                <button
                  type="button"
                  className="btn-rejoindre"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 18px',
                    cursor: 'pointer'
                  }}
                  onClick={handleOpenCreateHighlight}
                  disabled={(currentMatch.analysis?.highlights?.length || 0) >= 3}
                  title={(currentMatch.analysis?.highlights?.length || 0) >= 3 ? 'Maximum de 3 highlights atteint' : 'Ajouter un highlight personnalisé'}
                >
                  <Plus size={15} />
                  <span>Créer un Highlight ({(currentMatch.analysis?.highlights?.length || 0)}/3)</span>
                </button>

                <button
                  type="button"
                  className="btn-secondaire"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 16px',
                    cursor: 'pointer',
                    background: 'rgba(230,0,0,0.12)',
                    borderColor: '#e60000'
                  }}
                  onClick={() => setShowBroadcasterModal(true)}
                >
                  <Radio size={15} color="#ff4d4d" className={currentMatch.status === 'live' ? 'animate-pulse' : ''} />
                  <span>Studio Diffusion Directe (Sans App)</span>
                </button>

                <button
                  type="button"
                  className="btn-secondaire"
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', cursor: 'pointer' }}
                  onClick={() => setPreviewMatch(currentMatch)}
                >
                  <Eye size={15} color="#38bdf8" />
                  <span>Visionnage Public (3 Colonnes)</span>
                </button>
              </>
            )}

            <button
              type="button"
              className="btn-rejoindre"
              style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 18px', cursor: 'pointer' }}
              onClick={() => currentMatch && handleRunAnalysis(currentMatch._id)}
              disabled={analyzingMatchId === currentMatch?._id}
            >
              <Sparkles size={16} />
              <span>
                {analyzingMatchId === currentMatch?._id
                  ? 'Génération en cours...'
                  : hasAnalysis
                  ? 'Régénérer Automatiquement'
                  : 'Générer les Highlights Automatiquement'}
              </span>
            </button>
          </div>
        </div>

        {/* Barre de Filtres et Recherche de Matchs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginTop: '16px' }}>
          <div style={{ position: 'relative', flex: '1 1 240px' }}>
            <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
            <input
              type="text"
              placeholder="Rechercher un adversaire, un tournoi..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                background: '#090d16',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '8px',
                padding: '9px 12px 9px 36px',
                color: '#fff',
                fontSize: '12px'
              }}
            />
          </div>

          {/* Filtre Jeux */}
          <select
            value={gameFilter}
            onChange={(e) => setGameFilter(e.target.value)}
            style={{
              background: '#090d16',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '8px',
              padding: '9px 12px',
              color: '#fff',
              fontSize: '12px',
              minWidth: '140px'
            }}
          >
            <option value="all">Tous les jeux</option>
            {uniqueGames.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>

          {/* Filtre Statut */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{
              background: '#090d16',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '8px',
              padding: '9px 12px',
              color: '#fff',
              fontSize: '12px',
              minWidth: '140px'
            }}
          >
            <option value="all">Tous les statuts</option>
            <option value="finished">Matchs terminés</option>
            <option value="live">Matchs en direct</option>
            <option value="upcoming">Matchs à venir</option>
          </select>
        </div>

        {/* Carrousel / Liste de Sélection des Matchs */}
        <div style={{ marginTop: '16px' }}>
          <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '800', marginBottom: '8px', letterSpacing: '0.05em' }}>
            Sélectionner un match ({filteredMatches.length} résultats) :
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '10px' }}>
            {filteredMatches.map((m) => {
              const isSelected = m._id === currentMatch?._id;
              const mHasAnalysis = m.analysis?.highlights && m.analysis.highlights.length > 0;
              const dateStr = m.matchDate ? new Date(m.matchDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : 'Date TBD';

              return (
                <div
                  key={m._id}
                  onClick={() => setSelectedMatchId(m._id)}
                  style={{
                    background: isSelected ? 'rgba(230, 0, 0, 0.15)' : '#070a12',
                    border: isSelected ? '1px solid #e60000' : '1px solid rgba(255, 255, 255, 0.08)',
                    borderRadius: '10px',
                    padding: '12px',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '10px', color: '#38bdf8', fontWeight: '800', textTransform: 'uppercase' }}>
                      {m.game} • {dateStr}
                    </span>
                    <span
                      style={{
                        fontSize: '9px',
                        fontWeight: '800',
                        padding: '1px 6px',
                        borderRadius: '4px',
                        background: m.status === 'live' ? 'rgba(239, 68, 68, 0.2)' : m.status === 'finished' ? 'rgba(34, 197, 94, 0.2)' : 'rgba(56, 189, 248, 0.2)',
                        color: m.status === 'live' ? '#ff4d4d' : m.status === 'finished' ? '#22c55e' : '#38bdf8',
                        textTransform: 'uppercase'
                      }}
                    >
                      {m.status === 'live' ? 'En Direct' : m.status === 'finished' ? 'Terminé' : 'À Venir'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '2px' }}>
                    <div style={{ fontSize: '13px', fontWeight: '900', color: '#fff' }}>
                      DWT vs {m.opponent}
                    </div>
                    <div style={{ fontFamily: '"Orbitron", monospace', fontSize: '13px', fontWeight: '900', color: '#fff' }}>
                      {m.scoreDWT || 0} : {m.scoreOpponent || 0}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '4px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '6px' }}>
                    <span style={{ fontSize: '10px', color: mHasAnalysis ? '#22c55e' : '#64748b', fontWeight: '700' }}>
                      {mHasAnalysis ? `${m.analysis.highlights.length}/3 highlights prêts` : 'Aucun highlight'}
                    </span>
                    {isSelected && (
                      <span style={{ fontSize: '10px', color: '#e60000', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '3px' }}>
                        Sélectionné <Check size={11} />
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Détails du Match Actif & Highlights */}
      {currentMatch && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Bannière Versus du Match Sélectionné */}
          <div
            style={{
              background: 'linear-gradient(135deg, #0e1424 0%, #070910 100%)',
              border: '1px solid rgba(230, 0, 0, 0.3)',
              borderRadius: '12px',
              padding: '18px 24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '16px'
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <span style={{ fontSize: '11px', color: '#38bdf8', fontWeight: '800', textTransform: 'uppercase' }}>
                  {currentMatch.game}
                </span>
                <span style={{ color: '#64748b' }}>•</span>
                <span style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: '600' }}>
                  {currentMatch.tournamentName || 'Tournoi Officiel'}
                </span>
                <span style={{ color: '#64748b' }}>•</span>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                  Format {currentMatch.format || 'BO3'}
                </span>
              </div>
              <div style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '20px', fontWeight: '900', color: '#fff' }}>
                DARK WOLF TEAM ({currentMatch.scoreDWT || 0}) vs {currentMatch.opponent} ({currentMatch.scoreOpponent || 0})
              </div>
              {currentMatch.mvp && (
                <div style={{ fontSize: '11px', color: '#facc15', fontWeight: '800', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Trophy size={13} color="#facc15" />
                  <span>MVP de la rencontre : {currentMatch.mvp}</span>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-rejoindre"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 18px',
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
                onClick={handleOpenCreateHighlight}
                disabled={highlightsList.length >= 3}
              >
                <Plus size={14} />
                <span>Créer un Highlight ({highlightsList.length}/3)</span>
              </button>

              <button
                type="button"
                className="btn-secondaire"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 16px',
                  fontSize: '12px',
                  cursor: 'pointer',
                  background: 'rgba(230,0,0,0.12)',
                  borderColor: '#e60000'
                }}
                onClick={() => setShowBroadcasterModal(true)}
              >
                <Radio size={14} color="#ff4d4d" className={currentMatch.status === 'live' ? 'animate-pulse' : ''} />
                <span>Diffuser en Direct (Capture Écran / VOD)</span>
              </button>

              <button
                type="button"
                className="btn-secondaire"
                style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 16px', fontSize: '12px', cursor: 'pointer' }}
                onClick={() => setPreviewMatch(currentMatch)}
              >
                <Play size={14} fill="#fff" />
                <span>Ouvrir l'Espace Visionnage</span>
              </button>
            </div>
          </div>

          {/* SECTION DES HIGHLIGHTS DU MATCH (2 À 3 HIGHLIGHTS MAXIMUM) */}
          <div className="dash-card">
            <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <span className="dash-card-title">
                  HIGHLIGHTS OFFICIELS DU MATCH ({highlightsList.length} / 3 MAXIMUM)
                </span>
                <div style={{ color: '#94a3b8', fontSize: '12px', marginTop: '2px' }}>
                  Générez les highlights par analyse automatique ou créez-en un manuellement. Publiez vers l'espace Vidéos, l'espace Actualités et YouTube.
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  className="btn-rejoindre"
                  style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '6px 14px', fontSize: '11px', cursor: 'pointer' }}
                  onClick={handleOpenCreateHighlight}
                  disabled={highlightsList.length >= 3}
                >
                  <Plus size={13} />
                  <span>Ajouter un Highlight</span>
                </button>
                <span style={{ fontSize: '11px', color: '#e60000', fontWeight: '800', background: 'rgba(230,0,0,0.15)', padding: '4px 10px', borderRadius: '6px' }}>
                  {highlightsList.length}/3 Highlights
                </span>
              </div>
            </div>

            {!hasAnalysis ? (
              <div style={{ textAlign: 'center', padding: '36px 20px', background: 'rgba(0,0,0,0.3)', borderRadius: '10px', margin: '14px 0' }}>
                <Film size={36} color="#64748b" style={{ margin: '0 auto 12px' }} />
                <div style={{ fontSize: '14px', fontWeight: '800', color: '#fff', marginBottom: '6px' }}>
                  Aucun highlight n'a encore été généré ou créé pour ce match
                </div>
                <p style={{ color: '#94a3b8', fontSize: '12px', maxWidth: '480px', margin: '0 auto 18px', lineHeight: 1.5 }}>
                  Vous pouvez générer automatiquement les 2 à 3 meilleurs moments du match et les statistiques des joueurs, ou en créer un manuellement avec votre propre extrait vidéo.
                </p>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-rejoindre"
                    onClick={() => handleRunAnalysis(currentMatch._id)}
                    disabled={analyzingMatchId === currentMatch._id}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 20px', cursor: 'pointer' }}
                  >
                    <Sparkles size={16} />
                    <span>{analyzingMatchId === currentMatch._id ? 'Calcul en cours...' : 'Générer Automatiquement (2-3 Highlights)'}</span>
                  </button>

                  <button
                    type="button"
                    className="btn-secondaire"
                    onClick={handleOpenCreateHighlight}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 18px', cursor: 'pointer' }}
                  >
                    <Plus size={15} />
                    <span>Créer un Highlight Manuellement</span>
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '16px', marginTop: '16px' }}>
                {highlightsList.map((hl, index) => {
                  const isPublishing = publishingHighlightId === hl.highlightId;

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
                        boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
                        position: 'relative'
                      }}
                    >
                      {/* En-tête de carte Highlight */}
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                          <span
                            style={{
                              background: '#e60000',
                              color: '#fff',
                              fontSize: '10px',
                              fontWeight: '900',
                              padding: '2px 8px',
                              borderRadius: '4px',
                              fontFamily: '"Orbitron", sans-serif'
                            }}
                          >
                            HIGHLIGHT #{index + 1}
                          </span>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontSize: '10px', background: 'rgba(230,0,0,0.2)', color: '#ff4d4d', padding: '2px 6px', borderRadius: '4px', fontWeight: '800' }}>
                              Impact {hl.impactScore}/100
                            </span>
                            <span style={{ fontSize: '10px', background: 'rgba(255,255,255,0.06)', color: '#cbd5e1', padding: '2px 6px', borderRadius: '4px', fontWeight: '700' }}>
                              {hl.duration}
                            </span>
                          </div>
                        </div>

                        {/* Titre et description */}
                        <div style={{ fontSize: '14px', fontWeight: '800', color: '#fff', marginBottom: '6px', lineHeight: '1.4' }}>
                          {hl.title}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: '#38bdf8', fontWeight: '700', marginBottom: '8px' }}>
                          <User size={12} />
                          <span>Joueur : {hl.player}</span>
                          <span style={{ color: '#64748b' }}>•</span>
                          <Clock size={12} />
                          <span>{hl.clipTimestamp}</span>
                        </div>

                        <p style={{ fontSize: '11px', color: '#94a3b8', lineHeight: 1.5, marginBottom: '14px' }}>
                          {hl.description}
                        </p>

                        {/* Badges de Statut de Publication */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '14px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '10px' }}>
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
                            {hl.isPublishedToNews ? 'ARTICLE NEWS GÉNÉRÉ' : 'AUCUN ARTICLE'}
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
                            {hl.isPublishedToYoutube ? 'SYNC YOUTUBE OK' : 'NON SYNC YOUTUBE'}
                          </span>
                        </div>
                      </div>

                      {/* Actions de Gestion & Publication */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '12px' }}>
                        {/* Boutons Modifier / Supprimer */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                          <button
                            type="button"
                            onClick={() => handleOpenEditHighlight(hl)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#38bdf8',
                              fontSize: '11px',
                              fontWeight: '700',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '2px 4px'
                            }}
                          >
                            <Edit3 size={12} />
                            <span>Modifier ce Highlight</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteHighlight(hl.highlightId, hl.title)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#ef4444',
                              fontSize: '11px',
                              fontWeight: '700',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '2px 4px'
                            }}
                          >
                            <Trash2 size={12} />
                            <span>Supprimer</span>
                          </button>
                        </div>

                        {/* Boutons Publication Vidéo & News */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn-secondaire"
                            onClick={() => handlePublishHighlight(hl, { publishToVideos: true })}
                            disabled={isPublishing}
                            style={{
                              padding: '7px 8px',
                              fontSize: '11px',
                              fontWeight: '700',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '5px',
                              cursor: 'pointer'
                            }}
                            title="Publier cet extrait dans la galerie Vidéos & Trailers du site"
                          >
                            <Video size={13} color="#22c55e" />
                            <span>{hl.isPublishedToVideos ? 'Republier Vidéo' : 'Publier Vidéo'}</span>
                          </button>

                          <button
                            type="button"
                            className="btn-secondaire"
                            onClick={() => handlePublishHighlight(hl, { publishToNews: true })}
                            disabled={isPublishing}
                            style={{
                              padding: '7px 8px',
                              fontSize: '11px',
                              fontWeight: '700',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '5px',
                              cursor: 'pointer'
                            }}
                            title="Générer un article de presse complet dans l'espace Actualités"
                          >
                            <FileText size={13} color="#38bdf8" />
                            <span>{hl.isPublishedToNews ? 'Régénérer Article' : 'Générer Article'}</span>
                          </button>
                        </div>

                        {/* Boutons YouTube & Multi-Canal */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn-secondaire"
                            onClick={() => setYoutubeModal({ isOpen: true, highlight: hl, youtubeUrl: hl.youtubeUrl || 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ' })}
                            disabled={isPublishing}
                            style={{
                              padding: '7px 8px',
                              fontSize: '11px',
                              fontWeight: '700',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '5px',
                              cursor: 'pointer'
                            }}
                            title="Lier à la chaîne YouTube officielle"
                          >
                            <Film size={13} color="#ff4d4d" />
                            <span>Sync YouTube</span>
                          </button>

                          <button
                            type="button"
                            className="btn-rejoindre"
                            onClick={() => handlePublishHighlight(hl, { publishToVideos: true, publishToNews: true, publishToYoutube: true })}
                            disabled={isPublishing}
                            style={{
                              padding: '7px 8px',
                              fontSize: '11px',
                              fontWeight: '800',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '5px',
                              cursor: 'pointer'
                            }}
                            title="Publier en un clic sur tous les canaux : Vidéos, News et YouTube"
                          >
                            <Sparkles size={13} />
                            <span>Tout Publier (1 Clic)</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* TABLEAU DES STATISTIQUES DES JOUEURS ISSUES DE L'ANALYSE */}
          {playerStatsList.length > 0 && (
            <div className="dash-card">
              <div className="dash-card-header">
                <span className="dash-card-title">
                  STATISTIQUES COMPLÈTES DES JOUEURS ({playerStatsList.length} JOUEURS ANALYSÉS)
                </span>
                <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                  Données tactiques prêtes pour le visionnage public
                </span>
              </div>

              <div style={{ overflowX: 'auto', marginTop: '12px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: '#64748b', textTransform: 'uppercase', fontSize: '10px' }}>
                      <th style={{ padding: '8px 12px' }}>Joueur</th>
                      <th style={{ padding: '8px 12px' }}>Équipe</th>
                      <th style={{ padding: '8px 12px' }}>Agent / Rôle</th>
                      <th style={{ padding: '8px 12px', textAlign: 'center' }}>K / D / A</th>
                      <th style={{ padding: '8px 12px', textAlign: 'center' }}>Ratio K/D</th>
                      <th style={{ padding: '8px 12px', textAlign: 'center' }}>ACS</th>
                      <th style={{ padding: '8px 12px', textAlign: 'center' }}>ADR</th>
                      <th style={{ padding: '8px 12px', textAlign: 'center' }}>HS %</th>
                      <th style={{ padding: '8px 12px', textAlign: 'center' }}>Rating</th>
                    </tr>
                  </thead>
                  <tbody>
                    {playerStatsList.map((p, idx) => (
                      <tr
                        key={idx}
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
                          {p.agentOrChampion}
                        </td>
                        <td style={{ padding: '10px 12px', textAlign: 'center', color: '#fff', fontWeight: '700' }}>
                          {p.kills} / {p.deaths} / {p.assists}
                        </td>
                        <td style={{ padding: '10px 12px', textAlign: 'center', color: p.kills >= p.deaths ? '#22c55e' : '#f87171', fontWeight: '800' }}>
                          {(p.kills / Math.max(p.deaths, 1)).toFixed(2)}
                        </td>
                        <td style={{ padding: '10px 12px', textAlign: 'center', color: '#facc15', fontWeight: '700' }}>
                          {p.acs}
                        </td>
                        <td style={{ padding: '10px 12px', textAlign: 'center', color: '#cbd5e1' }}>
                          {p.adr}
                        </td>
                        <td style={{ padding: '10px 12px', textAlign: 'center', color: '#38bdf8' }}>
                          {p.headshotPct}%
                        </td>
                        <td style={{ padding: '10px 12px', textAlign: 'center', color: '#fff', fontWeight: '800' }}>
                          {p.rating}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default MatchHighlightsAdminSection;
