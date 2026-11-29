const GiftPlan = require('../models/GiftPlan');
const User = require('../models/User');
const Notification = require('../models/Notification');
const {
  getCurrentMonthKey,
  formatMonthLabel,
  computeMonthlyGiftRankings
} = require('../utils/giftRankings');
const { sendGiftWinnerEmail } = require('../config/mailer');

// @desc    Obtenir les classements en direct (1er du mois & 1er des quêtes)
// @route   GET /api/gifts/rankings
// @access  Privé
const getGiftRankings = async (req, res, next) => {
  try {
    const monthKey = String(req.query.month || getCurrentMonthKey()).trim();
    const rankings = await computeMonthlyGiftRankings(monthKey);
    res.status(200).json({
      success: true,
      ...rankings
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Lister les gifts (Admin: tous ; Joueur/Membre: uniquement les gifts publiés)
// @route   GET /api/gifts
// @access  Privé
const getGifts = async (req, res, next) => {
  try {
    const isAdmin = req.user?.role === 'admin' || req.user?.role === 'moderator';
    const query = isAdmin ? {} : { status: 'published' };
    const gifts = await GiftPlan.find(query).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: gifts.length,
      gifts
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Planifier un nouveau gift avec règles (#1 Classement du Mois / #1 Détermination des Quêtes)
// @route   POST /api/gifts
// @access  Privé (Admin / Modérateur)
const createGiftPlan = async (req, res, next) => {
  try {
    const {
      title,
      giftName,
      questsGiftName,
      description,
      ruleType,
      monthKey,
      imageUrl,
      bonusPoints,
      bonusXP,
      plannedPublishDate
    } = req.body;

    if (!title || !giftName) {
      return res.status(400).json({
        success: false,
        message: 'Le titre et le nom du cadeau sont obligatoires'
      });
    }

    const cleanMonth = String(monthKey || getCurrentMonthKey()).trim();
    const monthLabel = formatMonthLabel(cleanMonth);
    const previewRankings = await computeMonthlyGiftRankings(cleanMonth);

    const gift = await GiftPlan.create({
      title: String(title).trim(),
      giftName: String(giftName).trim(),
      questsGiftName: String(questsGiftName || '').trim(),
      description: String(description || '').trim(),
      ruleType: ruleType || 'both_firsts',
      monthKey: cleanMonth,
      monthLabel,
      imageUrl: String(imageUrl || '').trim(),
      bonusPoints: Math.max(0, Number(bonusPoints ?? 200)),
      bonusXP: Math.max(0, Number(bonusXP ?? 150)),
      plannedPublishDate: plannedPublishDate ? new Date(plannedPublishDate) : new Date(),
      status: 'scheduled',
      winners: {
        monthlyLeaderboardFirst: ruleType !== 'quests_first' ? previewRankings.monthlyFirst : null,
        questsFirst: ruleType !== 'monthly_leaderboard_first' ? previewRankings.questsFirst : null
      },
      createdBy: req.user._id
    });

    res.status(201).json({
      success: true,
      message: `Gift "${gift.title}" planifié pour ${monthLabel}. Publiez-le lorsque vous souhaitez l'annoncer aux joueurs.`,
      gift
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Modifier un gift planifié ou actualiser l'aperçu des gagnants
// @route   PUT /api/gifts/:id
// @access  Privé (Admin / Modérateur)
const updateGiftPlan = async (req, res, next) => {
  try {
    const gift = await GiftPlan.findById(req.params.id);
    if (!gift) {
      return res.status(404).json({ success: false, message: 'Plan de gift introuvable' });
    }

    const editable = ['title', 'giftName', 'questsGiftName', 'description', 'ruleType', 'monthKey', 'imageUrl', 'bonusPoints', 'bonusXP', 'plannedPublishDate'];
    editable.forEach((key) => {
      if (req.body[key] !== undefined) {
        gift[key] = req.body[key];
      }
    });
    gift.monthLabel = formatMonthLabel(gift.monthKey);

    if (gift.status === 'scheduled') {
      const rankings = await computeMonthlyGiftRankings(gift.monthKey);
      gift.winners = {
        monthlyLeaderboardFirst: gift.ruleType !== 'quests_first' ? rankings.monthlyFirst : null,
        questsFirst: gift.ruleType !== 'monthly_leaderboard_first' ? rankings.questsFirst : null
      };
    }

    await gift.save();
    res.status(200).json({
      success: true,
      message: 'Planification du gift mise à jour avec succès',
      gift
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Publier le gift et annoncer officiellement les 1ers dans TOUS les Espaces Joueurs + par email aux gagnants
// @route   POST /api/gifts/:id/publish
// @access  Privé (Admin / Modérateur)
const publishGiftPlan = async (req, res, next) => {
  try {
    const gift = await GiftPlan.findById(req.params.id);
    if (!gift) {
      return res.status(404).json({ success: false, message: 'Plan de gift introuvable' });
    }

    const rankings = await computeMonthlyGiftRankings(gift.monthKey);
    const includeMonthly = gift.ruleType === 'monthly_leaderboard_first' || gift.ruleType === 'both_firsts';
    const includeQuests = gift.ruleType === 'quests_first' || gift.ruleType === 'both_firsts';

    const monthlyWinner = includeMonthly ? rankings.monthlyFirst : null;
    const questsWinner = includeQuests ? rankings.questsFirst : null;

    if ((includeMonthly && !monthlyWinner) && (includeQuests && !questsWinner)) {
      return res.status(400).json({
        success: false,
        message: 'Aucun membre éligible trouvé dans le classement pour ce mois.'
      });
    }

    // Préserver l'état claimed si déjà réclamé sur une publication précédente
    const prevMonthlyClaimed = Boolean(gift.winners?.monthlyLeaderboardFirst?.claimed);
    const prevQuestsClaimed = Boolean(gift.winners?.questsFirst?.claimed);
    if (monthlyWinner && prevMonthlyClaimed && String(gift.winners?.monthlyLeaderboardFirst?.userId) === String(monthlyWinner.userId)) {
      monthlyWinner.claimed = true;
      monthlyWinner.claimedAt = gift.winners.monthlyLeaderboardFirst.claimedAt;
    }
    if (questsWinner && prevQuestsClaimed && String(gift.winners?.questsFirst?.userId) === String(questsWinner.userId)) {
      questsWinner.claimed = true;
      questsWinner.claimedAt = gift.winners.questsFirst.claimedAt;
    }

    gift.winners = {
      monthlyLeaderboardFirst: monthlyWinner,
      questsFirst: questsWinner
    };
    gift.status = 'published';
    gift.publishedAt = new Date();

    const parts = [];
    if (monthlyWinner) {
      parts.push(`1er Classement (${gift.monthLabel}) : ${monthlyWinner.gamertag} remporte "${gift.giftName}"`);
    }
    if (questsWinner) {
      const qGift = gift.questsGiftName || gift.giftName;
      parts.push(`1er Détermination des Quêtes (${gift.monthLabel}) : ${questsWinner.gamertag} remporte "${qGift}"`);
    }
    gift.announcedMessage = parts.join(' | ');
    await gift.save();

    // 1. Annonce globale dans TOUS les Espaces Joueurs (recipient: null, recipientRole: 'user')
    await Notification.create({
      recipient: null,
      recipientRole: 'user',
      type: 'gift_announcement',
      title: `Annonce Officielle Gifts DWT — ${gift.monthLabel} : ${gift.title}`,
      message: `${gift.announcedMessage}. Bonus Meute : +${gift.bonusPoints} Points & +${gift.bonusXP} XP. Consultez le classement et les vainqueurs dans votre Espace Joueur.`,
      metadata: {
        giftId: String(gift._id),
        monthKey: gift.monthKey,
        ruleType: gift.ruleType
      }
    });

    // 2. Notification personnelle + Email dédié aux vainqueurs #1
    const notifyWinner = async (winnerObj, ruleLabel, rewardLabel) => {
      if (!winnerObj?.userId) return;
      const u = await User.findById(winnerObj.userId).select('email gamertag');
      await Notification.create({
        recipient: winnerObj.userId,
        recipientRole: 'user',
        type: 'gift_announcement',
        title: `Félicitations ! Vous êtes #1 (${ruleLabel}) — Gift : ${rewardLabel}`,
        message: `Vous avez décroché la 1ère place (${ruleLabel}) pour ${gift.monthLabel}. Réclamez votre cadeau "${rewardLabel}" (+${gift.bonusPoints} Points & +${gift.bonusXP} XP) dans votre Espace Joueur.`,
        metadata: {
          giftId: String(gift._id),
          isWinnerAlert: true,
          ruleLabel
        }
      });

      if (u?.email) {
        sendGiftWinnerEmail({
          to: u.email,
          gamertag: u.gamertag || winnerObj.gamertag,
          gift,
          ruleLabel,
          rewardLabel
        }).catch(() => {});
      }
    };

    if (monthlyWinner) {
      await notifyWinner(monthlyWinner, '1er Classement du Mois', gift.giftName);
    }
    if (questsWinner) {
      await notifyWinner(questsWinner, '1er Classement des Quêtes', gift.questsGiftName || gift.giftName);
    }

    res.status(200).json({
      success: true,
      message: `Gift "${gift.title}" publié et annoncé dans tous les Espaces Joueurs ! (${parts.join(' ; ')})`,
      gift
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Réclamer son cadeau officiel lorsque le joueur connecté est désigné #1
// @route   POST /api/gifts/:id/claim
// @access  Privé
const claimGiftReward = async (req, res, next) => {
  try {
    const gift = await GiftPlan.findById(req.params.id);
    if (!gift || gift.status !== 'published') {
      return res.status(404).json({
        success: false,
        message: 'Gift introuvable ou non encore publié par l administration'
      });
    }

    const uid = String(req.user._id);
    const mWinner = gift.winners?.monthlyLeaderboardFirst;
    const qWinner = gift.winners?.questsFirst;

    const matchedSlots = [];
    if (mWinner && String(mWinner.userId) === uid && !mWinner.claimed) {
      matchedSlots.push({ key: 'monthlyLeaderboardFirst', label: '1er Classement du Mois', entry: mWinner });
    }
    if (qWinner && String(qWinner.userId) === uid && !qWinner.claimed) {
      matchedSlots.push({ key: 'questsFirst', label: '1er Classement des Quêtes', entry: qWinner });
    }

    if (matchedSlots.length === 0) {
      const alreadyClaimed =
        (mWinner && String(mWinner.userId) === uid && mWinner.claimed) ||
        (qWinner && String(qWinner.userId) === uid && qWinner.claimed);
      return res.status(400).json({
        success: false,
        message: alreadyClaimed
          ? 'Vous avez déjà réclamé votre récompense pour ce mois.'
          : 'Seuls les joueurs classés #1 désignés sur ce gift peuvent le réclamer.'
      });
    }

    const now = new Date();
    matchedSlots.forEach((slot) => {
      slot.entry.claimed = true;
      slot.entry.claimedAt = now;
    });
    gift.markModified('winners');
    await gift.save();

    const user = await User.findById(req.user._id);
    const multiplier = matchedSlots.length;
    const ptsEarned = (gift.bonusPoints || 0) * multiplier;
    const xpEarned = (gift.bonusXP || 0) * multiplier;

    if (user && !user.wolfBadges.some((b) => b.id === `gift_${gift.monthKey}`)) {
      user.wolfBadges.push({
        id: `gift_${gift.monthKey}`,
        title: `Champion Gift ${gift.monthLabel}`,
        description: `1ère place récompensée : ${matchedSlots.map((s) => s.label).join(' & ')}.`,
        icon: 'Crown',
        unlockedAt: now
      });
    }

    const rewardResult = user ? await user.addWolfReward(ptsEarned, xpEarned) : null;

    await Notification.create({
      recipient: null,
      recipientRole: 'admin',
      type: 'gift_announcement',
      title: `Gift Réclamé : ${req.user.gamertag}`,
      message: `${req.user.gamertag} a réclamé son cadeau "${gift.title}" (${matchedSlots.map((s) => s.label).join(', ')}).`,
      metadata: {
        giftId: String(gift._id),
        winnerUserId: uid
      }
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Félicitations ! Gift réclamé avec succès (+${ptsEarned} Points & +${xpEarned} XP).`,
      gift,
      reward: { pointsEarned: ptsEarned, xpEarned, ...rewardResult }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Supprimer un plan de gift
// @route   DELETE /api/gifts/:id
// @access  Privé (Admin)
const deleteGiftPlan = async (req, res, next) => {
  try {
    const gift = await GiftPlan.findByIdAndDelete(req.params.id);
    if (!gift) {
      return res.status(404).json({ success: false, message: 'Plan de gift introuvable' });
    }
    res.status(200).json({ success: true, message: 'Plan de gift supprimé' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getGiftRankings,
  getGifts,
  createGiftPlan,
  updateGiftPlan,
  publishGiftPlan,
  claimGiftReward,
  deleteGiftPlan
};
