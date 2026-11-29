import React, { useMemo, useState } from 'react';
import { Check, Search, Mail, Users } from 'lucide-react';

/**
 * Sélecteur multi-jeux / multi-joueurs réutilisable par la création de match
 * et par le gestionnaire d'invitations / remplacements Admin.
 */
const MatchCandidatePicker = ({
  matchGame = '',
  playersList = [],
  usersList = [],
  selectedInvites = [],
  onChangeInvites
}) => {
  const [scopeFilter, setScopeFilter] = useState('all'); // 'all' | 'match_game' | 'other_games'
  const [searchQuery, setSearchQuery] = useState('');
  const [manualTag, setManualTag] = useState('');
  const [manualEmail, setManualEmail] = useState('');

  const normalizedGame = String(matchGame || '').trim().toLowerCase();

  const mergedCandidates = useMemo(() => {
    const byTag = new Map();

    (usersList || []).forEach((u) => {
      const tag = String(u.gamertag || u.name || '').trim();
      if (!tag) return;
      const key = tag.toLowerCase();
      const now = new Date();
      const matchBanUntil = u.matchBanUntil ? new Date(u.matchBanUntil) : null;
      const spaceSuspendedUntil = u.spaceSuspendedUntil ? new Date(u.spaceSuspendedUntil) : null;
      const isExpelled = Boolean(u.isExpelled);
      const isSpaceSuspended = !isExpelled && Boolean(spaceSuspendedUntil && spaceSuspendedUntil > now);
      const isMatchBanned = !isExpelled && (isSpaceSuspended || Boolean(matchBanUntil && matchBanUntil > now));
      const sanctionEnd = isSpaceSuspended ? spaceSuspendedUntil : matchBanUntil;

      byTag.set(key, {
        key,
        userId: u._id,
        playerId: null,
        gamertag: tag,
        email: u.email || '',
        originGame: u.favoriteGame || 'Membre DWT',
        accountRole: u.role || 'user',
        isRosterPlayer: false,
        warningCount: u.warningCount || 0,
        isExpelled,
        isSpaceSuspended,
        isMatchBanned,
        sanctionEnd
      });
    });

    (playersList || []).forEach((p) => {
      const tag = String(p.gamertag || p.pseudo || p.name || '').trim();
      if (!tag) return;
      const key = tag.toLowerCase();
      const prev = byTag.get(key) || {};
      byTag.set(key, {
        key,
        userId: prev.userId || null,
        playerId: p._id,
        gamertag: tag,
        email: prev.email || '',
        originGame: p.game || prev.originGame || 'DWT',
        accountRole: prev.accountRole || 'player',
        isRosterPlayer: true,
        rosterRole: p.role || '',
        warningCount: prev.warningCount || 0,
        isExpelled: Boolean(prev.isExpelled),
        isSpaceSuspended: Boolean(prev.isSpaceSuspended),
        isMatchBanned: Boolean(prev.isMatchBanned),
        sanctionEnd: prev.sanctionEnd || null
      });
    });

    return Array.from(byTag.values()).sort((a, b) => a.gamertag.localeCompare(b.gamertag));
  }, [playersList, usersList]);

  const isSameGame = (candidateGame = '') => {
    const cg = String(candidateGame || '').trim().toLowerCase();
    if (!normalizedGame || !cg) return false;
    if (cg === normalizedGame) return true;
    if (normalizedGame.includes('fc') && /fc|fifa/i.test(cg)) return true;
    return false;
  };

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergedCandidates.filter((c) => {
      if (scopeFilter === 'match_game' && !isSameGame(c.originGame)) return false;
      if (scopeFilter === 'other_games' && isSameGame(c.originGame)) return false;
      if (q) {
        return (
          c.gamertag.toLowerCase().includes(q) ||
          (c.originGame || '').toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [mergedCandidates, scopeFilter, searchQuery, normalizedGame]);

  const selectedKeys = new Set(
    (selectedInvites || []).map((inv) =>
      String(typeof inv === 'string' ? inv : (inv?.gamertag || '')).trim().toLowerCase()
    )
  );

  const toggleCandidate = (c) => {
    const cur = Array.isArray(selectedInvites) ? selectedInvites : [];
    const exists = cur.some(
      (i) => String(typeof i === 'string' ? i : (i?.gamertag || '')).trim().toLowerCase() === c.key
    );
    if (exists) {
      onChangeInvites(
        cur.filter(
          (i) => String(typeof i === 'string' ? i : (i?.gamertag || '')).trim().toLowerCase() !== c.key
        )
      );
    } else {
      onChangeInvites([
        ...cur,
        {
          userId: c.userId || null,
          playerId: c.playerId || null,
          gamertag: c.gamertag,
          email: c.email || '',
          originGame: c.originGame || '',
          status: 'pending'
        }
      ]);
    }
  };

  const handleAddManual = () => {
    const cleanTag = manualTag.trim();
    if (!cleanTag) return;
    const key = cleanTag.toLowerCase();
    const cur = Array.isArray(selectedInvites) ? selectedInvites : [];
    if (!cur.some((i) => String(i.gamertag || '').trim().toLowerCase() === key)) {
      const matched = mergedCandidates.find((c) => c.key === key);
      onChangeInvites([
        ...cur,
        {
          userId: matched?.userId || null,
          playerId: matched?.playerId || null,
          gamertag: matched?.gamertag || cleanTag,
          email: manualEmail.trim().toLowerCase() || matched?.email || '',
          originGame: matched?.originGame || matchGame || 'Externe',
          status: 'pending'
        }
      ]);
    }
    setManualTag('');
    setManualEmail('');
  };

  return (
    <div style={{ background: '#070a12', border: '1px solid #1e293b', borderRadius: '10px', padding: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '800', color: '#fff' }}>
          <Users size={14} color="#38bdf8" />
          <span>Sélectionner les joueurs à inviter (toutes divisions & membres inclus)</span>
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {[
            { id: 'all', label: `Tous (${mergedCandidates.length})` },
            { id: 'match_game', label: `Roster ${matchGame || 'Jeu'}` },
            { id: 'other_games', label: 'Autres Jeux / Inter-Équipes' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScopeFilter(tab.id)}
              style={{
                padding: '4px 9px',
                borderRadius: '14px',
                fontSize: '10px',
                fontWeight: '800',
                cursor: 'pointer',
                background: scopeFilter === tab.id ? 'var(--red-primary)' : '#0d1322',
                border: scopeFilter === tab.id ? '1px solid var(--red-glow)' : '1px solid #1e293b',
                color: '#fff'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ position: 'relative', marginBottom: '10px' }}>
        <Search size={13} style={{ position: 'absolute', left: '10px', top: '10px', color: '#64748b' }} />
        <input
          type="text"
          className="dash-form-input"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Rechercher par gamertag, autre jeu (CS2, LoL, Blood Strike...) ou email..."
          style={{ paddingLeft: '30px', paddingTop: '7px', paddingBottom: '7px', fontSize: '12px' }}
        />
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', maxHeight: '165px', overflowY: 'auto', marginBottom: '10px' }}>
        {filteredCandidates.map((c) => {
          const isSelected = selectedKeys.has(c.key);
          const sameGame = isSameGame(c.originGame);
          const isSanctioned = Boolean(c.isExpelled || c.isSpaceSuspended || c.isMatchBanned);
          const sanctionTag = c.isExpelled
            ? 'Exclu (7/7)'
            : c.isSpaceSuspended
              ? 'Espace Ferme'
              : c.isMatchBanned
                ? 'Ban Matchs 1 sem'
                : null;
          return (
            <button
              key={c.key}
              type="button"
              disabled={isSanctioned && !isSelected}
              onClick={() => toggleCandidate(c)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 10px',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: '700',
                cursor: isSanctioned && !isSelected ? 'not-allowed' : 'pointer',
                opacity: isSanctioned && !isSelected ? 0.55 : 1,
                background: isSanctioned
                  ? 'rgba(230, 0, 0, 0.14)'
                  : isSelected
                    ? 'rgba(34, 197, 94, 0.2)'
                    : '#0d121f',
                border: isSanctioned
                  ? '1px solid rgba(230, 0, 0, 0.5)'
                  : isSelected
                    ? '1px solid #22c55e'
                    : !sameGame
                      ? '1px solid rgba(56, 189, 248, 0.35)'
                      : '1px solid rgba(255,255,255,0.12)',
                color: isSanctioned ? '#fca5a5' : isSelected ? '#4ade80' : '#cbd5e1'
              }}
              title={
                isSanctioned
                  ? `${sanctionTag}${c.sanctionEnd ? ` jusqu'au ${new Date(c.sanctionEnd).toLocaleDateString('fr-FR')}` : ''}`
                  : c.email
                    ? `Email : ${c.email}`
                    : 'Notification Espace Joueur uniquement'
              }
            >
              {isSelected ? <Check size={11} /> : isSanctioned ? '!' : '+'}
              <span>{c.gamertag}</span>
              <span
                style={{
                  fontSize: '9px',
                  padding: '1px 5px',
                  borderRadius: '4px',
                  background: sameGame ? 'rgba(255,255,255,0.08)' : 'rgba(56, 189, 248, 0.16)',
                  color: sameGame ? '#94a3b8' : '#38bdf8'
                }}
              >
                {c.originGame}
              </span>
              {sanctionTag && (
                <span style={{ fontSize: '9px', padding: '1px 5px', borderRadius: '4px', background: 'rgba(230,0,0,0.28)', color: '#fecaca' }}>
                  {sanctionTag}
                </span>
              )}
              {c.email && !isSanctioned && <Mail size={10} color="#38bdf8" />}
            </button>
          );
        })}
        {filteredCandidates.length === 0 && (
          <span style={{ fontSize: '11px', color: '#64748b' }}>Aucun joueur correspondant trouvé.</span>
        )}
      </div>

      {/* Ajout manuel (gamertag + email optionnel) */}
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
        <input
          type="text"
          className="dash-form-input"
          value={manualTag}
          onChange={(e) => setManualTag(e.target.value)}
          placeholder="Gamertag manuel..."
          style={{ flex: 1, minWidth: '140px', padding: '6px 10px', fontSize: '12px' }}
        />
        <input
          type="email"
          className="dash-form-input"
          value={manualEmail}
          onChange={(e) => setManualEmail(e.target.value)}
          placeholder="Email (optionnel pour alerte mail)..."
          style={{ flex: 1, minWidth: '180px', padding: '6px 10px', fontSize: '12px' }}
        />
        <button
          type="button"
          className="btn-dash-approve"
          onClick={handleAddManual}
          style={{ padding: '6px 12px', fontSize: '11px' }}
        >
          + Inviter
        </button>
      </div>
    </div>
  );
};

export default MatchCandidatePicker;
