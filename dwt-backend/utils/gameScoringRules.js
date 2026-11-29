/**
 * Configuration métier officielle par discipline :
 * - Jeux sans score d'équipe (Battle Royale / Survie : Blood Strike, Warzone, PUBG, Free Fire, Apex, Fortnite)
 * - Jeux à score par manches / buts / games (Valorant, CS2, eFootball, EA FC, FIFA, PES, LoL, Rocket League)
 */
const GAME_ANALYSIS_PRESETS = {
  football: {
    type: 'football',
    hasScore: true,
    scoreUnit: 'buts',
    agents: [
      'Attaquant de Pointe (Buteur)',
      'Meneur de Jeu Créateur (N°10)',
      'Ailier Percutant (Dribbleur)',
      'Milieu Récupérateur (Sentinelle)',
      'Gardien Décisif (Dernier Rempart)'
    ],
    maps: ['eFootball Stadium Arena', 'San Siro Virtuel', 'Stadio Olimpico', 'Camp Nou eSports']
  },
  valorant: {
    type: 'fps',
    hasScore: true,
    scoreUnit: 'manches',
    agents: ['Jett', 'Omen', 'Sova', 'Killjoy', 'Reyna', 'Fade', 'Cypher', 'KAY/O', 'Viper', 'Breach'],
    maps: ['Haven', 'Ascent', 'Bind', 'Split', 'Lotus', 'Sunset', 'Abyss']
  },
  cs: {
    type: 'fps',
    hasScore: true,
    scoreUnit: 'manches',
    agents: ['Entry Fragger', 'Sniper AWP', 'In-Game Leader', 'Rifler / Lurker', 'Support'],
    maps: ['Mirage', 'Inferno', 'Dust II', 'Nuke', 'Anubis', 'Ancient']
  },
  lol: {
    type: 'moba',
    hasScore: true,
    scoreUnit: 'games',
    agents: ['Top Laner', 'Jungler', 'Mid Laner', 'ADC Carry', 'Support'],
    maps: ['Faille de l\'Invocateur - Manche 1', 'Faille de l\'Invocateur - Manche 2', 'Faille de l\'Invocateur - Manche 3']
  },
  bloodstrike: {
    type: 'br_fps',
    hasScore: false,
    scoreUnit: 'survie',
    agents: ['Ethan (Assaut)', 'EMT (Support)', 'Zero (Recon)', 'Hank (Défense)', 'Ran (Breacher)', 'Kaguya', 'Nova', 'Val'],
    maps: ['Shutter Island', 'Deserted Valley', 'Skyline Beach']
  },
  rocket: {
    type: 'rocket',
    hasScore: true,
    scoreUnit: 'buts',
    agents: ['Striker / Aerial', 'Midfield Playmaker', 'Goalkeeper / Anchor'],
    maps: ['Champions Field', 'DFH Stadium', 'Mannfield Arena']
  },
  default: {
    type: 'generic',
    hasScore: true,
    scoreUnit: 'points',
    agents: ['Assaut Frontal', 'Sniper / Éclaireur', 'Stratège IGL', 'Support Tactique', 'Flanker'],
    maps: ['Arena Officielle 1', 'Arena Officielle 2', 'Arena Officielle 3']
  }
};

/**
 * Retourne la configuration complète du jeu (hasScore, type, agents/postes, cartes).
 */
const getPresetForGame = (gameName = '') => {
  const g = (gameName || '').toLowerCase();
  if (g.includes('lol') || g.includes('league of legends') || g.includes('dota')) {
    return GAME_ANALYSIS_PRESETS.lol;
  }
  if (g.includes('blood') || g.includes('warzone') || g.includes('pubg') || g.includes('free fire') || g.includes('apex') || g.includes('fortnite')) {
    return GAME_ANALYSIS_PRESETS.bloodstrike;
  }
  if (g.includes('rocket')) return GAME_ANALYSIS_PRESETS.rocket;
  if (g.includes('valorant')) return GAME_ANALYSIS_PRESETS.valorant;
  if (g.includes('cs') || g.includes('counter')) return GAME_ANALYSIS_PRESETS.cs;
  if (g.includes('foot') || g.includes('fifa') || g.includes('ea fc') || g.includes('ea sports') || g.includes('pes') || /\bfc\b/i.test(g)) {
    return GAME_ANALYSIS_PRESETS.football;
  }
  return GAME_ANALYSIS_PRESETS.default;
};

