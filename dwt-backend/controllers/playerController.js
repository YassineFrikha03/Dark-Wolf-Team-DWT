const Player = require('../models/Player');
const User = require('../models/User');
const Game = require('../models/Game');
const PlayerPerformance = require('../models/PlayerPerformance');
const Message = require('../models/Message');
const Notification = require('../models/Notification');

const escapeRegex = (str = '') => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeGameToken = (g = '') => {
  const clean = String(g || '').trim().toLowerCase();
  if (!clean) return '';
  if (clean.includes('efootball') || clean.includes('pes')) return 'efootball';
  if (clean.includes('fc 2') || clean.includes('ea sports fc') || clean.includes('fifa') || clean === 'fc') {
    return 'easportsfc';
  }
  if (clean.includes('counter') || clean === 'cs2' || clean === 'cs') return 'cs2';
  if (clean.includes('call of duty') || clean === 'cod' || clean.includes('warzone')) return 'callofduty';
  if (clean.includes('pubg')) return 'pubgmobile';
  if (clean.includes('league of legends') || clean === 'lol') return 'leagueoflegends';
  return clean.replace(/[^a-z0-9]/g, '');
};

const pickBestAvatar = (userAvatar = '', playerAvatar = '') => {
  const uAv = String(userAvatar || '').trim();
  const pAv = String(playerAvatar || '').trim();
  if (uAv && uAv.includes('/uploads/')) return uAv;
  if (pAv && pAv.includes('/uploads/')) return pAv;
  if (uAv && !uAv.includes('photo-1566492031773')) return uAv;
  if (pAv && !pAv.includes('photo-1566492031773')) return pAv;
  return pAv || uAv || '';
};

/**
 * Construit l'annuaire complet et unifie de tous les membres depuis MongoDB
 * en croisant les collections Player, User, PlayerPerformance et Game.
 */
