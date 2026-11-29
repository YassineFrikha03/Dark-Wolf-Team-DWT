const User = require('../models/User');
const Player = require('../models/Player');
const Application = require('../models/Application');
const Notification = require('../models/Notification');
const { formatMatchOpponentDisplay } = require('./gameScoringRules');
const { getUserSanctionState } = require('./sanctionHelpers');
const {
  sendMatchInvitationEmail,
  sendMatchStatusUpdateEmail
} = require('../config/mailer');

const escapeRegex = (str = '') => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const formatMatchDateFr = (dateVal) => {
  if (!dateVal) return 'Date à confirmer';
  return new Date(dateVal).toLocaleString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

/**
 * Normalise et enrichit une liste brute de joueurs sélectionnés par l'admin
 * (supporte les joueurs de n'importe quel jeu du roster ET les comptes membres).
 */
const resolveInvitedCandidates = async (rawList = [], existingInvites = []) => {
  if (!Array.isArray(rawList)) return [];

  const [allUsers, allPlayers, acceptedApps] = await Promise.all([
    User.find().select('_id gamertag name email favoriteGame').lean(),
    Player.find().select('_id gamertag realName game isActive').lean(),
    Application.find({ status: 'accepted' }).select('gamertag email game').lean()
  ]);

  const userById = new Map(allUsers.map((u) => [String(u._id), u]));
  const userByTag = new Map();
  allUsers.forEach((u) => {
    if (u.gamertag) userByTag.set(u.gamertag.trim().toLowerCase(), u);
    if (u.name) userByTag.set(u.name.trim().toLowerCase(), u);
  });

  const playerById = new Map(allPlayers.map((p) => [String(p._id), p]));
  const playerByTag = new Map();
  allPlayers.forEach((p) => {
    if (p.gamertag) playerByTag.set(p.gamertag.trim().toLowerCase(), p);
  });

  const appByTag = new Map();
  acceptedApps.forEach((a) => {
    if (a.gamertag) appByTag.set(a.gamertag.trim().toLowerCase(), a);
  });

  const existingByTag = new Map();
  (existingInvites || []).forEach((inv) => {
    if (inv?.gamertag) {
      existingByTag.set(inv.gamertag.trim().toLowerCase(), inv);
    }
  });

  const resolved = [];
  const seenKeys = new Set();

  for (const item of rawList) {
    const obj = typeof item === 'string' ? { gamertag: item } : (item || {});
    const rawUserId = obj.userId ? String(obj.userId) : '';
    const rawPlayerId = obj.playerId ? String(obj.playerId) : '';
    const rawTag = String(obj.gamertag || obj.name || '').trim();
    const rawTagLower = rawTag.toLowerCase();

    const matchedUser =
      (rawUserId && userById.get(rawUserId)) ||
      (rawTagLower && userByTag.get(rawTagLower)) ||
      (obj.email && allUsers.find((u) => (u.email || '').toLowerCase() === String(obj.email).trim().toLowerCase())) ||
      null;

    const matchedPlayer =
      (rawPlayerId && playerById.get(rawPlayerId)) ||
      (rawTagLower && playerByTag.get(rawTagLower)) ||
      (matchedUser?.gamertag && playerByTag.get(matchedUser.gamertag.trim().toLowerCase())) ||
      null;

    const finalTag = rawTag || matchedPlayer?.gamertag || matchedUser?.gamertag || '';
    if (!finalTag) continue;

    const dedupKey = matchedUser?._id ? `u:${matchedUser._id}` : `t:${finalTag.toLowerCase()}`;
    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);

    const matchedApp = appByTag.get(finalTag.toLowerCase()) || null;
    const finalEmail = String(
      obj.email || matchedUser?.email || matchedApp?.email || ''
    ).trim().toLowerCase();

    const originGame = String(
      obj.originGame || matchedPlayer?.game || matchedUser?.favoriteGame || matchedApp?.game || ''
    ).trim();

    const prevInvite = existingByTag.get(finalTag.toLowerCase()) ||
      (matchedUser?._id ? (existingInvites || []).find((e) => String(e.userId || '') === String(matchedUser._id)) : null);

    resolved.push({
      userId: matchedUser?._id || (prevInvite?.userId || null),
      playerId: matchedPlayer?._id || (prevInvite?.playerId || null),
      gamertag: finalTag,
      email: finalEmail,
      originGame,
      status: prevInvite?.status || obj.status || 'pending',
      invitedAt: prevInvite?.invitedAt || obj.invitedAt || new Date(),
      respondedAt: prevInvite?.respondedAt || obj.respondedAt || undefined,
      emailSent: Boolean(prevInvite?.emailSent)
    });
  }

  return resolved;
};

