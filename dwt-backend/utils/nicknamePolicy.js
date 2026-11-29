/**
 * Politique officielle du Pseudo Unifié Dark Wolf Team (DWT)
 * Le pseudonyme du joueur/membre doit être identique dans son Espace DWT,
 * sur son compte Discord et dans tous les jeux où il évolue.
 */

const ALLOWED_GAMES = [
  'Valorant',
  'League of Legends',
  'CS2',
  'eFootball',
  'FIFA / EA FC',
  'Blood Strike',
  'Rocket League',
  'PUBG Mobile'
];

/**
 * Extrait la base d'un identifiant Discord en retirant '@' et l'ancien '#1234' si présent.
 */
const extractDiscordBase = (raw = '') => {
  const clean = String(raw || '').trim().replace(/^@+/, '');
  if (!clean) return '';
  return clean.split('#')[0].trim();
};

/**
 * Normalise un objet gameNicknames (supporte Map Mongoose ou objet simple).
 */
const normalizeGameNicknames = (raw) => {
  if (!raw) return {};
  if (raw instanceof Map) {
    return Object.fromEntries(raw.entries());
  }
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    const out = {};
    for (const [k, v] of Object.entries(raw)) {
      if (typeof k === 'string' && v !== undefined && v !== null) {
        out[k] = String(v).trim();
      }
    }
    return out;
  }
  return {};
};

/**
 * Valide que le gamertag, Discord et tous les pseudos en jeu fournis respectent l'identité unifiée DWT.
 * Autorise les champs laissés vides sauf si l'appelant exige la conformité complète,
 * mais rejette immédiatement toute valeur non vide qui diverge du gamertag officiel.
 */
const validateUnifiedNickname = ({
  gamertag,
  discordTag,
  socialLinks,
  gameNicknames
}) => {
  const cleanGamertag = String(gamertag || '').trim();
  if (cleanGamertag.length < 2) {
    return {
      valid: false,
      field: 'gamertag',
      message: 'Le Gamertag officiel DWT doit contenir au moins 2 caractères.'
    };
  }

  const targetLower = cleanGamertag.toLowerCase();

  if (discordTag !== undefined && String(discordTag).trim() !== '') {
    const base = extractDiscordBase(discordTag);
    if (base.toLowerCase() !== targetLower) {
      return {
        valid: false,
        field: 'discordTag',
        message: `Règle DWT : votre pseudo Discord ("${discordTag}") doit correspondre exactement à votre Gamertag Dark Wolf Team ("${cleanGamertag}").`
      };
    }
  }

  const socialDiscord = socialLinks && typeof socialLinks === 'object' ? socialLinks.discord : undefined;
  if (socialDiscord !== undefined && String(socialDiscord).trim() !== '') {
    const base = extractDiscordBase(socialDiscord);
    if (base.toLowerCase() !== targetLower) {
      return {
        valid: false,
        field: 'socialLinks.discord',
        message: `Règle DWT : le lien Discord ("${socialDiscord}") doit correspondre exactement à votre Gamertag DWT ("${cleanGamertag}").`
      };
    }
  }

  const normalizedGamesMap = normalizeGameNicknames(gameNicknames);
  for (const [game, nick] of Object.entries(normalizedGamesMap)) {
    const cleanNick = String(nick || '').trim();
    if (cleanNick !== '' && cleanNick.toLowerCase() !== targetLower) {
      return {
        valid: false,
        field: 'gameNicknames',
        game,
        message: `Règle DWT : votre pseudo sur ${game} ("${cleanNick}") doit être identique à votre Gamertag DWT ("${cleanGamertag}") et à votre Discord.`
      };
    }
  }

  return { valid: true };
};

/**
 * Calcule le statut complet de conformité d'identité unifiée pour un utilisateur donné.
 */
const getUnifiedNicknameStatus = (user) => {
  const cleanGamertag = String(user?.gamertag || '').trim();
  const targetLower = cleanGamertag.toLowerCase();
  const discordRaw = String(user?.discordTag || user?.socialLinks?.discord || '').trim();
  const discordBase = extractDiscordBase(discordRaw);
  const discordMatched = Boolean(
    cleanGamertag && discordBase && discordBase.toLowerCase() === targetLower
  );

  const selectedGames = Array.isArray(user?.gamesPlayed) && user.gamesPlayed.length > 0
    ? user.gamesPlayed
    : (user?.favoriteGame ? [user.favoriteGame] : []);

  const gameNicknames = normalizeGameNicknames(user?.gameNicknames);

  const mismatchedGames = [];
  const missingGames = [];
  for (const game of selectedGames) {
    const nick = String(gameNicknames[game] || '').trim();
    if (!nick) {
      missingGames.push(game);
    } else if (nick.toLowerCase() !== targetLower) {
      mismatchedGames.push({ game, nick });
    }
  }

  for (const [game, nick] of Object.entries(gameNicknames)) {
    const cleanNick = String(nick || '').trim();
    if (
      cleanNick &&
      cleanNick.toLowerCase() !== targetLower &&
      !mismatchedGames.some((m) => m.game === game)
    ) {
      mismatchedGames.push({ game, nick: cleanNick });
    }
  }

  const allGamesAligned =
    selectedGames.length > 0 &&
    missingGames.length === 0 &&
    mismatchedGames.length === 0;

  return {
    gamertag: cleanGamertag,
    discordRaw,
    discordBase,
    discordMatched,
    selectedGames,
    missingGames,
    mismatchedGames,
    allGamesAligned,
    compliant: Boolean(cleanGamertag && discordMatched && allGamesAligned)
  };
};

module.exports = {
  ALLOWED_GAMES,
  extractDiscordBase,
  normalizeGameNicknames,
  validateUnifiedNickname,
  getUnifiedNicknameStatus
};