const buildUnifiedMembersFromDB = async () => {
  const [rosterDocs, userDocs, perfDocs, gameDocs] = await Promise.all([
    Player.find({ isActive: true }).sort({ game: 1, isStarter: -1, createdAt: 1 }).lean(),
    User.find({ isActive: { $ne: false }, isExpelled: { $ne: true } })
      .select(
        'gamertag realName nationality avatar bio role favoriteGame gamesPlayed inGameRole discordTag socialLinks wolfRank wolfPoints wolfXP unifiedNicknameConfirmed createdAt'
      )
      .sort({ createdAt: 1 })
      .lean(),
    PlayerPerformance.find()
      .select('gamertagLower game stats.rating stats.kills stats.deaths stats.assists report.grade')
      .lean(),
    Game.find({ isActive: true }).sort({ order: 1, createdAt: 1 }).select('name slug logo color posterImage').lean()
  ]);

  // Associer les noms canoniques des jeux actifs en base
  const canonicalGameByToken = new Map();
  gameDocs.forEach((g) => {
    const tok = normalizeGameToken(g.name);
    if (tok && !canonicalGameByToken.has(tok)) {
      canonicalGameByToken.set(tok, g.name);
    }
  });

  const resolveCanonicalGame = (rawName = '') => {
    const trimmed = String(rawName || '').trim();
    if (!trimmed) return '';
    const tok = normalizeGameToken(trimmed);
    return canonicalGameByToken.get(tok) || trimmed;
  };

  // Regrouper les vraies performances par joueur
  const perfByTag = new Map();
  perfDocs.forEach((pf) => {
    const key = String(pf.gamertagLower || '').trim().toLowerCase();
    if (!key) return;
    if (!perfByTag.has(key)) perfByTag.set(key, []);
    perfByTag.get(key).push(pf);
  });

  const userByTag = new Map();
  userDocs.forEach((u) => {
    const key = String(u.gamertag || '').trim().toLowerCase();
    if (key) userByTag.set(key, u);
  });

  const mergedMap = new Map();

  // 1. Integrer d'abord tous les joueurs actifs du Roster Officiel (collection Player)
  for (const p of rosterDocs) {
    const tag = String(p.gamertag || '').trim();
    if (!tag) continue;
    const key = tag.toLowerCase();
    const linkedUser = userByTag.get(key) || null;
    if (linkedUser && linkedUser.isExpelled) continue;

    const primaryGame = resolveCanonicalGame(p.game || linkedUser?.favoriteGame || 'Valorant');
    const extraGames = Array.isArray(linkedUser?.gamesPlayed)
      ? linkedUser.gamesPlayed.map(resolveCanonicalGame).filter(Boolean)
      : [];
    const allGames = Array.from(new Set([primaryGame, ...extraGames].filter(Boolean)));

    const perfs = perfByTag.get(key) || [];
    const matchesAnalyzed = perfs.length || Number(p.stats?.matchesPlayed || 0);
    const avgRating =
      perfs.length > 0
        ? Number((perfs.reduce((acc, item) => acc + Number(item.stats?.rating || 0), 0) / perfs.length).toFixed(2))
        : null;
    const bestGrade =
      perfs.find((x) => x.report?.grade === 'S')?.report?.grade ||
      perfs.find((x) => x.report?.grade === 'A')?.report?.grade ||
      perfs[0]?.report?.grade ||
      '';

    const isStaffAccount = linkedUser?.role === 'admin' || linkedUser?.role === 'moderator';

    mergedMap.set(key, {
      _id: String(p._id),
      playerId: String(p._id),
      userId: linkedUser ? String(linkedUser._id) : null,
      gamertag: linkedUser?.gamertag || tag,
      realName: linkedUser?.realName || p.realName || '',
      nationality: linkedUser?.nationality || (p.nationality && p.nationality !== 'FR' ? p.nationality : '') || '',
      avatar: pickBestAvatar(linkedUser?.avatar, p.avatar),
      bio: linkedUser?.bio || p.bio || '',
      memberCategory: isStaffAccount ? 'staff' : 'roster',
      accountRole: linkedUser?.role || 'player',
      role: p.role || linkedUser?.inGameRole || 'Titulaire',
      game: primaryGame,
      gamesPlayed: allGames,
      rank: p.rank && p.rank !== 'Non classé' ? p.rank : (linkedUser?.wolfRank ? `Wolf ${linkedUser.wolfRank}` : ''),
      isStarter: Boolean(p.isStarter),
      wolfRank: linkedUser?.wolfRank || 'Scout',
      wolfPoints: Number(linkedUser?.wolfPoints ?? 150),
      wolfXP: Number(linkedUser?.wolfXP ?? 150),
      unifiedNicknameConfirmed: Boolean(linkedUser?.unifiedNicknameConfirmed),
      socialLinks: {
        discord: linkedUser?.discordTag || linkedUser?.socialLinks?.discord || p.socialLinks?.discord || '',
        twitch: linkedUser?.socialLinks?.twitch || p.socialLinks?.twitch || '',
        youtube: linkedUser?.socialLinks?.youtube || p.socialLinks?.youtube || '',
        twitter: linkedUser?.socialLinks?.twitter || p.socialLinks?.twitter || ''
      },
      liveStats: {
        matchesAnalyzed,
        avgRating,
        bestGrade,
        winRate: p.stats?.winRate || ''
      },
      joinedAt: linkedUser?.createdAt || p.createdAt
    });
  }

  // 2. Integrer tous les autres comptes Membres / Joueurs / Staff de la collection User non encore presents
  for (const u of userDocs) {
    const tag = String(u.gamertag || '').trim();
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (mergedMap.has(key)) continue;

    const isStaff = u.role === 'admin' || u.role === 'moderator';
    const isOfficialPlayer = u.role === 'player';
    const memberCategory = isStaff ? 'staff' : isOfficialPlayer ? 'roster' : 'community';

    const primaryGame = resolveCanonicalGame(
      u.favoriteGame || (Array.isArray(u.gamesPlayed) && u.gamesPlayed[0]) || 'Valorant'
    );
    const extraGames = Array.isArray(u.gamesPlayed)
      ? u.gamesPlayed.map(resolveCanonicalGame).filter(Boolean)
      : [];
    const allGames = Array.from(new Set([primaryGame, ...extraGames].filter(Boolean)));

    const perfs = perfByTag.get(key) || [];
    const avgRating =
      perfs.length > 0
        ? Number((perfs.reduce((acc, item) => acc + Number(item.stats?.rating || 0), 0) / perfs.length).toFixed(2))
        : null;
    const bestGrade =
      perfs.find((x) => x.report?.grade === 'S')?.report?.grade ||
      perfs.find((x) => x.report?.grade === 'A')?.report?.grade ||
      perfs[0]?.report?.grade ||
      '';

    mergedMap.set(key, {
      _id: String(u._id),
      playerId: null,
      userId: String(u._id),
      gamertag: tag,
      realName: u.realName || '',
      nationality: u.nationality || '',
      avatar: pickBestAvatar(u.avatar, ''),
      bio: u.bio || 'Membre officiel de la Dark Wolf Team.',
      memberCategory,
      accountRole: u.role || 'user',
      role:
        u.inGameRole ||
        (isStaff
          ? u.role === 'admin'
            ? 'Fondateur / Admin DWT'
            : 'Staff / Moderateur'
          : isOfficialPlayer
            ? 'Joueur Officiel'
            : 'Membre de la Meute'),
      game: primaryGame,
      gamesPlayed: allGames,
      rank: u.wolfRank ? `Rang ${u.wolfRank}` : 'Membre Actif',
      isStarter: isOfficialPlayer,
      wolfRank: u.wolfRank || 'Cub',
      wolfPoints: Number(u.wolfPoints ?? 150),
      wolfXP: Number(u.wolfXP ?? 150),
      unifiedNicknameConfirmed: Boolean(u.unifiedNicknameConfirmed),
      socialLinks: {
        discord: u.discordTag || u.socialLinks?.discord || '',
        twitch: u.socialLinks?.twitch || '',
        youtube: u.socialLinks?.youtube || '',
        twitter: u.socialLinks?.twitter || ''
      },
      liveStats: {
        matchesAnalyzed: perfs.length,
        avgRating,
        bestGrade,
        winRate: ''
      },
      joinedAt: u.createdAt
    });
  }

  // Tri : Staff & Joueurs Officiels titulaires en premier, puis points Wolf Pack / ordre alphabetique
  const categoryOrder = { roster: 1, staff: 2, community: 3 };
  const allMembers = Array.from(mergedMap.values()).sort((a, b) => {
    const catDiff = (categoryOrder[a.memberCategory] || 9) - (categoryOrder[b.memberCategory] || 9);
    if (catDiff !== 0) return catDiff;
    if (a.isStarter !== b.isStarter) return a.isStarter ? -1 : 1;
    if ((b.wolfPoints || 0) !== (a.wolfPoints || 0)) return (b.wolfPoints || 0) - (a.wolfPoints || 0);
    return a.gamertag.localeCompare(b.gamertag);
  });

  // Calcul des compteurs reels par jeu depuis la base de donnees
  const countsByGame = {};
  const rosterCountsByGame = {};
  const gameSet = new Set(gameDocs.map((g) => g.name));

  allMembers.forEach((m) => {
    const mGames = Array.isArray(m.gamesPlayed) && m.gamesPlayed.length > 0 ? m.gamesPlayed : [m.game];
    mGames.filter(Boolean).forEach((gName) => {
      gameSet.add(gName);
      countsByGame[gName] = (countsByGame[gName] || 0) + 1;
      if (m.memberCategory === 'roster' || m.memberCategory === 'staff') {
        rosterCountsByGame[gName] = (rosterCountsByGame[gName] || 0) + 1;
      }
    });
  });

  const summary = {
    totalMembers: allMembers.length,
    rosterPlayersCount: allMembers.filter((m) => m.memberCategory === 'roster').length,
    staffCount: allMembers.filter((m) => m.memberCategory === 'staff').length,
    communityCount: allMembers.filter((m) => m.memberCategory === 'community').length,
    gamesCount: gameSet.size,
    countsByGame,
    rosterCountsByGame
  };

  return {
    allMembers,
    summary,
    games: Array.from(gameSet)
  };
};