/**
 * Synchronise confirmedPlayers à partir des joueurs ayant accepté lorsque des invitations existent.
 */
const syncConfirmedPlayersFromInvites = (match) => {
  if (!match || !Array.isArray(match.invitedPlayers)) return;
  if (match.invitedPlayers.length > 0) {
    match.confirmedPlayers = match.invitedPlayers
      .filter((inv) => inv.status === 'accepted')
      .map((inv) => inv.gamertag);
  }
};

/**
 * Trouve l'index d'une invitation correspondant à l'utilisateur connecté.
 */
const findUserInvitationIndex = (match, user, explicitGamertag = '') => {
  const invites = match?.invitedPlayers || [];
  if (!invites.length) return -1;

  const userIdStr = user?._id ? String(user._id) : '';
  if (userIdStr) {
    const byId = invites.findIndex((i) => String(i.userId || '') === userIdStr);
    if (byId !== -1) return byId;
  }

  const candidateTags = [user?.gamertag, user?.name, explicitGamertag]
    .map((s) => String(s || '').trim().toLowerCase())
    .filter(Boolean);

  const userEmailLower = String(user?.email || '').trim().toLowerCase();

  return invites.findIndex((i) => {
    const t = String(i.gamertag || '').trim().toLowerCase();
    const e = String(i.email || '').trim().toLowerCase();
    return (t && candidateTags.includes(t)) || (userEmailLower && e === userEmailLower);
  });
};

/**
 * Envoie les notifications (Espace Joueur + Email) avec toutes les infos du match aux joueurs nouvellement convoqués.
 */
const dispatchMatchInvitations = async (match, targetEntries = []) => {
  const summary = {
    notificationsCreated: 0,
    emailsAttempted: 0,
    emailsSent: 0
  };

  if (!match || !Array.isArray(targetEntries) || targetEntries.length === 0) {
    return summary;
  }

  const dateLabel = formatMatchDateFr(match.matchDate);
  const matchDisplay = formatMatchOpponentDisplay(match);
  const fullInfoText =
    `Convocation Match : ${match.tournamentName || 'Tournoi DWT'} | ` +
    `${match.game} (${matchDisplay}) | ` +
    `Format : ${match.format || 'BO3'} | ` +
    `Date : ${dateLabel}` +
    `${match.notes ? ` | Consignes : ${match.notes}` : ''}. ` +
    `Veuillez confirmer ou décliner votre participation depuis votre Espace Joueur.`;

  for (const entry of targetEntries) {
    let targetUserId = entry.userId;
    if (!targetUserId && (entry.gamertag || entry.email)) {
      const orConds = [];
      if (entry.gamertag) {
        orConds.push({ gamertag: { $regex: new RegExp(`^${escapeRegex(entry.gamertag)}$`, 'i') } });
      }
      if (entry.email) {
        orConds.push({ email: entry.email.toLowerCase() });
      }
      if (orConds.length > 0) {
        const uDoc = await User.findOne({ $or: orConds }).select('_id email');
        if (uDoc) {
          targetUserId = uDoc._id;
          entry.userId = uDoc._id;
          if (!entry.email && uDoc.email) entry.email = uDoc.email;
        }
      }
    }

    if (targetUserId) {
      await Notification.create({
        recipient: targetUserId,
        recipientRole: 'user',
        type: 'match_invite',
        title: `Convocation Match (${match.game}) : ${matchDisplay}`,
        message: fullInfoText,
        metadata: {
          matchId: String(match._id),
          tournamentName: match.tournamentName || 'DWT Championship',
          game: match.game,
          hasOpponent: match.hasOpponent !== false,
          opponent: match.opponent || '',
          matchMode: match.matchMode || 'versus',
          matchDate: match.matchDate,
          format: match.format || 'BO3',
          broadcastMode: match.broadcastMode || 'native',
          notes: match.notes || '',
          invitedStatus: entry.status || 'pending'
        }
      });
      summary.notificationsCreated += 1;
    }

    if (entry.email) {
      summary.emailsAttempted += 1;
      const mailRes = await sendMatchInvitationEmail({
        to: entry.email,
        gamertag: entry.gamertag,
        match,
        originGame: entry.originGame
      }).catch(() => ({ success: false }));

      if (mailRes?.success) {
        entry.emailSent = true;
        summary.emailsSent += 1;
      }
    }
  }

  return summary;
};

