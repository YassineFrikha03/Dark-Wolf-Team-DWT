import React, { useState, useEffect } from 'react';
import {
  X,
  Play,
  Radio,
  Eye,
  Share2,
  Flame,
  Award,
  Calendar,
  Trophy,
  MessageSquare,
  Zap,
  Target,
  Crosshair,
  Shield,
  Activity,
  Sparkles,
  ExternalLink,
  Film,
  Check,
  Clock,
  ChevronRight,
  TrendingUp,
  User
} from 'lucide-react';
import API from '../services/api';
import { getImageUrl } from '../utils/imageUrl';
import { SOCIAL_LINKS } from '../config/socialLinks';
import { parseMediaFragmentBounds } from './VideoPlayerModal';
import { useBroadcast } from '../context/BroadcastContext';
import { useAuth } from '../context/AuthContext';
import { getGameStatLabels, getGameScoringConfig, hasMatchOpponent, hasMatchScore, getScoreFormConfig } from '../utils/gameStatsLabels';

const LiveMatchModal = ({ match, isOpen, onClose, onOpenFanPortal, currentPlayerGamertag = '' }) => {
  const broadcast = useBroadcast();
  const { user: authUser } = useAuth() || {};
  const liveStreamVideoRef = React.useRef(null);
  const mseVideoRef = React.useRef(null);
  const [liveReloadKey, setLiveReloadKey] = useState(0);
  const [useMseLive, setUseMseLive] = useState(true);
  const [reactions, setReactions] = useState([]);
  const [cheerCount, setCheerCount] = useState(1280);
  const [hasCheered, setHasCheered] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showChat, setShowChat] = useState(false);

  // Analyse et Highlights du match
  const [analysisData, setAnalysisData] = useState(match?.analysis || null);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [selectedHighlight, setSelectedHighlight] = useState(null);
  const [statsFilter, setStatsFilter] = useState('ALL'); // 'ALL', 'DWT', 'OPP'
  const [mvpVotingData, setMvpVotingData] = useState(match?.mvpVoting || { status: 'open', votes: [] });
  const [finalMvpName, setFinalMvpName] = useState(match?.mvp || '');
  const [votingMvp, setVotingMvp] = useState(false);
  const [votedCandidate, setVotedCandidate] = useState('');
  const [voteFeedback, setVoteFeedback] = useState('');
  const [voteError, setVoteError] = useState('');
  const [isWatchingLiveVerified, setIsWatchingLiveVerified] = useState(false);

  useEffect(() => {
    setMvpVotingData(match?.mvpVoting || { status: 'open', votes: [] });
    setFinalMvpName(match?.mvp || '');
    setUseMseLive(true);
    setVoteFeedback('');
    setVoteError('');
    const existingVote = authUser?._id
      ? (match?.mvpVoting?.votes || []).find((v) => v.voterId === String(authUser._id))
      : null;
    setVotedCandidate(existingVote?.candidateGamertag || '');
  }, [match?._id, match?.mvpVoting, match?.mvp, isOpen, authUser?._id]);

  // Enregistrer automatiquement qu'un membre connecté regarde le match en direct (diffuseur du site ou app externe)
  useEffect(() => {
    const matchIsLiveNow = Boolean(match?.status === 'live' || match?.isLive);
    if (!isOpen || !match?._id || !matchIsLiveNow || !authUser?._id) {
      setIsWatchingLiveVerified(false);
      return;
    }
    const watchSource =
      match?.broadcastMode === 'external' ||
      ((match?.streamUrl || '').trim() && !(match?.streamUrl || '').includes('/uploads/'))
        ? 'external_app'
        : 'native';

    API.post(`/matches/${match._id}/live-watch`, { source: watchSource })
      .then((res) => {
        if (res.data?.watching) setIsWatchingLiveVerified(true);
      })
      .catch(() => {});
  }, [isOpen, match?._id, match?.status, match?.isLive, match?.broadcastMode, match?.streamUrl, authUser?._id]);

  // Suivi réel de visionnage (>= 8 secondes sur live/replay/highlight) pour débloquer la quête watch_video
  useEffect(() => {
    if (!isOpen || !match?._id || !authUser?._id) return undefined;
    const timer = setTimeout(() => {
      API.post('/missions/track-activity', {
        actionType: 'watch_video',
        durationSec: 8,
        detail: match.tournamentName || match._id
      })
        .then(() => {
          window.dispatchEvent(new Event('dwt_missions_updated'));
        })
        .catch(() => {});
    }, 8000);
    return () => clearTimeout(timer);
  }, [isOpen, match?._id, authUser?._id]);

  useEffect(() => {
    if (isOpen && match?._id) {
      document.body.style.overflow = 'hidden';
      setCheerCount(Math.floor(Math.random() * 800) + 1400);

      if (match.analysis && match.analysis.playerStats && match.analysis.playerStats.length > 0) {
        setAnalysisData(match.analysis);
        setSelectedHighlight(null);
      } else {
        setAnalysisData(null);
        setSelectedHighlight(null);
        setLoadingAnalysis(true);
        API.get(`/matches/${match._id}/analysis`)
          .then((res) => {
            if (res.data?.analysis) {
              setAnalysisData(res.data.analysis);
            }
            if (res.data?.match?.mvpVoting) {
              setMvpVotingData(res.data.match.mvpVoting);
            }
            if (res.data?.match?.mvp !== undefined) {
              setFinalMvpName(res.data.match.mvp);
            }
          })
          .catch((err) => {
            console.error('Erreur chargement analyse du match :', err);
          })
          .finally(() => {
            setLoadingAnalysis(false);
          });
      }
    } else {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
      setReactions([]);
      setShowChat(false);
      setSelectedHighlight(null);
    }

    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, [isOpen, match?._id, match?.analysis?.analyzedAt]);

  // Attacher directement le flux MediaStream local sans latence lorsque l'admin diffuse ce match en direct
  const isLocalActiveStream = Boolean(
    isOpen &&
      match?._id &&
      (match.status === 'live' || match.isLive) &&
      !selectedHighlight &&
      broadcast?.isBroadcasting &&
      broadcast?.activeMatch?._id === match._id &&
      broadcast?.mediaStreamRef?.current
  );

  useEffect(() => {
    if (isLocalActiveStream && liveStreamVideoRef.current && broadcast?.mediaStreamRef?.current) {
      liveStreamVideoRef.current.srcObject = broadcast.mediaStreamRef.current;
      liveStreamVideoRef.current.play().catch(() => {});
    }
  }, [isLocalActiveStream, broadcast?.isBroadcasting, broadcast?.activeMatch?._id]);

  // Lecture fluide MSE 60 FPS pour les spectateurs distants sur un live natif (via /api/matches/:id/live-feed)
  const shouldStreamRemoteLiveMse = Boolean(
    isOpen &&
      match?._id &&
      (match.status === 'live' || match.isLive) &&
      !selectedHighlight &&
      !isLocalActiveStream &&
      (match.broadcastMode === 'native' || (match.streamUrl || '').includes('/uploads/live-match-')) &&
      useMseLive &&
      typeof MediaSource !== 'undefined'
  );

  useEffect(() => {
    if (!shouldStreamRemoteLiveMse || !mseVideoRef.current) return undefined;

    let cancelled = false;
    let pollTimer = null;
    let nextChunkIndex = 0;
    let sourceBuffer = null;
    let initAppended = false;
    const appendQueue = [];
    const mediaSource = new MediaSource();
    const objectUrl = URL.createObjectURL(mediaSource);
    const videoEl = mseVideoRef.current;
    videoEl.src = objectUrl;

    const decodeB64 = (b64) => {
      const bin = atob(b64);
      const len = bin.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
      return bytes;
    };

    const pumpQueue = () => {
      if (!sourceBuffer || sourceBuffer.updating || appendQueue.length === 0) return;
      const nextBuf = appendQueue.shift();
      try {
        sourceBuffer.appendBuffer(nextBuf);
      } catch {
        setUseMseLive(false);
      }
    };

    const fetchFeed = async () => {
      if (cancelled) return;
      try {
        const res = await API.get(`/matches/${match._id}/live-feed?from=${nextChunkIndex}`);
        const feed = res.data;
        if (cancelled) return;

        if (!feed?.isLive && !initAppended) {
          setUseMseLive(false);
          return;
        }

        if (!sourceBuffer && mediaSource.readyState === 'open') {
          const candidates = [feed.mimeType, 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp8', 'video/webm'];
          const codec = candidates.find((c) => c && MediaSource.isTypeSupported(c)) || '';
          if (!codec) {
            setUseMseLive(false);
            return;
          }
          sourceBuffer = mediaSource.addSourceBuffer(codec);
          sourceBuffer.mode = 'sequence';
          sourceBuffer.addEventListener('updateend', () => {
            pumpQueue();
            if (videoEl.buffered.length > 0) {
              const end = videoEl.buffered.end(videoEl.buffered.length - 1);
              if (end - videoEl.currentTime > 4) {
                videoEl.currentTime = Math.max(0, end - 0.5);
              }
            }
          });
        }

        if (feed.initChunk && !initAppended) {
          appendQueue.push(decodeB64(feed.initChunk));
          initAppended = true;
        }
        if (Array.isArray(feed.chunks) && feed.chunks.length > 0) {
          feed.chunks.forEach((c) => {
            if (c.data) appendQueue.push(decodeB64(c.data));
          });
        }
        if (typeof feed.nextIndex === 'number' && feed.nextIndex > nextChunkIndex) {
          nextChunkIndex = feed.nextIndex;
        }
        pumpQueue();
      } catch {
        // Réessayer au prochain cycle
      }
    };

    const onSourceOpen = () => {
      fetchFeed();
      pollTimer = setInterval(fetchFeed, 950);
    };
    mediaSource.addEventListener('sourceopen', onSourceOpen);

    return () => {
      cancelled = true;
      if (pollTimer) clearInterval(pollTimer);
      try {
        if (mediaSource.readyState === 'open') mediaSource.endOfStream();
      } catch {}
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {}
    };
  }, [shouldStreamRemoteLiveMse, match?._id]);

  // Écouter la fin du stream en direct pour charger immédiatement le replay + highlights créés
  useEffect(() => {
    if (!isOpen || !match?._id || typeof BroadcastChannel === 'undefined') return;
    const bc = new BroadcastChannel(`dwt_match_stream_${match._id}`);
    bc.onmessage = (event) => {
      if (event.data?.type === 'LIVE_STARTED') {
        setUseMseLive(true);
        setLiveReloadKey((k) => k + 1);
      } else if (event.data?.type === 'LIVE_ENDED') {
        setUseMseLive(false);
        API.get(`/matches/${match._id}/analysis`)
          .then((res) => {
            if (res.data?.analysis) setAnalysisData(res.data.analysis);
            if (res.data?.match?.mvpVoting) setMvpVotingData(res.data.match.mvpVoting);
          })
          .catch(() => {});
      }
    };
    return () => bc.close();
  }, [isOpen, match?._id]);

  if (!isOpen || !match) return null;

  const isLive = match.status === 'live' || match.isLive;
  const isFinished = match.status === 'finished';
  const hasOpp = hasMatchOpponent(match);
  const oppName = hasOpp ? (match.opponent || match.t2) : (match.matchMode === 'internal_scrim' ? 'Scrim Interne DWT' : 'Lobby Multi-Équipes');
  const oppCode = hasOpp ? oppName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase() || 'OPP' : 'OPEN';
  const gameConfig = getGameScoringConfig(match.game);
  const showScore = hasMatchScore(match);
  const scoreFormSpec = getScoreFormConfig(match.game, match.format, hasOpp);
  const dwtScore = showScore ? (match.scoreDWT ?? 0) : 0;
  const oppScore = showScore && hasOpp ? (match.scoreOpponent ?? 0) : 0;

  const triggerReaction = (label) => {
    const newId = Date.now() + Math.random();
    setReactions((prev) => [...prev, { id: newId, label, left: Math.floor(Math.random() * 60) + 20 }]);
    setCheerCount((c) => c + 1);
    setHasCheered(true);
    setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== newId));
    }, 2000);
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const hostname = typeof window !== 'undefined' ? (window.location.hostname || 'localhost') : 'localhost';
  const parentParams = `parent=${hostname}&parent=localhost&parent=127.0.0.1`;

  const getTwitchChannel = (url, gameName, isMatchLive) => {
    const cleanUrl = (url || '').trim();
    if (cleanUrl.includes('twitch.tv/')) {
      const channel = cleanUrl.split('twitch.tv/')[1]?.split('/')[0]?.split('?')[0];
      if (channel && channel !== 'twitch.tv') return channel;
    }
    if (cleanUrl && !cleanUrl.includes('://') && !cleanUrl.includes('/')) {
      return cleanUrl;
    }
    if (isMatchLive) {
      const g = (gameName || '').toLowerCase();
      if (g.includes('cs') || g.includes('counter')) return 'eslcs';
      if (g.includes('lol') || g.includes('league')) return 'riotgames';
      if (g.includes('rocket')) return 'rocketleague';
      return 'darkw0lfteam';
    }
    return 'darkw0lfteam';
  };

  const twitchChannel = getTwitchChannel(match.streamUrl, match.game, isLive);
  const twitchChatUrl = twitchChannel 
    ? `https://www.twitch.tv/embed/${twitchChannel}/chat?${parentParams}&darkpopout=true` 
    : null;

  const getEmbedStreamUrl = (url, gameName, isMatchLive) => {
    const cleanUrl = (url || '').trim();

    if (cleanUrl.includes('youtube.com/watch') || cleanUrl.includes('youtu.be/')) {
      let videoId = '';
      if (cleanUrl.includes('v=')) {
        videoId = cleanUrl.split('v=')[1]?.split('&')[0];
      } else if (cleanUrl.includes('youtu.be/')) {
        videoId = cleanUrl.split('youtu.be/')[1]?.split('?')[0];
      }
      if (videoId) {
        return `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&mute=0&controls=1&rel=0`;
      }
    }

    if (cleanUrl.includes('youtube.com/live/')) {
      const liveId = cleanUrl.split('youtube.com/live/')[1]?.split('?')[0];
      if (liveId) {
        return `https://www.youtube-nocookie.com/embed/${liveId}?autoplay=1&mute=0&controls=1`;
      }
    }

    if (cleanUrl.includes('kick.com/')) {
      const channel = cleanUrl.split('kick.com/')[1]?.split('/')[0]?.split('?')[0];
      if (channel) {
        return `https://player.kick.com/${channel}`;
      }
    }

    if (cleanUrl.includes('twitch.tv/')) {
      const channel = cleanUrl.split('twitch.tv/')[1]?.split('/')[0]?.split('?')[0];
      if (channel && channel.length > 0 && channel !== 'twitch.tv') {
        return `https://player.twitch.tv/?channel=${channel}&${parentParams}&autoplay=true&muted=false`;
      }
    }

    if (cleanUrl.startsWith('https://www.youtube.com/embed') || cleanUrl.startsWith('https://player.twitch.tv')) {
      return cleanUrl;
    }

    if (cleanUrl && !cleanUrl.includes('://') && !cleanUrl.includes('/')) {
      return `https://player.twitch.tv/?channel=${cleanUrl}&${parentParams}&autoplay=true&muted=false`;
    }

    if (isMatchLive) {
      const g = (gameName || '').toLowerCase();
      let defaultChannel = 'darkw0lfteam';
      if (g.includes('cs') || g.includes('counter')) defaultChannel = 'eslcs';
      else if (g.includes('lol') || g.includes('league')) defaultChannel = 'riotgames';
      else if (g.includes('rocket')) defaultChannel = 'rocketleague';
      else if (g.includes('valorant')) defaultChannel = 'darkw0lfteam';
      return `https://player.twitch.tv/?channel=${defaultChannel}&${parentParams}&autoplay=true&muted=false`;
    }

    return null;
  };

  const isNativeVideoUrl = (url) => {
    if (!url) return false;
    const clean = url.trim().toLowerCase();
    return (
      clean.startsWith('blob:') ||
      clean.startsWith('data:video') ||
      clean.includes('/uploads/') ||
      clean.includes('/highlights/media/') ||
      /\.(mp4|webm|mkv|mov|m4v|ogg)(\?.*)?(#.*)?$/i.test(clean)
    );
  };

  // Déterminer la source vidéo active (Highlight sélectionné, Stream Live en cours, ou VOD Replay complet)
  const currentVideoSource = selectedHighlight
    ? selectedHighlight.videoUrl
    : isLive
    ? (match.streamUrl || match.vodUrl)
    : (match.vodUrl || match.streamUrl);
  const statLabels = getGameStatLabels(match.game);
  const isNativeVideo = isNativeVideoUrl(currentVideoSource);
  const streamEmbed = !isNativeVideo ? getEmbedStreamUrl(currentVideoSource, match.game, isLive) : null;
  const activeClipBounds = selectedHighlight
    ? parseMediaFragmentBounds(currentVideoSource, selectedHighlight.startSeconds, selectedHighlight.endSeconds)
    : { start: 0, end: 0 };

  const formattedDate = match.matchDate
    ? new Date(match.matchDate).toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
      })
    : match.time || 'Date à confirmer';

  // Statistiques joueurs filtrées
  const playerStatsList = (analysisData?.playerStats || []).filter((p) => {
    if (statsFilter === 'DWT') return p.team === 'DWT';
    if (statsFilter === 'OPP') return p.team === 'opponent';
    return true;
  });

  const isVoteClosed = mvpVotingData?.status === 'closed';
  const dwtMatchPlayers = (analysisData?.playerStats || []).filter((p) => p.team === 'DWT');
  const candidateNames = dwtMatchPlayers.length > 0
    ? dwtMatchPlayers.map((p) => p.gamertag)
    : (match?.confirmedPlayers || []);

  const mvpVotesList = Array.isArray(mvpVotingData?.votes) ? mvpVotingData.votes : [];
  const totalMvpVotes = mvpVotesList.length;

  const userIdentityAliases = [...new Set(
    [currentPlayerGamertag, authUser?.gamertag, authUser?.name]
      .map((s) => String(s || '').trim().toLowerCase())
      .filter(Boolean)
  )];
  const activeViewerTag = userIdentityAliases[0] || '';
  const viewerGamertag =
    (match.confirmedPlayers || []).find((g) =>
      userIdentityAliases.includes(String(g || '').trim().toLowerCase())
    ) ||
    String(currentPlayerGamertag || authUser?.gamertag || authUser?.name || '').trim() ||
    activeViewerTag;
  const personalPlayerStat = userIdentityAliases.length > 0
    ? (analysisData?.playerStats || []).find(
        (p) => p.team === 'DWT' && userIdentityAliases.includes((p.gamertag || '').trim().toLowerCase())
      )
    : null;
  const didViewerParticipate =
    Boolean(personalPlayerStat) ||
    userIdentityAliases.some((a) => (match.confirmedPlayers || []).some((g) => g?.trim().toLowerCase() === a));

  const isAuthenticatedMember = Boolean(authUser?._id);
  const canMemberVoteLive = isAuthenticatedMember && isLive;
  const canParticipantVote = isAuthenticatedMember && didViewerParticipate && (isLive || isFinished);
  const canVoteMvp = !isVoteClosed && (canMemberVoteLive || canParticipantVote);

  const registerExternalWatchPresence = async () => {
    if (!match?._id || !isLive || !isAuthenticatedMember) return;
    try {
      const res = await API.post(`/matches/${match._id}/live-watch`, { source: 'external_app' });
      if (res.data?.watching) setIsWatchingLiveVerified(true);
    } catch {}
  };

  const handleCastMvpVote = async (candidateGamertag) => {
    if (!match?._id || isVoteClosed || votingMvp) return;
    setVoteFeedback('');
    setVoteError('');

    if (!isAuthenticatedMember) {
      setVoteError('Connectez-vous en tant que membre pour voter pendant le match en direct.');
      return;
    }
    if (userIdentityAliases.includes(String(candidateGamertag || '').trim().toLowerCase())) {
      setVoteError('Il est interdit de voter pour vous-même.');
      return;
    }

    try {
      setVotingMvp(true);
      if (isLive && !isWatchingLiveVerified) {
        const watchSource = isNativeVideo || isLocalActiveStream || shouldStreamRemoteLiveMse ? 'native' : 'external_app';
        await API.post(`/matches/${match._id}/live-watch`, { source: watchSource }).catch(() => {});
        setIsWatchingLiveVerified(true);
      }

      const res = await API.post(`/matches/${match._id}/mvp-vote`, {
        candidateGamertag
      });

      if (res.data?.mvpVoting) {
        setMvpVotingData(res.data.mvpVoting);
      }
      setVotedCandidate(candidateGamertag);
      setVoteFeedback(`Vote enregistré pour ${candidateGamertag}`);
    } catch (err) {
      setVoteError(err.response?.data?.message || 'Erreur lors du vote MVP');
    } finally {
      setVotingMvp(false);
    }
  };

  const mvpPlayer = isVoteClosed
    ? (analysisData?.playerStats?.find((p) => p.gamertag === finalMvpName || p.mvpBadge) || analysisData?.playerStats?.[0])
    : null;
  const highlightsList = analysisData?.highlights || [];
  const roundsOrMaps = analysisData?.roundsOrMaps || [];
  const keyEvents = analysisData?.keyEvents || [];

  return (
    <div
      className="dash-modal-backdrop"
      style={{
        zIndex: 99999,
        background: 'rgba(3, 5, 10, 0.96)',
        backdropFilter: 'blur(16px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '12px',
        position: 'fixed',
        inset: 0,
        overflowY: 'auto',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="dash-modal-box"
        style={{
          maxWidth: '1500px',
          width: '98vw',
          maxHeight: '94vh',
          background: '#070a11',
          border: '1px solid rgba(230, 0, 0, 0.3)',
          borderRadius: '16px',
          overflowY: 'auto',
          padding: 0,
          boxShadow: '0 30px 90px -15px rgba(0,0,0,0.95), 0 0 40px rgba(230, 0, 0, 0.15)',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Bouton Fermer */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            zIndex: 30,
            background: 'rgba(10, 14, 24, 0.9)',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            borderRadius: '50%',
            width: '40px',
            height: '40px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            cursor: 'pointer',
            transition: 'all 0.2s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(230, 0, 0, 0.3)';
            e.currentTarget.style.borderColor = '#e60000';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(10, 14, 24, 0.9)';
            e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.2)';
          }}
          aria-label="Fermer"
        >
          <X size={18} />
        </button>

        {/* Header Esport & Scoreboard */}
        <div
          style={{
            padding: '20px 70px 18px 24px',
            background: 'linear-gradient(180deg, #111726 0%, #070a11 100%)',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span
                style={{
                  background: isLive ? 'rgba(230, 0, 0, 0.2)' : isFinished ? 'rgba(34, 197, 94, 0.15)' : 'rgba(56, 189, 248, 0.15)',
                  border: isLive ? '1px solid #e60000' : isFinished ? '1px solid #22c55e' : '1px solid #38bdf8',
                  color: isLive ? '#ff4d4d' : isFinished ? '#22c55e' : '#38bdf8',
                  fontSize: '11px',
                  fontWeight: '800',
                  padding: '4px 12px',
                  borderRadius: '20px',
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                {isLive && <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#ff0000', boxShadow: '0 0 10px #ff0000', animation: 'pulse 1.5s infinite' }}></span>}
                {isLive ? 'EN DIRECT (LIVE NOW)' : isFinished ? 'MATCH TERMINÉ - ANALYSE & REPLAY' : 'MATCH À VENIR'}
              </span>

              <span style={{ color: '#94a3b8', fontSize: '13px', fontWeight: '600' }}>
                {match.game} • {match.tournamentName || 'Tournoi Officiel DWT'} • Format {match.format || 'BO3'}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {!isFinished && onOpenFanPortal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFanPortal('PRED');
                  }}
                  style={{
                    background: 'linear-gradient(135deg, rgba(230,0,0,0.35), rgba(255,68,68,0.2))',
                    border: '1px solid #e60000',
                    color: '#fff',
                    fontSize: '11px',
                    fontWeight: '800',
                    padding: '5px 14px',
                    borderRadius: '20px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 0 10px rgba(230,0,0,0.3)'
                  }}
                >
                  <Trophy size={13} color="#ff4d4d" />
                  <span>Pronostic Meute (+130 pts)</span>
                </button>
              )}
              {isLive && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#cbd5e1', fontSize: '11px', fontFamily: '"Orbitron", monospace' }}>
                  <Radio size={14} color="#ff4d4d" />
                  <span>
                    {match.broadcastMode === 'native' ? 'Diffuseur Natif DWT' : 'Flux Externe'} • {candidateNames.length || 0} Joueur{(candidateNames.length || 0) > 1 ? 's' : ''}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Versus Scoreboard */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto 1fr',
              alignItems: 'center',
              gap: '20px',
              padding: '14px 20px',
              background: 'rgba(0, 0, 0, 0.55)',
              borderRadius: '12px',
              border: '1px solid rgba(255, 255, 255, 0.08)',
            }}
          >
            {/* Dark Wolf Team */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div
                style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '12px',
                  background: 'linear-gradient(135deg, rgba(230,0,0,0.2), #07090e)',
                  border: '1px solid rgba(230, 0, 0, 0.4)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 0 20px rgba(230,0,0,0.3)',
                }}
              >
                <img src="/logo-dwt.png" alt="Dark Wolf Team" style={{ width: '38px', height: '38px', objectFit: 'contain' }} />
              </div>
              <div>
                <div style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '17px', fontWeight: '900', color: '#fff', letterSpacing: '0.05em' }}>
                  DARK WOLF TEAM
                </div>
                <div style={{ fontSize: '11px', color: '#22c55e', fontWeight: '800', letterSpacing: '0.05em' }}>
                  {candidateNames.length > 0 ? candidateNames.join(' • ') : 'ROSTER PRINCIPAL'}
                </div>
              </div>
            </div>

            {/* Central Score (optionnel et adapté au match joué) */}
            <div style={{ textAlign: 'center', minWidth: '170px' }}>
              {showScore ? (
                <>
                  <div
                    style={{
                      fontFamily: '"Orbitron", monospace',
                      fontSize: hasOpp ? '32px' : '24px',
                      fontWeight: '900',
                      color: isLive ? '#ff4444' : '#fff',
                      textShadow: isLive ? '0 0 20px rgba(230,0,0,0.6)' : 'none',
                      letterSpacing: '0.08em',
                    }}
                  >
                    {hasOpp ? `${dwtScore} : ${oppScore}` : `${dwtScore} ${scoreFormSpec.unit}${match.placement ? ` • ${match.placement}` : ''}`}
                  </div>
                  <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.12em', marginTop: '2px' }}>
                    {isLive ? gameConfig.liveScoreSubtext : isFinished ? gameConfig.finishedScoreSubtext : formattedDate}
                  </div>
                </>
              ) : (
                <>
                  <div
                    style={{
                      fontFamily: '"Orbitron", monospace',
                      fontSize: '22px',
                      fontWeight: '900',
                      color: isLive ? '#ff4444' : '#fff',
                      textShadow: isLive ? '0 0 18px rgba(230,0,0,0.5)' : 'none',
                      letterSpacing: '0.12em',
                    }}
                  >
                    {hasOpp ? 'VS' : 'OPEN LOBBY'}
                  </div>
                  <div style={{ fontSize: '10px', color: '#38bdf8', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: '3px' }}>
                    {isLive ? gameConfig.liveScoreSubtext : isFinished ? gameConfig.finishedScoreSubtext : formattedDate}
                  </div>
                </>
              )}
            </div>

            {/* Opponent / Type de rencontre */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '14px' }}>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '17px', fontWeight: '900', color: '#fff', letterSpacing: '0.05em' }}>
                  {oppName}
                </div>
                <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '700' }}>
                  {hasOpp ? 'ÉQUIPE ADVERSE' : 'SESSION SANS ADVERSAIRE UNIQUE'}
                </div>
              </div>
              <div
                style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '12px',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '17px',
                  fontWeight: '900',
                  color: '#fff',
                  fontFamily: '"Orbitron", monospace',
                  overflow: 'hidden'
                }}
              >
                {match.opponentLogo ? (
                  <img src={getImageUrl(match.opponentLogo)} alt={oppName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                ) : null}
                <span>{oppCode}</span>
              </div>
            </div>
          </div>
        </div>

        {/* 3-COLUMN BROADCAST THEATER LAYOUT */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '320px minmax(500px, 1fr) 380px',
            gap: '18px',
            padding: '20px',
            flex: 1,
            alignItems: 'start',
          }}
          className="broadcast-theater-grid"
        >
          {/* ======================================================== */}
          {/* COLONNE GAUCHE : DÉTAILS DU MATCH, CARTES & TIMELINE    */}
          {/* ======================================================== */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Bloc Informations Générales */}
            <div
              style={{
                background: '#0b101c',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '16px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '8px' }}>
                <Activity size={16} color="#e60000" />
                <span style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '13px', fontWeight: '800', color: '#fff', letterSpacing: '0.05em' }}>
                  DÉTAILS DU MATCH
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Compétition :</span>
                  <span style={{ color: '#cbd5e1', fontWeight: '700' }}>{match.tournamentName || 'Tournoi DWT'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Discipline :</span>
                  <span style={{ color: '#38bdf8', fontWeight: '800' }}>{match.game}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Date & Heure :</span>
                  <span style={{ color: '#cbd5e1', fontWeight: '600' }}>{formattedDate}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Format de jeu :</span>
                  <span style={{ color: '#cbd5e1', fontWeight: '700' }}>{match.format || 'BO3'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Statut :</span>
                  <span style={{ color: isFinished ? '#22c55e' : isLive ? '#ff4d4d' : '#38bdf8', fontWeight: '800' }}>
                    {isFinished ? 'Terminé' : isLive ? 'En direct' : 'À venir'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Diffusion :</span>
                  <span style={{ color: '#cbd5e1', fontWeight: '700' }}>
                    {match.broadcastMode === 'native' ? 'Diffuseur Natif DWT' : 'Flux Externe'}
                  </span>
                </div>
                {candidateNames.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                    <span style={{ color: '#64748b', fontSize: '11px' }}>Joueurs dans la partie ({candidateNames.length}) :</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      {candidateNames.map((name) => (
                        <span
                          key={name}
                          style={{
                            fontSize: '10px',
                            fontWeight: '700',
                            background: 'rgba(230, 0, 0, 0.14)',
                            border: '1px solid rgba(230, 0, 0, 0.35)',
                            color: '#fff',
                            padding: '2px 7px',
                            borderRadius: '4px'
                          }}
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bloc Décomposition par Carte / Manche / Phase */}
            <div
              style={{
                background: '#0b101c',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '16px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '8px' }}>
                <Crosshair size={16} color="#e60000" />
                <span style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '13px', fontWeight: '800', color: '#fff', letterSpacing: '0.05em' }}>
                  {gameConfig.roundsTitle}
                </span>
              </div>

              {roundsOrMaps.length === 0 ? (
                <div style={{ fontSize: '12px', color: '#64748b', textAlign: 'center', padding: '12px 0' }}>
                  {gameConfig.roundsEmptyText}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {roundsOrMaps.map((rm, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 12px',
                        background: 'rgba(255, 255, 255, 0.03)',
                        border: '1px solid rgba(255, 255, 255, 0.05)',
                        borderRadius: '8px',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '12px', fontWeight: '800', color: '#fff' }}>
                          {rm.mapName}
                        </div>
                        {rm.duration && (
                          <div style={{ fontSize: '10px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Clock size={10} />
                            <span>{rm.duration}</span>
                          </div>
                        )}
                      </div>

                      {gameConfig.hasScore ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '13px', fontFamily: '"Orbitron", monospace', fontWeight: '900', color: rm.scoreDWT >= rm.scoreOpponent ? '#22c55e' : '#ff4d4d' }}>
                            {rm.scoreDWT}
                          </span>
                          <span style={{ color: '#64748b', fontSize: '12px' }}>-</span>
                          <span style={{ fontSize: '13px', fontFamily: '"Orbitron", monospace', fontWeight: '900', color: rm.scoreOpponent > rm.scoreDWT ? '#ff4d4d' : '#94a3b8' }}>
                            {rm.scoreOpponent}
                          </span>
                          <span
                            style={{
                              fontSize: '9px',
                              fontWeight: '800',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              background: rm.winner === 'DWT' ? 'rgba(34, 197, 94, 0.2)' : rm.winner === 'Match Nul' || rm.winner === 'Égalité' ? 'rgba(56, 189, 248, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                              color: rm.winner === 'DWT' ? '#22c55e' : rm.winner === 'Match Nul' || rm.winner === 'Égalité' ? '#38bdf8' : '#f87171',
                              marginLeft: '4px'
                            }}
                          >
                            {rm.winner === 'DWT' ? 'DWT' : rm.winner === 'Match Nul' || rm.winner === 'Égalité' ? 'NUL' : oppCode}
                          </span>
                        </div>
                      ) : (
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: '800',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            background: 'rgba(56, 189, 248, 0.14)',
                            color: '#38bdf8'
                          }}
                        >
                          {rm.winner || 'Phase Combat'}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bloc Chronologie / Moments Clés */}
            <div
              style={{
                background: '#0b101c',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '16px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '8px' }}>
                <Zap size={16} color="#e60000" />
                <span style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '13px', fontWeight: '800', color: '#fff', letterSpacing: '0.05em' }}>
                  CHRONOLOGIE TACTIQUE
                </span>
              </div>

              {keyEvents.length === 0 ? (
                <div style={{ fontSize: '12px', color: '#64748b', textAlign: 'center', padding: '12px 0' }}>
                  Moments clés générés dès la fin du match
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {keyEvents.map((evt, idx) => (
                    <div
                      key={idx}
                      style={{
                        borderLeft: '2px solid #e60000',
                        paddingLeft: '10px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ color: '#ff4d4d', fontSize: '11px', fontWeight: '800', fontFamily: '"Orbitron", monospace' }}>
                          {evt.time}
                        </span>
                        <span
                          style={{
                            fontSize: '9px',
                            fontWeight: '800',
                            textTransform: 'uppercase',
                            color: '#94a3b8',
                            background: 'rgba(255,255,255,0.06)',
                            padding: '1px 5px',
                            borderRadius: '3px'
                          }}
                        >
                          {evt.type}
                        </span>
                      </div>
                      <div style={{ color: '#fff', fontSize: '12px', fontWeight: '700' }}>
                        {evt.title}
                      </div>
                      <div style={{ color: '#94a3b8', fontSize: '11px', lineHeight: 1.4 }}>
                        {evt.description}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ======================================================== */}
          {/* COLONNE CENTRALE : ESPACE DE DIFFUSION & HIGHLIGHTS      */}
          {/* ======================================================== */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Player Vidéo Principal (16:9) */}
            <div
              style={{
                position: 'relative',
                width: '100%',
                paddingTop: '56.25%',
                background: '#04060a',
                borderRadius: '12px',
                overflow: 'hidden',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                boxShadow: '0 15px 40px rgba(0,0,0,0.8), 0 0 25px rgba(230,0,0,0.2)',
              }}
            >
              {isLocalActiveStream ? (
                <div style={{ position: 'absolute', inset: 0, background: '#000' }}>
                  <video
                    ref={liveStreamVideoRef}
                    autoPlay
                    playsInline
                    muted
                    controls
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      background: '#04060a'
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      top: '12px',
                      right: '12px',
                      background: 'rgba(5, 8, 14, 0.85)',
                      backdropFilter: 'blur(8px)',
                      border: '1px solid #e60000',
                      borderRadius: '6px',
                      padding: '4px 9px',
                      fontSize: '10px',
                      fontWeight: '900',
                      color: '#ff4d4d',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      pointerEvents: 'none'
                    }}
                  >
                    <Radio size={12} color="#ff4d4d" className="animate-pulse" />
                    <span>DIFFUSEUR NATIF DWT EN DIRECT</span>
                  </div>
                </div>
              ) : shouldStreamRemoteLiveMse ? (
                <div style={{ position: 'absolute', inset: 0, background: '#000' }}>
                  <video
                    ref={mseVideoRef}
                    controls
                    autoPlay
                    muted
                    playsInline
                    onError={() => setUseMseLive(false)}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      background: '#04060a'
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      top: '12px',
                      right: '12px',
                      background: 'rgba(5, 8, 14, 0.85)',
                      backdropFilter: 'blur(8px)',
                      border: '1px solid #e60000',
                      borderRadius: '6px',
                      padding: '4px 9px',
                      fontSize: '10px',
                      fontWeight: '900',
                      color: '#ff4d4d',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      pointerEvents: 'none'
                    }}
                  >
                    <Radio size={12} color="#ff4d4d" className="animate-pulse" />
                    <span>LIVE 60FPS BASSE LATENCE DWT</span>
                  </div>
                </div>
              ) : isNativeVideo ? (
                <div style={{ position: 'absolute', inset: 0, background: '#000' }}>
                  <video
                    key={`${currentVideoSource}_${liveReloadKey}`}
                    src={getImageUrl(currentVideoSource)}
                    controls
                    autoPlay
                    playsInline
                    onError={() => {
                      if (isLive) {
                        setTimeout(() => setLiveReloadKey((k) => k + 1), 2000);
                      }
                    }}
                    onLoadedMetadata={(e) => {
                      if (
                        activeClipBounds.start > 0 &&
                        Number.isFinite(e.currentTarget.duration) &&
                        activeClipBounds.start < e.currentTarget.duration
                      ) {
                        e.currentTarget.currentTime = activeClipBounds.start;
                      }
                    }}
                    onTimeUpdate={(e) => {
                      if (activeClipBounds.end > activeClipBounds.start && e.currentTarget.currentTime >= activeClipBounds.end) {
                        e.currentTarget.pause();
                      }
                    }}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      background: '#04060a'
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      top: '12px',
                      right: '12px',
                      background: 'rgba(5, 8, 14, 0.85)',
                      backdropFilter: 'blur(8px)',
                      border: '1px solid #e60000',
                      borderRadius: '6px',
                      padding: '4px 9px',
                      fontSize: '10px',
                      fontWeight: '900',
                      color: '#ff4d4d',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      pointerEvents: 'none'
                    }}
                  >
                    <Radio size={12} color="#ff4d4d" className={isLive ? 'animate-pulse' : ''} />
                    <span>{isLive ? 'DIRECT SERVEUR NATIF DWT' : 'REPLAY VIDÉO NATIF DWT'}</span>
                  </div>
                </div>
              ) : streamEmbed ? (
                <iframe
                  src={streamEmbed}
                  title="DWT Esports Broadcast"
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    border: 'none',
                  }}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                ></iframe>
              ) : (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'radial-gradient(circle at center, #182236 0%, #04060a 80%)',
                    padding: '24px',
                    textAlign: 'center',
                  }}
                >
                  <div
                    style={{
                      width: '68px',
                      height: '68px',
                      borderRadius: '50%',
                      background: 'rgba(230,0,0,0.15)',
                      border: '2px solid #e60000',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: '14px',
                      boxShadow: '0 0 30px rgba(230,0,0,0.4)',
                    }}
                  >
                    <Radio size={30} color="#ff4d4d" className={isLive ? 'animate-pulse' : ''} />
                  </div>

                  <div style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '18px', fontWeight: '800', color: '#fff', marginBottom: '6px' }}>
                    {selectedHighlight ? selectedHighlight.title : (isLive ? 'FLUX OFFICIEL EN DIRECT' : 'SALON DE DIFFUSION DU MATCH')}
                  </div>

                  <p style={{ color: '#94a3b8', fontSize: '12px', maxWidth: '440px', lineHeight: 1.5, marginBottom: '18px' }}>
                    {selectedHighlight
                      ? selectedHighlight.description
                      : (isLive
                        ? 'Diffusion en direct du match. Cliquez sur les boutons de highlights ci-dessous pour revoir les actions décisives.'
                        : `Replay et analyses du match DWT vs ${oppName}.`)}
                  </p>

                  {match.streamUrl && (
                    <a
                      href={match.streamUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={registerExternalWatchPresence}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '9px 18px',
                        background: '#e60000',
                        color: '#fff',
                        borderRadius: '6px',
                        fontWeight: '700',
                        fontSize: '12px',
                        textDecoration: 'none',
                        boxShadow: '0 0 16px rgba(230,0,0,0.4)',
                      }}
                    >
                      <Play size={14} fill="#fff" />
                      <span>Ouvrir le flux officiel externe</span>
                    </a>
                  )}
                </div>
              )}

              {/* Tag Actif en surimpression */}
              <div
                style={{
                  position: 'absolute',
                  top: '12px',
                  left: '12px',
                  background: 'rgba(5, 8, 14, 0.85)',
                  backdropFilter: 'blur(8px)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  borderRadius: '6px',
                  padding: '4px 10px',
                  fontSize: '11px',
                  fontWeight: '800',
                  color: selectedHighlight ? '#ff4d4d' : '#22c55e',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  pointerEvents: 'none'
                }}
              >
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: selectedHighlight ? '#ff4d4d' : '#22c55e' }}></span>
                <span>{selectedHighlight ? `HIGHLIGHT : ${selectedHighlight.category.toUpperCase()}` : (isLive ? 'DIRECT STREAM' : 'VOD / REPLAY OFFICIEL')}</span>
              </div>
            </div>

            {/* STATISTIQUES PERSONNELLES DU JOUEUR SOUS LE MATCH COMPLET */}
            {personalPlayerStat && (
              <div
                style={{
                  background: 'linear-gradient(135deg, rgba(34, 197, 94, 0.1) 0%, #0b101c 100%)',
                  border: '1px solid rgba(34, 197, 94, 0.35)',
                  borderRadius: '12px',
                  padding: '14px 16px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <User size={16} color="#22c55e" />
                    <span style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '12px', fontWeight: '900', color: '#fff', letterSpacing: '0.04em' }}>
                      VOS STATISTIQUES SUR CE MATCH : {personalPlayerStat.gamertag}
                    </span>
                    {(personalPlayerStat.mvpBadge || (isVoteClosed && finalMvpName === personalPlayerStat.gamertag)) && (
                      <span style={{ background: '#e60000', color: '#fff', fontSize: '10px', fontWeight: '900', padding: '2px 8px', borderRadius: '4px' }}>
                        MVP ÉLU
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize: '11px', color: '#38bdf8', fontWeight: '800' }}>
                    {personalPlayerStat.agentOrChampion || 'Titulaire DWT'}{gameConfig.hasScore ? ` • Score Match : ${dwtScore} - ${oppScore}` : ` • ${match.game}`}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(95px, 1fr))', gap: '8px', textAlign: 'center' }}>
                  <div style={{ background: 'rgba(0,0,0,0.4)', borderRadius: '8px', padding: '8px 6px' }}>
                    <div style={{ fontSize: '9px', color: '#94a3b8', fontWeight: '700', textTransform: 'uppercase' }}>{statLabels.kdaLabel}</div>
                    <div style={{ fontSize: '14px', fontWeight: '900', color: '#fff', fontFamily: '"Orbitron", monospace' }}>
                      {personalPlayerStat.kills}/{personalPlayerStat.deaths}/{personalPlayerStat.assists}
                    </div>
                  </div>
                  <div style={{ background: 'rgba(0,0,0,0.4)', borderRadius: '8px', padding: '8px 6px' }}>
                    <div style={{ fontSize: '9px', color: '#94a3b8', fontWeight: '700', textTransform: 'uppercase' }}>{statLabels.ratioLabel}</div>
                    <div style={{ fontSize: '14px', fontWeight: '900', color: '#22c55e', fontFamily: '"Orbitron", monospace' }}>
                      {statLabels.useRatioFromFirstBloods
                        ? personalPlayerStat.firstBloods ?? 0
                        : (personalPlayerStat.kills / Math.max(personalPlayerStat.deaths, 1)).toFixed(2)}
                    </div>
                  </div>
                  <div style={{ background: 'rgba(0,0,0,0.4)', borderRadius: '8px', padding: '8px 6px' }}>
                    <div style={{ fontSize: '9px', color: '#94a3b8', fontWeight: '700', textTransform: 'uppercase' }}>{statLabels.ratingLabel}</div>
                    <div style={{ fontSize: '14px', fontWeight: '900', color: '#facc15', fontFamily: '"Orbitron", monospace' }}>
                      {personalPlayerStat.rating}
                    </div>
                  </div>
                  <div style={{ background: 'rgba(0,0,0,0.4)', borderRadius: '8px', padding: '8px 6px' }}>
                    <div style={{ fontSize: '9px', color: '#94a3b8', fontWeight: '700', textTransform: 'uppercase' }}>{statLabels.col4Label}</div>
                    <div style={{ fontSize: '14px', fontWeight: '900', color: '#fff', fontFamily: '"Orbitron", monospace' }}>
                      {personalPlayerStat.acs}
                    </div>
                  </div>
                  <div style={{ background: 'rgba(0,0,0,0.4)', borderRadius: '8px', padding: '8px 6px' }}>
                    <div style={{ fontSize: '9px', color: '#94a3b8', fontWeight: '700', textTransform: 'uppercase' }}>{statLabels.col5Label}</div>
                    <div style={{ fontSize: '14px', fontWeight: '900', color: '#cbd5e1', fontFamily: '"Orbitron", monospace' }}>
                      {personalPlayerStat.adr}
                    </div>
                  </div>
                  <div style={{ background: 'rgba(0,0,0,0.4)', borderRadius: '8px', padding: '8px 6px' }}>
                    <div style={{ fontSize: '9px', color: '#94a3b8', fontWeight: '700', textTransform: 'uppercase' }}>{statLabels.col6Label}</div>
                    <div style={{ fontSize: '14px', fontWeight: '900', color: '#38bdf8', fontFamily: '"Orbitron", monospace' }}>
                      {personalPlayerStat.headshotPct}%
                    </div>
                  </div>
                </div>
              </div>
            )}

            {!personalPlayerStat && didViewerParticipate && (
              <div style={{ background: 'rgba(56,189,248,0.08)', border: '1px solid rgba(56,189,248,0.25)', borderRadius: '10px', padding: '10px 14px', fontSize: '12px', color: '#cbd5e1' }}>
                Vous avez participé à ce match ({viewerGamertag}). Vos statistiques détaillées sont disponibles dès la génération de l'analyse.
              </div>
            )}

            {/* SÉLECTEUR DE FLUX & HIGHLIGHTS DU MATCH (2 à 3 Highlights Max) */}
            <div
              style={{
                background: '#0b101c',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '14px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Film size={16} color="#e60000" />
                  <span style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '13px', fontWeight: '800', color: '#fff', letterSpacing: '0.05em' }}>
                    SÉLECTEUR DE MOMENTS & HIGHLIGHTS
                  </span>
                </div>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                  {highlightsList.length} highlights disponibles
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, highlightsList.length + 1)}, 1fr)`, gap: '10px' }}>
                {/* Bouton Flux Complet */}
                <button
                  type="button"
                  onClick={() => setSelectedHighlight(null)}
                  style={{
                    background: selectedHighlight === null ? 'rgba(230, 0, 0, 0.25)' : 'rgba(255, 255, 255, 0.04)',
                    border: selectedHighlight === null ? '1px solid #e60000' : '1px solid rgba(255, 255, 255, 0.08)',
                    borderRadius: '8px',
                    padding: '10px 8px',
                    color: '#fff',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.2s',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Radio size={12} color={selectedHighlight === null ? '#ff4d4d' : '#94a3b8'} />
                    <span style={{ fontSize: '11px', fontWeight: '800' }}>Flux Replay</span>
                  </div>
                  <span style={{ fontSize: '10px', color: '#94a3b8' }}>Match intégral</span>
                </button>

                {/* Boutons des 2 ou 3 Highlights générés */}
                {highlightsList.map((hl, index) => {
                  const isHlActive = selectedHighlight?.highlightId === hl.highlightId;
                  return (
                    <button
                      key={hl.highlightId || index}
                      type="button"
                      onClick={() => setSelectedHighlight(hl)}
                      style={{
                        background: isHlActive ? 'rgba(230, 0, 0, 0.25)' : 'rgba(255, 255, 255, 0.04)',
                        border: isHlActive ? '1px solid #e60000' : '1px solid rgba(255, 255, 255, 0.08)',
                        borderRadius: '8px',
                        padding: '10px 8px',
                        color: '#fff',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'all 0.2s',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                        position: 'relative'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <Play size={11} fill={isHlActive ? '#ff4d4d' : '#fff'} color={isHlActive ? '#ff4d4d' : '#fff'} />
                          <span style={{ fontSize: '11px', fontWeight: '800', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            Highlight #{index + 1}
                          </span>
                        </div>
                        <span style={{ fontSize: '9px', background: 'rgba(230,0,0,0.3)', color: '#ff4d4d', padding: '1px 5px', borderRadius: '4px', fontWeight: '800' }}>
                          {hl.impactScore}/100
                        </span>
                      </div>
                      <span style={{ fontSize: '10px', color: '#94a3b8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {hl.player} ({hl.duration})
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Fiche descriptive du highlight actif */}
              {selectedHighlight && (
                <div
                  style={{
                    marginTop: '10px',
                    padding: '10px 12px',
                    background: 'rgba(230, 0, 0, 0.08)',
                    border: '1px solid rgba(230, 0, 0, 0.2)',
                    borderRadius: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ color: '#fff', fontSize: '12px', fontWeight: '800' }}>
                      {selectedHighlight.title}
                    </span>
                    <span style={{ color: '#e60000', fontSize: '11px', fontWeight: '800', fontFamily: '"Orbitron", monospace' }}>
                      {selectedHighlight.clipTimestamp}
                    </span>
                  </div>
                  <p style={{ color: '#cbd5e1', fontSize: '11px', margin: 0, lineHeight: 1.4 }}>
                    {selectedHighlight.description}
                  </p>
                </div>
              )}
            </div>

            {/* Barre d'Encouragement & Partage */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
                padding: '12px 16px',
                background: '#0b101c',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '800' }}>
                  SOUTIEN MEUTE :
                </span>
                <button
                  type="button"
                  onClick={() => triggerReaction('AOUUUUH')}
                  style={{
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: '6px',
                    padding: '5px 10px',
                    color: '#fff',
                    cursor: 'pointer',
                    fontSize: '11px',
                    fontWeight: '800',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <Flame size={12} color="#ff4d4d" />
                  <span>AOUUUUH</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerReaction('LETS GO')}
                  style={{
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: '6px',
                    padding: '5px 10px',
                    color: '#fff',
                    cursor: 'pointer',
                    fontSize: '11px',
                    fontWeight: '800',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <Zap size={12} color="#facc15" />
                  <span>LET'S GO</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerReaction('CLUTCH')}
                  style={{
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: '6px',
                    padding: '5px 10px',
                    color: '#fff',
                    cursor: 'pointer',
                    fontSize: '11px',
                    fontWeight: '800',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <Award size={12} color="#38bdf8" />
                  <span>CLUTCH</span>
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '12px', color: '#22c55e', fontWeight: '800', fontFamily: '"Orbitron", monospace' }}>
                  {cheerCount.toLocaleString()} Cris
                </span>
                <button
                  type="button"
                  onClick={handleShare}
                  style={{
                    background: copied ? '#22c55e' : 'rgba(255, 255, 255, 0.08)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    color: '#fff',
                    borderRadius: '6px',
                    padding: '6px 12px',
                    fontSize: '11px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  {copied ? <Check size={12} /> : <Share2 size={12} />}
                  <span>{copied ? 'Lien copié' : 'Partager'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* ======================================================== */}
          {/* COLONNE DROITE : VOTE MVP & STATISTIQUES JOUEURS          */}
          {/* ======================================================== */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Panneau Vote MVP (Joueurs & Visionnages) tant que le vote n'est pas terminé */}
            {!isVoteClosed ? (
              <div
                style={{
                  background: 'linear-gradient(135deg, rgba(56,189,248,0.12) 0%, #0c111e 100%)',
                  border: '1px solid rgba(56, 189, 248, 0.35)',
                  borderRadius: '12px',
                  padding: '16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Award size={18} color="#38bdf8" />
                    <span style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '12px', fontWeight: '900', color: '#fff' }}>
                      VOTE MVP DU MATCH
                    </span>
                  </div>
                  <span style={{ fontSize: '10px', background: 'rgba(56,189,248,0.2)', color: '#38bdf8', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>
                    {totalMvpVotes} vote{totalMvpVotes > 1 ? 's' : ''}
                  </span>
                </div>

                <p style={{ fontSize: '11px', color: '#94a3b8', margin: '0 0 10px', lineHeight: 1.4 }}>
                  Vote ouvert uniquement aux membres regardant le match en direct (diffuseur du site ou app externe) et aux joueurs ayant joué la partie. L'auto-vote est interdit.
                </p>

                {!isAuthenticatedMember ? (
                  <div style={{ marginBottom: '10px', padding: '8px 10px', borderRadius: '8px', background: 'rgba(230,0,0,0.12)', border: '1px solid rgba(230,0,0,0.35)', fontSize: '11px', color: '#fca5a5', fontWeight: '700' }}>
                    Connectez-vous à votre compte membre DWT pour pouvoir voter pendant le direct.
                  </div>
                ) : !canVoteMvp ? (
                  <div style={{ marginBottom: '10px', padding: '8px 10px', borderRadius: '8px', background: 'rgba(234,179,8,0.1)', border: '1px solid rgba(234,179,8,0.35)', fontSize: '11px', color: '#fde047', fontWeight: '700' }}>
                    {match.status === 'upcoming'
                      ? 'Le vote MVP ouvrira dès le lancement du match en direct.'
                      : 'Match hors direct : seuls les joueurs ayant disputé ce match peuvent voter après le live.'}
                  </div>
                ) : (
                  <div style={{ marginBottom: '10px', padding: '6px 10px', borderRadius: '6px', background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.3)', fontSize: '10px', color: '#4ade80', fontWeight: '800' }}>
                    {didViewerParticipate
                      ? 'Joueur confirmé sur ce match • Vote autorisé (hors auto-vote)'
                      : `Membre connecté en direct (${streamEmbed || match.broadcastMode === 'external' ? 'App Externe / Embed' : 'Diffuseur DWT'}) • Vote autorisé`}
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {candidateNames.map((name) => {
                    const cVotes = mvpVotesList.filter((v) => v.candidateGamertag === name).length;
                    const pct = totalMvpVotes > 0 ? Math.round((cVotes / totalMvpVotes) * 100) : 0;
                    const isVoted = votedCandidate === name;
                    const isSelfCandidate = userIdentityAliases.includes(String(name || '').trim().toLowerCase());
                    const isButtonDisabled = votingMvp || !canVoteMvp || isSelfCandidate;
                    return (
                      <button
                        key={name}
                        type="button"
                        disabled={isButtonDisabled}
                        onClick={() => handleCastMvpVote(name)}
                        title={isSelfCandidate ? 'Interdit de voter pour vous-même' : undefined}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          background: isSelfCandidate
                            ? 'rgba(234, 179, 8, 0.08)'
                            : isVoted
                            ? 'rgba(230, 0, 0, 0.2)'
                            : 'rgba(255,255,255,0.04)',
                          border: isSelfCandidate
                            ? '1px solid rgba(234, 179, 8, 0.35)'
                            : isVoted
                            ? '1px solid #e60000'
                            : '1px solid rgba(255,255,255,0.1)',
                          borderRadius: '8px',
                          padding: '8px 10px',
                          color: isSelfCandidate ? '#cbd5e1' : '#fff',
                          opacity: !canVoteMvp || isSelfCandidate ? 0.65 : 1,
                          cursor: isButtonDisabled ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', fontWeight: '800', gap: '6px' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span>{name}</span>
                            {isSelfCandidate && (
                              <span style={{ fontSize: '9px', padding: '1px 6px', borderRadius: '4px', background: 'rgba(234,179,8,0.2)', color: '#fde047', fontWeight: '900' }}>
                                VOUS (INTERDIT)
                              </span>
                            )}
                          </span>
                          <span style={{ fontSize: '11px', color: '#38bdf8' }}>{cVotes} ({pct}%)</span>
                        </div>
                        <div style={{ width: '100%', height: '4px', background: 'rgba(255,255,255,0.08)', borderRadius: '3px', overflow: 'hidden' }}>
                          <div style={{ width: `${pct}%`, height: '100%', background: isVoted ? '#e60000' : '#38bdf8', transition: 'width 0.3s' }} />
                        </div>
                      </button>
                    );
                  })}
                </div>

                {voteFeedback && (
                  <div style={{ marginTop: '10px', fontSize: '11px', color: '#22c55e', fontWeight: '700' }}>
                    {voteFeedback}
                  </div>
                )}
                {voteError && (
                  <div style={{ marginTop: '10px', fontSize: '11px', color: '#f87171', fontWeight: '700' }}>
                    {voteError}
                  </div>
                )}
              </div>
            ) : mvpPlayer && (
              <div
                style={{
                  background: 'linear-gradient(135deg, rgba(230,0,0,0.2) 0%, #0c111e 100%)',
                  border: '1px solid rgba(230, 0, 0, 0.4)',
                  borderRadius: '12px',
                  padding: '16px',
                  boxShadow: '0 0 20px rgba(230,0,0,0.2)',
                  position: 'relative',
                  overflow: 'hidden'
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: '-6px',
                    right: '-6px',
                    background: '#e60000',
                    color: '#fff',
                    fontSize: '9px',
                    fontWeight: '900',
                    letterSpacing: '0.08em',
                    padding: '4px 14px',
                    borderRadius: '0 0 0 10px',
                    textTransform: 'uppercase',
                    fontFamily: '"Orbitron", sans-serif'
                  }}
                >
                  MVP ÉLU DU MATCH
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                  <div
                    style={{
                      width: '46px',
                      height: '46px',
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #e60000, #990000)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#fff',
                      fontWeight: '900',
                      fontSize: '16px',
                      border: '2px solid rgba(255,255,255,0.4)',
                      boxShadow: '0 0 15px rgba(230,0,0,0.5)'
                    }}
                  >
                    <Trophy size={20} color="#fff" />
                  </div>
                  <div>
                    <div style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '15px', fontWeight: '900', color: '#fff' }}>
                      {mvpPlayer.gamertag}
                    </div>
                    <div style={{ fontSize: '11px', color: '#38bdf8', fontWeight: '700' }}>
                      {mvpPlayer.agentOrChampion || 'Roster DWT'} • Rating {mvpPlayer.rating} • {totalMvpVotes} vote{totalMvpVotes > 1 ? 's' : ''}
                    </div>
                  </div>
                </div>

                {/* Grille stats MVP */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', textAlign: 'center' }}>
                  <div style={{ background: 'rgba(0,0,0,0.4)', padding: '6px 4px', borderRadius: '6px' }}>
                    <div style={{ fontSize: '9px', color: '#94a3b8' }}>{statLabels.kdaLabel}</div>
                    <div style={{ fontSize: '12px', fontWeight: '900', color: '#fff', fontFamily: '"Orbitron", monospace' }}>
                      {mvpPlayer.kills}/{mvpPlayer.deaths}/{mvpPlayer.assists}
                    </div>
                  </div>
                  <div style={{ background: 'rgba(0,0,0,0.4)', padding: '6px 4px', borderRadius: '6px' }}>
                    <div style={{ fontSize: '9px', color: '#94a3b8' }}>{statLabels.ratioLabel}</div>
                    <div style={{ fontSize: '12px', fontWeight: '900', color: '#22c55e', fontFamily: '"Orbitron", monospace' }}>
                      {statLabels.useRatioFromFirstBloods
                        ? mvpPlayer.firstBloods ?? 0
                        : (mvpPlayer.kills / Math.max(mvpPlayer.deaths, 1)).toFixed(2)}
                    </div>
                  </div>
                  <div style={{ background: 'rgba(0,0,0,0.4)', padding: '6px 4px', borderRadius: '6px' }}>
                    <div style={{ fontSize: '9px', color: '#94a3b8' }}>{statLabels.ratingLabel}</div>
                    <div style={{ fontSize: '12px', fontWeight: '900', color: '#facc15', fontFamily: '"Orbitron", monospace' }}>
                      {mvpPlayer.rating}
                    </div>
                  </div>
                  <div style={{ background: 'rgba(0,0,0,0.4)', padding: '6px 4px', borderRadius: '6px' }}>
                    <div style={{ fontSize: '9px', color: '#94a3b8' }}>VOTES</div>
                    <div style={{ fontSize: '12px', fontWeight: '900', color: '#38bdf8', fontFamily: '"Orbitron", monospace' }}>
                      {totalMvpVotes}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tableau complet des Joueurs */}
            <div
              style={{
                background: '#0b101c',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '16px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <TrendingUp size={16} color="#e60000" />
                  <span style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '13px', fontWeight: '800', color: '#fff', letterSpacing: '0.05em' }}>
                    STATISTIQUES JOUEURS
                  </span>
                </div>

                {/* Filtre DWT vs Adversaire */}
                <div style={{ display: 'flex', background: 'rgba(0,0,0,0.4)', borderRadius: '6px', padding: '2px' }}>
                  <button
                    type="button"
                    onClick={() => setStatsFilter('ALL')}
                    style={{
                      background: statsFilter === 'ALL' ? '#e60000' : 'transparent',
                      border: 'none',
                      color: '#fff',
                      fontSize: '10px',
                      fontWeight: '800',
                      padding: '3px 8px',
                      borderRadius: '4px',
                      cursor: 'pointer'
                    }}
                  >
                    Tous
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatsFilter('DWT')}
                    style={{
                      background: statsFilter === 'DWT' ? '#e60000' : 'transparent',
                      border: 'none',
                      color: '#fff',
                      fontSize: '10px',
                      fontWeight: '800',
                      padding: '3px 8px',
                      borderRadius: '4px',
                      cursor: 'pointer'
                    }}
                  >
                    DWT
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatsFilter('OPP')}
                    style={{
                      background: statsFilter === 'OPP' ? '#e60000' : 'transparent',
                      border: 'none',
                      color: '#fff',
                      fontSize: '10px',
                      fontWeight: '800',
                      padding: '3px 8px',
                      borderRadius: '4px',
                      cursor: 'pointer'
                    }}
                  >
                    {oppCode}
                  </button>
                </div>
              </div>

              {/* Liste détaillée des Joueurs */}
              {loadingAnalysis ? (
                <div style={{ textAlign: 'center', padding: '24px 0', color: '#94a3b8', fontSize: '12px' }}>
                  Calcul des statistiques in-game en cours...
                </div>
              ) : playerStatsList.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px 0', color: '#64748b', fontSize: '12px' }}>
                  Statistiques des joueurs non encore enregistrées
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {playerStatsList.map((player, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '10px',
                        background: player.team === 'DWT' ? 'rgba(230, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.02)',
                        border: player.mvpBadge ? '1px solid rgba(230, 0, 0, 0.4)' : '1px solid rgba(255, 255, 255, 0.05)',
                        borderRadius: '8px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span
                            style={{
                              width: '6px',
                              height: '6px',
                              borderRadius: '50%',
                              background: player.team === 'DWT' ? '#e60000' : '#64748b'
                            }}
                          ></span>
                          <span style={{ fontSize: '12px', fontWeight: '800', color: '#fff' }}>
                            {player.gamertag}
                          </span>
                          {player.mvpBadge && (
                            <span style={{ fontSize: '9px', background: '#e60000', color: '#fff', padding: '1px 5px', borderRadius: '3px', fontWeight: '900' }}>
                              MVP
                            </span>
                          )}
                        </div>
                        <span style={{ fontSize: '10px', color: '#38bdf8', fontWeight: '700' }}>
                          {player.agentOrChampion}
                        </span>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '4px', textAlign: 'center', fontSize: '10px' }}>
                        <div>
                          <div style={{ color: '#64748b' }}>{statLabels.kdaLabel}</div>
                          <div style={{ color: '#fff', fontWeight: '700' }}>{player.kills}/{player.deaths}/{player.assists}</div>
                        </div>
                        <div>
                          <div style={{ color: '#64748b' }}>{statLabels.ratioLabel}</div>
                          <div style={{ color: player.kills >= player.deaths ? '#22c55e' : '#f87171', fontWeight: '700' }}>
                            {statLabels.useRatioFromFirstBloods
                              ? player.firstBloods ?? 0
                              : (player.kills / Math.max(player.deaths, 1)).toFixed(2)}
                          </div>
                        </div>
                        <div>
                          <div style={{ color: '#64748b' }}>{statLabels.col4Label}</div>
                          <div style={{ color: '#facc15', fontWeight: '700' }}>{player.acs}</div>
                        </div>
                        <div>
                          <div style={{ color: '#64748b' }}>{statLabels.col5Label}</div>
                          <div style={{ color: '#cbd5e1', fontWeight: '700' }}>{player.adr}</div>
                        </div>
                        <div>
                          <div style={{ color: '#64748b' }}>{statLabels.col6Label}</div>
                          <div style={{ color: '#38bdf8', fontWeight: '700' }}>{player.headshotPct}%</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @media (max-width: 1100px) {
          .broadcast-theater-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
};

export default LiveMatchModal;
