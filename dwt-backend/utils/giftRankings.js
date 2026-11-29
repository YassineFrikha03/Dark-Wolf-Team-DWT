const User = require('../models/User');

const FRENCH_MONTHS = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre'
];

const getCurrentMonthKey = (date = new Date()) => {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
};

const formatMonthLabel = (monthKey = '') => {
  const parts = String(monthKey || '').split('-');
  if (parts.length !== 2) return monthKey || 'Mois en cours';
  const y = Number(parts[0]);
  const mIdx = Number(parts[1]) - 1;
  if (!Number.isFinite(y) || mIdx < 0 || mIdx > 11) return monthKey;
  return `${FRENCH_MONTHS[mIdx]} ${y}`;
};

const getMonthDateBounds = (monthKey = '') => {
  const parts = String(monthKey || getCurrentMonthKey()).split('-');
  const y = Number(parts[0]) || new Date().getUTCFullYear();
  const m = (Number(parts[1]) || (new Date().getUTCMonth() + 1)) - 1;
  const start = new Date(Date.UTC(y, m, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(y, m + 1, 1, 0, 0, 0, 0));
  return { start, end };
};

/**
 * Calcule objectivement :
 * 1) Le 1er du Classement du Mois (Top Points / Score mensuel & Classement Meute)
 * 2) Le 1er du Classement de Détermination des Quêtes (le plus grand nombre de quêtes accomplies + rapidité/XP)
 */
const computeMonthlyGiftRankings = async (monthKey = getCurrentMonthKey()) => {
  const { start, end } = getMonthDateBounds(monthKey);

  const allActiveUsers = await User.find({ isActive: true })
    .select('gamertag email role avatar wolfRank wolfPoints wolfXP predictionStats weeklyMissionsCompleted weeklyActivityProofs dailyCheckIn')
    .lean();

  // Prioriser joueurs & membres pour les cadeaux (repli sur tous si seuls des admins existent)
  const nonAdmins = allActiveUsers.filter((u) => u.role !== 'admin');
  const pool = nonAdmins.length > 0 ? nonAdmins : allActiveUsers;

  const enriched = pool.map((u) => {
    const missions = Array.isArray(u.weeklyMissionsCompleted) ? u.weeklyMissionsCompleted : [];
    const proofs = Array.isArray(u.weeklyActivityProofs) ? u.weeklyActivityProofs : [];

    const monthMissions = missions.filter((m) => {
      if (!m?.completedAt) return false;
      const d = new Date(m.completedAt);
      return d >= start && d < end;
    });

    const monthProofs = proofs.filter((p) => {
      if (!p?.recordedAt) return false;
      const d = new Date(p.recordedAt);
      return d >= start && d < end;
    });

    const lastQuestDateMs = monthMissions.length > 0
      ? Math.max(...monthMissions.map((m) => new Date(m.completedAt).getTime()))
      : (missions.length > 0 ? Math.max(...missions.map((m) => new Date(m.completedAt || 0).getTime())) : Number.MAX_SAFE_INTEGER);

    const pointsWon = u.predictionStats?.pointsWon || 0;
    const wolfPoints = u.wolfPoints || 0;
    const wolfXP = u.wolfXP || 0;

    return {
      userId: u._id,
      gamertag: u.gamertag,
      email: u.email || '',
      avatar: u.avatar || '',
      wolfRank: u.wolfRank || 'Cub',
      wolfPoints,
      wolfXP,
      pointsWon,
      questsMonthCount: monthMissions.length,
      questsTotalCount: missions.length,
      proofsMonthCount: monthProofs.length,
      checkInStreak: u.dailyCheckIn?.streak || 0,
      lastQuestDateMs
    };
  });

  // Classement du Mois : points de classement / wolfPoints / activité du mois / wolfXP
  const monthlyLeaderboard = [...enriched].sort((a, b) => {
    if (b.pointsWon !== a.pointsWon) return b.pointsWon - a.pointsWon;
    if (b.wolfPoints !== a.wolfPoints) return b.wolfPoints - a.wolfPoints;
    if (b.wolfXP !== a.wolfXP) return b.wolfXP - a.wolfXP;
    return b.questsMonthCount - a.questsMonthCount;
  });

  // Classement de Détermination des Quêtes : quêtes du mois -> total quêtes -> preuves -> rapidité -> XP
  const questsLeaderboard = [...enriched].sort((a, b) => {
    if (b.questsMonthCount !== a.questsMonthCount) return b.questsMonthCount - a.questsMonthCount;
    if (b.questsTotalCount !== a.questsTotalCount) return b.questsTotalCount - a.questsTotalCount;
    if (b.proofsMonthCount !== a.proofsMonthCount) return b.proofsMonthCount - a.proofsMonthCount;
    if (a.lastQuestDateMs !== b.lastQuestDateMs) return a.lastQuestDateMs - b.lastQuestDateMs;
    if (b.wolfXP !== a.wolfXP) return b.wolfXP - a.wolfXP;
    return b.wolfPoints - a.wolfPoints;
  });

  const toWinnerSnapshot = (entry, kind) => {
    if (!entry) return null;
    return {
      userId: entry.userId,
      gamertag: entry.gamertag,
      avatar: entry.avatar,
      wolfRank: entry.wolfRank,
      wolfPoints: entry.wolfPoints,
      wolfXP: entry.wolfXP,
      questsCount: entry.questsMonthCount > 0 ? entry.questsMonthCount : entry.questsTotalCount,
      metricLabel:
        kind === 'monthly'
          ? `${entry.wolfPoints} Points Meute (${entry.pointsWon} pts prono)`
          : `${entry.questsMonthCount} quête(s) ce mois (${entry.questsTotalCount} au total • ${entry.wolfXP} XP)`,
      claimed: false
    };
  };

  return {
    monthKey,
    monthLabel: formatMonthLabel(monthKey),
    monthlyFirst: toWinnerSnapshot(monthlyLeaderboard[0], 'monthly'),
    questsFirst: toWinnerSnapshot(questsLeaderboard[0], 'quests'),
    monthlyTop5: monthlyLeaderboard.slice(0, 5),
    questsTop5: questsLeaderboard.slice(0, 5)
  };
};

module.exports = {
  getCurrentMonthKey,
  formatMonthLabel,
  getMonthDateBounds,
  computeMonthlyGiftRankings
};
