import React, { useState, useEffect, useRef } from 'react';
import {
  Film,
  TrendingUp,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Calendar,
  Users,
  Shield,
  Play,
  RefreshCw,
  Award,
  Target,
  Clock,
  Lock
} from 'lucide-react';
import API from '../services/api';
import { getCleanEmbedUrl, parseMediaFragmentBounds } from './VideoPlayerModal';
import { getImageUrl } from '../utils/imageUrl';

const isNativeVideoSource = (url = '') => {
  const clean = (url || '').trim().toLowerCase();
  if (!clean) return false;
  return (
    clean.startsWith('blob:') ||
    clean.startsWith('data:video') ||
    clean.includes('/uploads/') ||
    clean.includes('/highlights/media/') ||
    /\.(mp4|webm|mkv|mov|m4v|ogg)(\?.*)?(#.*)?$/i.test(clean)
  );
};

const getGradeStyle = (grade = 'B') => {
  if (grade === 'S') {
    return { color: '#fbbf24', bg: 'rgba(245, 158, 11, 0.18)', border: '#f59e0b' };
  }
  if (grade === 'A') {
    return { color: '#4ade80', bg: 'rgba(34, 197, 94, 0.16)', border: '#22c55e' };
  }
  if (grade === 'B+') {
    return { color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.16)', border: '#38bdf8' };
  }
  return { color: '#cbd5e1', bg: 'rgba(148, 163, 184, 0.14)', border: '#64748b' };
};

const formatFullMatchDate = (dateVal) => {
  if (!dateVal) return 'Date non renseignee';
  return new Date(dateVal).toLocaleString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const formatModeLabel = (mode = '') => {
  if (mode === 'internal_scrim') return 'Scrim Interne DWT';
  if (mode === 'solo_ranked') return 'Session Individuelle';
  if (mode === 'multi_team') return 'Lobby Multi-Equipes / Battle Royale';
  return 'Session Officielle (Sans Adversaire Direct)';
};

const PlayerPerformancesSection = ({
  user,
  initialMatchId = null,
  onClearInitialMatchId,
  showToast
}) => {
  const [performances, setPerformances] = useState([]);
  const [summary, setSummary] = useState({
    totalMatches: 0,
    averageRating: 0,
    averageScore: 0,
    bestGrade: '-'
  });
  const [loading, setLoading] = useState(true);
  const [gameFilter, setGameFilter] = useState('all');
  const [selectedPerfId, setSelectedPerfId] = useState('');
  const videoRef = useRef(null);

  const fetchPerformances = async () => {
    setLoading(true);
    try {
      const res = await API.get('/player-performances/my');
      if (res.data?.success) {
        const list = res.data.performances || [];
        setPerformances(list);
        if (res.data.summary) setSummary(res.data.summary);

        if (initialMatchId) {
          const target = list.find((p) => String(p.match) === String(initialMatchId));
          if (target) {
            setSelectedPerfId(target.performanceId);
            onClearInitialMatchId?.();
            return;
          }
        }

        if (list.length > 0 && !list.some((p) => p.performanceId === selectedPerfId)) {
          setSelectedPerfId(list[0].performanceId);
        }
      }
    } catch (err) {
      showToast?.(
        err.response?.data?.message || 'Impossible de charger vos performances individuelles.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPerformances();
  }, [user?._id, user?.gamertag]);

  useEffect(() => {
    if (initialMatchId && performances.length > 0) {
      const found = performances.find((p) => String(p.match) === String(initialMatchId));
      if (found) {
        setSelectedPerfId(found.performanceId);
        onClearInitialMatchId?.();
      }
    }
  }, [initialMatchId, performances]);

  const distinctGames = Array.from(new Set(performances.map((p) => p.game).filter(Boolean)));
  const filteredList =
    gameFilter === 'all'
      ? performances
      : performances.filter((p) => (p.game || '').toLowerCase() === gameFilter.toLowerCase());

  const activePerf =
    filteredList.find((p) => p.performanceId === selectedPerfId) || filteredList[0] || null;

  const rawVideoUrl = activePerf?.highlight?.videoUrl || '';
  const hasFragmentBounds = rawVideoUrl.includes('#t=');
  const fragmentBounds = hasFragmentBounds
    ? parseMediaFragmentBounds(
        rawVideoUrl,
        activePerf?.highlight?.startSeconds || 0,
        activePerf?.highlight?.endSeconds || 0
      )
    : { start: 0, end: 0 };

  const cleanPlayableUrl = rawVideoUrl
    ? rawVideoUrl.startsWith('/api/')
      ? `${import.meta.env.VITE_BACKEND_URL || ''}${rawVideoUrl.split('#')[0]}`
      : getCleanEmbedUrl(rawVideoUrl.split('#')[0])
    : '';

  const handleVideoLoadedMetadata = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (hasFragmentBounds && fragmentBounds.start > 0 && fragmentBounds.start < (vid.duration || Infinity)) {
      vid.currentTime = fragmentBounds.start;
    }
  };

  const handleVideoTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid || !hasFragmentBounds) return;
    if (fragmentBounds.end > fragmentBounds.start && vid.currentTime >= fragmentBounds.end) {
      vid.pause();
      vid.currentTime = fragmentBounds.start;
    }
  };

  const handleJumpToMoment = (moment) => {
    const vid = videoRef.current;
    if (!vid) return;
    const targetSec = hasFragmentBounds
      ? Number(moment.matchTimeSec || fragmentBounds.start || 0)
      : Number(moment.secondOffset || 0);
    try {
      vid.currentTime = Math.max(0, Math.min((vid.duration || targetSec + 1) - 0.3, targetSec));
      vid.play().catch(() => {});
    } catch {
      // Ignore seek error before metadata ready
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* En-tete & Statistiques Globales du Joueur */}
      <div className="dash-card">
        <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                background: 'rgba(230, 0, 0, 0.16)',
                border: '1px solid rgba(230, 0, 0, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <TrendingUp size={20} color="#ef4444" />
            </div>
            <div>
              <span className="dash-card-title" style={{ display: 'block' }}>
                Mes Performances & Highlights Prives Individuels
              </span>
              <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                Chaque match termine genere automatiquement votre propre highlight individuel (distinct du highlight d equipe) ainsi que votre rapport Points Forts / Points Faibles.
              </span>
            </div>
          </div>

          <button
            type="button"
            className="btn-rejoindre"
            style={{ padding: '7px 14px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            onClick={fetchPerformances}
          >
            <RefreshCw size={14} /> Actualiser
          </button>
        </div>

        {/* KPIs Globaux */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: '12px',
            marginTop: '12px'
          }}
        >
          <div style={{ background: '#070a12', border: '1px solid #1e293b', borderRadius: '10px', padding: '12px 14px' }}>
            <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>Matchs Analyses</div>
            <div style={{ fontSize: '22px', fontWeight: '900', color: '#fff', marginTop: '4px' }}>
              {summary.totalMatches}
            </div>
          </div>
          <div style={{ background: '#070a12', border: '1px solid rgba(56, 189, 248, 0.35)', borderRadius: '10px', padding: '12px 14px' }}>
            <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>Note Moyenne</div>
            <div style={{ fontSize: '22px', fontWeight: '900', color: '#38bdf8', marginTop: '4px' }}>
              {summary.totalMatches > 0 ? `${summary.averageRating} / 10` : '-'}
            </div>
          </div>
          <div style={{ background: '#070a12', border: '1px solid rgba(34, 197, 94, 0.35)', borderRadius: '10px', padding: '12px 14px' }}>
            <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>Score Performance</div>
            <div style={{ fontSize: '22px', fontWeight: '900', color: '#4ade80', marginTop: '4px' }}>
              {summary.totalMatches > 0 ? `${summary.averageScore} / 100` : '-'}
            </div>
          </div>
          <div style={{ background: '#070a12', border: '1px solid rgba(245, 158, 11, 0.4)', borderRadius: '10px', padding: '12px 14px' }}>
            <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>Meilleur Grade</div>
            <div style={{ fontSize: '22px', fontWeight: '900', color: '#fbbf24', marginTop: '4px' }}>
              {summary.bestGrade}
            </div>
          </div>
        </div>

        {/* Filtres par jeu */}
        {distinctGames.length > 1 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '14px' }}>
            <button
              type="button"
              onClick={() => setGameFilter('all')}
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                background: gameFilter === 'all' ? 'rgba(230, 0, 0, 0.22)' : 'rgba(255,255,255,0.03)',
                border: gameFilter === 'all' ? '1px solid var(--red-primary)' : '1px solid #1e293b',
                color: gameFilter === 'all' ? '#fff' : '#94a3b8'
              }}
            >
              Tous les Jeux ({performances.length})
            </button>
            {distinctGames.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGameFilter(g)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  background: gameFilter === g ? 'rgba(230, 0, 0, 0.22)' : 'rgba(255,255,255,0.03)',
                  border: gameFilter === g ? '1px solid var(--red-primary)' : '1px solid #1e293b',
                  color: gameFilter === g ? '#fff' : '#94a3b8'
                }}
              >
                {g}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="dash-card">
          <div className="dash-empty-state">
            Chargement de vos highlights prives et rapports de performance...
          </div>
        </div>
      ) : filteredList.length === 0 ? (
        <div className="dash-card">
          <div className="dash-empty-state">
            Aucun highlight individuel disponible pour le moment. Des qu un match auquel vous avez participe se termine et que ses highlights sont generes, votre highlight prive et votre rapport personnel apparaitront automatiquement ici.
          </div>
        </div>
      ) : (
        <>
          {/* Selecteur de Matchs Joues */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(265px, 1fr))',
              gap: '12px'
            }}
          >
            {filteredList.map((item) => {
              const isSelected = activePerf?.performanceId === item.performanceId;
              const gStyle = getGradeStyle(item.report?.grade);
              const hasOpp = Boolean(item.hasOpponent && item.opponent);
              return (
                <div
                  key={item.performanceId}
                  onClick={() => setSelectedPerfId(item.performanceId)}
                  style={{
                    background: isSelected ? 'rgba(230, 0, 0, 0.14)' : '#090d16',
                    border: isSelected ? '1px solid var(--red-primary)' : '1px solid #1e293b',
                    borderRadius: '12px',
                    padding: '14px',
                    cursor: 'pointer',
                    transition: 'border-color 0.2s, background 0.2s'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: '800',
                        textTransform: 'uppercase',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        background: 'rgba(255,255,255,0.06)',
                        color: '#e2e8f0'
                      }}
                    >
                      {item.game} • {item.format}
                    </span>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: '900',
                        padding: '2px 9px',
                        borderRadius: '999px',
                        background: gStyle.bg,
                        color: gStyle.color,
                        border: `1px solid ${gStyle.border}`
                      }}
                    >
                      Grade {item.report?.grade || 'B+'} • {item.stats?.rating}/10
                    </span>
                  </div>

                  <div style={{ fontSize: '14px', fontWeight: '800', color: '#fff', marginTop: '8px' }}>
                    {hasOpp ? `DWT vs ${item.opponent}` : formatModeLabel(item.matchMode)}
                  </div>

                  <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>
                    {item.tournamentName}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px', fontSize: '11px', color: '#cbd5e1' }}>
                    <span>{formatFullMatchDate(item.matchDate)}</span>
                    <span style={{ color: '#38bdf8', fontWeight: '700' }}>
                      Clip {item.highlight?.duration || '00:20'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Vue Detaillee : Informations du Match + Highlight Prive + Rapport Points Forts / Faibles */}
          {activePerf && (() => {
            const gStyle = getGradeStyle(activePerf.report?.grade);
            const hasOpp = Boolean(activePerf.hasOpponent && activePerf.opponent);
            const hasScore = Boolean(activePerf.scoreEnabled && typeof activePerf.scoreDWT === 'number');
            const teammates = Array.isArray(activePerf.teammates) ? activePerf.teammates : [];

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                {/* 1. CARTE INFORMATIONS COMPLETES DU MATCH */}
                <div className="dash-card" style={{ borderColor: 'rgba(56, 189, 248, 0.35)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '14px' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: '800',
                            padding: '3px 9px',
                            borderRadius: '999px',
                            background: 'rgba(56, 189, 248, 0.16)',
                            border: '1px solid #38bdf8',
                            color: '#38bdf8',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px'
                          }}
                        >
                          <Lock size={11} /> ESPACE PRIVE INDIVIDUEL — {activePerf.gamertag}
                        </span>
                        <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '700' }}>
                          Role / Agent joue : <strong style={{ color: '#fff' }}>{activePerf.roleOrAgent}</strong>
                        </span>
                      </div>

                      <h3 style={{ margin: '10px 0 4px', fontSize: '18px', fontWeight: '900', color: '#fff' }}>
                        {activePerf.tournamentName} — {activePerf.game} ({activePerf.format})
                      </h3>
                    </div>

                    {hasScore ? (
                      <div
                        style={{
                          background: '#070a12',
                          border: '1px solid #1e293b',
                          borderRadius: '10px',
                          padding: '8px 16px',
                          textAlign: 'center'
                        }}
                      >
                        <div style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase' }}>Score du Match</div>
                        <div style={{ fontSize: '18px', fontWeight: '900', color: '#4ade80', marginTop: '2px' }}>
                          {hasOpp
                            ? `DWT ${activePerf.scoreDWT} - ${activePerf.scoreOpponent ?? 0} ${activePerf.opponent}`
                            : `DWT : ${activePerf.scoreDWT}`}
                        </div>
                      </div>
                    ) : activePerf.placement ? (
                      <div
                        style={{
                          background: '#070a12',
                          border: '1px solid rgba(245, 158, 11, 0.4)',
                          borderRadius: '10px',
                          padding: '8px 16px',
                          textAlign: 'center'
                        }}
                      >
                        <div style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase' }}>Classement</div>
                        <div style={{ fontSize: '16px', fontWeight: '900', color: '#fbbf24', marginTop: '2px' }}>
                          {activePerf.placement}
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {/* Grille : Date, Equipe Adversaire (s'il existe), Joueurs avec qui il a joue */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                      gap: '12px',
                      marginTop: '14px',
                      background: '#070a12',
                      border: '1px solid #1e293b',
                      borderRadius: '10px',
                      padding: '14px'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '11px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '4px' }}>
                        <Calendar size={13} color="#38bdf8" /> Date & Heure du Match
                      </div>
                      <div style={{ fontSize: '13px', fontWeight: '800', color: '#f8fafc' }}>
                        {formatFullMatchDate(activePerf.matchDate)}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: '11px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '4px' }}>
                        <Shield size={13} color="#ef4444" /> Equipe Adversaire
                      </div>
                      {hasOpp ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {activePerf.opponentLogo && (
                            <img
                              src={getImageUrl(activePerf.opponentLogo)}
                              alt={activePerf.opponent}
                              style={{ width: '22px', height: '22px', borderRadius: '50%', objectFit: 'cover' }}
                            />
                          )}
                          <strong style={{ fontSize: '13px', color: '#fff' }}>{activePerf.opponent}</strong>
                        </div>
                      ) : (
                        <div style={{ fontSize: '12px', fontWeight: '700', color: '#94a3b8' }}>
                          Aucun adversaire unique ({formatModeLabel(activePerf.matchMode)})
                        </div>
                      )}
                    </div>

                    <div style={{ gridColumn: 'span 1' }}>
                      <div style={{ fontSize: '11px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '6px' }}>
                        <Users size={13} color="#4ade80" /> Coequipiers ayant joue avec vous ({teammates.length})
                      </div>
                      {teammates.length > 0 ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {teammates.map((mate) => (
                            <span
                              key={mate}
                              style={{
                                fontSize: '11px',
                                fontWeight: '800',
                                padding: '3px 9px',
                                borderRadius: '6px',
                                background: 'rgba(34, 197, 94, 0.14)',
                                border: '1px solid rgba(34, 197, 94, 0.4)',
                                color: '#4ade80'
                              }}
                            >
                              {mate}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <div style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: '700' }}>
                          Match dispute en solo (1v1 — {activePerf.gamertag})
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 2. STUDIO LECTURE DU HIGHLIGHT PRIVE INDIVIDUEL */}
                <div className="dash-card">
                  <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <span className="dash-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Film size={18} color="var(--red-primary)" />
                        {activePerf.highlight?.title}
                      </span>
                      <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                        {activePerf.highlight?.description}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: '800',
                          padding: '4px 10px',
                          borderRadius: '6px',
                          background: 'rgba(230, 0, 0, 0.16)',
                          border: '1px solid var(--red-primary)',
                          color: '#fff'
                        }}
                      >
                        Duree : {activePerf.highlight?.duration || '00:20'}
                      </span>
                      {activePerf.highlight?.clipTimestamp && (
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: '700',
                            padding: '4px 10px',
                            borderRadius: '6px',
                            background: '#070a12',
                            border: '1px solid #1e293b',
                            color: '#38bdf8'
                          }}
                        >
                          Fenetres isolees : {activePerf.highlight.clipTimestamp}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Lecteur Video */}
                  <div
                    style={{
                      background: '#04060b',
                      border: '1px solid #1e293b',
                      borderRadius: '12px',
                      overflow: 'hidden',
                      marginTop: '10px'
                    }}
                  >
                    {!cleanPlayableUrl ? (
                      <div style={{ padding: '44px 20px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
                        Aucune source video enregistree sur ce match. Vos statistiques detaillees et votre rapport individuel complet sont consultables ci-dessous.
                      </div>
                    ) : isNativeVideoSource(rawVideoUrl) ? (
                      <video
                        key={activePerf.performanceId + '_' + cleanPlayableUrl}
                        ref={videoRef}
                        src={cleanPlayableUrl}
                        controls
                        preload="metadata"
                        onLoadedMetadata={handleVideoLoadedMetadata}
                        onTimeUpdate={handleVideoTimeUpdate}
                        style={{ width: '100%', maxHeight: '440px', display: 'block', background: '#000' }}
                      />
                    ) : (
                      <iframe
                        key={activePerf.performanceId}
                        src={cleanPlayableUrl}
                        title={activePerf.highlight?.title || 'Highlight Prive'}
                        style={{ width: '100%', height: '400px', border: 'none' }}
                        allow="autoplay; fullscreen; picture-in-picture"
                        allowFullScreen
                      />
                    )}
                  </div>

                  {/* Moments cles cliquables dans le highlight du joueur */}
                  {Array.isArray(activePerf.report?.focusMoments) && activePerf.report.focusMoments.length > 0 && (
                    <div style={{ marginTop: '14px' }}>
                      <div style={{ fontSize: '11px', fontWeight: '800', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '8px' }}>
                        Moments Cles Analyses dans Votre Highlight Individuel :
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                        {activePerf.report.focusMoments.map((fm, idx) => {
                          const isStrength = fm.type === 'point_fort';
                          const isAvoid = fm.type === 'a_eviter';
                          const accent = isStrength ? '#4ade80' : isAvoid ? '#f87171' : '#fbbf24';
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => handleJumpToMoment(fm)}
                              style={{
                                textAlign: 'left',
                                background: '#070a12',
                                border: `1px solid ${isStrength ? 'rgba(34,197,94,0.35)' : isAvoid ? 'rgba(239,68,68,0.35)' : 'rgba(245,158,11,0.35)'}`,
                                borderRadius: '8px',
                                padding: '10px 12px',
                                cursor: cleanPlayableUrl && isNativeVideoSource(rawVideoUrl) ? 'pointer' : 'default',
                                color: '#e2e8f0'
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                                <span style={{ fontSize: '11px', fontWeight: '900', color: accent, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  <Play size={11} /> {fm.timestampLabel}
                                </span>
                                <span style={{ fontSize: '10px', color: '#64748b', textTransform: 'uppercase', fontWeight: '800' }}>
                                  {isStrength ? 'Point Fort' : isAvoid ? 'A Eviter' : 'A Ameliorer'}
                                </span>
                              </div>
                              <div style={{ fontSize: '12px', fontWeight: '800', color: '#fff', marginTop: '4px' }}>
                                {fm.title}
                              </div>
                              <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '3px', lineHeight: 1.4 }}>
                                {fm.coachingNote}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. STATISTIQUES INDIVIDUELLES DU JOUEUR SUR CE MATCH */}
                {Array.isArray(activePerf.stats?.displayMetrics) && activePerf.stats.displayMetrics.length > 0 && (
                  <div className="dash-card">
                    <div className="dash-card-header">
                      <span className="dash-card-title">
                        Vos Statistiques Individuelles ({activePerf.game})
                      </span>
                      {activePerf.stats?.mvpBadge && (
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: '900',
                            padding: '4px 10px',
                            borderRadius: '999px',
                            background: 'rgba(245, 158, 11, 0.2)',
                            border: '1px solid #f59e0b',
                            color: '#fbbf24'
                          }}
                        >
                          MVP Officiel du Match
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                        gap: '10px'
                      }}
                    >
                      {activePerf.stats.displayMetrics.map((m, idx) => (
                        <div
                          key={idx}
                          style={{
                            background: '#070a12',
                            border: '1px solid #1e293b',
                            borderRadius: '10px',
                            padding: '12px'
                          }}
                        >
                          <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '700' }}>{m.label}</div>
                          <div style={{ fontSize: '20px', fontWeight: '900', color: '#fff', marginTop: '4px' }}>
                            {m.value}
                          </div>
                          {m.subtext && (
                            <div style={{ fontSize: '10px', color: '#64748b', marginTop: '3px' }}>{m.subtext}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 4. RAPPORT DE PERFORMANCE : POINTS FORTS, POINTS FAIBLES A AMELIORER & ERREURS A EVITER */}
                <div className="dash-card">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '12px',
                      paddingBottom: '14px',
                      borderBottom: '1px solid #1e293b'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '11px', color: '#38bdf8', fontWeight: '800', textTransform: 'uppercase' }}>
                        Rapport d Analyse & Coaching Individuel
                      </div>
                      <h3 style={{ margin: '4px 0 0', fontSize: '17px', fontWeight: '900', color: '#fff' }}>
                        {activePerf.report?.verdictTitle}
                      </h3>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div
                        style={{
                          padding: '8px 14px',
                          borderRadius: '10px',
                          background: gStyle.bg,
                          border: `1px solid ${gStyle.border}`,
                          textAlign: 'center'
                        }}
                      >
                        <div style={{ fontSize: '10px', color: '#cbd5e1', textTransform: 'uppercase' }}>Grade</div>
                        <div style={{ fontSize: '20px', fontWeight: '900', color: gStyle.color }}>
                          {activePerf.report?.grade}
                        </div>
                      </div>
                      <div
                        style={{
                          padding: '8px 14px',
                          borderRadius: '10px',
                          background: '#070a12',
                          border: '1px solid #1e293b',
                          textAlign: 'center'
                        }}
                      >
                        <div style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase' }}>Indice Global</div>
                        <div style={{ fontSize: '20px', fontWeight: '900', color: '#fff' }}>
                          {activePerf.report?.overallScore}/100
                        </div>
                      </div>
                    </div>
                  </div>

                  <p style={{ fontSize: '13px', color: '#cbd5e1', lineHeight: 1.6, margin: '14px 0 18px' }}>
                    {activePerf.report?.executiveSummary}
                  </p>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                      gap: '14px'
                    }}
                  >
                    {/* COLONNE 1 : POINTS FORTS */}
                    <div
                      style={{
                        background: 'rgba(34, 197, 94, 0.06)',
                        border: '1px solid rgba(34, 197, 94, 0.35)',
                        borderRadius: '12px',
                        padding: '14px'
                      }}
                    >
                      <div
                        style={{
                          fontSize: '13px',
                          fontWeight: '900',
                          color: '#4ade80',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '7px',
                          marginBottom: '12px',
                          textTransform: 'uppercase'
                        }}
                      >
                        <CheckCircle2 size={16} /> Points Forts Confirmes
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {(activePerf.report?.strengths || []).map((st, idx) => (
                          <div
                            key={idx}
                            style={{
                              background: '#070a12',
                              border: '1px solid rgba(34, 197, 94, 0.25)',
                              borderRadius: '8px',
                              padding: '10px 12px'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: '12px', color: '#fff' }}>{st.title}</strong>
                              {st.metricBadge && (
                                <span
                                  style={{
                                    fontSize: '10px',
                                    fontWeight: '800',
                                    padding: '2px 7px',
                                    borderRadius: '4px',
                                    background: 'rgba(34, 197, 94, 0.16)',
                                    color: '#4ade80'
                                  }}
                                >
                                  {st.metricBadge}
                                </span>
                              )}
                            </div>
                            <p style={{ fontSize: '11px', color: '#cbd5e1', margin: '5px 0 0', lineHeight: 1.45 }}>
                              {st.detail}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* COLONNE 2 : POINTS FAIBLES A AMELIORER */}
                    <div
                      style={{
                        background: 'rgba(245, 158, 11, 0.06)',
                        border: '1px solid rgba(245, 158, 11, 0.35)',
                        borderRadius: '12px',
                        padding: '14px'
                      }}
                    >
                      <div
                        style={{
                          fontSize: '13px',
                          fontWeight: '900',
                          color: '#fbbf24',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '7px',
                          marginBottom: '12px',
                          textTransform: 'uppercase'
                        }}
                      >
                        <Target size={16} /> Points Faibles a Ameliorer
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {(activePerf.report?.weaknessesToImprove || []).map((wk, idx) => (
                          <div
                            key={idx}
                            style={{
                              background: '#070a12',
                              border: '1px solid rgba(245, 158, 11, 0.25)',
                              borderRadius: '8px',
                              padding: '10px 12px'
                            }}
                          >
                            <strong style={{ fontSize: '12px', color: '#fff', display: 'block' }}>{wk.title}</strong>
                            <p style={{ fontSize: '11px', color: '#cbd5e1', margin: '5px 0 6px', lineHeight: 1.45 }}>
                              {wk.detail}
                            </p>
                            {wk.targetGoal && (
                              <div
                                style={{
                                  fontSize: '10px',
                                  fontWeight: '800',
                                  color: '#fbbf24',
                                  background: 'rgba(245, 158, 11, 0.14)',
                                  padding: '4px 8px',
                                  borderRadius: '4px',
                                  display: 'inline-block'
                                }}
                              >
                                Objectif : {wk.targetGoal}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* COLONNE 3 : ERREURS & HABITUDES A EVITER */}
                    <div
                      style={{
                        background: 'rgba(239, 68, 68, 0.06)',
                        border: '1px solid rgba(239, 68, 68, 0.38)',
                        borderRadius: '12px',
                        padding: '14px'
                      }}
                    >
                      <div
                        style={{
                          fontSize: '13px',
                          fontWeight: '900',
                          color: '#f87171',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '7px',
                          marginBottom: '12px',
                          textTransform: 'uppercase'
                        }}
                      >
                        <XCircle size={16} /> A Eviter au Prochain Match
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {(activePerf.report?.mistakesToAvoid || []).map((av, idx) => (
                          <div
                            key={idx}
                            style={{
                              background: '#070a12',
                              border: '1px solid rgba(239, 68, 68, 0.28)',
                              borderRadius: '8px',
                              padding: '10px 12px'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: '12px', color: '#fff' }}>{av.title}</strong>
                              {av.riskLevel && (
                                <span
                                  style={{
                                    fontSize: '10px',
                                    fontWeight: '800',
                                    padding: '2px 7px',
                                    borderRadius: '4px',
                                    background: 'rgba(239, 68, 68, 0.18)',
                                    color: '#fca5a5'
                                  }}
                                >
                                  Risque : {av.riskLevel}
                                </span>
                              )}
                            </div>
                            <p style={{ fontSize: '11px', color: '#cbd5e1', margin: '5px 0 0', lineHeight: 1.45 }}>
                              {av.detail}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
};

export default PlayerPerformancesSection;
