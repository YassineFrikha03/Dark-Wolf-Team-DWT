const PlayerPerformance = require('../models/PlayerPerformance');
const Match = require('../models/Match');
const Player = require('../models/Player');
const {
  getPresetForGame,
  resolveMatchPlayers,
  buildPlayerStatsForMatch,
  getEffectiveOpponentLabel,
  isScoreActiveForMatch
} = require('../utils/gameScoringRules');
const { generateAndSyncPlayerPerformancesForMatch } = require('../utils/playerPerformanceEngine');

const escapeRegex = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Resout tous les pseudos (gamertags) associes au joueur connecte
 */
const resolveAuthenticatedPlayerTags = async (user) => {
  const tagsLower = new Set();
  if (user?.gamertag) tagsLower.add(user.gamertag.trim().toLowerCase());
  if (user?.name) tagsLower.add(user.name.trim().toLowerCase());

  if (tagsLower.size > 0) {
    const regexes = Array.from(tagsLower).map((t) => new RegExp(`^${escapeRegex(t)}$`, 'i'));
    const rosterDocs = await Player.find({
      $or: [{ gamertag: { $in: regexes } }, { 'socialLinks.discord': user?.discordTag || '__none__' }]
    })
      .select('gamertag')
      .lean();
    rosterDocs.forEach((p) => {
      if (p.gamertag) tagsLower.add(p.gamertag.trim().toLowerCase());
    });
  }

  return Array.from(tagsLower);
};

/**
 * Verifie si un match termine implique l'utilisateur connecte et garantit que
 * son highlight prive + rapport individuel ont bien ete generes (rattrapage auto des anciens matchs).
 */
const ensureBackfilledPerformancesForUser = async (user, tagsLower = []) => {
  if (!user || tagsLower.length === 0) return;

  const finishedMatches = await Match.find({ status: 'finished' }).sort({ matchDate: -1 }).limit(30);
  for (const m of finishedMatches) {
    const inConfirmed = (m.confirmedPlayers || []).some((g) =>
      tagsLower.includes(String(g || '').trim().toLowerCase())
    );
    const inStats = (m.analysis?.playerStats || []).some(
      (ps) => ps.team === 'DWT' && tagsLower.includes(String(ps.gamertag || '').trim().toLowerCase())
    );
    const inAcceptedInvites = (m.invitedPlayers || []).some(
      (inv) =>
        inv.status === 'accepted' &&
        ((inv.userId && String(inv.userId) === String(user._id)) ||
          tagsLower.includes(String(inv.gamertag || '').trim().toLowerCase()))
    );

    if (!inConfirmed && !inStats && !inAcceptedInvites) continue;

    const alreadyExists = await PlayerPerformance.findOne({
      match: m._id,
      $or: [{ playerUser: user._id }, { gamertagLower: { $in: tagsLower } }]
    }).select('_id playerUser');

    if (alreadyExists) {
      if (!alreadyExists.playerUser) {
        alreadyExists.playerUser = user._id;
        await alreadyExists.save().catch(() => {});
      }
      continue;
    }

    // Si le match termine n'avait pas encore de playerStats, initialiser playerStats proprement avant generation
    if (!Array.isArray(m.analysis?.playerStats) || m.analysis.playerStats.length === 0) {
      const preset = getPresetForGame(m.game);
      const hasOpp = m.hasOpponent !== false && Boolean(String(m.opponent || '').trim());
      const hasScoreActive = isScoreActiveForMatch(m, preset);
      const opponentName = getEffectiveOpponentLabel(m);
      const opponentTag = opponentName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase() || 'OPP';
      const { rosterNames, roleMap } = await resolveMatchPlayers(m, Player, preset);
      if (!m.confirmedPlayers || m.confirmedPlayers.length === 0) {
        m.confirmedPlayers = [...rosterNames];
      }
      const realScoreDWT = hasScoreActive && typeof m.scoreDWT === 'number' ? m.scoreDWT : 0;
      const realScoreOpp = hasScoreActive && hasOpp && typeof m.scoreOpponent === 'number' ? m.scoreOpponent : 0;
      const built = buildPlayerStatsForMatch({
        dwtRosterNames: rosterNames,
        roleMap,
        opponentName,
        opponentTag,
        preset,
        realScoreDWT,
        realScoreOpp,
        hasOpponent: hasOpp
      });
      m.analysis = {
        ...(m.analysis ? m.analysis.toObject?.() || m.analysis : {}),
        analyzedAt: m.analysis?.analyzedAt || new Date(),
        playerStats: built.playerStats
      };
      m.markModified('analysis');
      await m.save();
    }

    await generateAndSyncPlayerPerformancesForMatch(m).catch((err) => {
      console.error('Erreur rattrapage performance joueur :', err.message);
    });
  }
};