// @desc    Annuaire complet de TOUS les membres de la base de donnees (Joueurs Roster + Staff + Communaute)
// @route   GET /api/players/members
// @access  Public
const getAllMembersDirectory = async (req, res, next) => {
  try {
    const { category, game, search } = req.query;
    const { allMembers, summary, games } = await buildUnifiedMembersFromDB();

    let filtered = allMembers;

    if (category && category !== 'all') {
      filtered = filtered.filter((m) => m.memberCategory === category);
    }

    if (game && game.toLowerCase() !== 'all') {
      const targetTok = normalizeGameToken(game);
      filtered = filtered.filter((m) => {
        const list = Array.isArray(m.gamesPlayed) && m.gamesPlayed.length > 0 ? m.gamesPlayed : [m.game];
        return list.some((g) => normalizeGameToken(g) === targetTok);
      });
    }

    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      filtered = filtered.filter(
        (m) =>
          (m.gamertag || '').toLowerCase().includes(q) ||
          (m.realName || '').toLowerCase().includes(q) ||
          (m.role || '').toLowerCase().includes(q) ||
          (m.game || '').toLowerCase().includes(q)
      );
    }

    res.status(200).json({
      success: true,
      count: filtered.length,
      summary,
      games,
      members: filtered
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Obtenir tous les joueurs du roster officiel (enrichis avec leur profil User en base)
// @route   GET /api/players
// @access  Public
const getPlayers = async (req, res, next) => {
  try {
    const { game, isStarter, search } = req.query;
    const query = { isActive: true };

    if (game) {
      query.game = { $regex: new RegExp(escapeRegex(game), 'i') };
    }
    if (isStarter !== undefined) {
      query.isStarter = isStarter === 'true';
    }
    if (search) {
      query.$or = [
        { gamertag: { $regex: escapeRegex(search), $options: 'i' } },
        { realName: { $regex: escapeRegex(search), $options: 'i' } },
        { role: { $regex: escapeRegex(search), $options: 'i' } }
      ];
    }

    const [players, users] = await Promise.all([
      Player.find(query).sort({ game: 1, isStarter: -1, createdAt: 1 }).lean(),
      User.find({ isActive: { $ne: false }, isExpelled: { $ne: true } })
        .select('gamertag realName nationality avatar bio wolfRank wolfPoints gamesPlayed inGameRole discordTag socialLinks')
        .lean()
    ]);

    const userByTag = new Map();
    users.forEach((u) => {
      if (u.gamertag) userByTag.set(u.gamertag.trim().toLowerCase(), u);
    });

    const enrichedPlayers = players.map((p) => {
      const u = userByTag.get(String(p.gamertag || '').trim().toLowerCase());
      if (!u) return p;
      return {
        ...p,
        realName: u.realName || p.realName || '',
        nationality: u.nationality || p.nationality || '',
        avatar: pickBestAvatar(u.avatar, p.avatar),
        bio: u.bio || p.bio || '',
        wolfRank: u.wolfRank || 'Scout',
        wolfPoints: Number(u.wolfPoints ?? 150),
        gamesPlayed: Array.isArray(u.gamesPlayed) && u.gamesPlayed.length > 0 ? u.gamesPlayed : [p.game]
      };
    });

    res.status(200).json({
      success: true,
      count: enrichedPlayers.length,
      players: enrichedPlayers
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Obtenir un joueur par son ID ou Gamertag
// @route   GET /api/players/:id
// @access  Public
const getPlayerById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let player;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      player = await Player.findById(id);
    } else {
      player = await Player.findOne({ gamertag: new RegExp(`^${escapeRegex(id)}$`, 'i') });
    }

    if (!player) {
      return res.status(404).json({
        success: false,
        message: 'Joueur introuvable'
      });
    }

    res.status(200).json({
      success: true,
      player
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Creer un joueur et synchroniser avec la collection User
// @route   POST /api/players
// @access  Prive (Admin/Moderateur)
const createPlayer = async (req, res, next) => {
  try {
    const player = await Player.create(req.body);

    try {
      const cleanGamertag = player.gamertag.trim();
      let userAccount = await User.findOne({
        $or: [
          { gamertag: { $regex: new RegExp(`^${escapeRegex(cleanGamertag)}$`, 'i') } },
          ...(req.body.email ? [{ email: req.body.email.toLowerCase().trim() }] : [])
        ]
      });

      if (userAccount) {
        if (userAccount.role === 'user') userAccount.role = 'player';
        if (player.game) userAccount.favoriteGame = player.game;
        if (player.role) userAccount.inGameRole = player.role;
        if (player.realName) userAccount.realName = player.realName;
        if (player.avatar && (!userAccount.avatar || userAccount.avatar.includes('unsplash'))) {
          userAccount.avatar = player.avatar;
        }
        await userAccount.save({ validateBeforeSave: false });
      } else {
        const generatedEmail = (
          req.body.email || `${cleanGamertag.toLowerCase().replace(/[^a-z0-9]/g, '')}@darkwolfteam.com`
        ).trim();
        const tempPassword = 'DWT2026!player';
        userAccount = await User.create({
          gamertag: cleanGamertag,
          email: generatedEmail,
          password: tempPassword,
          role: 'player',
          favoriteGame: player.game || 'Valorant',
          gamesPlayed: player.game ? [player.game] : ['Valorant'],
          inGameRole: player.role || '',
          realName: player.realName || '',
          avatar:
            player.avatar ||
            'https://images.unsplash.com/photo-1566492031773-4f4e44671857?auto=format&fit=crop&w=400&q=80',
          bio: player.bio || `Joueur officiel de la meute Dark Wolf Team sur ${player.game || 'Esport'}.`
        });
      }

      let adminSenderId = req.user?._id;
      if (!adminSenderId) {
        const adminUser = await User.findOne({ role: 'admin' });
        if (adminUser) adminSenderId = adminUser._id;
      }

      if (adminSenderId && userAccount?._id) {
        const welcomeMessage = `Bienvenue dans la meute Dark Wolf Team, ${cleanGamertag} ! Tu as ete ajoute au roster officiel ${player.game || ''} (${player.role || 'Joueur'}). Cet espace de messagerie prive te permet d echanger en direct avec le staff.`;

        await Message.create({
          sender: adminSenderId,
          receiver: userAccount._id,
          content: welcomeMessage
        });

        await Notification.create({
          recipient: userAccount._id,
          recipientRole: 'user',
          type: 'message',
          title: 'Bienvenue dans le roster officiel DWT',
          message: `Ton compte joueur sur ${player.game} est actif. Rejoins ton espace joueur et ta messagerie staff.`,
          metadata: { senderId: adminSenderId }
        }).catch((err) => console.error('Erreur notification nouveau joueur :', err.message));
      }
    } catch (syncErr) {
      console.error('Erreur synchronisation compte utilisateur pour le joueur :', syncErr.message);
    }

    res.status(201).json({
      success: true,
      message: 'Joueur ajoute au roster et synchronise en base de donnees avec succes.',
      player
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mettre a jour un joueur et synchroniser son compte User lie
// @route   PUT /api/players/:id
// @access  Prive (Admin/Moderateur)
const updatePlayer = async (req, res, next) => {
  try {
    const existing = await Player.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Joueur introuvable'
      });
    }

    const oldTag = existing.gamertag;
    const player = await Player.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    // Synchroniser les modifications vers le compte User associe
    try {
      const linkedUser = await User.findOne({
        gamertag: { $regex: new RegExp(`^${escapeRegex(oldTag)}$`, 'i') }
      });
      if (linkedUser) {
        if (player.gamertag && player.gamertag !== linkedUser.gamertag) {
          const conflict = await User.findOne({
            gamertag: { $regex: new RegExp(`^${escapeRegex(player.gamertag)}$`, 'i') },
            _id: { $ne: linkedUser._id }
          });
          if (!conflict) linkedUser.gamertag = player.gamertag;
        }
        if (player.game) linkedUser.favoriteGame = player.game;
        if (player.role) linkedUser.inGameRole = player.role;
        if (player.realName) linkedUser.realName = player.realName;
        if (player.avatar) linkedUser.avatar = player.avatar;
        if (player.bio) linkedUser.bio = player.bio;
        if (player.isActive === false && linkedUser.role === 'player') {
          linkedUser.role = 'user';
        } else if (player.isActive === true && linkedUser.role === 'user') {
          linkedUser.role = 'player';
        }
        await linkedUser.save({ validateBeforeSave: false });
      }
    } catch (syncErr) {
      console.error('Erreur synchronisation mise a jour Player -> User :', syncErr.message);
    }

    res.status(200).json({
      success: true,
      message: 'Profil du joueur mis a jour et synchronise avec succes',
      player
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Supprimer un joueur du roster et mettre a jour son statut User
// @route   DELETE /api/players/:id
// @access  Prive (Admin)
const deletePlayer = async (req, res, next) => {
  try {
    const player = await Player.findByIdAndDelete(req.params.id);
    if (!player) {
      return res.status(404).json({
        success: false,
        message: 'Joueur introuvable'
      });
    }

    await User.updateOne(
      {
        gamertag: { $regex: new RegExp(`^${escapeRegex(player.gamertag)}$`, 'i') },
        role: 'player'
      },
      { $set: { role: 'user' } }
    ).catch(() => {});

    res.status(200).json({
      success: true,
      message: 'Joueur retire du roster DWT'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Liste des jeux distincts dans les rosters et comptes membres
// @route   GET /api/players/games/list
// @access  Public
const getDistinctGames = async (req, res, next) => {
  try {
    const { games } = await buildUnifiedMembersFromDB();
    res.status(200).json({
      success: true,
      games
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  normalizeGameToken,
  buildUnifiedMembersFromDB,
  getAllMembersDirectory,
  getPlayers,
  getPlayerById,
  createPlayer,
  updatePlayer,
  deletePlayer,
  getDistinctGames
};
