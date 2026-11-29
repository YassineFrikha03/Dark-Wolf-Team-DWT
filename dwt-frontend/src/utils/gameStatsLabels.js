/**
 * Retourne la configuration de score et de règles métier selon le jeu :
 * - Jeux sans score d'équipe (Battle Royale : Blood Strike, Warzone, PUBG, Free Fire, Apex, Fortnite)
 * - Jeux à score par manches / buts / games (Valorant, CS2, eFootball, EA FC, FIFA, PES, LoL, Rocket League)
 */
export const getGameScoringConfig = (gameName = '') => {
  const g = (gameName || '').toLowerCase();

  if (g.includes('foot') || g.includes('fifa') || g.includes('ea fc') || g.includes('ea sports') || g.includes('pes') || /\bfc\b/i.test(g)) {
    return {
      presetType: 'football',
      hasScore: true,
      scoreUnit: 'Buts',
      roundsTitle: 'MI-TEMPS & ÉVOLUTION DU SCORE',
      roundsEmptyText: 'Scores par période en cours d\'enregistrement',
      liveScoreSubtext: 'Score en direct (Buts)',
      finishedScoreSubtext: 'Score Final',
      noScoreBadge: ''
    };
  }

  if (g.includes('blood') || g.includes('warzone') || g.includes('pubg') || g.includes('free fire') || g.includes('apex') || g.includes('fortnite')) {
    return {
      presetType: 'br_fps',
      hasScore: false,
      scoreUnit: 'Kills / Survie',
      roundsTitle: 'PHASES DE LA PARTIE (SANS SCORE)',
      roundsEmptyText: 'Phases et actions de survie enregistrées',
      liveScoreSubtext: 'Mode Escouade • Fights & Kills',
      finishedScoreSubtext: 'Mode Battle Royale • Terminé',
      noScoreBadge: 'BATTLE ROYALE (SANS SCORE)'
    };
  }

  if (g.includes('lol') || g.includes('league') || g.includes('dota')) {
    return {
      presetType: 'moba',
      hasScore: true,
      scoreUnit: 'Games',
      roundsTitle: 'MANCHES & SCORES',
      roundsEmptyText: 'Scores des games en cours d\'enregistrement',
      liveScoreSubtext: 'Manche en direct',
      finishedScoreSubtext: 'Score Final',
      noScoreBadge: ''
    };
  }

  if (g.includes('rocket')) {
    return {
      presetType: 'rocket',
      hasScore: true,
      scoreUnit: 'Buts',
      roundsTitle: 'MANCHES & SCORES',
      roundsEmptyText: 'Scores par manche en cours d\'enregistrement',
      liveScoreSubtext: 'Match en direct',
      finishedScoreSubtext: 'Score Final',
      noScoreBadge: ''
    };
  }

  return {
    presetType: 'fps',
    hasScore: true,
    scoreUnit: 'Manches',
    roundsTitle: 'CARTES & SCORES',
    roundsEmptyText: 'Scores par carte en cours d\'enregistrement',
    liveScoreSubtext: 'Carte en direct',
    finishedScoreSubtext: 'Score Final',
    noScoreBadge: ''
  };
};

/**
 * Retourne les libellés de statistiques adaptés au jeu du match (FPS, Battle Royale, MOBA, Football, Rocket League).
 */
export const getGameStatLabels = (gameName = '') => {
  const g = (gameName || '').toLowerCase();

  if (g.includes('foot') || g.includes('fifa') || g.includes('ea fc') || g.includes('ea sports') || g.includes('pes') || /\bfc\b/i.test(g)) {
    return {
      presetType: 'football',
      hasScore: true,
      roleLabel: 'Poste',
      kdaLabel: 'Buts / Pas. / Fautes',
      ratioLabel: 'Tirs Cadrés',
      col4Label: 'Impact',
      col5Label: 'Duels %',
      col6Label: 'Préc. Passes',
      ratingLabel: 'Note /10',
      useRatioFromFirstBloods: true
    };
  }

  if (g.includes('blood') || g.includes('warzone') || g.includes('pubg') || g.includes('free fire') || g.includes('apex') || g.includes('fortnite')) {
    return {
      presetType: 'br_fps',
      hasScore: false,
      roleLabel: 'Striker / Classe',
      kdaLabel: 'Élims / Morts / Ass.',
      ratioLabel: 'Ratio K/D',
      col4Label: 'Score Combat',
      col5Label: 'Dégâts',
      col6Label: 'Headshot %',
      ratingLabel: 'Note Combat',
      useRatioFromFirstBloods: false
    };
  }

  if (g.includes('lol') || g.includes('league') || g.includes('dota')) {
    return {
      presetType: 'moba',
      hasScore: true,
      roleLabel: 'Champion & Voie',
      kdaLabel: 'K / D / A',
      ratioLabel: 'KDA Ratio',
      col4Label: 'Gold / Score',
      col5Label: 'Dégâts/min',
      col6Label: 'Kill Part. %',
      ratingLabel: 'Rating MOBA',
      useRatioFromFirstBloods: false
    };
  }

  if (g.includes('rocket')) {
    return {
      presetType: 'rocket',
      hasScore: true,
      roleLabel: 'Rôle Terrain',
      kdaLabel: 'Buts / Arrêts / Ass.',
      ratioLabel: 'Tirs Cadrés',
      col4Label: 'Score Match',
      col5Label: 'Duels %',
      col6Label: 'Préc. Tirs %',
      ratingLabel: 'Note RL',
      useRatioFromFirstBloods: true
    };
  }

  return {
    presetType: 'fps',
    hasScore: true,
    roleLabel: g.includes('valorant') ? 'Agent' : 'Rôle / Poste',
    kdaLabel: 'K / D / A',
    ratioLabel: 'Ratio K/D',
    col4Label: 'ACS',
    col5Label: 'ADR',
    col6Label: 'HS%',
    ratingLabel: 'Note Match',
    useRatioFromFirstBloods: false
  };
};