/**
 * Notifie les joueurs convoqués (Espace Joueur + Email) lors de la validation ou annulation finale du match.
 */
const notifyInvitedPlayersOfMatchDecision = async (match, statusKind, reason = '') => {
  const invites = match?.invitedPlayers || [];
  const targets = statusKind === 'cancelled'
    ? invites.filter((i) => i.status !== 'declined')
    : invites.filter((i) => i.status === 'accepted');

  const dateLabel = formatMatchDateFr(match.matchDate);
  const matchDisplay = formatMatchOpponentDisplay(match);
  let notificationsCreated = 0;
  let emailsSent = 0;

  for (const entry of targets) {
    if (entry.userId) {
      await Notification.create({
        recipient: entry.userId,
        recipientRole: 'user',
        type: 'match_update',
        title: statusKind === 'cancelled'
          ? `Match Annulé : ${matchDisplay} (${match.game})`
          : `Match Validé & Confirmé : ${matchDisplay} (${match.game})`,
        message: statusKind === 'cancelled'
          ? `Le match prévu le ${dateLabel} (${match.tournamentName}) a été annulé par l'administration.${reason ? ` Motif : ${reason}` : ''}`
          : `La feuille de match est validée pour le ${dateLabel} (${match.tournamentName}, ${match.format || 'BO3'}). Soyez prêt sur Discord et dans votre Espace Joueur.`,
        metadata: {
          matchId: String(match._id),
          statusKind,
          tournamentName: match.tournamentName,
          game: match.game,
          opponent: match.opponent,
          matchDate: match.matchDate,
          format: match.format || 'BO3',
          reason
        }
      });
      notificationsCreated += 1;
    }

    if (entry.email) {
      const mailRes = await sendMatchStatusUpdateEmail({
        to: entry.email,
        gamertag: entry.gamertag,
        match,
        statusKind,
        reason
      }).catch(() => ({ success: false }));
      if (mailRes?.success) emailsSent += 1;
    }
  }

  return { notificationsCreated, emailsSent };
};

/**
 * Verifie si certains joueurs selectionnes font l'objet d'une sanction disciplinaire
 * bloquant la participation aux tournois ou matchs (meme amicaux).
 */
const findSanctionedInvitedPlayers = async (candidates = []) => {
  if (!Array.isArray(candidates) || candidates.length === 0) return [];

  const userIds = candidates.map((c) => c?.userId).filter(Boolean);
  const emails = candidates.map((c) => String(c?.email || '').trim().toLowerCase()).filter(Boolean);
  const tags = candidates.map((c) => String(c?.gamertag || '').trim()).filter(Boolean);

  const orConds = [];
  if (userIds.length) orConds.push({ _id: { $in: userIds } });
  if (emails.length) orConds.push({ email: { $in: emails } });
  if (tags.length) {
    orConds.push({ gamertag: { $in: tags.map((t) => new RegExp(`^${escapeRegex(t)}$`, 'i')) } });
  }
  if (orConds.length === 0) return [];

  const users = await User.find({ $or: orConds })
    .select('_id gamertag email warningCount matchBanUntil spaceSuspendedUntil isExpelled')
    .lean();

  const blocked = [];
  const seen = new Set();
  for (const u of users) {
    const state = getUserSanctionState(u);
    if (state.isExpelled || state.isSpaceSuspended || state.isMatchBanned) {
      const k = String(u._id);
      if (seen.has(k)) continue;
      seen.add(k);
      blocked.push({
        userId: u._id,
        gamertag: u.gamertag,
        ...state
      });
    }
  }
  return blocked;
};

module.exports = {
  formatMatchDateFr,
  resolveInvitedCandidates,
  syncConfirmedPlayersFromInvites,
  findUserInvitationIndex,
  dispatchMatchInvitations,
  notifyInvitedPlayersOfMatchDecision,
  findSanctionedInvitedPlayers
};
