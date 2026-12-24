const TeamRule = require('../models/TeamRule');
const PlayerWarning = require('../models/PlayerWarning');
const User = require('../models/User');
const Player = require('../models/Player');
const Match = require('../models/Match');
const { clearAuthUserCache } = require('../middlewares/auth');

const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const TWO_WEEKS_MS = 14 * 24 * 60 * 60 * 1000;

const DEFAULT_TEAM_RULES = [
  {
    order: 1,
    category: 'language',
    severity: 'critique',
    tunisianCodeLabel: 'Sabben la / Klem zeyed la',
    title: 'Zero insultes et zero gros mots',
    description:
      'Interdiction formelle de tout langage vulgaire, insultes ou gros mots (Sabben la, Klem zeyed la) envers les coequipiers, les adversaires, le staff ou sur Discord et la messagerie DWT.'
  },
  {
    order: 2,
    category: 'respect',
    severity: 'critique',
    tunisianCodeLabel: 'Mssebbet el aila / Provocation la',
    title: 'Respect absolu de la personne et de la famille',
    description:
      'Aucune attaque personnelle, provocation familiale, menace, moquerie blessante ou harcelement n est tolere entre membres de la meute.'
  },
  {
    order: 3,
    category: 'fairplay',
    severity: 'majeure',
    tunisianCodeLabel: 'Lbeki w el blame la (Anti-Rage)',
    title: 'Fair-Play, sang-froid et zero plainte toxique',
    description:
      'Pas de plaintes abusives ni de reproches agressifs (Lbeki / rage-quit / blame toxique) pendant ou apres les matchs officiels, scrims et matchs amicaux. On reste solidaires dans la victoire comme dans la defaite.'
  },
  {
    order: 4,
    category: 'discipline',
    severity: 'majeure',
    tunisianCodeLabel: 'Ihtiram el staff w el capitaine',
    title: 'Respect des decisions Admin, Coach et Capitaine',
    description:
      'Respect des convocations, horaires d entrainement, choix de composition d equipe et directives de l administration Dark Wolf Team.'
  },
  {
    order: 5,
    category: 'security',
    severity: 'critique',
    tunisianCodeLabel: 'Triche / Leaks / Compte partage interdit',
    title: 'Integrite competitive et confidentialite',
    description:
      'Tolerance zero pour toute triche (cheat), partage de compte, ou divulgation de conversations et strategies internes de l equipe.'
  },
  {
    order: 6,
    category: 'discipline',
    severity: 'standard',
    tunisianCodeLabel: 'Pseudo unifie obligatoire',
    title: 'Identite unifiee DWT, Discord et Jeux',
    description:
      'Le membre doit utiliser le meme pseudo sur son Espace Joueur DWT, Discord officiel et tous les jeux competes, et respecter le bareme des avertissements (3 = ban matchs 1 semaine, 5 = fermeture espace 2 semaines, 7 = exclusion definitive).'
  }
];

let seedPromise = null;
const ensureDefaultRulesSeeded = async () => {
  if (process.env.AUTO_SEED_DEFAULTS !== 'true') return;
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    try {
      const count = await TeamRule.countDocuments();
      if (count === 0) {
        await TeamRule.insertMany(DEFAULT_TEAM_RULES);
      }
    } finally {
      seedPromise = null;
    }
  })();
  return seedPromise;
};

