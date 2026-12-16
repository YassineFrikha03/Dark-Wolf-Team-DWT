import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Shield,
  Search,
  RefreshCw,
  Award,
  CheckCircle2,
  ExternalLink,
  X,
  Gamepad2,
  Star,
  ArrowLeft
} from 'lucide-react';
import { getImageUrl } from '../utils/imageUrl';
import API from '../services/api';

const defaultPlayerGradients = [
  'linear-gradient(160deg,#1a0a0e,#080808)',
  'linear-gradient(160deg,#141418,#080808)',
  'linear-gradient(160deg,#1c0d0d,#080808)',
  'linear-gradient(160deg,#12131a,#080808)',
  'linear-gradient(160deg,#1a0e0a,#080808)'
];

const normalizeGameToken = (g = '') => {
  const clean = String(g || '').trim().toLowerCase();
  if (!clean) return '';
  if (clean.includes('efootball') || clean.includes('pes')) return 'efootball';
  if (clean.includes('fc 2') || clean.includes('ea sports fc') || clean.includes('fifa') || clean === 'fc') {
    return 'easportsfc';
  }
  if (clean.includes('counter') || clean === 'cs2' || clean === 'cs') return 'cs2';
  if (clean.includes('call of duty') || clean === 'cod' || clean.includes('warzone')) return 'callofduty';
  if (clean.includes('pubg')) return 'pubgmobile';
  if (clean.includes('league of legends') || clean === 'lol') return 'leagueoflegends';
  return clean.replace(/[^a-z0-9]/g, '');
};

const CATEGORY_META = {
  roster: {
    label: 'Joueur Officiel',
    color: '#ef4444',
    bg: 'rgba(204, 34, 34, 0.2)',
    border: 'rgba(204, 34, 34, 0.55)'
  },
  staff: {
    label: 'Staff & Direction',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.18)',
    border: 'rgba(245, 158, 11, 0.5)'
  },
  community: {
    label: 'Membre Meute',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.16)',
    border: 'rgba(56, 189, 248, 0.45)'
  }
};

