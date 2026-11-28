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

export default getGameStatLabels;