// @desc    Obtenir tous les highlights prives & rapports de performances du joueur connecte uniquement
// @route   GET /api/player-performances/my
// @access  Prive (Joueur / Membre)
const getMyPerformances = async (req, res, next) => {
  try {
    const tagsLower = await resolveAuthenticatedPlayerTags(req.user);

    await ensureBackfilledPerformancesForUser(req.user, tagsLower);

    const orFilters = [{ playerUser: req.user._id }];
    if (tagsLower.length > 0) {
      orFilters.push({ gamertagLower: { $in: tagsLower } });
    }

    const performances = await PlayerPerformance.find({ $or: orFilters }).sort({
      matchDate: -1,
      createdAt: -1
    });

    const totalMatches = performances.length;
    const averageRating =
      totalMatches > 0
        ? Number(
            (
              performances.reduce((acc, p) => acc + Number(p.stats?.rating || 0), 0) / totalMatches
            ).toFixed(2)
          )
        : 0;
    const averageScore =
      totalMatches > 0
        ? Math.round(
            performances.reduce((acc, p) => acc + Number(p.report?.overallScore || 0), 0) / totalMatches
          )
        : 0;
    const bestGrade =
      performances.find((p) => p.report?.grade === 'S')?.report?.grade ||
      performances.find((p) => p.report?.grade === 'A')?.report?.grade ||
      performances[0]?.report?.grade ||
      '-';

    res.status(200).json({
      success: true,
      count: totalMatches,
      summary: {
        totalMatches,
        averageRating,
        averageScore,
        bestGrade
      },
      performances
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Obtenir un highlight prive & rapport specifique (strictement reserve au joueur proprietaire ou Admin)
// @route   GET /api/player-performances/my/:id
// @access  Prive
const getMyPerformanceById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const perf =
      (await PlayerPerformance.findOne({ performanceId: id })) ||
      (await PlayerPerformance.findById(id).catch(() => null));

    if (!perf) {
      return res.status(404).json({
        success: false,
        message: 'Rapport de performance introuvable.'
      });
    }

    const isAdmin = req.user.role === 'admin' || req.user.role === 'moderator';
    if (!isAdmin) {
      const tagsLower = await resolveAuthenticatedPlayerTags(req.user);
      const isOwnerById = perf.playerUser && String(perf.playerUser) === String(req.user._id);
      const isOwnerByTag = tagsLower.includes((perf.gamertagLower || '').toLowerCase());

      if (!isOwnerById && !isOwnerByTag) {
        return res.status(403).json({
          success: false,
          message: 'Acces refuse : ce highlight individuel et ce rapport de performance sont strictement prives.'
        });
      }
    }

    res.status(200).json({
      success: true,
      performance: perf
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin : Lister les highlights prives individuels generes pour un match
// @route   GET /api/player-performances/match/:matchId
// @access  Prive (Admin / Moderateur)
const getMatchPlayerPerformancesAdmin = async (req, res, next) => {
  try {
    const list = await PlayerPerformance.find({ match: req.params.matchId }).sort({
      'stats.rating': -1
    });
    res.status(200).json({
      success: true,
      count: list.length,
      performances: list
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin : Regenerer les highlights prives individuels des joueurs d'un match
// @route   POST /api/player-performances/match/:matchId/generate
// @access  Prive (Admin / Moderateur)
const regenerateMatchPlayerPerformances = async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.matchId);
    if (!match) {
      return res.status(404).json({ success: false, message: 'Match introuvable.' });
    }

    const generated = await generateAndSyncPlayerPerformancesForMatch(match);

    res.status(200).json({
      success: true,
      message: `${generated.length} highlight(s) prive(s) et rapport(s) individuel(s) generes et publies dans chaque Espace Joueur.`,
      count: generated.length,
      performances: generated
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMyPerformances,
  getMyPerformanceById,
  getMatchPlayerPerformancesAdmin,
  regenerateMatchPlayerPerformances
};
