const mongoose = require('mongoose');
const TeamRule = require('../models/TeamRule');
const PlayerWarning = require('../models/PlayerWarning');
const Message = require('../models/Message');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { sendDisciplinaryWarningEmail } = require('../config/mailer');
const {
  ensureDefaultRulesSeeded,
  formatDateFrShort,
  getUserSanctionState,
  recalculateUserSanctions
} = require('../utils/sanctionHelpers');

// @desc    Obtenir les regles et conditions officielles DWT
// @route   GET /api/moderation/rules
// @access  Public
const getTeamRules = async (req, res, next) => {
  try {
    await ensureDefaultRulesSeeded();
    const includeInactive = req.query.includeInactive === 'true' && req.user && ['admin', 'moderator'].includes(req.user.role);
    const filter = includeInactive ? {} : { isActive: true };
    const rules = await TeamRule.find(filter).sort({ order: 1, createdAt: 1 });

    res.status(200).json({
      success: true,
      rules
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Creer une nouvelle regle DWT
// @route   POST /api/moderation/rules
// @access  Prive (Admin/Staff)
const createTeamRule = async (req, res, next) => {
  try {
    await ensureDefaultRulesSeeded();
    const {
      title,
      tunisianCodeLabel = '',
      description,
      category = 'respect',
      severity = 'majeure',
      order
    } = req.body;

    if (!title || !description) {
      return res.status(400).json({
        success: false,
        message: 'Le titre et la description de la regle sont obligatoires.'
      });
    }

    const totalCount = await TeamRule.countDocuments();
    const rule = await TeamRule.create({
      title: String(title).trim(),
      tunisianCodeLabel: String(tunisianCodeLabel || '').trim(),
      description: String(description).trim(),
      category,
      severity,
      order: Number.isFinite(Number(order)) ? Number(order) : totalCount + 1,
      createdBy: req.user._id
    });

    res.status(201).json({
      success: true,
      message: 'Nouvelle regle ajoutee au reglement officiel.',
      rule
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mettre a jour une regle DWT
// @route   PUT /api/moderation/rules/:id
// @access  Prive (Admin/Staff)
const updateTeamRule = async (req, res, next) => {
  try {
    const rule = await TeamRule.findById(req.params.id);
    if (!rule) {
      return res.status(404).json({ success: false, message: 'Regle introuvable.' });
    }

    const allowedFields = ['title', 'tunisianCodeLabel', 'description', 'category', 'severity', 'order', 'isActive'];
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        rule[field] = req.body[field];
      }
    });
    await rule.save();

    res.status(200).json({
      success: true,
      message: 'Regle mise a jour.',
      rule
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Supprimer une regle DWT
// @route   DELETE /api/moderation/rules/:id
// @access  Prive (Admin/Staff)
const deleteTeamRule = async (req, res, next) => {
  try {
    const rule = await TeamRule.findByIdAndDelete(req.params.id);
    if (!rule) {
      return res.status(404).json({ success: false, message: 'Regle introuvable.' });
    }
    res.status(200).json({
      success: true,
      message: 'Regle supprimee.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Obtenir son propre statut disciplinaire + avertissements + regles
// @route   GET /api/moderation/my-status
// @access  Prive
const getMyModerationStatus = async (req, res, next) => {
  try {
    await ensureDefaultRulesSeeded();
    const [rules, warnings, freshUser] = await Promise.all([
      TeamRule.find({ isActive: true }).sort({ order: 1, createdAt: 1 }),
      PlayerWarning.find({ playerUser: req.user._id }).sort({ createdAt: -1 }),
      User.findById(req.user._id).select('gamertag warningCount matchBanUntil spaceSuspendedUntil isExpelled expelledAt lastWarningAt')
    ]);

    res.status(200).json({
      success: true,
      rules,
      warnings,
      sanctionState: getUserSanctionState(freshUser || req.user)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin : Controler TOUTES les conversations entre tous les joueurs/membres
// @route   GET /api/moderation/conversations
// @access  Prive (Admin/Staff)
const getAllPlayerConversations = async (req, res, next) => {
  try {
    const { search = '', playerId = '' } = req.query;
    const cleanSearch = String(search || '').trim().toLowerCase();

    const msgFilter = {};
    if (playerId && mongoose.Types.ObjectId.isValid(playerId)) {
      msgFilter.$or = [{ sender: playerId }, { receiver: playerId }];
    }

    const allMessages = await Message.find(msgFilter)
      .sort({ createdAt: -1 })
      .populate('sender', 'gamertag email role avatar favoriteGame warningCount matchBanUntil spaceSuspendedUntil isExpelled')
      .populate('receiver', 'gamertag email role avatar favoriteGame warningCount matchBanUntil spaceSuspendedUntil isExpelled')
      .lean();

    const threadMap = new Map();

    for (const msg of allMessages) {
      if (!msg.sender || !msg.receiver) continue;
      const idA = String(msg.sender._id);
      const idB = String(msg.receiver._id);
      const sortedPair = idA < idB ? [idA, idB] : [idB, idA];
      const threadKey = `${sortedPair[0]}__${sortedPair[1]}`;

      if (!threadMap.has(threadKey)) {
        const pA = idA < idB ? msg.sender : msg.receiver;
        const pB = idA < idB ? msg.receiver : msg.sender;
        threadMap.set(threadKey, {
          threadKey,
          participantA: {
            ...pA,
            sanctionState: getUserSanctionState(pA)
          },
          participantB: {
            ...pB,
            sanctionState: getUserSanctionState(pB)
          },
          messageCount: 0,
          lastMessage: msg,
          sampleContents: []
        });
      }

      const entry = threadMap.get(threadKey);
      entry.messageCount += 1;
      if (msg.content && entry.sampleContents.length < 30) {
        entry.sampleContents.push(msg.content.toLowerCase());
      }
    }

    let threads = Array.from(threadMap.values()).map((t) => ({
      threadKey: t.threadKey,
      participantA: t.participantA,
      participantB: t.participantB,
      messageCount: t.messageCount,
      lastMessage: t.lastMessage
    }));

    if (cleanSearch) {
      threads = threads.filter((t) => {
        const nameA = (t.participantA?.gamertag || '').toLowerCase();
        const nameB = (t.participantB?.gamertag || '').toLowerCase();
        const lastTxt = (t.lastMessage?.content || '').toLowerCase();
        if (nameA.includes(cleanSearch) || nameB.includes(cleanSearch) || lastTxt.includes(cleanSearch)) {
          return true;
        }
        return allMessages.some((m) => {
          if (!m.sender || !m.receiver) return false;
          const a = String(m.sender._id);
          const b = String(m.receiver._id);
          const k = a < b ? `${a}__${b}` : `${b}__${a}`;
          return k === t.threadKey && (m.content || '').toLowerCase().includes(cleanSearch);
        });
      });
    }

    res.status(200).json({
      success: true,
      count: threads.length,
      conversations: threads
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin : Lire tous les messages d'une conversation specifique sans modifier le statut lu
// @route   GET /api/moderation/conversations/:userAId/:userBId/messages
// @access  Prive (Admin/Staff)
const getConversationMessagesForAdmin = async (req, res, next) => {
  try {
    const { userAId, userBId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userAId) || !mongoose.Types.ObjectId.isValid(userBId)) {
      return res.status(400).json({ success: false, message: 'Identifiants utilisateurs invalides.' });
    }

    const [messages, userA, userB, warnings] = await Promise.all([
      Message.find({
        $or: [
          { sender: userAId, receiver: userBId },
          { sender: userBId, receiver: userAId }
        ]
      })
        .sort({ createdAt: 1 })
        .populate('sender', 'gamertag role avatar favoriteGame warningCount matchBanUntil spaceSuspendedUntil isExpelled')
        .populate('receiver', 'gamertag role avatar favoriteGame warningCount matchBanUntil spaceSuspendedUntil isExpelled'),
      User.findById(userAId).select('gamertag email role avatar favoriteGame warningCount matchBanUntil spaceSuspendedUntil isExpelled'),
      User.findById(userBId).select('gamertag email role avatar favoriteGame warningCount matchBanUntil spaceSuspendedUntil isExpelled'),
      PlayerWarning.find({
        playerUser: { $in: [userAId, userBId] },
        isRevoked: false
      }).sort({ createdAt: -1 })
    ]);

    res.status(200).json({
      success: true,
      userA: userA ? { ...userA.toObject(), sanctionState: getUserSanctionState(userA) } : null,
      userB: userB ? { ...userB.toObject(), sanctionState: getUserSanctionState(userB) } : null,
      messages,
      warnings
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin : Moderer / supprimer un message abusif dans une conversation
// @route   DELETE /api/moderation/messages/:messageId
// @access  Prive (Admin/Staff)
const moderateConversationMessage = async (req, res, next) => {
  try {
    const msg = await Message.findById(req.params.messageId);
    if (!msg) {
      return res.status(404).json({ success: false, message: 'Message introuvable.' });
    }
    msg.content = '[Message retire par l administration pour non-respect du reglement DWT]';
    msg.mediaUrl = '';
    msg.mediaType = 'text';
    await msg.save();

    res.status(200).json({
      success: true,
      message: 'Message modere avec succes.',
      updatedMessage: msg
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin : Vue d'ensemble disciplinaire de tous les joueurs & historique avertissements
// @route   GET /api/moderation/players-discipline
// @access  Prive (Admin/Staff)
const getPlayersDisciplineOverview = async (req, res, next) => {
  try {
    await ensureDefaultRulesSeeded();
    const [players, warnings, rules] = await Promise.all([
      User.find({ role: { $ne: 'admin' } })
        .select('gamertag email role avatar favoriteGame warningCount matchBanUntil spaceSuspendedUntil isExpelled expelledAt isActive lastWarningAt acceptedTeamRulesAt')
        .sort({ warningCount: -1, gamertag: 1 }),
      PlayerWarning.find().sort({ createdAt: -1 }).limit(120),
      TeamRule.find().sort({ order: 1, createdAt: 1 })
    ]);

    const enrichedPlayers = players.map((u) => {
      const obj = u.toObject();
      obj.sanctionState = getUserSanctionState(obj);
      return obj;
    });

    const summary = {
      totalPlayers: enrichedPlayers.length,
      totalActiveWarnings: warnings.filter((w) => !w.isRevoked).length,
      matchBannedCount: enrichedPlayers.filter((p) => p.sanctionState.isMatchBanned && !p.sanctionState.isSpaceSuspended).length,
      spaceClosedCount: enrichedPlayers.filter((p) => p.sanctionState.isSpaceSuspended).length,
      expelledCount: enrichedPlayers.filter((p) => p.sanctionState.isExpelled).length
    };

    res.status(200).json({
      success: true,
      summary,
      players: enrichedPlayers,
      warnings,
      rules
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin : Attribuer un avertissement a un joueur (paliers 3 / 5 / 7)
// @route   POST /api/moderation/warnings
// @access  Prive (Admin/Staff)
const issuePlayerWarning = async (req, res, next) => {
  try {
    const {
      userId,
      ruleId = null,
      customRuleTitle = '',
      reason = '',
      conversationPeerId = null,
      messageId = null,
      messageExcerpt = ''
    } = req.body;

    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: 'Joueur cible invalide.' });
    }
    const cleanReason = String(reason || '').trim();
    if (!cleanReason) {
      return res.status(400).json({ success: false, message: 'Veuillez preciser le motif de l avertissement.' });
    }

    const targetUser = await User.findById(userId);
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'Joueur introuvable.' });
    }
    if (targetUser.role === 'admin') {
      return res.status(400).json({ success: false, message: 'Impossible d avertir un compte administrateur.' });
    }

    let resolvedRuleTitle = String(customRuleTitle || '').trim() || 'Manquement au reglement officiel Dark Wolf Team';
    let validRuleId = null;
    if (ruleId && mongoose.Types.ObjectId.isValid(ruleId)) {
      const ruleDoc = await TeamRule.findById(ruleId);
      if (ruleDoc) {
        validRuleId = ruleDoc._id;
        resolvedRuleTitle = ruleDoc.tunisianCodeLabel
          ? `${ruleDoc.title} (${ruleDoc.tunisianCodeLabel})`
          : ruleDoc.title;
      }
    }

    let peerTag = '';
    if (conversationPeerId && mongoose.Types.ObjectId.isValid(conversationPeerId)) {
      const peer = await User.findById(conversationPeerId).select('gamertag');
      peerTag = peer?.gamertag || '';
    }

    let finalExcerpt = String(messageExcerpt || '').trim().slice(0, 500);
    if (!finalExcerpt && messageId && mongoose.Types.ObjectId.isValid(messageId)) {
      const mDoc = await Message.findById(messageId).select('content');
      if (mDoc?.content) finalExcerpt = String(mDoc.content).trim().slice(0, 500);
    }

    const activeCountBefore = await PlayerWarning.countDocuments({
      playerUser: targetUser._id,
      isRevoked: false
    });
    const nextWarningNumber = activeCountBefore + 1;

    const warning = await PlayerWarning.create({
      playerUser: targetUser._id,
      gamertag: targetUser.gamertag,
      issuedBy: req.user._id,
      issuedByGamertag: req.user.gamertag || 'Admin DWT',
      ruleId: validRuleId,
      ruleTitle: resolvedRuleTitle,
      reason: cleanReason,
      conversationPeerId: conversationPeerId && mongoose.Types.ObjectId.isValid(conversationPeerId) ? conversationPeerId : null,
      conversationPeerGamertag: peerTag,
      messageId: messageId && mongoose.Types.ObjectId.isValid(messageId) ? messageId : null,
      messageExcerpt: finalExcerpt,
      warningNumberAtIssue: nextWarningNumber
    });

    const recalc = await recalculateUserSanctions(targetUser._id, { issuedNewWarning: true });
    warning.triggeredSanction = recalc.triggeredSanction;
    warning.sanctionUntil = recalc.sanctionUntil;
    await warning.save();

    let notifTitle = `Avertissement Officiel #${recalc.warningCount} / 7`;
    let notifMsg = `Motif : ${cleanReason} (Regle : ${resolvedRuleTitle}).`;
    if (recalc.triggeredSanction === 'match_ban_1w') {
      notifTitle = `Sanction (${recalc.warningCount} avertissements) : Matchs & Tournois suspendus 1 semaine`;
      notifMsg = `Vous avez atteint ${recalc.warningCount} avertissements. Participation interdite a tous les tournois et matchs (meme amicaux) jusqu au ${formatDateFrShort(recalc.sanctionUntil)}. Motif : ${cleanReason}.`;
    } else if (recalc.triggeredSanction === 'space_closed_2w') {
      notifTitle = `Sanction (${recalc.warningCount} avertissements) : Espace Joueur ferme 2 semaines`;
      notifMsg = `Vous avez atteint ${recalc.warningCount} avertissements. Votre Espace Joueur est ferme pendant 2 semaines jusqu au ${formatDateFrShort(recalc.sanctionUntil)}. Motif : ${cleanReason}.`;
    } else if (recalc.triggeredSanction === 'expelled') {
      notifTitle = `Exclusion Definitive (7 avertissements)`;
      notifMsg = `Vous avez collecte ${recalc.warningCount} avertissements et devez quitter la Dark Wolf Team definitivement. Motif : ${cleanReason}.`;
    }

    await Notification.create({
      recipient: targetUser._id,
      recipientRole: 'user',
      type: 'disciplinary_warning',
      title: notifTitle,
      message: notifMsg,
      metadata: {
        warningId: warning._id,
        warningCount: recalc.warningCount,
        triggeredSanction: recalc.triggeredSanction,
        sanctionUntil: recalc.sanctionUntil
      }
    }).catch(() => null);

    await sendDisciplinaryWarningEmail({
      to: targetUser.email,
      gamertag: targetUser.gamertag,
      ruleTitle: resolvedRuleTitle,
      reason: cleanReason,
      warningCount: recalc.warningCount,
      triggeredSanction: recalc.triggeredSanction,
      sanctionUntil: recalc.sanctionUntil,
      messageExcerpt: finalExcerpt
    }).catch(() => null);

    res.status(201).json({
      success: true,
      message: `Avertissement #${recalc.warningCount} enregistre pour ${targetUser.gamertag}.${
        recalc.triggeredSanction === 'match_ban_1w'
          ? ' Palier 3 atteint : suspension tournois & matchs (meme amicaux) 1 semaine.'
          : recalc.triggeredSanction === 'space_closed_2w'
            ? ' Palier 5 atteint : fermeture Espace Joueur 2 semaines.'
            : recalc.triggeredSanction === 'expelled'
              ? ' Palier 7 atteint : joueur exclu definitivement de l equipe.'
              : ''
      }`,
      warning,
      sanctionState: recalc.sanctionState
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin : Annuler / revoquer un avertissement et recalculer le bareme
// @route   POST /api/moderation/warnings/:id/revoke
// @access  Prive (Admin/Staff)
const revokePlayerWarning = async (req, res, next) => {
  try {
    const warning = await PlayerWarning.findById(req.params.id);
    if (!warning) {
      return res.status(404).json({ success: false, message: 'Avertissement introuvable.' });
    }
    if (warning.isRevoked) {
      return res.status(400).json({ success: false, message: 'Cet avertissement est deja annule.' });
    }

    warning.isRevoked = true;
    warning.revokedAt = new Date();
    warning.revokedBy = req.user._id;
    warning.revokeReason = String(req.body?.revokeReason || 'Annule par l administration.').trim();
    await warning.save();

    const recalc = await recalculateUserSanctions(warning.playerUser, { issuedNewWarning: false });

    await Notification.create({
      recipient: warning.playerUser,
      recipientRole: 'user',
      type: 'disciplinary_warning',
      title: 'Avertissement annule par l administration',
      message: `Un avertissement a ete retire de votre dossier (${recalc?.warningCount || 0} / 7 restant(s)). Motif : ${warning.revokeReason}`,
      metadata: { warningId: warning._id, warningCount: recalc?.warningCount || 0 }
    }).catch(() => null);

    res.status(200).json({
      success: true,
      message: `Avertissement annule. Total actif : ${recalc?.warningCount || 0}.`,
      warning,
      sanctionState: recalc?.sanctionState || null
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getTeamRules,
  createTeamRule,
  updateTeamRule,
  deleteTeamRule,
  getMyModerationStatus,
  getAllPlayerConversations,
  getConversationMessagesForAdmin,
  moderateConversationMessage,
  getPlayersDisciplineOverview,
  issuePlayerWarning,
  revokePlayerWarning
};
