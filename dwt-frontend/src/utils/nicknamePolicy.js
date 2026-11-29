/**
 * Politique officielle du Pseudo Unifié Dark Wolf Team (DWT) - Client
 * Le pseudonyme du membre/joueur doit être identique dans :
 * 1) Son Espace Joueur DWT
 * 2) Son compte Discord officiel
 * 3) Tous les jeux auxquels il participe
 */

export const ALLOWED_GAMES = [
  'Valorant',
  'League of Legends',
  'CS2',
  'eFootball',
  'FIFA / EA FC',
  'Blood Strike',
  'Rocket League',
  'PUBG Mobile'
];

export const IN_GAME_ROLES = [
  'Duelist / Entry',
  'IGL / Capitaine',
  'Support / Controller',
  'Initiator / Recon',
  'Sniper / AWP',
  'Mid / Carry',
  'Attaquant / Buteur',
  'Défenseur / Gardien',
  'Polyvalent'
];

export const extractDiscordBase = (raw = '') => {
  const clean = String(raw || '').trim().replace(/^@+/, '');
  if (!clean) return '';
  return clean.split('#')[0].trim();
};

export const computeUnifiedNicknameCheck = ({
  gamertag = '',
  discordTag = '',
  socialLinks = {},
  gamesPlayed = [],
  favoriteGame = '',
  gameNicknames = {}
} = {}) => {
  const cleanGamertag = String(gamertag || '').trim();
  const targetLower = cleanGamertag.toLowerCase();
  const discordRaw = String(discordTag || socialLinks?.discord || '').trim();
  const discordBase = extractDiscordBase(discordRaw);
  const errors = [];

  const discordHasValue = discordRaw !== '';
  const discordMatched = Boolean(
    cleanGamertag && discordHasValue && discordBase.toLowerCase() === targetLower
  );

  if (discordHasValue && cleanGamertag && !discordMatched) {
    errors.push(
      `Votre Discord ("${discordRaw}") doit porter exactement le même pseudo que votre Gamertag DWT ("${cleanGamertag}").`
    );
  }

  const activeGames = Array.isArray(gamesPlayed) && gamesPlayed.length > 0
    ? gamesPlayed
    : (favoriteGame ? [favoriteGame] : []);

  const nicknamesMap = gameNicknames && typeof gameNicknames === 'object' ? gameNicknames : {};
  const mismatchedGames = [];
  const missingGames = [];

  activeGames.forEach((game) => {
    const nick = String(nicknamesMap[game] || '').trim();
    if (!nick) {
      missingGames.push(game);
    } else if (nick.toLowerCase() !== targetLower) {
      mismatchedGames.push({ game, nick });
      errors.push(
        `Votre pseudo sur ${game} ("${nick}") doit être identique à votre Gamertag DWT ("${cleanGamertag}").`
      );
    }
  });

  Object.entries(nicknamesMap).forEach(([game, nick]) => {
    const cleanNick = String(nick || '').trim();
    if (
      cleanNick &&
      cleanGamertag &&
      cleanNick.toLowerCase() !== targetLower &&
      !mismatchedGames.some((m) => m.game === game)
    ) {
      mismatchedGames.push({ game, nick: cleanNick });
      errors.push(
        `Votre pseudo sur ${game} ("${cleanNick}") doit correspondre à "${cleanGamertag}".`
      );
    }
  });

  const allGamesAligned =
    activeGames.length > 0 &&
    missingGames.length === 0 &&
    mismatchedGames.length === 0;

  return {
    gamertag: cleanGamertag,
    discordRaw,
    discordBase,
    discordHasValue,
    discordMatched,
    activeGames,
    missingGames,
    mismatchedGames,
    allGamesAligned,
    hasMismatch: errors.length > 0,
    compliant: Boolean(cleanGamertag.length >= 2 && discordMatched && allGamesAligned),
    errors
  };
};
