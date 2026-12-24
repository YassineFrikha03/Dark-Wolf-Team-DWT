const Mission = require('../models/Mission');
const User = require('../models/User');
const Match = require('../models/Match');
const Prediction = require('../models/Prediction');
const Order = require('../models/Order');
const Message = require('../models/Message');
const { getISOWeekKey } = require('../utils/wolfRank');
const { getUnifiedNicknameStatus } = require('../utils/nicknamePolicy');

// Missions par défaut
const DEFAULT_MISSIONS = [
  {
    code: 'vote_mvp',
    title: 'Vote MVP du Match',
    description: 'Votez pour le joueur le plus décisif (MVP) de la dernière rencontre DWT.',
    points: 30,
    xp: 30,
    icon: 'Award',
    actionType: 'vote_mvp',
    actionUrl: '#matches-live',
    order: 1
  },
  {
    code: 'predict_match',
    title: 'Pronostic de Match',
    description: 'Pronostiquez le score et le vainqueur du prochain match officiel de la meute.',
    points: 40,
    xp: 40,
    icon: 'Target',
    actionType: 'predict_match',
    actionUrl: '#predictions',
    order: 2
  },
  {
    code: 'watch_video',
    title: 'Visionner la Vidéo DWT',
    description: 'Regardez les derniers temps forts ou la vidéo officielle de la chaîne DWT.',
    points: 25,
    xp: 25,
    icon: 'Tv',
    actionType: 'watch_video',
    actionUrl: '#media-videos',
    order: 3
  },
  {
    code: 'community_challenge',
    title: 'Défi Communautaire',
    description: 'Uniformisez votre Pseudo (Espace + Discord + Jeux) et participez à un défi ou quiz de la Meute.',
    points: 35,
    xp: 35,
    icon: 'Users',
    actionType: 'community_challenge',
    actionUrl: '#activities',
    order: 4
  },
  {
    code: 'visit_shop',
    title: 'Explorer le Dark Lab',
    description: 'Visitez la collection officielle et explorez le Studio 3D Dark Lab.',
    points: 15,
    xp: 15,
    icon: 'ShoppingBag',
    actionType: 'visit_shop',
    actionUrl: '#custom-gear',
    order: 5
  }
];

// Questions du Quiz Tactique Officiel DWT (évalué côté serveur)
const DWT_QUIZ_QUESTIONS = [
  {
    id: 'q1',
    question: "Quelle est la règle officielle concernant votre pseudonyme Dark Wolf Team ?",
    options: [
      'Avoir un pseudo différent sur chaque jeu pour rester discret',
      'Utiliser exactement le même pseudo sur DWT, Discord et dans tous vos jeux',
      'Changer de pseudo avant chaque match officiel',
      'Mettre uniquement un numéro sans texte'
    ],
    correctIndex: 1
  },
  {
    id: 'q2',
    question: "Qui est autorisé à voter pour le MVP d'une rencontre officielle ?",
    options: [
      'Uniquement les membres qui regardent le match en direct et les joueurs participants (sans auto-vote)',
      "N'importe qui sans connexion ni visionnage",
      'Uniquement le capitaine qui vote pour lui-même',
      'Les spectateurs 3 mois après la fin du match'
    ],
    correctIndex: 0
  },
  {
    id: 'q3',
    question: 'Combien de minutes avant un scrim ou match officiel devez-vous rejoindre le vocal Discord ?',
    options: [
      'Au coup d envoi exact',
      '3 minutes après le début',
      'Au moins 10 minutes avant',
      'Uniquement à la mi-temps'
    ],
    correctIndex: 2
  },
  {
    id: 'q4',
    question: 'Que permet le rang Alpha au sein de la Meute Dark Wolf Team ?',
    options: [
      'Supprimer les statistiques des autres joueurs',
      'Débloquer le cadre exclusif Aura Alpha Ardent et les récompenses maximales (1800+ XP)',
      'Éviter la règle du pseudo unique',
      'Fermer la boutique Dark Lab'
    ],
    correctIndex: 1
  },
  {
    id: 'q5',
    question: 'Dans le Studio Dark Lab 3D, que peuvent faire les joueurs et fans ?',
    options: [
      'Personnaliser maillots et tenues DWT en 3D temps réel',
      'Modifier les scores des tournois officiels',
      'Voter deux fois pour soi-même',
      'Désactiver les quêtes hebdomadaires'
    ],
    correctIndex: 0
  }
];

