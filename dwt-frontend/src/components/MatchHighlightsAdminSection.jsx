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
  CheckCircle2,
  Check,
  Download,
  Star
} from 'lucide-react';
import API from '../services/api';
import { SOCIAL_LINKS } from '../config/socialLinks';
import LiveMatchModal from './LiveMatchModal';
import { useBroadcast } from '../context/BroadcastContext';
import { getCleanEmbedUrl, parseMediaFragmentBounds } from './VideoPlayerModal';
import { getImageUrl } from '../utils/imageUrl';
import { getGameStatLabels, getGameScoringConfig, formatMatchTitle, hasMatchScore, formatMatchScore, hasMatchOpponent } from '../utils/gameStatsLabels';

const isNativeMediaUrl = (url = '') => {
  const clean = (url || '').trim().toLowerCase();
  return (
    clean.startsWith('blob:') ||
    clean.startsWith('data:video') ||
    clean.includes('/uploads/') ||
    clean.includes('/highlights/media/') ||
    /\.(mp4|webm|mkv|mov|m4v|ogg)(\?.*)?(#.*)?$/i.test(clean)
  );
};

const formatDurationReadable = (sec = 0) => {
  const safe = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const MatchHighlightsAdminSection = ({ matches = [], onRefreshMatches, showToast, openConfirm }) => {
  const broadcast = useBroadcast();
  const [localMatches, setLocalMatches] = useState(Array.isArray(matches) ? matches : []);
  const [selectedMatchId, setSelectedMatchId] = useState(() => (Array.isArray(matches) && matches[0]?._id) || '');
  const [analyzingMatchId, setAnalyzingMatchId] = useState(null);
  const [publishingHighlightId, setPublishingHighlightId] = useState(null);
  const [closingMvpVoteId, setClosingMvpVoteId] = useState(null);
  const [activeVideoHighlightId, setActiveVideoHighlightId] = useState(null);
  const [showFullMatchPlayer, setShowFullMatchPlayer] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Configuration durée réelle et nombre d'extraits (2 ou 3)
  const [matchDurationMinutes, setMatchDurationMinutes] = useState(15);
  const [detectedVideoSeconds, setDetectedVideoSeconds] = useState(0);
  const [highlightCountChoice, setHighlightCountChoice] = useState(3);

  // Sélection des espaces de publication par highlight: { [highlightId]: { videos: true, news: false, youtube: false } }
  const [publishTargets, setPublishTargets] = useState({});

  // Modales
  const [previewMatch, setPreviewMatch] = useState(null);
  const [youtubeModal, setYoutubeModal] = useState({
    isOpen: false,
    highlight: null,
    youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ',
    alsoPublishVideos: false,
    alsoPublishNews: false
  });

  const [highlightModal, setHighlightModal] = useState({
    isOpen: false,
    isEditing: false,
    highlightId: null,
    title: '',
    description: '',
    player: '',
    duration: '05:00',
    clipTimestamp: '00:00 -> 05:00',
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
    if (!previewMatch && !highlightModal.isOpen && !youtubeModal.isOpen) {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, [previewMatch, highlightModal.isOpen, youtubeModal.isOpen]);

  // Synchroniser les matches locaux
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

  // Réinitialiser le lecteur plein match lors du changement de match
  useEffect(() => {
    setShowFullMatchPlayer(false);
    setActiveVideoHighlightId(null);
  }, [currentMatch?._id]);

  // Synchroniser la durée affichée lorsque le match sélectionné change
  useEffect(() => {
    if (!currentMatch) return;
    const storedSec = Number(currentMatch.recordingDuration || 0);
    setDetectedVideoSeconds(storedSec);
    if (storedSec >= 60) {
      setMatchDurationMinutes(Math.round(storedSec / 60));
    } else if (storedSec > 0) {
      setMatchDurationMinutes(0);
    } else {
      setMatchDurationMinutes(15);
    }
    const existingCount = currentMatch.analysis?.highlights?.length;
    if (existingCount === 2 || existingCount === 3) {
      setHighlightCountChoice(existingCount);
    }
  }, [currentMatch?._id, currentMatch?.recordingDuration]);

  // Détection automatique de la durée réelle de la vidéo enregistrée si disponible
  useEffect(() => {
    const rawUrl = (currentMatch?.vodUrl || currentMatch?.streamUrl || '').split('#')[0];
    if (!rawUrl || !isNativeMediaUrl(rawUrl)) return;

    let cancelled = false;
    const probeVideo = document.createElement('video');
    probeVideo.preload = 'metadata';
    probeVideo.src = getImageUrl(rawUrl);
    probeVideo.onloadedmetadata = () => {
      if (cancelled) return;
      if (Number.isFinite(probeVideo.duration) && probeVideo.duration > 1) {
        const realSec = Math.round(probeVideo.duration);
        setDetectedVideoSeconds(realSec);
      }
    };
    return () => {
      cancelled = true;
      probeVideo.src = '';
    };
  }, [currentMatch?._id, currentMatch?.vodUrl, currentMatch?.streamUrl]);

  // Lancer la génération des highlights depuis les données réelles et la durée du match
  const handleRunAnalysis = async (matchId, customDurationSec = null, customCount = null) => {
    if (!matchId) return;
    try {
      setAnalyzingMatchId(matchId);
      const effectiveDurationSec =
        customDurationSec !== null && customDurationSec > 0
          ? customDurationSec
          : detectedVideoSeconds > 0
          ? detectedVideoSeconds
          : (Number(matchDurationMinutes) || 15) * 60;

      const res = await API.post(`/matches/${matchId}/analyze`, {
        recordingDuration: effectiveDurationSec,
        highlightCount: customCount || highlightCountChoice
      });

      if (res.data?.success && res.data?.match) {
        setLocalMatches((prev) =>
          prev.map((m) => (m._id === matchId ? res.data.match : m))
        );
        const serverDur = res.data.match.recordingDuration || effectiveDurationSec;
        showToast?.(
          `${res.data.match.analysis?.highlights?.length || 3} highlights découpés depuis le match (${formatDurationReadable(serverDur)})`,
          'success'
        );
        onRefreshMatches?.();
      }
    } catch (err) {
      console.error('Erreur analyse match :', err);
      showToast?.(err.response?.data?.message || 'Erreur lors de la génération des highlights', 'error');
    } finally {
      setAnalyzingMatchId(null);
    }
  };

  // Auto-génération uniquement si le match est terminé ou enregistré sans résumés créés
  useEffect(() => {
    if (!currentMatch?._id) return;
    const matchId = currentMatch._id;
    const hasHighlights = Array.isArray(currentMatch.analysis?.highlights) && currentMatch.analysis.highlights.length > 0;
    const hasRealRecording = currentMatch.isRecorded && isNativeMediaUrl(currentMatch.vodUrl || currentMatch.streamUrl);
    const shouldAutoGenerate = currentMatch.status === 'finished' || hasRealRecording;

    if (shouldAutoGenerate && !hasHighlights && !analyzingMatchId && !autoAnalyzedRef.current[matchId]) {
      autoAnalyzedRef.current[matchId] = true;
      handleRunAnalysis(matchId, currentMatch.recordingDuration || 900, 3);
    }
  }, [selectedMatchId, currentMatch?._id, currentMatch?.status]);

  // Terminer le vote MVP (Joueurs + Visionnages) et afficher le MVP officiel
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

  const getTargetsForHighlight = (hl) => {
    return (
      publishTargets[hl.highlightId] || {
        videos: true,
        news: false,
        youtube: false
      }
    );
  };

  const toggleTargetForHighlight = (highlightId, key) => {
    setPublishTargets((prev) => {
      const current = prev[highlightId] || { videos: true, news: false, youtube: false };
      return {
        ...prev,
        [highlightId]: {
          ...current,
          [key]: !current[key]
        }
      };
    });
  };

  const handlePublishSelectedSpaces = async (hl) => {
    const targets = getTargetsForHighlight(hl);
    if (!targets.videos && !targets.news && !targets.youtube) {
      showToast?.('Sélectionnez au moins un espace de publication (Vidéos, Actualités ou YouTube)', 'error');
      return;
    }

    // Si YouTube est coché, proposer de confirmer ou d'ajuster l'URL YouTube officielle
    if (targets.youtube) {
      setYoutubeModal({
        isOpen: true,
        highlight: hl,
        youtubeUrl: hl.youtubeUrl || 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ',
        alsoPublishVideos: targets.videos,
        alsoPublishNews: targets.news
      });
      return;
    }

    await handlePublishHighlight(hl, {
      publishToVideos: targets.videos,
      publishToNews: targets.news,
      publishToYoutube: false
    });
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
      duration: '05:00',
      clipTimestamp: '00:00 -> 05:00',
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
      duration: hl.duration || '05:00',
      clipTimestamp: hl.clipTimestamp || '00:00 -> 05:00',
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
        subtext: 'Vous pourrez en créer un nouveau ou recalculer les highlights du match.',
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

        const publishedLabels = [];
        if (payload.publishToVideos) publishedLabels.push('Vidéos');
        if (payload.publishToNews) publishedLabels.push('Actualités');
        if (payload.publishToYoutube) publishedLabels.push('YouTube');

        showToast?.(`Highlight publié dans : ${publishedLabels.join(', ')}`, 'success');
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

  const effectiveTotalSec =
    detectedVideoSeconds > 0
      ? detectedVideoSeconds
      : currentMatch?.recordingDuration > 0
      ? currentMatch.recordingDuration
      : (Number(matchDurationMinutes) || 15) * 60;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Modale Visionnage Public */}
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
                  placeholder="Ex: Temps forts 05:00 -> 10:00"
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
                    style={{ width: '100%', background: '#05070d', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', padding: '10px 12px', color: '#fff', fontSize: '12px' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '800', marginBottom: '6px' }}>
                    PLAGE TEMPORELLE DU CLIP
                  </label>
                  <input
                    type="text"
                    value={highlightModal.clipTimestamp}
                    onChange={(e) => setHighlightModal({ ...highlightModal, clipTimestamp: e.target.value })}
                    placeholder="Ex: 00:00 -> 05:00"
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
                    style={{ width: '100%', background: '#05070d', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', padding: '10px 12px', color: '#fff', fontSize: '12px' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '800', marginBottom: '6px' }}>
                    DURÉE DU HIGHLIGHT
                  </label>
                  <input
                    type="text"
                    value={highlightModal.duration}
                    onChange={(e) => setHighlightModal({ ...highlightModal, duration: e.target.value })}
                    placeholder="05:00"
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
                  DESCRIPTION
                </label>
                <textarea
                  rows={3}
                  value={highlightModal.description}
                  onChange={(e) => setHighlightModal({ ...highlightModal, description: e.target.value })}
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
          onClick={() => setYoutubeModal((prev) => ({ ...prev, isOpen: false }))}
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
                  PUBLICATION CHAÎNE YOUTUBE OFFICIELLE
                </h3>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                  Dark Wolf Team TV
                </span>
              </div>
            </div>

            <p style={{ fontSize: '12px', color: '#cbd5e1', lineHeight: 1.5, marginBottom: '16px' }}>
              Le highlight <strong>« {youtubeModal.highlight?.title} »</strong> sera publié sur les espaces sélectionnés et lié à la chaîne YouTube officielle.
            </p>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', fontWeight: '700', marginBottom: '6px' }}>
                URL VIDÉO OU CHAÎNE YOUTUBE :
              </label>
              <input
                type="text"
                value={youtubeModal.youtubeUrl}
                onChange={(e) => setYoutubeModal((prev) => ({ ...prev, youtubeUrl: e.target.value }))}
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
                <span>Ouvrir YouTube Studio</span>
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
                onClick={() => setYoutubeModal((prev) => ({ ...prev, isOpen: false }))}
                style={{ padding: '8px 16px', fontSize: '12px', cursor: 'pointer' }}
              >
                Annuler
              </button>
              <button
                type="button"
                className="btn-rejoindre"
                onClick={() => {
                  const { highlight, youtubeUrl, alsoPublishVideos, alsoPublishNews } = youtubeModal;
                  setYoutubeModal((prev) => ({ ...prev, isOpen: false }));
                  handlePublishHighlight(highlight, {
                    publishToVideos: alsoPublishVideos,
                    publishToNews: alsoPublishNews,
                    publishToYoutube: true,
                    customYoutubeUrl: youtubeUrl
                  });
                }}
                style={{ padding: '8px 18px', fontSize: '12px', cursor: 'pointer' }}
              >
                Confirmer la Publication
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BARRE COMPACTE : MATCH, DURÉE RÉELLE ET DÉCOUPAGE */}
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
                flex: '1 1 250px',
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
                    {formatMatchTitle(m)} • {m.game} {hasMatchScore(m) ? `(${formatMatchScore(m)})` : '(Sans Score)'} • {hCount} highlights
                  </option>
                );
              })}
            </select>

            <div style={{ position: 'relative', width: '150px' }}>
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
                {(currentMatch.vodUrl || currentMatch.streamUrl) && (
                  <button
                    type="button"
                    className="btn-rejoindre"
                    onClick={() => setShowFullMatchPlayer((prev) => !prev)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 12px', fontSize: '11px', cursor: 'pointer' }}
                  >
                    <Play size={13} fill="#fff" />
                    <span>{showFullMatchPlayer ? 'Masquer Match Complet' : 'Regarder Match Complet'}</span>
                  </button>
                )}

                {currentMatch.status !== 'finished' && (
                  <button
                    type="button"
                    className="btn-secondaire"
                    onClick={() => broadcast?.openStudio(currentMatch)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 12px', fontSize: '11px', cursor: 'pointer', background: 'rgba(230,0,0,0.12)', borderColor: '#e60000' }}
                  >
                    <Radio size={13} color="#ff4d4d" />
                    <span>Direct & Record</span>
                  </button>
                )}

                <button
                  type="button"
                  className="btn-secondaire"
                  onClick={() => setPreviewMatch(currentMatch)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 12px', fontSize: '11px', cursor: 'pointer' }}
                >
                  <Eye size={13} color="#38bdf8" />
                  <span>Visionnage & Vote</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* INFORMATIONS RÉELLES DU MATCH : SCORE, DATE, DURÉE -> DÉCOUPAGE, JOUEURS, VOTE MVP */}
        {currentMatch && (
          <div
            style={{
              marginTop: '14px',
              paddingTop: '14px',
              borderTop: '1px solid rgba(255,255,255,0.06)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
              gap: '12px',
              alignItems: 'center'
            }}
          >
            {/* Score (si activé) + Date + Durée réelle */}
            <div>
              {hasMatchScore(currentMatch) ? (
                hasMatchOpponent(currentMatch) ? (
                  <div style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '17px', fontWeight: '900', color: '#fff' }}>
                    DWT <span style={{ color: '#e60000' }}>{currentMatch.scoreDWT ?? 0}</span> : <span style={{ color: '#38bdf8' }}>{currentMatch.scoreOpponent ?? 0}</span> {currentMatch.opponent}
                  </div>
                ) : (
                  <div style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '16px', fontWeight: '900', color: '#fff' }}>
                    {formatMatchTitle(currentMatch)} • <span style={{ color: '#38bdf8' }}>{formatMatchScore(currentMatch)}</span>
                  </div>
                )
              ) : (
                <div style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '15px', fontWeight: '900', color: '#fff' }}>
                  {formatMatchTitle(currentMatch)}
                  <span style={{ fontSize: '10px', marginLeft: '8px', padding: '2px 7px', borderRadius: '4px', background: 'rgba(56,189,248,0.14)', color: '#38bdf8', fontWeight: '800' }}>
                    SANS SCORE
                  </span>
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#94a3b8', marginTop: '4px', flexWrap: 'wrap' }}>
                <Calendar size={12} color="#38bdf8" />
                <span>{matchDateFormatted}</span>
                <span>•</span>
                <span style={{ color: '#cbd5e1', fontWeight: '700' }}>{currentMatch.game}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '11px', color: '#38bdf8', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <Clock size={12} />
                  Durée match : {formatDurationReadable(effectiveTotalSec)}
                </span>
                {(currentMatch.vodUrl || currentMatch.isRecorded) && (
                  <span style={{ fontSize: '10px', color: '#22c55e', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <CheckCircle2 size={11} />
                    Enregistrement prêt
                  </span>
                )}
              </div>
            </div>

            {/* Paramétrage réel du découpage vidéo */}
            <div style={{ background: '#070910', padding: '10px 12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ fontSize: '10px', color: '#94a3b8', fontWeight: '800', textTransform: 'uppercase', marginBottom: '6px' }}>
                Découpage automatique en extraits vidéo
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                {isNativeMediaUrl(currentMatch.vodUrl || currentMatch.streamUrl) ? (
                  <span style={{ fontSize: '11px', color: '#22c55e', fontWeight: '800' }}>
                    Vidéo réelle ({formatDurationReadable(effectiveTotalSec)})
                  </span>
                ) : (
                  <>
                    <label style={{ fontSize: '11px', color: '#cbd5e1' }}>Durée (min):</label>
                    <input
                      type="number"
                      min="1"
                      max="180"
                      value={matchDurationMinutes || 15}
                      onChange={(e) => {
                        setDetectedVideoSeconds(0);
                        setMatchDurationMinutes(Math.max(1, Number(e.target.value) || 1));
                      }}
                      style={{ width: '56px', background: '#0d101a', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '6px', padding: '4px 6px', color: '#fff', fontSize: '12px', textAlign: 'center' }}
                    />
                  </>
                )}

                <select
                  value={highlightCountChoice}
                  onChange={(e) => setHighlightCountChoice(Number(e.target.value))}
                  style={{ background: '#0d101a', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '6px', padding: '4px 8px', color: '#fff', fontSize: '11px' }}
                >
                  <option value={3}>3 extraits ({formatDurationReadable(Math.max(1, Math.round(effectiveTotalSec / 3)))}/clip)</option>
                  <option value={2}>2 extraits ({formatDurationReadable(Math.max(1, Math.round(effectiveTotalSec / 2)))}/clip)</option>
                </select>

                <button
                  type="button"
                  className="btn-rejoindre"
                  onClick={() =>
                    handleRunAnalysis(
                      currentMatch._id,
                      isNativeMediaUrl(currentMatch.vodUrl || currentMatch.streamUrl)
                        ? null
                        : (Number(matchDurationMinutes) || 15) * 60,
                      highlightCountChoice
                    )
                  }
                  disabled={analyzingMatchId === currentMatch._id}
                  style={{ padding: '5px 10px', fontSize: '11px', cursor: 'pointer' }}
                >
                  {analyzingMatchId === currentMatch._id ? 'Découpage...' : 'Découper & Générer'}
                </button>
              </div>
            </div>

            {/* Joueurs réels qui ont joué le match */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', marginBottom: '5px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '10px', color: '#94a3b8', fontWeight: '800', textTransform: 'uppercase' }}>
                  <Users size={12} color="#38bdf8" />
                  <span>Joueurs ayant joué le match :</span>
                </div>
                <span style={{ fontSize: '10px', color: '#4ade80', fontWeight: '700' }}>
                  + Highlight prive individuel & rapport (Points forts / faibles) auto-publies dans chaque Espace Joueur
                </span>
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
                  <span style={{ fontSize: '11px', color: '#64748b' }}>Joueurs en attente</span>
                )}
              </div>
            </div>

            {/* Statut MVP (affiché uniquement après fin du vote Joueurs & Visionnages) */}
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
                  >
                    {closingMvpVoteId === currentMatch._id ? 'Clôture...' : 'Clôturer Vote & Afficher MVP'}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* LECTEUR INTÉGRAL DU MATCH ENREGISTRÉ (SANS REPASSER PAR LE DIFFUSEUR) */}
      {showFullMatchPlayer && currentMatch && (currentMatch.vodUrl || currentMatch.streamUrl) && (() => {
        const fullSrc = (currentMatch.vodUrl || currentMatch.streamUrl || '').split('#')[0];
        const isNativeFull = isNativeMediaUrl(fullSrc);
        const embedFull = !isNativeFull ? getCleanEmbedUrl(fullSrc) : '';

        return (
          <div className="dash-card" style={{ padding: '20px', border: '1px solid rgba(56, 189, 248, 0.35)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <span className="dash-card-title">
                  MATCH COMPLET ENREGISTRÉ : DWT VS {currentMatch.opponent?.toUpperCase()} ({formatDurationReadable(effectiveTotalSec)})
                </span>
                <div style={{ color: '#94a3b8', fontSize: '12px', marginTop: '2px' }}>
                  Lecture intégrale enregistrée en base de données — disponible à tout moment sans repasser par le diffuseur.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFullMatchPlayer(false)}
                style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', borderRadius: '6px', padding: '6px 12px', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}
              >
                Fermer le lecteur
              </button>
            </div>

            <div style={{ position: 'relative', width: '100%', maxHeight: '460px', borderRadius: '10px', overflow: 'hidden', background: '#000', border: '1px solid rgba(255,255,255,0.1)' }}>
              {isNativeFull ? (
                <video
                  key={fullSrc}
                  src={getImageUrl(fullSrc)}
                  controls
                  autoPlay
                  playsInline
                  style={{ width: '100%', maxHeight: '460px', display: 'block', background: '#000' }}
                />
              ) : embedFull ? (
                <iframe
                  src={embedFull}
                  title={`Match complet DWT vs ${currentMatch.opponent}`}
                  style={{ width: '100%', height: '420px', border: 'none' }}
                  allowFullScreen
                />
              ) : (
                <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', fontSize: '12px' }}>
                  Source externe : <a href={fullSrc} target="_blank" rel="noreferrer" style={{ color: '#38bdf8' }}>Ouvrir la vidéo complète</a>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* HIGHLIGHTS CRÉÉS POUR CE MATCH */}
      <div className="dash-card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <span className="dash-card-title">
              HIGHLIGHTS CRÉÉS POUR CE MATCH ({highlightsList.length} / 3)
            </span>
            <div style={{ color: '#94a3b8', fontSize: '12px', marginTop: '2px' }}>
              Choisissez un highlight créé puis cochez un ou plusieurs espaces de publication (Vidéos, Actualités, YouTube).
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
              Aucun highlight encore créé pour ce match
            </div>
            {currentMatch && (
              <button
                type="button"
                className="btn-rejoindre"
                onClick={() => handleRunAnalysis(currentMatch._id)}
                disabled={analyzingMatchId === currentMatch._id}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 20px', fontSize: '12px', cursor: 'pointer', marginTop: '8px' }}
              >
                <Sparkles size={15} />
                <span>{analyzingMatchId === currentMatch._id ? 'Génération...' : 'Créer les Highlights depuis le Match'}</span>
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '16px' }}>
            {(() => {
              const bestImpact = Math.max(...highlightsList.map((item) => Number(item.impactScore || 0)), 0);
              return highlightsList.map((hl, index) => {
              const isPublishing = publishingHighlightId === hl.highlightId;
              const isPlayingPreview = activeVideoHighlightId === hl.highlightId;
              const videoSrc = hl.videoUrl || currentMatch?.vodUrl || currentMatch?.streamUrl || '';
              const nativeVideo = isNativeMediaUrl(videoSrc);
              const embedSrc = !nativeVideo ? getCleanEmbedUrl(videoSrc) : '';
              const bounds = parseMediaFragmentBounds(videoSrc, hl.startSeconds, hl.endSeconds);
              const targets = getTargetsForHighlight(hl);
              const isBestRecommended = bestImpact > 0 && Number(hl.impactScore || 0) === bestImpact && index === highlightsList.findIndex((x) => Number(x.impactScore || 0) === bestImpact);

              return (
                <div
                  key={hl.highlightId || index}
                  style={{
                    background: '#090d16',
                    border: isBestRecommended ? '1px solid rgba(250, 204, 21, 0.45)' : '1px solid rgba(255, 255, 255, 0.1)',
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
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', flexWrap: 'wrap', gap: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ background: '#e60000', color: '#fff', fontSize: '10px', fontWeight: '900', padding: '3px 8px', borderRadius: '4px', fontFamily: '"Orbitron", sans-serif' }}>
                          RÉSUMÉ #{index + 1}
                        </span>
                        {isBestRecommended && (
                          <span style={{ background: 'rgba(250,204,21,0.18)', border: '1px solid rgba(250,204,21,0.45)', color: '#facc15', fontSize: '9px', fontWeight: '900', padding: '2px 6px', borderRadius: '4px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <Star size={10} fill="#facc15" />
                            MEILLEUR CHOIX
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '10px', background: 'rgba(230,0,0,0.15)', color: '#ff4d4d', padding: '2px 6px', borderRadius: '4px', fontWeight: '800' }}>
                          {hl.category || 'Action Clé'}
                        </span>
                        <span style={{ fontSize: '10px', background: 'rgba(56,189,248,0.12)', color: '#38bdf8', padding: '2px 6px', borderRadius: '4px', fontWeight: '800' }}>
                          Durée : {hl.duration || '05:00'}
                        </span>
                      </div>
                    </div>

                    {/* Aperçu vidéo segmenté sur [startSeconds, endSeconds] */}
                    {isPlayingPreview && videoSrc && (
                      <div style={{ marginBottom: '10px', borderRadius: '8px', overflow: 'hidden', background: '#000', border: '1px solid rgba(255,255,255,0.12)' }}>
                        {nativeVideo ? (
                          <video
                            key={`${hl.highlightId}_${videoSrc}`}
                            src={getImageUrl(videoSrc)}
                            controls
                            autoPlay
                            onLoadedMetadata={(e) => {
                              if (bounds.start > 0 && Number.isFinite(e.currentTarget.duration) && bounds.start < e.currentTarget.duration) {
                                e.currentTarget.currentTime = bounds.start;
                              }
                            }}
                            onTimeUpdate={(e) => {
                              if (bounds.end > bounds.start && e.currentTarget.currentTime >= bounds.end) {
                                e.currentTarget.pause();
                              }
                            }}
                            style={{ width: '100%', maxHeight: '190px', display: 'block' }}
                          />
                        ) : embedSrc && (embedSrc.includes('youtube') || embedSrc.includes('player.twitch.tv') || embedSrc.includes('player.kick.com')) ? (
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

                    <div style={{ fontSize: '14px', fontWeight: '800', color: '#fff', marginBottom: '6px', lineHeight: 1.4 }}>
                      {hl.title}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '11px', color: '#38bdf8', fontWeight: '700', marginBottom: '8px', flexWrap: 'wrap' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <User size={12} />
                        {hl.player || 'Joueur DWT'}
                      </span>
                      <span style={{ color: '#64748b' }}>•</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#cbd5e1' }}>
                        <Clock size={12} />
                        {hl.clipTimestamp || '00:00 -> 05:00'}
                      </span>
                    </div>

                    <p style={{ fontSize: '12px', color: '#94a3b8', lineHeight: 1.5, margin: 0 }}>
                      {hl.description}
                    </p>

                    {videoSrc && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
                        <button
                          type="button"
                          onClick={() => setActiveVideoHighlightId(isPlayingPreview ? null : hl.highlightId)}
                          style={{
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
                          <span>{isPlayingPreview ? 'Masquer l\'extrait' : `Lire cet extrait (${hl.duration || '05:00'})`}</span>
                        </button>

                        {nativeVideo && (
                          <a
                            href={getImageUrl(videoSrc.split('#')[0])}
                            download={`highlight-${index + 1}-${currentMatch?.opponent || 'match'}.mp4`}
                            style={{
                              background: 'rgba(255,255,255,0.06)',
                              border: '1px solid rgba(255,255,255,0.15)',
                              color: '#cbd5e1',
                              fontSize: '11px',
                              fontWeight: '700',
                              padding: '5px 10px',
                              borderRadius: '6px',
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px'
                            }}
                          >
                            <Download size={11} />
                            <span>Exporter MP4</span>
                          </a>
                        )}
                      </div>
                    )}

                    {/* Statuts déjà publiés */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '12px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '10px' }}>
                      <span
                        style={{
                          fontSize: '9px',
                          fontWeight: '800',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: hl.storageType === 'gridfs' || hl.gridfsFileId ? 'rgba(168, 85, 247, 0.2)' : 'rgba(56, 189, 248, 0.12)',
                          color: hl.storageType === 'gridfs' || hl.gridfsFileId ? '#c084fc' : '#38bdf8'
                        }}
                      >
                        {hl.storageType === 'gridfs' || hl.gridfsFileId
                          ? `DATA MONGODB (GRIDFS${hl.fileSizeBytes ? ` • ${(hl.fileSizeBytes / (1024 * 1024)).toFixed(1)} Mo` : ''})`
                          : 'DATA MONGODB'}
                      </span>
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

                  {/* Sélecteur multi-espaces de publication choisi par l'admin */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '12px' }}>
                    <div style={{ fontSize: '10px', color: '#cbd5e1', fontWeight: '800', textTransform: 'uppercase' }}>
                      Choisir où publier ce highlight :
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => toggleTargetForHighlight(hl.highlightId, 'videos')}
                        style={{
                          padding: '6px 4px',
                          fontSize: '10px',
                          fontWeight: '800',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '4px',
                          background: targets.videos ? 'rgba(34, 197, 94, 0.16)' : '#05070d',
                          border: targets.videos ? '1px solid #22c55e' : '1px solid rgba(255,255,255,0.12)',
                          color: targets.videos ? '#22c55e' : '#94a3b8'
                        }}
                      >
                        {targets.videos && <Check size={11} />}
                        <Video size={11} />
                        <span>Vidéos</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleTargetForHighlight(hl.highlightId, 'news')}
                        style={{
                          padding: '6px 4px',
                          fontSize: '10px',
                          fontWeight: '800',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '4px',
                          background: targets.news ? 'rgba(56, 189, 248, 0.16)' : '#05070d',
                          border: targets.news ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.12)',
                          color: targets.news ? '#38bdf8' : '#94a3b8'
                        }}
                      >
                        {targets.news && <Check size={11} />}
                        <FileText size={11} />
                        <span>Article</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleTargetForHighlight(hl.highlightId, 'youtube')}
                        style={{
                          padding: '6px 4px',
                          fontSize: '10px',
                          fontWeight: '800',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '4px',
                          background: targets.youtube ? 'rgba(230, 0, 0, 0.16)' : '#05070d',
                          border: targets.youtube ? '1px solid #e60000' : '1px solid rgba(255,255,255,0.12)',
                          color: targets.youtube ? '#ff4d4d' : '#94a3b8'
                        }}
                      >
                        {targets.youtube && <Check size={11} />}
                        <Film size={11} />
                        <span>YouTube</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      className="btn-rejoindre"
                      onClick={() => handlePublishSelectedSpaces(hl)}
                      disabled={isPublishing}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        fontSize: '11px',
                        fontWeight: '800',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        cursor: 'pointer'
                      }}
                    >
                      <Sparkles size={13} />
                      <span>{isPublishing ? 'Publication en cours...' : 'Publier dans les espaces choisis'}</span>
                    </button>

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
            });
            })()}
          </div>
        )}
      </div>

      {/* STATISTIQUES DES JOUEURS DU MATCH (ADAPTÉES AU JEU) */}
      {playerStatsList.length > 0 && currentMatch && (() => {
        const gameStatsMeta = getGameStatLabels(currentMatch.game);
        return (
        <div className="dash-card" style={{ padding: '20px' }}>
          <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <span className="dash-card-title">
              ANALYSE & STATISTIQUES {currentMatch.game?.toUpperCase()} ({playerStatsList.length} JOUEURS)
            </span>
            {currentMatch.analysis?.summary && (
              <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                {currentMatch.analysis.summary}
              </span>
            )}
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: '#64748b', textTransform: 'uppercase', fontSize: '10px' }}>
                  <th style={{ padding: '8px 12px' }}>Joueur</th>
                  <th style={{ padding: '8px 12px' }}>Équipe</th>
                  <th style={{ padding: '8px 12px' }}>{gameStatsMeta.roleLabel}</th>
                  <th style={{ padding: '8px 12px', textAlign: 'center' }}>{gameStatsMeta.kdaLabel}</th>
                  <th style={{ padding: '8px 12px', textAlign: 'center' }}>{gameStatsMeta.ratioLabel}</th>
                  <th style={{ padding: '8px 12px', textAlign: 'center' }}>{gameStatsMeta.col4Label}</th>
                  <th style={{ padding: '8px 12px', textAlign: 'center' }}>{gameStatsMeta.col5Label}</th>
                  <th style={{ padding: '8px 12px', textAlign: 'center' }}>{gameStatsMeta.col6Label}</th>
                  <th style={{ padding: '8px 12px', textAlign: 'center' }}>{gameStatsMeta.ratingLabel}</th>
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
                    <td style={{ padding: '9px 12px', textAlign: 'center', color: '#22c55e', fontWeight: '700' }}>
                      {gameStatsMeta.useRatioFromFirstBloods
                        ? p.firstBloods ?? 0
                        : ((p.kills || 0) / Math.max(p.deaths || 0, 1)).toFixed(2)}
                    </td>
                    <td style={{ padding: '9px 12px', textAlign: 'center', color: '#cbd5e1', fontWeight: '700' }}>
                      {p.acs ?? 0}
                    </td>
                    <td style={{ padding: '9px 12px', textAlign: 'center', color: '#cbd5e1', fontWeight: '700' }}>
                      {p.adr ?? 0}
                    </td>
                    <td style={{ padding: '9px 12px', textAlign: 'center', color: '#38bdf8', fontWeight: '700' }}>
                      {p.headshotPct ?? 0}%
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
        );
      })()}
    </div>
  );
};

export default MatchHighlightsAdminSection;