const MembersModal = ({
  isOpen = true,
  isFullPage = false,
  onClose,
  onOpenFullPage,
  selectedGame = 'All'
}) => {
  const [activeGameTab, setActiveGameTab] = useState(selectedGame || 'All');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [members, setMembers] = useState([]);
  const [dbGames, setDbGames] = useState([]);
  const [summary, setSummary] = useState({
    totalMembers: 0,
    rosterPlayersCount: 0,
    staffCount: 0,
    communityCount: 0,
    gamesCount: 0,
    countsByGame: {}
  });
  const [loading, setLoading] = useState(false);
  const [selectedMemberDetail, setSelectedMemberDetail] = useState(null);

  const fetchMembersFromDB = async () => {
    setLoading(true);
    try {
      const [memRes, gamesRes] = await Promise.all([
        API.get('/players/members'),
        API.get('/games?active=true').catch(() => ({ data: { games: [] } }))
      ]);

      if (memRes.data?.success) {
        setMembers(memRes.data.members || []);
        if (memRes.data.summary) {
          setSummary(memRes.data.summary);
        }
      }

      if (Array.isArray(gamesRes.data?.games) && gamesRes.data.games.length > 0) {
        setDbGames(gamesRes.data.games.map((g) => g.name).filter(Boolean));
      } else if (Array.isArray(memRes.data?.games)) {
        setDbGames(memRes.data.games.filter(Boolean));
      }
    } catch (err) {
      console.error('Erreur chargement annuaire membres MongoDB :', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isFullPage || isOpen) {
      if (!isFullPage) {
        document.body.style.overflow = 'hidden';
      }
      fetchMembersFromDB();
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      if (!isFullPage) {
        document.body.style.overflow = '';
      }
    };
  }, [isOpen, isFullPage]);

  useEffect(() => {
    if (selectedGame) {
      setActiveGameTab(selectedGame);
    }
  }, [selectedGame]);

  const allGameTabs = useMemo(() => {
    const seenTokens = new Set();
    const list = [];
    const pushUniqueGame = (name) => {
      const clean = String(name || '').trim();
      if (!clean) return;
      const tok = normalizeGameToken(clean);
      if (!tok || seenTokens.has(tok)) return;
      seenTokens.add(tok);
      list.push(clean);
    };

    dbGames.forEach(pushUniqueGame);
    members.forEach((m) => {
      (Array.isArray(m.gamesPlayed) && m.gamesPlayed.length > 0 ? m.gamesPlayed : [m.game]).forEach(
        pushUniqueGame
      );
    });
    return ['All', ...list];
  }, [dbGames, members]);

  const countForGameTab = (tabName) => {
    if (tabName === 'All') {
      return categoryFilter === 'all'
        ? members.length
        : members.filter((m) => m.memberCategory === categoryFilter).length;
    }
    const targetTok = normalizeGameToken(tabName);
    return members.filter((m) => {
      if (categoryFilter !== 'all' && m.memberCategory !== categoryFilter) return false;
      const mGames = Array.isArray(m.gamesPlayed) && m.gamesPlayed.length > 0 ? m.gamesPlayed : [m.game];
      return mGames.some((g) => normalizeGameToken(g) === targetTok);
    }).length;
  };

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const targetTok = activeGameTab === 'All' ? '' : normalizeGameToken(activeGameTab);

    return members.filter((m) => {
      if (categoryFilter !== 'all' && m.memberCategory !== categoryFilter) {
        return false;
      }
      if (targetTok) {
        const mGames = Array.isArray(m.gamesPlayed) && m.gamesPlayed.length > 0 ? m.gamesPlayed : [m.game];
        if (!mGames.some((g) => normalizeGameToken(g) === targetTok)) {
          return false;
        }
      }
      if (q) {
        return (
          (m.gamertag || '').toLowerCase().includes(q) ||
          (m.realName || '').toLowerCase().includes(q) ||
          (m.role || '').toLowerCase().includes(q) ||
          (m.game || '').toLowerCase().includes(q) ||
          (m.socialLinks?.discord || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [members, categoryFilter, activeGameTab, searchQuery]);

  if (!isFullPage && !isOpen) return null;

  const contentInner = (
    <div
      className={isFullPage ? '' : 'meminner'}
      style={
        isFullPage
          ? {
              maxWidth: '1280px',
              width: '100%',
              margin: '0 auto',
              padding: '36px 24px 80px'
            }
          : {
              maxWidth: '1180px',
              width: '94%',
              background: '#0b0b0e',
              border: '1px solid #2a2a2a',
              borderTop: '3px solid #cc2222'
            }
      }
    >
      {/* En-tete */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '20px'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <Shield size={16} color="#cc2222" />
            <div className="slbl" style={{ margin: 0, color: '#cc2222' }}>
              ANNUAIRE EN DIRECT MONGODB · DARK WOLF TEAM
            </div>
          </div>

          <h2 className="stitle" style={{ fontSize: '30px', margin: 0 }}>
            TOUS LES MEMBRES & ROSTERS DWT
          </h2>
          <p style={{ fontSize: '13px', color: '#9a9a9a', marginTop: '6px' }}>
            Synchronise en temps reel avec la base de donnees : joueurs officiels, staff et membres de la meute.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            type="button"
            onClick={fetchMembersFromDB}
            disabled={loading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: '#141414',
              border: '1px solid #2a2a2a',
              color: '#f0f0f0',
              padding: '8px 14px',
              borderRadius: '6px',
              fontFamily: 'Rajdhani, sans-serif',
              fontSize: '12.5px',
              fontWeight: 700,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
            <span>{loading ? 'Synchronisation...' : 'Actualiser'}</span>
          </button>

          {!isFullPage && onOpenFullPage && (
            <button
              type="button"
              onClick={onOpenFullPage}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: '#141414',
                border: '1px solid #2a2a2a',
                color: '#f0f0f0',
                padding: '8px 14px',
                borderRadius: '6px',
                fontFamily: 'Rajdhani, sans-serif',
                fontSize: '12.5px',
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                cursor: 'pointer'
              }}
            >
              <ExternalLink size={14} />
              <span>Pleine Page</span>
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: isFullPage ? '#141414' : 'rgba(204, 34, 34, 0.16)',
                border: '1px solid #cc2222',
                color: '#ffffff',
                padding: '8px 14px',
                borderRadius: '6px',
                fontFamily: 'Rajdhani, sans-serif',
                fontSize: '12.5px',
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                cursor: 'pointer'
              }}
            >
              {isFullPage ? (
                <>
                  <ArrowLeft size={14} />
                  <span>Retour Accueil</span>
                </>
              ) : (
                <>
                  <X size={15} />
                  <span>Fermer</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Compteurs reels issus de MongoDB */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
          gap: '10px',
          marginBottom: '18px'
        }}
      >
        <div style={{ background: '#141414', border: '1px solid #2a2a2a', borderLeft: '3px solid #cc2222', borderRadius: '6px', padding: '10px 14px' }}>
          <div style={{ fontSize: '11px', color: '#9a9a9a', textTransform: 'uppercase', fontFamily: 'Rajdhani, sans-serif', fontWeight: 700, letterSpacing: '0.1em' }}>
            Total Membres (DB)
          </div>
          <div style={{ fontSize: '22px', fontWeight: 900, color: '#ffffff', fontFamily: 'Orbitron, sans-serif', marginTop: '2px' }}>
            {summary.totalMembers || members.length}
          </div>
        </div>
        <div style={{ background: '#141414', border: '1px solid #2a2a2a', borderLeft: '3px solid #ef4444', borderRadius: '6px', padding: '10px 14px' }}>
          <div style={{ fontSize: '11px', color: '#9a9a9a', textTransform: 'uppercase', fontFamily: 'Rajdhani, sans-serif', fontWeight: 700, letterSpacing: '0.1em' }}>
            Joueurs Officiels
          </div>
          <div style={{ fontSize: '22px', fontWeight: 900, color: '#ef4444', fontFamily: 'Orbitron, sans-serif', marginTop: '2px' }}>
            {summary.rosterPlayersCount}
          </div>
        </div>
        <div style={{ background: '#141414', border: '1px solid #2a2a2a', borderLeft: '3px solid #f59e0b', borderRadius: '6px', padding: '10px 14px' }}>
          <div style={{ fontSize: '11px', color: '#9a9a9a', textTransform: 'uppercase', fontFamily: 'Rajdhani, sans-serif', fontWeight: 700, letterSpacing: '0.1em' }}>
            Staff & Direction
          </div>
          <div style={{ fontSize: '22px', fontWeight: 900, color: '#fbbf24', fontFamily: 'Orbitron, sans-serif', marginTop: '2px' }}>
            {summary.staffCount}
          </div>
        </div>
        <div style={{ background: '#141414', border: '1px solid #2a2a2a', borderLeft: '3px solid #38bdf8', borderRadius: '6px', padding: '10px 14px' }}>
          <div style={{ fontSize: '11px', color: '#9a9a9a', textTransform: 'uppercase', fontFamily: 'Rajdhani, sans-serif', fontWeight: 700, letterSpacing: '0.1em' }}>
            Communaute Meute
          </div>
          <div style={{ fontSize: '22px', fontWeight: 900, color: '#38bdf8', fontFamily: 'Orbitron, sans-serif', marginTop: '2px' }}>
            {summary.communityCount}
          </div>
        </div>
      </div>

      {/* Barre de Recherche & Filtres par Statut (Tous / Roster / Staff / Communaute) */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          marginBottom: '14px'
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {[
            { id: 'all', label: `Tous (${members.length})` },
            { id: 'roster', label: `Joueurs Roster (${summary.rosterPlayersCount})` },
            { id: 'staff', label: `Staff (${summary.staffCount})` },
            { id: 'community', label: `Membres Meute (${summary.communityCount})` }
          ].map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                style={{
                  padding: '6px 13px',
                  borderRadius: '5px',
                  fontFamily: 'Rajdhani, sans-serif',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  cursor: 'pointer',
                  background: active ? '#cc2222' : '#141414',
                  border: `1px solid ${active ? '#cc2222' : '#2a2a2a'}`,
                  color: active ? '#ffffff' : '#b8b8c8'
                }}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div style={{ position: 'relative', minWidth: '250px', flex: '0 1 320px' }}>
          <Search
            size={14}
            color="#6b6b6b"
            style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher un pseudo, role, jeu, Discord..."
            style={{
              width: '100%',
              background: '#141414',
              border: '1px solid #2a2a2a',
              borderRadius: '6px',
              padding: '8px 12px 8px 32px',
              color: '#ffffff',
              fontSize: '12.5px',
              outline: 'none'
            }}
          />
        </div>
      </div>

      {/* Filtres par Jeu / Division avec compteurs reels */}
      <div className="memtabs" id="memtabs" style={{ flexWrap: 'wrap', gap: '6px', marginBottom: '22px' }}>
        {allGameTabs.map((g) => {
          const isAct =
            (activeGameTab === 'All' && g === 'All') ||
            (activeGameTab !== 'All' && g !== 'All' && normalizeGameToken(activeGameTab) === normalizeGameToken(g));
          const c = countForGameTab(g);
          return (
            <button
              key={g}
              type="button"
              className={`memtabBtn ${isAct ? 'act' : ''}`}
              onClick={() => setActiveGameTab(g)}
            >
              {g === 'All' ? 'Tous les Jeux' : g} ({c})
            </button>
          );
        })}
      </div>

      {/* Grille des Membres connectee a MongoDB */}
      {loading && members.length === 0 ? (
        <div
          style={{
            padding: '60px 20px',
            textAlign: 'center',
            background: '#141414',
            border: '1px solid #2a2a2a',
            borderRadius: '10px',
            color: '#9a9a9a'
          }}
        >
          Chargement des membres depuis MongoDB...
        </div>
      ) : filteredMembers.length > 0 ? (
        <div className="memgrid" id="memgrid">
          {filteredMembers.map((m, idx) => {
            const bgGrad = defaultPlayerGradients[idx % defaultPlayerGradients.length];
            const avatarSrc = m.avatar ? getImageUrl(m.avatar) : null;
            const catMeta = CATEGORY_META[m.memberCategory] || CATEGORY_META.community;
            const hasAnalyzedPerf = Number(m.liveStats?.matchesAnalyzed || 0) > 0 && m.liveStats?.avgRating;

            const imgStyle = avatarSrc
              ? {
                  backgroundImage: `url(${avatarSrc})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center top',
                  backgroundColor: '#111'
                }
              : { background: bgGrad };

            return (
              <div
                key={m._id || m.gamertag || idx}
                className="memcard"
                onClick={() => setSelectedMemberDetail(m)}
                style={{ cursor: 'pointer', position: 'relative' }}
                title={`Voir le profil complet de ${m.gamertag}`}
              >
                <div className="memimg" style={imgStyle}>
                  {/* Badge Categorie (Roster / Staff / Membre) */}
                  <span
                    style={{
                      position: 'absolute',
                      top: '10px',
                      left: '10px',
                      background: 'rgba(8, 8, 10, 0.86)',
                      border: `1px solid ${catMeta.border}`,
                      borderRadius: '4px',
                      padding: '2px 8px',
                      fontSize: '9.5px',
                      fontWeight: 800,
                      color: catMeta.color,
                      fontFamily: 'Rajdhani, sans-serif',
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase'
                    }}
                  >
                    {m.memberCategory === 'roster'
                      ? m.isStarter
                        ? 'Titulaire DWT'
                        : 'Roster DWT'
                      : catMeta.label}
                  </span>

                  {/* Badge Rang en haut a droite */}
                  {m.rank && (
                    <span
                      style={{
                        position: 'absolute',
                        top: '10px',
                        right: '10px',
                        background: 'rgba(0, 0, 0, 0.8)',
                        border: '1px solid rgba(255, 255, 255, 0.2)',
                        borderRadius: '4px',
                        padding: '2px 7px',
                        fontSize: '9.5px',
                        fontWeight: 800,
                        color: '#ffffff',
                        fontFamily: '"Orbitron", monospace'
                      }}
                    >
                      {m.rank}
                    </span>
                  )}

                  {!avatarSrc && (
                    <div
                      style={{
                        width: '100%',
                        height: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontFamily: 'Orbitron, sans-serif',
                        fontSize: '32px',
                        fontWeight: 900,
                        color: 'rgba(255,255,255,0.22)'
                      }}
                    >
                      {(m.gamertag || 'DW').slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>

                <div className="meminfo">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                    <div className="memname">{m.gamertag}</div>
                    {m.unifiedNicknameConfirmed && (
                      <CheckCircle2 size={14} color="#22c55e" title="Pseudo Unifie Certifie" />
                    )}
                  </div>

                  {(m.realName || m.nationality) && (
                    <div style={{ fontSize: '11px', color: '#9a9a9a', marginTop: '1px', marginBottom: '4px' }}>
                      {[m.realName, m.nationality].filter(Boolean).join(' · ')}
                    </div>
                  )}

                  <div className="memrole">{m.role || 'Membre Officiel'}</div>
                  <div className="memgame">
                    {Array.isArray(m.gamesPlayed) && m.gamesPlayed.length > 1
                      ? `${m.game} (+${m.gamesPlayed.length - 1})`
                      : m.game}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: '10px',
                      paddingTop: '8px',
                      borderTop: '1px solid rgba(255,255,255,0.06)'
                    }}
                  >
                    {hasAnalyzedPerf ? (
                      <>
                        <div
                          style={{
                            fontFamily: "'Orbitron', monospace",
                            fontSize: '11px',
                            color: '#4ade80',
                            fontWeight: 700
                          }}
                        >
                          Note {m.liveStats.avgRating}/10
                        </div>
                        <div style={{ color: '#b8b8c8', fontSize: '11px', fontWeight: 700 }}>
                          {m.liveStats.matchesAnalyzed} match{m.liveStats.matchesAnalyzed > 1 ? 's' : ''}
                          {m.liveStats.bestGrade ? ` · ${m.liveStats.bestGrade}` : ''}
                        </div>
                      </>
                    ) : (
                      <>
                        <div
                          style={{
                            fontFamily: "'Orbitron', monospace",
                            fontSize: '10.5px',
                            color: '#cc2222',
                            fontWeight: 700
                          }}
                        >
                          {m.wolfPoints || 150} PTS
                        </div>
                        <div style={{ color: '#9a9a9a', fontSize: '11px', fontWeight: 600 }}>
                          Wolf {m.wolfRank || 'Cub'}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div
          style={{
            padding: '54px 20px',
            textAlign: 'center',
            background: '#141414',
            border: '1px dashed #2a2a2a',
            borderRadius: '10px',
            margin: '16px 0'
          }}
        >
          <div style={{ display: 'inline-flex', padding: '14px', borderRadius: '50%', background: 'rgba(204,34,34,0.12)', marginBottom: '12px' }}>
            <Users size={30} color="#cc2222" />
          </div>
          <h3 style={{ fontFamily: '"Orbitron", sans-serif', fontSize: '17px', color: '#fff', marginBottom: '8px' }}>
            Aucun membre ne correspond a ce filtre
          </h3>
          <p style={{ color: '#9a9a9a', fontSize: '13px', maxWidth: '440px', margin: '0 auto 18px', lineHeight: 1.55 }}>
            Reinitialisez les filtres pour afficher l ensemble des {members.length} membres enregistres dans la base de donnees.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveGameTab('All');
              setCategoryFilter('all');
              setSearchQuery('');
            }}
            style={{
              padding: '9px 20px',
              background: '#cc2222',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              fontFamily: '"Orbitron", sans-serif',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            Afficher Tous les Membres ({members.length})
          </button>
        </div>
      )}

      {/* Fiche detaillee d'un membre au clic */}
      {selectedMemberDetail && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100005,
            background: 'rgba(4, 5, 8, 0.88)',
            backdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
          onClick={() => setSelectedMemberDetail(null)}
        >
          <div
            style={{
              maxWidth: '540px',
              width: '100%',
              background: '#0e0e0e',
              border: '1px solid #2a2a2a',
              borderTop: '3px solid #cc2222',
              borderRadius: '10px',
              padding: '24px',
              color: '#f0f0f0',
              position: 'relative'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedMemberDetail(null)}
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                background: '#141414',
                border: '1px solid #2a2a2a',
                color: '#fff',
                width: '32px',
                height: '32px',
                borderRadius: '6px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <X size={16} />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px' }}>
              <img
                src={
                  getImageUrl(selectedMemberDetail.avatar) ||
                  `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(selectedMemberDetail.gamertag)}`
                }
                alt={selectedMemberDetail.gamertag}
                style={{
                  width: '74px',
                  height: '74px',
                  borderRadius: '50%',
                  objectFit: 'cover',
                  border: '2px solid #cc2222',
                  background: '#141414'
                }}
              />
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <h3 style={{ fontFamily: 'Orbitron, sans-serif', fontSize: '20px', fontWeight: 900, margin: 0, color: '#fff' }}>
                    {selectedMemberDetail.gamertag}
                  </h3>
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: '4px',
                      background: (CATEGORY_META[selectedMemberDetail.memberCategory] || CATEGORY_META.community).bg,
                      color: (CATEGORY_META[selectedMemberDetail.memberCategory] || CATEGORY_META.community).color,
                      border: `1px solid ${(CATEGORY_META[selectedMemberDetail.memberCategory] || CATEGORY_META.community).border}`,
                      textTransform: 'uppercase'
                    }}
                  >
                    {(CATEGORY_META[selectedMemberDetail.memberCategory] || CATEGORY_META.community).label}
                  </span>
                </div>
                <div style={{ fontSize: '13px', color: '#cc2222', fontWeight: 700, marginTop: '3px' }}>
                  {selectedMemberDetail.role} · {selectedMemberDetail.rank || `Wolf ${selectedMemberDetail.wolfRank}`}
                </div>
                {(selectedMemberDetail.realName || selectedMemberDetail.nationality) && (
                  <div style={{ fontSize: '12px', color: '#9a9a9a', marginTop: '2px' }}>
                    {[selectedMemberDetail.realName, selectedMemberDetail.nationality].filter(Boolean).join(' · ')}
                  </div>
                )}
              </div>
            </div>

            {selectedMemberDetail.bio && (
              <p
                style={{
                  fontSize: '13px',
                  color: '#d4d4d4',
                  lineHeight: 1.55,
                  background: '#141414',
                  border: '1px solid #2a2a2a',
                  borderRadius: '8px',
                  padding: '12px',
                  margin: '0 0 14px'
                }}
              >
                {selectedMemberDetail.bio}
              </p>
            )}

            <div style={{ marginBottom: '14px' }}>
              <div style={{ fontSize: '11px', color: '#9a9a9a', textTransform: 'uppercase', fontWeight: 700, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <Gamepad2 size={13} color="#cc2222" /> Jeux & Divisions en Base
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {(Array.isArray(selectedMemberDetail.gamesPlayed) && selectedMemberDetail.gamesPlayed.length > 0
                  ? selectedMemberDetail.gamesPlayed
                  : [selectedMemberDetail.game]
                ).map((gName) => (
                  <span
                    key={gName}
                    style={{
                      fontSize: '11.5px',
                      fontWeight: 700,
                      padding: '4px 10px',
                      borderRadius: '4px',
                      background: '#141414',
                      border: '1px solid #2a2a2a',
                      color: '#fff'
                    }}
                  >
                    {gName}
                  </span>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '14px' }}>
              <div style={{ background: '#141414', border: '1px solid #2a2a2a', borderRadius: '6px', padding: '8px 10px', textAlign: 'center' }}>
                <div style={{ fontSize: '10px', color: '#9a9a9a', textTransform: 'uppercase' }}>Rang Meute</div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#fff', marginTop: '2px' }}>
                  {selectedMemberDetail.wolfRank || 'Cub'}
                </div>
              </div>
              <div style={{ background: '#141414', border: '1px solid #2a2a2a', borderRadius: '6px', padding: '8px 10px', textAlign: 'center' }}>
                <div style={{ fontSize: '10px', color: '#9a9a9a', textTransform: 'uppercase' }}>Points DWT</div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#cc2222', marginTop: '2px' }}>
                  {selectedMemberDetail.wolfPoints || 150}
                </div>
              </div>
              <div style={{ background: '#141414', border: '1px solid #2a2a2a', borderRadius: '6px', padding: '8px 10px', textAlign: 'center' }}>
                <div style={{ fontSize: '10px', color: '#9a9a9a', textTransform: 'uppercase' }}>Matchs Analyses</div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#4ade80', marginTop: '2px' }}>
                  {selectedMemberDetail.liveStats?.matchesAnalyzed || 0}
                </div>
              </div>
            </div>

            {(selectedMemberDetail.socialLinks?.discord ||
              selectedMemberDetail.socialLinks?.twitch ||
              selectedMemberDetail.socialLinks?.youtube ||
              selectedMemberDetail.socialLinks?.twitter) && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', paddingTop: '10px', borderTop: '1px solid #2a2a2a', fontSize: '12px' }}>
                {selectedMemberDetail.socialLinks.discord && (
                  <span style={{ background: '#141414', border: '1px solid #2a2a2a', borderRadius: '4px', padding: '4px 10px', color: '#b8b8c8' }}>
                    Discord : <strong style={{ color: '#fff' }}>{selectedMemberDetail.socialLinks.discord}</strong>
                  </span>
                )}
                {selectedMemberDetail.socialLinks.twitch && (
                  <a
                    href={selectedMemberDetail.socialLinks.twitch}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ background: '#141414', border: '1px solid #2a2a2a', borderRadius: '4px', padding: '4px 10px', color: '#a855f7', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}
                  >
                    Twitch <ExternalLink size={11} />
                  </a>
                )}
                {selectedMemberDetail.socialLinks.youtube && (
                  <a
                    href={selectedMemberDetail.socialLinks.youtube}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ background: '#141414', border: '1px solid #2a2a2a', borderRadius: '4px', padding: '4px 10px', color: '#ef4444', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}
                  >
                    YouTube <ExternalLink size={11} />
                  </a>
                )}
                {selectedMemberDetail.socialLinks.twitter && (
                  <a
                    href={selectedMemberDetail.socialLinks.twitter}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ background: '#141414', border: '1px solid #2a2a2a', borderRadius: '4px', padding: '4px 10px', color: '#38bdf8', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}
                  >
                    X / Twitter <ExternalLink size={11} />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );

  if (isFullPage) {
    return (
      <section style={{ minHeight: 'calc(100vh - 160px)', background: 'var(--black, #080808)' }}>
        {contentInner}
      </section>
    );
  }

  return (
    <div
      className={`memov ${isOpen ? 'open' : ''}`}
      id="memov"
      style={{ display: isOpen ? 'flex' : 'none' }}
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      {contentInner}
    </div>
  );
};

export default MembersModal;