// Début de la semaine ISO courante (Lundi 00:00 UTC)
const getCurrentISOWeekStartDate = (now = new Date()) => {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() - (dayNum - 1));
  d.setUTCHours(0, 0, 0, 0);
  return d;
};

const getTodayDateKey = (now = new Date()) => now.toISOString().slice(0, 10);

const getYesterdayDateKey = (now = new Date()) => {
  const d = new Date(now.getTime() - 86400000);
  return d.toISOString().slice(0, 10);
};

// Assurer la présence des missions par défaut
const ensureDefaultMissions = async () => {
  if (process.env.AUTO_SEED_DEFAULTS !== 'true') return;
  const count = await Mission.countDocuments();
  if (count === 0) {
    await Mission.insertMany(DEFAULT_MISSIONS);
  }
};

/**
 * Évalue objectivement côté serveur si chaque quête hebdomadaire est réellement accomplie.
 * Empêche toute validation à blanc en base de données.
 */
const evaluateUserMissionProofs = async (user, currentWeekKey) => {
  if (!user) {
    return {};
  }

  const weekStart = getCurrentISOWeekStartDate();
  const weekProofs = (user.weeklyActivityProofs || []).filter((p) => p.weekKey === currentWeekKey);
  const hasProof = (types) => weekProofs.some((p) => types.includes(p.actionType));

  const escapedGamertag = String(user.gamertag || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const nicknameStatus = getUnifiedNicknameStatus(user);

  const [hasMvpVoteInMatch, hasPrediction, hasOrderThisWeek, hasMessageThisWeek, hasConfirmedMatch] = await Promise.all([
    Match.exists({
      'mvpVoting.votes': {
        $elemMatch: {
          voterId: String(user._id),
          votedAt: { $gte: weekStart }
        }
      }
    }),
    Prediction.exists({
      user: user._id,
      updatedAt: { $gte: weekStart }
    }),
    Order.exists({
      user: user._id,
      createdAt: { $gte: weekStart }
    }),
    Message.exists({
      sender: user._id,
      createdAt: { $gte: weekStart }
    }),
    escapedGamertag
      ? Match.exists({
          confirmedPlayers: { $regex: new RegExp(`^${escapedGamertag}$`, 'i') },
          matchDate: { $gte: weekStart }
        })
      : Promise.resolve(null)
  ]);

  const mvpVerified = Boolean(hasMvpVoteInMatch) || hasProof(['vote_mvp']);
  const predictVerified = Boolean(hasPrediction) || hasProof(['predict_match']);
  const videoVerified = hasProof(['watch_video']);
  const shopVerified = hasProof(['visit_shop']) || Boolean(hasOrderThisWeek);

  const hasCommunityActivity =
    hasProof(['community_challenge', 'quiz', 'reaction', 'scrim_rsvp']) ||
    Boolean(hasMessageThisWeek) ||
    Boolean(hasConfirmedMatch);

  const communityVerified = Boolean(nicknameStatus.discordMatched && hasCommunityActivity);

  let communityHint = '';
  if (!nicknameStatus.discordMatched) {
    communityHint = `Renseignez d'abord votre Discord identique à votre Gamertag (${user.gamertag}) dans "Modifier Mon Profil".`;
  } else if (!hasCommunityActivity) {
    communityHint = "Réalisez un Quiz Tactique, un Test de Réflexes (Activités & Défis), une confirmation Match/Scrim ou envoyez un message d'équipe.";
  }

  return {
    vote_mvp: {
      eligible: mvpVerified,
      requirementHint: mvpVerified
        ? 'Vote MVP vérifié cette semaine. Vous pouvez réclamer votre récompense.'
        : 'Regardez un match en direct (ou disputez un match) et votez pour le MVP avant de valider.'
    },
    predict_match: {
      eligible: predictVerified,
      requirementHint: predictVerified
        ? 'Pronostic vérifié cette semaine. Vous pouvez réclamer votre récompense.'
        : 'Enregistrez au moins un pronostic sur un prochain match dans l onglet Pronostics.'
    },
    watch_video: {
      eligible: videoVerified,
      requirementHint: videoVerified
        ? 'Visionnage vidéo DWT vérifié (>= 8s). Vous pouvez réclamer votre récompense.'
        : 'Lancez et regardez une vidéo officielle, un highlight ou un replay pendant au moins 8 secondes.'
    },
    community_challenge: {
      eligible: communityVerified,
      requirementHint: communityVerified
        ? 'Identité unifiée et activité communautaire vérifiées. Vous pouvez réclamer votre récompense.'
        : communityHint
    },
    visit_shop: {
      eligible: shopVerified,
      requirementHint: shopVerified
        ? 'Exploration Dark Lab / Boutique vérifiée. Vous pouvez réclamer votre récompense.'
        : 'Ouvrez la Boutique officielle ou le Studio 3D Dark Lab pour explorer la collection.'
    }
  };
};

// @desc    Obtenir les missions hebdomadaires actives et la progression vérifiée
// @route   GET /api/missions/weekly
// @access  Public (authentification facultative via req.user)
const getWeeklyMissions = async (req, res, next) => {
  try {
    await ensureDefaultMissions();

    const missions = await Mission.find({ isActive: true }).sort({ order: 1 });
    const currentWeekKey = getISOWeekKey();

    let completedCodes = [];
    let bonusClaimed = false;
    let eligibilityMap = {};

    if (req.user) {
      const user = await User.findById(req.user._id);
      if (user) {
        completedCodes = (user.weeklyMissionsCompleted || [])
          .filter((m) => m.weekKey === currentWeekKey)
          .map((m) => m.code);
        bonusClaimed = user.lastWeeklyBonusClaimed === currentWeekKey;
        eligibilityMap = await evaluateUserMissionProofs(user, currentWeekKey);
      }
    }

    const missionsWithStatus = missions.map((m) => {
      const isCompleted = completedCodes.includes(m.code);
      const elig = eligibilityMap[m.actionType] || eligibilityMap[m.code] || {
        eligible: false,
        requirementHint: m.description
      };
      return {
        _id: m._id,
        code: m.code,
        title: m.title,
        description: m.description,
        points: m.points,
        xp: m.xp,
        icon: m.icon,
        actionType: m.actionType,
        actionUrl: m.actionUrl,
        isCompleted,
        isEligibleToClaim: isCompleted ? true : Boolean(elig.eligible),
        requirementHint: elig.requirementHint
      };
    });

    const totalMissions = missions.length;
    const completedCount = completedCodes.length;
    const progressPercent = totalMissions > 0 ? Math.round((completedCount / totalMissions) * 100) : 0;
    const allCompleted = completedCount >= totalMissions && totalMissions > 0;
    const canClaimBonus = allCompleted && !bonusClaimed;

    res.status(200).json({
      success: true,
      weekKey: currentWeekKey,
      totalMissions,
      completedCount,
      progressPercent,
      allCompleted,
      canClaimBonus,
      bonusClaimed,
      weeklyBonusPoints: 100,
      weeklyBonusXP: 100,
      missions: missionsWithStatus
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Enregistrer une preuve réelle d'activité (visionnage vidéo, visite Dark Lab, RSVP)
// @route   POST /api/missions/track-activity
// @access  Privé
const trackMissionActivity = async (req, res, next) => {
  try {
    const { actionType, durationSec = 0, detail = '' } = req.body;
    const allowedActions = ['watch_video', 'visit_shop', 'scrim_rsvp', 'community_challenge'];

    if (!actionType || !allowedActions.includes(actionType)) {
      return res.status(400).json({
        success: false,
        message: 'Type d activité invalide pour le suivi de quête.'
      });
    }

    if (actionType === 'watch_video' && Number(durationSec) < 8) {
      return res.status(400).json({
        success: false,
        message: 'Visionnage trop court : regardez la vidéo au moins 8 secondes pour valider l activité.'
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Utilisateur introuvable' });
    }

    const currentWeekKey = getISOWeekKey();
    const alreadyRecorded = (user.weeklyActivityProofs || []).some(
      (p) => p.weekKey === currentWeekKey && p.actionType === actionType
    );

    if (!alreadyRecorded) {
      user.weeklyActivityProofs.push({
        weekKey: currentWeekKey,
        actionType,
        detail: String(detail || '').slice(0, 140),
        recordedAt: new Date()
      });
      // Conserver uniquement les preuves récentes (max 40)
      if (user.weeklyActivityProofs.length > 40) {
        user.weeklyActivityProofs = user.weeklyActivityProofs.slice(-40);
      }
      await user.save();
    }

    res.status(200).json({
      success: true,
      actionType,
      weekKey: currentWeekKey,
      message: 'Activité enregistrée et vérifiée.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Valider une mission hebdomadaire UNIQUEMENT si l'action réelle est prouvée côté serveur
// @route   POST /api/missions/:code/complete
// @access  Privé
const completeMission = async (req, res, next) => {
  try {
    const { code } = req.params;
    const currentWeekKey = getISOWeekKey();

    const mission = await Mission.findOne({ code, isActive: true });
    if (!mission) {
      return res.status(404).json({
        success: false,
        message: 'Mission introuvable ou inactive'
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Utilisateur introuvable'
      });
    }

    const alreadyDone = (user.weeklyMissionsCompleted || []).some(
      (m) => m.code === code && m.weekKey === currentWeekKey
    );

    if (alreadyDone) {
      return res.status(400).json({
        success: false,
        message: 'Mission déjà validée pour cette semaine ! Reviens la semaine prochaine'
      });
    }

    // Vérification stricte de la preuve serveur avant d'attribuer la récompense
    const eligibilityMap = await evaluateUserMissionProofs(user, currentWeekKey);
    const check = eligibilityMap[mission.actionType] || eligibilityMap[mission.code];

    if (!check || !check.eligible) {
      return res.status(400).json({
        success: false,
        requiresAction: true,
        actionType: mission.actionType,
        message: check?.requirementHint || 'Vous devez accomplir l action demandée avant de pouvoir valider cette quête.'
      });
    }

    user.weeklyMissionsCompleted.push({
      code,
      weekKey: currentWeekKey,
      completedAt: new Date()
    });

    const rewardResult = await user.addWolfReward(mission.points, mission.xp);

    res.status(200).json({
      success: true,
      message: `Quête "${mission.title}" vérifiée et validée ! +${mission.points} Points & +${mission.xp} XP`,
      mission: {
        code: mission.code,
        title: mission.title,
        points: mission.points,
        xp: mission.xp
      },
      reward: {
        pointsEarned: mission.points,
        xpEarned: mission.xp,
        ...rewardResult
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Réclamer le bonus de meute hebdomadaire (+100 XP/pts) quand toutes les quêtes sont finies
// @route   POST /api/missions/claim-bonus
// @access  Privé
const claimWeeklyBonus = async (req, res, next) => {
  try {
    const currentWeekKey = getISOWeekKey();
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Utilisateur introuvable'
      });
    }

    if (user.lastWeeklyBonusClaimed === currentWeekKey) {
      return res.status(400).json({
        success: false,
        message: 'Vous avez déjà récupéré le bonus hebdomadaire de la meute !'
      });
    }

    const activeMissions = await Mission.find({ isActive: true });
    const userWeekCompletedCodes = (user.weeklyMissionsCompleted || [])
      .filter((m) => m.weekKey === currentWeekKey)
      .map((m) => m.code);

    const allDone = activeMissions.every((m) => userWeekCompletedCodes.includes(m.code));

    if (!allDone) {
      return res.status(400).json({
        success: false,
        message: 'Vous devez compléter toutes les missions de la semaine pour réclamer ce bonus.'
      });
    }

    user.lastWeeklyBonusClaimed = currentWeekKey;

    if (!user.wolfBadges.some((b) => b.id === 'pack_master')) {
      user.wolfBadges.push({
        id: 'pack_master',
        title: 'Maître de Meute Hebdo',
        description: 'A complété toutes les missions de la semaine Dark Wolf.',
        icon: 'Crown',
        unlockedAt: new Date()
      });
    }

    const rewardResult = await user.addWolfReward(100, 100);

    res.status(200).json({
      success: true,
      message: 'Félicitations ! Bonus Alpha débloqué : +100 Points & +100 XP ajoutés à votre profil',
      reward: {
        pointsEarned: 100,
        xpEarned: 100,
        ...rewardResult
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Check-in quotidien du membre / joueur (1 par jour avec bonus de série)
// @route   POST /api/missions/daily-checkin
// @access  Privé
const dailyCheckIn = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Utilisateur introuvable' });
    }

    const now = new Date();
    const today = getTodayDateKey(now);
    const yesterday = getYesterdayDateKey(now);

    if (user.dailyCheckIn?.lastCheckInDate === today) {
      return res.status(400).json({
        success: false,
        message: 'Check-in quotidien déjà effectué aujourd hui. Revenez demain pour poursuivre votre série !'
      });
    }

    const prevStreak = user.dailyCheckIn?.streak || 0;
    const newStreak = user.dailyCheckIn?.lastCheckInDate === yesterday ? prevStreak + 1 : 1;
    const newTotal = (user.dailyCheckIn?.totalCheckIns || 0) + 1;

    user.dailyCheckIn = {
      lastCheckInDate: today,
      streak: newStreak,
      totalCheckIns: newTotal
    };

    const isMilestone = newStreak % 7 === 0;
    const pts = isMilestone ? 50 : 15;
    const xp = isMilestone ? 60 : 20;

    if (newStreak >= 7 && !user.wolfBadges.some((b) => b.id === 'streak_7')) {
      user.wolfBadges.push({
        id: 'streak_7',
        title: 'Fidélité de la Meute (7 Jours)',
        description: 'A enchaîné 7 jours consécutifs de présence DWT.',
        icon: 'Flame',
        unlockedAt: new Date()
      });
    }

    const rewardResult = await user.addWolfReward(pts, xp);

    res.status(200).json({
      success: true,
      message: isMilestone
        ? `Check-in Jour ${newStreak} (Palier 7 jours !) : +${pts} Points & +${xp} XP`
        : `Check-in quotidien validé (Série : ${newStreak} j) : +${pts} Points & +${xp} XP`,
      dailyCheckIn: user.dailyCheckIn,
      reward: { pointsEarned: pts, xpEarned: xp, ...rewardResult }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Obtenir les activités interactives (Quiz sans réponses, Check-in, Scores, Pseudo Unifié)
// @route   GET /api/missions/activities
// @access  Privé
const getMemberActivities = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Utilisateur introuvable' });
    }

    const currentWeekKey = getISOWeekKey();
    const today = getTodayDateKey();
    const nicknameStatus = getUnifiedNicknameStatus(user);

    const quizQuestionsPublic = DWT_QUIZ_QUESTIONS.map((q) => ({
      id: q.id,
      question: q.question,
      options: q.options
    }));

    res.status(200).json({
      success: true,
      weekKey: currentWeekKey,
      today,
      checkedInToday: user.dailyCheckIn?.lastCheckInDate === today,
      dailyCheckIn: user.dailyCheckIn || { lastCheckInDate: '', streak: 0, totalCheckIns: 0 },
      activityScores: user.activityScores || {
        bestReactionMs: 0,
        quizBestScore: 0,
        totalQuizzes: 0,
        totalReactionRuns: 0,
        lastQuizWeekKey: '',
        lastReactionWeekKey: ''
      },
      quizRewardClaimedThisWeek: user.activityScores?.lastQuizWeekKey === currentWeekKey,
      reactionRewardClaimedThisWeek: user.activityScores?.lastReactionWeekKey === currentWeekKey,
      nicknameStatus,
      quizQuestions: quizQuestionsPublic
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Soumettre une activité interactive vérifiée (Quiz Tactique ou Test de Réflexes)
// @route   POST /api/missions/activity-challenge
// @access  Privé
const submitActivityChallenge = async (req, res, next) => {
  try {
    const { type } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Utilisateur introuvable' });
    }

    const currentWeekKey = getISOWeekKey();
    if (!user.activityScores) {
      user.activityScores = {};
    }

    if (type === 'reaction') {
      const ms = Math.round(Number(req.body.reactionMs));
      if (!Number.isFinite(ms) || ms < 90 || ms > 3000) {
        return res.status(400).json({
          success: false,
          message: 'Temps de réaction invalide (doit être compris entre 90 ms et 3000 ms).'
        });
      }

      user.activityScores.totalReactionRuns = (user.activityScores.totalReactionRuns || 0) + 1;
      const prevBest = user.activityScores.bestReactionMs || 0;
      const isNewRecord = prevBest === 0 || ms < prevBest;
      if (isNewRecord) {
        user.activityScores.bestReactionMs = ms;
      }

      // Enregistrer la preuve hebdomadaire d'activité communautaire
      if (!user.weeklyActivityProofs.some((p) => p.weekKey === currentWeekKey && p.actionType === 'reaction')) {
        user.weeklyActivityProofs.push({
          weekKey: currentWeekKey,
          actionType: 'reaction',
          detail: `${ms}ms`,
          recordedAt: new Date()
        });
      }

      let rewardResult = null;
      let pointsEarned = 0;
      let xpEarned = 0;
      const canReward = ms <= 500 && user.activityScores.lastReactionWeekKey !== currentWeekKey;

      if (canReward) {
        user.activityScores.lastReactionWeekKey = currentWeekKey;
        pointsEarned = 25;
        xpEarned = 30;
        user.markModified('activityScores');
        rewardResult = await user.addWolfReward(pointsEarned, xpEarned);
      } else {
        user.markModified('activityScores');
        await user.save();
      }

      return res.status(200).json({
        success: true,
        reactionMs: ms,
        isNewRecord,
        rewardGranted: canReward,
        pointsEarned,
        xpEarned,
        message: canReward
          ? `Score réflexe : ${ms} ms ! Récompense hebdo débloquée : +${pointsEarned} Points & +${xpEarned} XP`
          : ms > 500
            ? `Temps enregistré (${ms} ms). Descendez sous 500 ms pour débloquer le bonus hebdomadaire.`
            : `Temps enregistré (${ms} ms${isNewRecord ? ' - Nouveau record personnel !' : ''}). Bonus hebdomadaire déjà réclamé cette semaine.`,
        activityScores: user.activityScores,
        reward: rewardResult
      });
    }

    if (type === 'quiz') {
      const answers = Array.isArray(req.body.answers) ? req.body.answers : [];
      if (answers.length !== DWT_QUIZ_QUESTIONS.length) {
        return res.status(400).json({
          success: false,
          message: `Veuillez répondre aux ${DWT_QUIZ_QUESTIONS.length} questions du Quiz Tactique.`
        });
      }

      let score = 0;
      DWT_QUIZ_QUESTIONS.forEach((q, idx) => {
        if (Number(answers[idx]) === q.correctIndex) {
          score += 1;
        }
      });

      const passed = score >= 4;
      user.activityScores.totalQuizzes = (user.activityScores.totalQuizzes || 0) + 1;
      if (score > (user.activityScores.quizBestScore || 0)) {
        user.activityScores.quizBestScore = score;
      }

      if (passed) {
        if (!user.weeklyActivityProofs.some((p) => p.weekKey === currentWeekKey && p.actionType === 'quiz')) {
          user.weeklyActivityProofs.push({
            weekKey: currentWeekKey,
            actionType: 'quiz',
            detail: `${score}/${DWT_QUIZ_QUESTIONS.length}`,
            recordedAt: new Date()
          });
        }
        if (score === DWT_QUIZ_QUESTIONS.length && !user.wolfBadges.some((b) => b.id === 'wolf_strategist')) {
          user.wolfBadges.push({
            id: 'wolf_strategist',
            title: 'Stratège de la Meute (5/5)',
            description: 'Score parfait obtenu au Quiz Tactique officiel Dark Wolf Team.',
            icon: 'Brain',
            unlockedAt: new Date()
          });
        }
      }

      let rewardResult = null;
      let pointsEarned = 0;
      let xpEarned = 0;
      const canReward = passed && user.activityScores.lastQuizWeekKey !== currentWeekKey;

      if (canReward) {
        user.activityScores.lastQuizWeekKey = currentWeekKey;
        pointsEarned = 35;
        xpEarned = 40;
        user.markModified('activityScores');
        rewardResult = await user.addWolfReward(pointsEarned, xpEarned);
      } else {
        user.markModified('activityScores');
        await user.save();
      }

      return res.status(200).json({
        success: true,
        score,
        totalQuestions: DWT_QUIZ_QUESTIONS.length,
        passed,
        rewardGranted: canReward,
        pointsEarned,
        xpEarned,
        message: !passed
          ? `Score : ${score}/${DWT_QUIZ_QUESTIONS.length}. Obtenez au moins 4/5 pour valider le Quiz Tactique !`
          : canReward
            ? `Bravo (${score}/${DWT_QUIZ_QUESTIONS.length}) ! Quiz Tactique réussi : +${pointsEarned} Points & +${xpEarned} XP`
            : `Score : ${score}/${DWT_QUIZ_QUESTIONS.length}. Bonus hebdomadaire déjà débloqué cette semaine.`,
        activityScores: user.activityScores,
        reward: rewardResult
      });
    }

    return res.status(400).json({
      success: false,
      message: 'Type de défi inconnu (reaction ou quiz attendu).'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getWeeklyMissions,
  trackMissionActivity,
  completeMission,
  claimWeeklyBonus,
  dailyCheckIn,
  getMemberActivities,
  submitActivityChallenge
};
