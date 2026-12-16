import React, { useState, useEffect, useRef } from 'react';
import { Users } from 'lucide-react';
import API from '../services/api';
import { getImageUrl } from '../utils/imageUrl';

const TeamsSection = ({ onOpenRoster, onOpenAllMembersPage }) => {
  const ggridRef = useRef(null);
  const [games, setGames] = useState([]);
  const [dbStats, setDbStats] = useState({
    totalMembers: 0,
    rosterPlayers: 0,
    gamesCount: 0,
    achievementsAndMatches: 0
  });
  const [hoveredIdx, setHoveredIdx] = useState(null);

  useEffect(() => {
    const fetchLiveTeamsAndCounts = async () => {
      try {
        const [gamesRes, memRes, statsRes] = await Promise.all([
          API.get('/games?active=true').catch(() => ({ data: { games: [] } })),
          API.get('/players/members').catch(() => ({ data: null })),
          API.get('/stats/overview').catch(() => ({ data: null }))
        ]);

        const liveGames = Array.isArray(gamesRes.data?.games) ? gamesRes.data.games : [];
        if (liveGames.length > 0) {
          setGames(liveGames);
        }

        const memSummary = memRes.data?.summary || {};
        const ovStats = statsRes.data?.stats || {};

        setDbStats({
          totalMembers: Number(memSummary.totalMembers || ovStats.communityMembersCount || 0),
          rosterPlayers: Number(memSummary.rosterPlayersCount || ovStats.totalPlayers || 0),
          gamesCount: Number(liveGames.length || memSummary.gamesCount || ovStats.gamesCount || 0),
          achievementsAndMatches:
            Number(ovStats.achievementsCount || 0) + Number(ovStats.totalMatchesPlayed || 0)
        });
      } catch (err) {
        console.warn('Erreur synchronisation donnees equipes MongoDB :', err.message);
      }
    };

    fetchLiveTeamsAndCounts();
  }, []);

  const scrollGames = (dir) => {
    if (!ggridRef.current) return;
    const w = ggridRef.current.firstElementChild
      ? ggridRef.current.firstElementChild.offsetWidth + 16
      : 220;
    ggridRef.current.scrollBy({ left: dir * w * 2, behavior: 'smooth' });
  };

  return (
    <section id="teams" style={{ padding: '100px 60px', background: 'var(--dark1)' }}>
      <div className="tintro">
        <div className="rvl vis">
          <div className="slbl">Effectif & Communaute en Direct</div>
          <h2 className="stitle">
            DWT
            <br />
            Teams & Membres
          </h2>
          <p
            style={{
              marginTop: '14px',
              marginBottom: '18px',
              fontSize: '14px',
              color: 'var(--silver)',
              lineHeight: 1.6
            }}
          >
            Tous nos rosters officiels, membres du staff et membres de la meute sont synchronises en temps reel avec la base de donnees Dark Wolf Team.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '16px' }}>
            <button
              type="button"
              onClick={() => {
                if (onOpenAllMembersPage) {
                  onOpenAllMembersPage('All');
                } else if (onOpenRoster) {
                  onOpenRoster('All');
                }
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '11px 20px',
                background: 'var(--red, #cc2222)',
                border: '1px solid #e02e2e',
                borderRadius: '5px',
                color: '#ffffff',
                fontFamily: 'Rajdhani, sans-serif',
                fontSize: '13.5px',
                fontWeight: 700,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                cursor: 'pointer'
              }}
            >
              <Users size={16} />
              <span>Voir Tous les Membres ({dbStats.totalMembers})</span>
            </button>
          </div>
        </div>

        <div className="tstats rvr vis">
          <div className="sblock">
            <div className="snum">{dbStats.totalMembers}</div>
            <div className="slb">Membres Inscrits</div>
          </div>
          <div className="sblock">
            <div className="snum">{dbStats.rosterPlayers}</div>
            <div className="slb">Joueurs Roster</div>
          </div>
          <div className="sblock">
            <div className="snum">{dbStats.gamesCount}</div>
            <div className="slb">Divisions Actives</div>
          </div>
          <div className="sblock">
            <div className="snum">{dbStats.achievementsAndMatches}</div>
            <div className="slb">Matchs & Trophees</div>
          </div>
        </div>
      </div>

      <div className="rv vis" style={{ marginBottom: '16px' }}>
        <div className="slbl">
          Cliquez sur une division pour filtrer ses joueurs et membres enregistres en base
        </div>
      </div>

      <div className="ggrid-wrap">
        <button className="garrow l" onClick={() => scrollGames(-1)} aria-label="Previous Games">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        <div className="ggrid" id="ggrid" ref={ggridRef}>
          {games.map((g, idx) => {
            const isHov = hoveredIdx === idx;
            const posterUrl = g.posterImage ? getImageUrl(g.posterImage) : null;

            const bgStyle = {
              background: posterUrl
                ? `url(${posterUrl})`
                : g.bg || `linear-gradient(135deg, ${g.color || '#ff4655'}33, #0a0a0a)`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
              filter: isHov ? 'grayscale(0%) brightness(0.85) contrast(1.15)' : 'grayscale(30%) brightness(0.60)',
              transform: isHov ? 'scale(1.08)' : 'scale(1)',
              transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)'
            };

            return (
              <div
                key={g._id || g.name}
                className="gcard"
                onClick={() => onOpenRoster(g.name)}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                style={{
                  borderTop: isHov ? `2px solid ${g.color || 'var(--red-primary)'}` : '2px solid transparent',
                  boxShadow: isHov ? `0 10px 25px -5px ${g.color || 'var(--red-primary)'}44` : 'none',
                  transition: 'border 0.3s, box-shadow 0.3s',
                  overflow: 'hidden',
                  position: 'relative'
                }}
              >
                <div className="gcbg" style={bgStyle}></div>
                <div
                  className="gcov"
                  style={{
                    background: isHov
                      ? `linear-gradient(to top, rgba(6,6,8,0.92) 0%, rgba(6,6,8,0.3) 60%, ${g.color || '#ff4655'}22 100%)`
                      : 'linear-gradient(to top, rgba(6,6,8,0.95) 0%, rgba(6,6,8,0.5) 70%, transparent 100%)',
                    transition: 'background 0.3s ease'
                  }}
                ></div>
                <div
                  className="glogomark"
                  style={{
                    color: isHov ? g.color || '#fff' : 'rgba(255,255,255,0.4)',
                    transition: 'color 0.3s'
                  }}
                >
                  {g.logo || g.name?.slice(0, 4).toUpperCase()}
                </div>
                <div className="gcinfo">
                  <div className="gname" style={{ color: isHov ? '#fff' : 'var(--silver)' }}>
                    {g.name}
                  </div>
                  <div className="gmem" style={{ color: g.color || 'var(--gray3)' }}>
                    {g.mem}
                  </div>
                </div>
                <button
                  className="ghbtn"
                  style={{
                    background: isHov ? g.color || 'var(--red-primary)' : 'var(--white)',
                    color: isHov ? '#fff' : 'var(--black)',
                    borderColor: isHov ? g.color || 'var(--red-primary)' : 'var(--white)'
                  }}
                >
                  Voir les Membres
                </button>
              </div>
            );
          })}
        </div>

        <button className="garrow r" onClick={() => scrollGames(1)} aria-label="Next Games">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>
    </section>
  );
};

export default TeamsSection;