export const hasMatchOpponent = (match = {}) => {
  if (!match) return true;
  if (match.hasOpponent === false) return false;
  return Boolean(String(match.opponent || '').trim());
};

export const formatMatchTitle = (match = {}) => {
  if (hasMatchOpponent(match)) {
    return `Dark Wolf vs ${String(match.opponent).trim()}`;
  }
  if (match?.matchMode === 'internal_scrim') {
    return 'Dark Wolf — Scrim Interne';
  }
  if (match?.matchMode === 'solo_ranked') {
    return 'Dark Wolf — Session Ranked';
  }
  return 'Dark Wolf — Lobby Multi-Équipes';
};

export const getScoreFormConfig = (gameName = '', format = 'BO3', hasOpponent = true) => {
  const base = getGameScoringConfig(gameName);
  const g = (gameName || '').toLowerCase();
  const fmt = String(format || 'BO3').toUpperCase();

  if (base.presetType === 'football' || base.presetType === 'rocket') {
    return {
      unit: 'Buts',
      dwtLabel: 'Buts Dark Wolf Team',
      oppLabel: 'Buts Adversaire',
      soloLabel: 'Buts / Score DWT',
      maxHint: null,
      hint: `Score en buts adapté au match de ${gameName || 'football'}.`
    };
  }

  if (base.presetType === 'br_fps') {
    return {
      unit: 'Points / Kills',
      dwtLabel: hasOpponent ? 'Points / Manche DWT' : 'Points / Éliminations DWT',
      oppLabel: 'Points / Manche Adversaire',
      soloLabel: 'Points / Éliminations DWT',
      maxHint: null,
      hint: 'Optionnel : renseignez uniquement si le tournoi utilise un score ou un classement.'
    };
  }

  if (base.presetType === 'moba') {
    return {
      unit: 'Games',
      dwtLabel: `Games gagnées DWT (${fmt})`,
      oppLabel: `Games gagnées Adversaire (${fmt})`,
      soloLabel: 'Games / Points DWT',
      maxHint: fmt === 'BO1' ? 1 : fmt === 'BO5' ? 3 : 2,
      hint: `Score par games (${fmt}) adapté à ${gameName || 'MOBA'}.`
    };
  }

  if (fmt === 'BO1') {
    return {
      unit: 'Rounds',
      dwtLabel: 'Rounds gagnés DWT (BO1)',
      oppLabel: 'Rounds gagnés Adversaire',
      soloLabel: 'Rounds / Score DWT',
      maxHint: 30,
      hint: 'Format BO1 : entrez les rounds gagnés (ex : 13 - 9).'
    };
  }

  if (g.includes('valorant') || g.includes('cs') || g.includes('counter')) {
    return {
      unit: 'Cartes',
      dwtLabel: `Cartes gagnées DWT (${fmt})`,
      oppLabel: `Cartes gagnées Adversaire (${fmt})`,
      soloLabel: 'Cartes / Score DWT',
      maxHint: fmt === 'BO5' ? 3 : 2,
      hint: `Format ${fmt} : suivi des cartes remportées sur la rencontre.`
    };
  }

  return {
    unit: base.scoreUnit || 'Points',
    dwtLabel: 'Score Dark Wolf Team',
    oppLabel: 'Score Adversaire',
    soloLabel: 'Score DWT',
    maxHint: null,
    hint: 'Score adapté à la discipline jouée.'
  };
};

export const hasMatchScore = (match = {}) => {
  if (!match) return false;
  if (match.scoreEnabled === false) return false;
  if (match.scoreEnabled === true) return typeof match.scoreDWT === 'number';
  const cfg = getGameScoringConfig(match.game);
  return Boolean(cfg.hasScore && typeof match.scoreDWT === 'number');
};

export const formatMatchScore = (match = {}) => {
  if (!hasMatchScore(match)) return '';
  if (hasMatchOpponent(match) && typeof match.scoreOpponent === 'number') {
    return `${match.scoreDWT} : ${match.scoreOpponent}`;
  }
  const spec = getScoreFormConfig(match.game, match.format, false);
  return `${match.scoreDWT} ${spec.unit}${match.placement ? ` (${match.placement})` : ''}`;
};

export default getGameStatLabels;
