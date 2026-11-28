/**
 * Retourne les libellés de statistiques adaptés au jeu du match (FPS, Battle Royale, MOBA, Football, Rocket League).
 */
export const getGameStatLabels = (gameName = '') => {
  const g = (gameName || '').toLowerCase();

  if (g.includes('foot') || g.includes('fifa') || g.includes('ea fc') || g.includes('ea sports') || g.includes('pes') || /\bfc\b/i.test(g)) {
    return {
      presetType: 'football',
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
      roleLabel: 'Striker / Classe',
      kdaLabel: 'Élims / Morts / Ass.',
      ratioLabel: 'Ratio K/D',
      col4Label: 'Score Combat',
      col5Label: 'Dégâts (ADR)',
      col6Label: 'Headshot %',
      ratingLabel: 'Note Combat',
      useRatioFromFirstBloods: false
    };
  }

  if (g.includes('lol') || g.includes('league') || g.includes('dota')) {
    return {
      presetType: 'moba',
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
      roleLabel: 'Rôle Terrain',
      kdaLabel: 'Buts / Arrêts / Ass.',
      ratioLabel: 'Tirs Cadrés',
      col4Label: 'Score Match',
      col5Label: 'Boost / Vitesse',
      col6Label: 'Préc. Tirs %',
      ratingLabel: 'Note RL',
      useRatioFromFirstBloods: true
    };
  }

  return {
    presetType: 'fps',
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