const formatDateFrShort = (d) => {
  if (!d) return '';
  return new Date(d).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const getUserSanctionState = (user, now = new Date()) => {
  if (!user) {
    return {
      warningCount: 0,
      isExpelled: false,
      isSpaceSuspended: false,
      isMatchBanned: false,
      matchBanUntil: null,
      spaceSuspendedUntil: null,
      expelledAt: null,
      sanctionLevel: 'clear',
      sanctionLabel: 'Reglo'
    };
  }

  const warningCount = Number(user.warningCount) || 0;
  const isExpelled = Boolean(user.isExpelled);
  const spaceSuspendedUntil = user.spaceSuspendedUntil ? new Date(user.spaceSuspendedUntil) : null;
  const matchBanUntil = user.matchBanUntil ? new Date(user.matchBanUntil) : null;

  const isSpaceSuspended = !isExpelled && Boolean(spaceSuspendedUntil && spaceSuspendedUntil > now);
  const effectiveMatchBan =
    spaceSuspendedUntil && (!matchBanUntil || spaceSuspendedUntil > matchBanUntil)
      ? spaceSuspendedUntil
      : matchBanUntil;
  const isMatchBanned = !isExpelled && Boolean(effectiveMatchBan && effectiveMatchBan > now);

  let sanctionLevel = 'clear';
  let sanctionLabel = 'Conforme';
  if (isExpelled) {
    sanctionLevel = 'expelled';
    sanctionLabel = 'Exclu definitivement (7 avertissements)';
  } else if (isSpaceSuspended) {
    sanctionLevel = 'space_closed_2w';
    sanctionLabel = `Espace ferme jusqu au ${formatDateFrShort(spaceSuspendedUntil)}`;
  } else if (isMatchBanned) {
    sanctionLevel = 'match_ban_1w';
    sanctionLabel = `Suspendu Matchs & Tournois jusqu au ${formatDateFrShort(effectiveMatchBan)}`;
  } else if (warningCount > 0) {
    sanctionLevel = 'warned';
    sanctionLabel = `${warningCount} avertissement(s)`;
  }

  return {
    warningCount,
    isExpelled,
    expelledAt: user.expelledAt || null,
    isSpaceSuspended,
    spaceSuspendedUntil: isSpaceSuspended ? spaceSuspendedUntil : null,
    isMatchBanned,
    matchBanUntil: isMatchBanned ? effectiveMatchBan : null,
    sanctionLevel,
    sanctionLabel
  };
};

const removeExpelledPlayerFromTeam = async (user) => {
  if (!user) return;
  const cleanTag = String(user.gamertag || '').trim();
  const tagRegex = cleanTag
    ? new RegExp(`^${cleanTag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')
    : null;

  if (tagRegex) {
    await Player.updateMany(
      { gamertag: tagRegex },
      { $set: { isActive: false, isStarter: false } }
    ).catch(() => {});
  }

  const openMatches = await Match.find({ status: { $in: ['upcoming', 'live'] } });
  for (const m of openMatches) {
    let dirty = false;
    if (Array.isArray(m.invitedPlayers) && m.invitedPlayers.length > 0) {
      const filteredInv = m.invitedPlayers.filter((inv) => {
        const sameId = inv.userId && String(inv.userId) === String(user._id);
        const sameTag = tagRegex && inv.gamertag && tagRegex.test(inv.gamertag.trim());
        return !sameId && !sameTag;
      });
      if (filteredInv.length !== m.invitedPlayers.length) {
        m.invitedPlayers = filteredInv;
        m.markModified('invitedPlayers');
        dirty = true;
      }
    }
    if (Array.isArray(m.confirmedPlayers) && tagRegex) {
      const filteredConf = m.confirmedPlayers.filter((g) => !tagRegex.test(String(g || '').trim()));
      if (filteredConf.length !== m.confirmedPlayers.length) {
        m.confirmedPlayers = filteredConf;
        dirty = true;
      }
    }
    if (dirty) await m.save().catch(() => {});
  }
};

/**
 * Recalcule strictement l'etat disciplinaire d'un joueur a partir de ses avertissements actifs :
 * - 3 avertissements : interdit de tournois / matchs (meme amicaux) pendant 1 semaine
 * - 5 avertissements : fermeture de l'Espace Joueur pendant 2 semaines
 * - 7 avertissements : exclusion definitive de l'equipe
 */
const recalculateUserSanctions = async (userId, { issuedNewWarning = false, now = new Date() } = {}) => {
  const user = await User.findById(userId);
  if (!user) return null;

  const activeWarnings = await PlayerWarning.find({
    playerUser: user._id,
    isRevoked: false
  }).sort({ createdAt: -1 });

  const count = activeWarnings.length;
  user.warningCount = count;
  if (issuedNewWarning) {
    user.lastWarningAt = now;
  }

  let triggeredSanction = 'none';
  let sanctionUntil = null;

  if (count >= 7) {
    user.isExpelled = true;
    user.expelledAt = user.expelledAt || now;
    user.isActive = false;
    user.role = 'user';
    user.spaceSuspendedUntil = null;
    user.matchBanUntil = null;
    triggeredSanction = 'expelled';
  } else if (count >= 5) {
    // Restaurer si revoque depuis 7 -> <7
    user.isExpelled = false;
    user.expelledAt = null;
    user.isActive = true;
    if (user.role === 'user') user.role = 'player';

    const targetEnd =
      issuedNewWarning && count === 5
        ? new Date(now.getTime() + TWO_WEEKS_MS)
        : issuedNewWarning && count > 5
          ? new Date(Math.max(now.getTime() + TWO_WEEKS_MS, user.spaceSuspendedUntil ? new Date(user.spaceSuspendedUntil).getTime() : 0))
          : user.spaceSuspendedUntil || new Date(now.getTime() + TWO_WEEKS_MS);

    user.spaceSuspendedUntil = targetEnd;
    user.matchBanUntil =
      user.matchBanUntil && new Date(user.matchBanUntil) > targetEnd ? user.matchBanUntil : targetEnd;
    triggeredSanction = 'space_closed_2w';
    sanctionUntil = targetEnd;
  } else if (count >= 3) {
    user.isExpelled = false;
    user.expelledAt = null;
    user.isActive = true;
    user.spaceSuspendedUntil = null;
    if (user.role === 'user') user.role = 'player';

    const targetEnd =
      issuedNewWarning && count === 3
        ? new Date(now.getTime() + ONE_WEEK_MS)
        : issuedNewWarning && count > 3
          ? new Date(Math.max(now.getTime() + ONE_WEEK_MS, user.matchBanUntil ? new Date(user.matchBanUntil).getTime() : 0))
          : user.matchBanUntil && new Date(user.matchBanUntil) <= new Date(now.getTime() + ONE_WEEK_MS)
            ? user.matchBanUntil
            : new Date(now.getTime() + ONE_WEEK_MS);

    user.matchBanUntil = targetEnd;
    triggeredSanction = 'match_ban_1w';
    sanctionUntil = targetEnd;
  } else {
    user.isExpelled = false;
    user.expelledAt = null;
    user.isActive = true;
    user.spaceSuspendedUntil = null;
    user.matchBanUntil = null;
  }

  await user.save({ validateBeforeSave: false });
  clearAuthUserCache(user._id);

  if (triggeredSanction === 'expelled') {
    await removeExpelledPlayerFromTeam(user);
  }

  return {
    user,
    warningCount: count,
    triggeredSanction,
    sanctionUntil,
    sanctionState: getUserSanctionState(user, now)
  };
};

module.exports = {
  DEFAULT_TEAM_RULES,
  ONE_WEEK_MS,
  TWO_WEEKS_MS,
  ensureDefaultRulesSeeded,
  formatDateFrShort,
  getUserSanctionState,
  removeExpelledPlayerFromTeam,
  recalculateUserSanctions
};