/**
 * Normalise la regex d'un nom de jeu pour trouver les joueurs exacts du roster correspondant.
 */
const buildGameMatchRegex = (gameName = '') => {
  const raw = (gameName || '').trim();
  if (!raw) return null;
  const g = raw.toLowerCase();
  if (g.includes('fc') || g.includes('fifa')) return /(fc|fifa|ea sports fc)/i;
  if (g.includes('cs') || g.includes('counter')) return /(cs2|cs|counter)/i;
  if (g.includes('pubg')) return /pubg/i;
  return new RegExp(`^${raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
};

/**
 * Résout strictement la liste des joueurs alignés dans la partie :
 * - Si match.confirmedPlayers est renseigné, on respecte exactement ces noms sans injecter d'autres joueurs.
 * - Sinon, on charge uniquement les joueurs du jeu exact du match (sans mélanger d'autres disciplines).
 */
const resolveMatchPlayers = async (match, PlayerModel, preset) => {
  const confirmed = Array.isArray(match.confirmedPlayers)
    ? match.confirmedPlayers.map((n) => String(n || '').trim()).filter(Boolean)
    : [];

  const dedupedConfirmed = [];
  const seenLower = new Set();
  for (const name of confirmed) {
    const key = name.toLowerCase();
    if (!seenLower.has(key)) {
      seenLower.add(key);
      dedupedConfirmed.push(name);
    }
  }

  let matchedDbPlayers = [];
  if (dedupedConfirmed.length > 0) {
    const tagRegexes = dedupedConfirmed.map((n) => new RegExp(`^${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'));
    matchedDbPlayers = await PlayerModel.find({
      $or: [{ gamertag: { $in: tagRegexes } }, { pseudo: { $in: tagRegexes } }, { name: { $in: tagRegexes } }]
    }).lean();
  } else {
    const gameRegex = buildGameMatchRegex(match.game);
    if (gameRegex) {
      const sameGamePlayers = await PlayerModel.find({ game: gameRegex, isActive: true }).limit(6).lean();
      sameGamePlayers.forEach((p) => {
        const tag = (p.gamertag || p.pseudo || p.name || '').trim();
        const key = tag.toLowerCase();
        if (tag && !seenLower.has(key)) {
          seenLower.add(key);
          dedupedConfirmed.push(tag);
          matchedDbPlayers.push(p);
        }
      });
    }
  }

  if (dedupedConfirmed.length === 0) {
    const defaultSize = preset.type === 'football' ? 1 : 3;
    for (let i = 0; i < defaultSize; i++) {
      dedupedConfirmed.push(defaultSize === 1 ? 'Titulaire DWT' : `Joueur DWT #${i + 1}`);
    }
  }

  const roleMap = new Map();
  matchedDbPlayers.forEach((p) => {
    const tag = (p.gamertag || p.pseudo || p.name || '').trim().toLowerCase();
    if (tag && p.role) roleMap.set(tag, p.role);
  });

  return {
    rosterNames: dedupedConfirmed,
    roleMap
  };
};

/**
 * Retourne le libellé effectif d'opposition selon si le match possède un adversaire précis ou est un lobby multi-équipes / scrim interne.
 */
const getEffectiveOpponentLabel = (match = {}) => {
  const hasOpp = match?.hasOpponent !== false && Boolean(String(match?.opponent || '').trim());
  if (hasOpp) return String(match.opponent).trim();
  if (match?.matchMode === 'internal_scrim') return 'Session Interne DWT';
  if (match?.matchMode === 'solo_ranked') return 'Lobby Ranked';
  return 'Lobby Multi-Équipes';
};

const formatMatchOpponentDisplay = (match = {}) => {
  const hasOpp = match?.hasOpponent !== false && Boolean(String(match?.opponent || '').trim());
  if (hasOpp) return `Dark Wolf vs ${String(match.opponent).trim()}`;
  if (match?.matchMode === 'internal_scrim') return 'Dark Wolf — Session Interne DWT';
  if (match?.matchMode === 'solo_ranked') return 'Dark Wolf — Lobby Ranked';
  return 'Dark Wolf — Lobby Multi-Équipes';
};

/**
 * Détermine si un match possède un score actif (optionnel) et normalise selon le jeu et le mode d'opposition.
 */
const isScoreActiveForMatch = (match = {}, preset = null) => {
  const resolvedPreset = preset || getPresetForGame(match?.game);
  if (match?.scoreEnabled === false) return false;
  if (match?.scoreEnabled === true) return typeof match?.scoreDWT === 'number';
  return Boolean(resolvedPreset?.hasScore && typeof match?.scoreDWT === 'number');
};

const normalizeMatchOpponentAndScore = (input = {}) => {
  const preset = getPresetForGame(input.game);
  const rawMode = String(input.matchMode || '').trim();
  const modeIndicatesNoOpp = ['multi_team', 'solo_ranked', 'internal_scrim'].includes(rawMode);
  const rawOpponent = String(input.opponent || '').trim();

  const hasOpponent = modeIndicatesNoOpp
    ? false
    : input.hasOpponent !== undefined
      ? Boolean(input.hasOpponent) && Boolean(rawOpponent || input.allowEmptyOpponentLabel)
      : Boolean(rawOpponent);

  const matchMode = !hasOpponent
    ? (modeIndicatesNoOpp ? rawMode : 'multi_team')
    : 'versus';
  const opponent = hasOpponent ? rawOpponent : '';

  const hasRawDwt = input.scoreDWT !== undefined && input.scoreDWT !== null && String(input.scoreDWT).trim() !== '';
  const hasRawOpp = input.scoreOpponent !== undefined && input.scoreOpponent !== null && String(input.scoreOpponent).trim() !== '';

  let scoreEnabled = false;
  if (input.scoreEnabled === false) {
    scoreEnabled = false;
  } else if (input.scoreEnabled === true) {
    scoreEnabled = true;
  } else {
    scoreEnabled = Boolean(hasRawDwt || hasRawOpp);
  }

  const placement = String(input.placement || '').trim();

  if (!scoreEnabled) {
    return {
      matchMode,
      hasOpponent,
      opponent,
      scoreEnabled: false,
      scoreDWT: null,
      scoreOpponent: null,
      placement
    };
  }

  const dwtNum = hasRawDwt ? Math.round(Number(input.scoreDWT)) : 0;
  if (!Number.isFinite(dwtNum) || dwtNum < 0) {
    return { error: 'Le score Dark Wolf Team doit être un entier positif ou nul.' };
  }

  let oppNum = null;
  if (hasOpponent) {
    oppNum = hasRawOpp ? Math.round(Number(input.scoreOpponent)) : 0;
    if (!Number.isFinite(oppNum) || oppNum < 0) {
      return { error: 'Le score adverse doit être un entier positif ou nul.' };
    }
  }

  return {
    matchMode,
    hasOpponent,
    opponent,
    scoreEnabled: true,
    scoreDWT: dwtNum,
    scoreOpponent: oppNum,
    placement,
    preset
  };
};

/**
 * Construit le découpage par cartes / mi-temps / phases adapté au jeu (respecte l'absence de score ou d'adversaire unique).
 */
const buildRoundsOrMapsForGame = ({ match, preset, realScoreDWT, realScoreOpp, opponentName, totalDurationSec, hasScoreActive = true, hasOpponent = true }) => {
  const roundsOrMaps = [];
  const formatSeconds = (sec) => {
    const s = Math.max(0, Math.round(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };

  if (!hasScoreActive || !preset.hasScore) {
    const arenaName = preset.maps[0] || match.game;
    const p1 = Math.max(1, Math.round(totalDurationSec * 0.25));
    const p2 = Math.max(p1 + 1, Math.round(totalDurationSec * 0.72));
    return [
      { mapName: `${arenaName} - Entame & Ouverture`, scoreDWT: 0, scoreOpponent: 0, winner: 'Phase Fights', duration: formatSeconds(p1) },
      { mapName: `${arenaName} - Rotations & Temps Forts`, scoreDWT: 0, scoreOpponent: 0, winner: 'Escouade Active', duration: formatSeconds(p2 - p1) },
      { mapName: `${arenaName} - Fin de Partie`, scoreDWT: 0, scoreOpponent: 0, winner: hasScoreActive ? (match.placement || `${realScoreDWT || 0} ${preset.scoreUnit}`) : 'Actions & Survie', duration: formatSeconds(Math.max(1, totalDurationSec - p2)) }
    ];
  }

  if (preset.type === 'football') {
    const stadiumName = preset.maps[0] || 'eFootball Stadium Arena';
    const halfDWT = Math.floor((realScoreDWT || 0) / 2);
    const halfOpp = hasOpponent ? Math.floor((realScoreOpp || 0) / 2) : 0;
    const halfWinner = !hasOpponent ? 'DWT' : halfDWT === halfOpp ? 'Égalité' : halfDWT > halfOpp ? 'DWT' : opponentName;
    const finalWinner = !hasOpponent ? (match.placement || 'DWT') : realScoreDWT === realScoreOpp ? 'Match Nul' : realScoreDWT > realScoreOpp ? 'DWT' : opponentName;
    const totalDurStr = totalDurationSec > 30 && totalDurationSec < 1200 ? formatSeconds(totalDurationSec) : '90:00';
    const halfDurStr = totalDurationSec > 30 && totalDurationSec < 1200 ? formatSeconds(totalDurationSec / 2) : '45:00';

    roundsOrMaps.push({
      mapName: `${stadiumName} - 1ère Mi-temps`,
      scoreDWT: halfDWT,
      scoreOpponent: halfOpp,
      winner: halfWinner,
      duration: halfDurStr
    });
    roundsOrMaps.push({
      mapName: `${stadiumName} - Score Final`,
      scoreDWT: realScoreDWT,
      scoreOpponent: realScoreOpp,
      winner: finalWinner,
      duration: totalDurStr
    });
    return roundsOrMaps;
  }

  if (!preset.hasScore) {
    const brArena = preset.maps[0] || match.game;
    const p1 = Math.max(1, Math.round(totalDurationSec * 0.25));
    const p2 = Math.max(p1 + 1, Math.round(totalDurationSec * 0.72));
    return [
      { mapName: `${brArena} - Largage & Ouverture`, scoreDWT: 0, scoreOpponent: 0, winner: 'Phase Fights', duration: formatSeconds(p1) },
      { mapName: `${brArena} - Rotations & Duels`, scoreDWT: 0, scoreOpponent: 0, winner: 'Escouade Active', duration: formatSeconds(p2 - p1) },
      { mapName: `${brArena} - Zone Finale`, scoreDWT: 0, scoreOpponent: 0, winner: 'Climax & Survie', duration: formatSeconds(Math.max(1, totalDurationSec - p2)) }
    ];
  }

  // Jeux à score par séries/cartes (Valorant, CS2, LoL, Rocket League)
  const totalPlayed = realScoreDWT + realScoreOpp;
  const mapCount = totalPlayed > 0
    ? Math.min(preset.maps.length + 2, totalPlayed)
    : match.format === 'BO1'
    ? 1
    : 2;

  let dwtWinsLeft = realScoreDWT;
  let oppWinsLeft = realScoreOpp;
  const availableMaps = [...preset.maps];

  for (let m = 0; m < mapCount; m++) {
    const mapName = availableMaps[m % availableMaps.length] || `Carte ${m + 1}`;
    let mScoreDWT = 0;
    let mScoreOpp = 0;
    let winner = 'En cours';

    if (totalPlayed > 0) {
      const dwtTakesThis = dwtWinsLeft > 0 && (oppWinsLeft === 0 || m % 2 === 0);
      if (dwtTakesThis) {
        dwtWinsLeft -= 1;
        mScoreDWT = preset.type === 'fps' ? 13 : preset.type === 'rocket' ? 3 : 1;
        mScoreOpp = preset.type === 'fps' ? 7 + ((m * 3) % 5) : preset.type === 'rocket' ? 1 : 0;
        winner = 'DWT';
      } else {
        oppWinsLeft = Math.max(0, oppWinsLeft - 1);
        mScoreDWT = preset.type === 'fps' ? 8 + ((m * 2) % 4) : preset.type === 'rocket' ? 1 : 0;
        mScoreOpp = preset.type === 'fps' ? 13 : preset.type === 'rocket' ? 3 : 1;
        winner = opponentName;
      }
    }

    roundsOrMaps.push({
      mapName,
      scoreDWT: mScoreDWT,
      scoreOpponent: mScoreOpp,
      winner,
      duration: totalPlayed > 0 ? `${26 + ((m * 7) % 14)}:${String(12 + ((m * 17) % 45)).padStart(2, '0')}` : formatSeconds(totalDurationSec)
    });
  }

  return roundsOrMaps;
};

/**
 * Construit les statistiques réalistes et cohérentes des joueurs alignés dans la partie selon le jeu.
 */
const buildPlayerStatsForMatch = ({
  dwtRosterNames,
  roleMap,
  opponentName,
  opponentTag,
  preset,
  realScoreDWT,
  realScoreOpp,
  hasOpponent = true
}) => {
  const playerStats = [];
  let topRating = 0;
  let mvpPlayerName = dwtRosterNames[0];

  // Répartir exactement les buts/points réels pour le football/rocket sans inventer de buts si 0-0
  const distributeGoals = (totalGoals, squadLen) => {
    const safeTotal = Math.max(0, Number(totalGoals) || 0);
    const arr = Array(squadLen).fill(0);
    for (let g = 0; g < safeTotal; g++) {
      arr[g % squadLen] += 1;
    }
    return arr;
  };

  const dwtGoals = distributeGoals(realScoreDWT, dwtRosterNames.length);
  const oppCount = preset.type === 'football' ? dwtRosterNames.length : Math.max(dwtRosterNames.length, 3);
  const oppRosterNames = !hasOpponent
    ? []
    : preset.type === 'football'
      ? (dwtRosterNames.length === 1
          ? [`${opponentName} (Titulaire)`]
          : [`${opponentName} Buteur`, `${opponentName} Meneur`, `${opponentName} Ailier`, `${opponentName} Défenseur`, `${opponentName} Gardien`].slice(0, oppCount))
      : [`${opponentTag} Alpha`, `${opponentTag} Vortex`, `${opponentTag} Spectre`, `${opponentTag} Blade`, `${opponentTag} Echo`].slice(0, oppCount);
  const oppGoals = distributeGoals(realScoreOpp, Math.max(1, oppRosterNames.length));

  const pushTeamStats = (names, teamKey) => {
    const teamGoalList = teamKey === 'DWT' ? dwtGoals : oppGoals;
    const teamWin = teamKey === 'DWT' ? realScoreDWT >= realScoreOpp : realScoreOpp > realScoreDWT;

    names.forEach((gamertag, idx) => {
      const dbRole = teamKey === 'DWT' ? roleMap.get(gamertag.toLowerCase()) : '';
      const role = dbRole || preset.agents[(idx + (teamKey === 'opponent' ? 2 : 0)) % preset.agents.length] || (teamKey === 'DWT' ? 'Titulaire DWT' : 'Titulaire');

      let kills = 0;
      let deaths = 0;
      let assists = 0;
      let rating = 7.5;
      let adr = 100;
      let acs = 150;
      let headshotPct = 25;
      let firstBloods = 1;

      if (preset.type === 'football' || preset.type === 'rocket') {
        kills = teamGoalList[idx] || 0;
        assists = kills > 0 || (idx === 1 && teamGoalList.some((g) => g > 0)) ? Math.min(2, Math.max(0, teamGoalList[0] > 0 && idx > 0 ? 1 : Math.floor(kills / 2))) : 0;
        deaths = idx % 3 === 2 ? 1 : 0; // Fautes / avertissements
        firstBloods = kills + (idx === 0 ? 2 : 1); // Tirs cadrés
        headshotPct = Math.min(96, 80 + ((idx * 3 + kills * 2) % 14)); // Précision passes / tirs %
        adr = Math.min(82, 54 + (teamWin ? 8 : 0) + kills * 4); // Duels gagnés %
        acs = Math.min(98, 72 + kills * 9 + assists * 4 + (teamWin ? 6 : 0)); // Score d'impact
        rating = Number(Math.min(9.9, (teamWin ? 7.4 : 6.8) + kills * 0.65 + assists * 0.35 + (idx === 0 ? 0.3 : 0)).toFixed(2));
      } else if (preset.type === 'br_fps') {
        // Battle Royale (Blood Strike / Warzone / PUBG / Fortnite) : focus kills, dégâts (ADR), assists, rating combat
        const isSlayer = idx === 0;
        kills = Math.max(2, (isSlayer ? 11 : 7 - (idx % 3)) + (idx % 2));
        deaths = Math.max(1, 2 + (idx % 3));
        assists = 3 + ((idx * 2) % 4);
        adr = Math.round(kills * 185 + assists * 65 + 420); // Dégâts totaux réalistes en BR
        acs = Math.round(kills * 140 + Math.round(adr / 8));
        headshotPct = Math.min(58, 26 + ((idx * 5 + kills) % 18));
        firstBloods = Math.max(1, Math.floor(kills / 3)); // Squad wipes / knocks d'ouverture
        rating = Number(Math.min(9.8, 7.1 + kills * 0.16 + (isSlayer ? 0.35 : 0)).toFixed(2));
      } else {
        // Tac FPS (Valorant / CS2) ou MOBA (LoL)
        const isLead = idx === 0;
        const winBonus = preset.hasScore && teamWin ? 3 : 0;
        kills = (isLead ? 19 : 13 + (idx % 4)) + winBonus;
        deaths = Math.max(6, (preset.hasScore && teamWin ? 11 : 15) + (idx % 4));
        assists = 4 + ((idx * 2) % 6);
        adr = preset.type === 'moba' ? 420 + idx * 45 : (isLead ? 168 : 132 + (idx % 3) * 11) + winBonus * 4;
        acs = preset.type === 'moba' ? 380 + idx * 30 + (teamWin ? 40 : 0) : Math.round(adr * 1.55);
        headshotPct = preset.type === 'moba' ? 68 + ((idx * 5) % 18) : 22 + ((idx * 4 + winBonus * 2) % 17);
        firstBloods = isLead ? 4 : 1 + (idx % 3);
        rating = Number(Math.min(9.9, (kills / Math.max(1, deaths)) * 0.85 + 6.4).toFixed(2));
      }

      if (teamKey === 'DWT' && rating > topRating) {
        topRating = rating;
        mvpPlayerName = gamertag;
      }

      playerStats.push({
        gamertag,
        team: teamKey,
        agentOrChampion: role,
        kills,
        deaths,
        assists,
        rating,
        adr,
        acs,
        headshotPct,
        firstBloods,
        mvpBadge: false
      });
    });
  };

  pushTeamStats(dwtRosterNames, 'DWT');
  if (hasOpponent && oppRosterNames.length > 0) {
    pushTeamStats(oppRosterNames, 'opponent');
  }

  return {
    playerStats,
    topRating: Number(topRating.toFixed(2)),
    mvpPlayerName
  };
};

module.exports = {
  GAME_ANALYSIS_PRESETS,
  getPresetForGame,
  getEffectiveOpponentLabel,
  formatMatchOpponentDisplay,
  isScoreActiveForMatch,
  normalizeMatchOpponentAndScore,
  resolveMatchPlayers,
  buildRoundsOrMapsForGame,
  buildPlayerStatsForMatch
};
