const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const Player = require('../models/Player');
const Application = require('../models/Application');
const { clearAuthUserCache } = require('../middlewares/auth');
const generateSecurityCode = require('../utils/generateCode');
const {
  validateUnifiedNickname,
  getUnifiedNicknameStatus,
  normalizeGameNicknames
} = require('../utils/nicknamePolicy');
const {
  sendWelcomeEmail,
  sendAdminNewUserAlert,
  sendPasswordResetCodeEmail,
  sendLoginAlertEmail,
  sendRecruitmentInviteEmail
} = require('../config/mailer');

// Générateur de token JWT (Expiration stricte après 12 heures)
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'dark_wolf_team_secret_key_2026', {
    expiresIn: process.env.JWT_EXPIRE || '12h'
  });
};

const readLiveAdminEmail = () => {
  try {
    const envPath = path.join(__dirname, '..', '.env');
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8');
      const match = content.match(/^ADMIN_EMAIL\s*=\s*(.+)$/m);
      if (match && match[1]) {
        const cleaned = match[1].trim().replace(/^["']|["']$/g, '').trim().toLowerCase();
        if (cleaned) {
          process.env.ADMIN_EMAIL = cleaned;
          return cleaned;
        }
      }
    }
  } catch (_) {}
  return String(process.env.ADMIN_EMAIL || '').trim().replace(/^["']|["']$/g, '').toLowerCase();
};

const splitRealNameParts = (rawRealName = '', gamertag = '') => {
  const cleanFull = String(rawRealName || '').trim().replace(/\s+/g, ' ');
  const cleanTag = String(gamertag || '').trim().toLowerCase();
  if (!cleanFull || (cleanTag && cleanFull.toLowerCase() === cleanTag)) {
    return { firstName: '', lastName: '', realName: '' };
  }
  const parts = cleanFull.split(' ');
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '', realName: cleanFull };
  }
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
    realName: cleanFull
  };
};

// @desc    Inscription d'un nouvel utilisateur
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res, next) => {
  try {
    const { gamertag, email, password, acceptedRules } = req.body;

    if (!gamertag || !email) {
      return res.status(400).json({
        success: false,
        message: 'Veuillez renseigner un nom / pseudo et une adresse email'
      });
    }

    if (!acceptedRules) {
      return res.status(400).json({
        success: false,
        message: "Vous devez lire et accepter les regles officielles de la Dark Wolf Team avant de vous inscrire ou postuler."
      });
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanGamertag = gamertag.trim();

    // Empecher la reinscription d'un membre definitivement exclu (7 avertissements)
    const expelledAccount = await User.findOne({ email: cleanEmail, isExpelled: true });
    if (expelledAccount) {
      return res.status(403).json({
        success: false,
        message: "Ce compte a ete definitivement exclu de l'equipe suite a 7 avertissements."
      });
    }

    // Verification si l'email existe deja
    const emailExists = await User.findOne({ email: cleanEmail });
    if (emailExists) {
      return res.status(400).json({
        success: false,
        message: 'Cette adresse email possède déjà un compte joueur actif. Veuillez vous connecter directement.'
      });
    }

    // Regle de recrutement : L'inscription est reservee aux candidats acceptes par le staff
    const acceptedApp = await Application.findOne({
      email: cleanEmail,
      status: 'accepted'
    });

    if (!acceptedApp) {
      // Envoi automatique de l'email officiel contenant le formulaire de recrutement
      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5190';
      const recruitmentUrl = `${frontendUrl}/recrutement?email=${encodeURIComponent(cleanEmail)}&gamertag=${encodeURIComponent(cleanGamertag)}`;

      sendRecruitmentInviteEmail(cleanEmail, recruitmentUrl).catch((err) =>
        console.error('Erreur envoi email invitation recrutement :', err.message)
      );

      return res.status(403).json({
        success: false,
        needsRecruitment: true,
        message: "L'inscription directe est fermée aux personnes n'ayant pas passé le test de sélection. Un email officiel contenant le formulaire de recrutement vient de vous être envoyé pour déposer votre dossier.",
        recruitmentUrl,
        email: cleanEmail
      });
    }

    // Le candidat est accepté : générer ou utiliser le mot de passe du dossier
    const generatedPassword = password || acceptedApp.generatedPassword || ('DWT-' + crypto.randomBytes(4).toString('hex').toUpperCase());

    // S'assurer que le gamertag est unique pour ne pas bloquer
    let finalGamertag = cleanGamertag;
    let suffix = 1;
    while (await User.findOne({ gamertag: { $regex: new RegExp(`^${finalGamertag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') } })) {
      suffix++;
      finalGamertag = `${cleanGamertag}_${suffix}`;
    }

    // Creer le compte
    const appNameParts = splitRealNameParts(req.body.realName || acceptedApp.realName || '', finalGamertag);
    const user = await User.create({
      gamertag: finalGamertag,
      email: cleanEmail,
      password: generatedPassword,
      role: 'player',
      firstName: String(req.body.firstName || appNameParts.firstName || '').trim(),
      lastName: String(req.body.lastName || appNameParts.lastName || '').trim(),
      realName: appNameParts.realName,
      phone: String(req.body.phone || acceptedApp.phone || '').trim(),
      discordTag: acceptedApp.discordTag || '',
      favoriteGame: acceptedApp.game || 'Valorant',
      acceptedTeamRulesAt: acceptedApp.acceptedRulesAt || new Date()
    });

    const token = generateToken(user._id);

    // Envoi des emails asynchrones sans bloquer la réponse
    sendWelcomeEmail(user).catch((err) =>
      console.error('Erreur email bienvenue :', err.message)
    );
    sendAdminNewUserAlert(user).catch((err) =>
      console.error('Erreur email admin :', err.message)
    );

    res.status(201).json({
      success: true,
      message: 'Compte validé et créé avec succès ! Bienvenue chez Dark Wolf Team',
      token,
      user: {
        id: user._id,
        gamertag: user.gamertag,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        bio: user.bio,
        discordTag: user.discordTag
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Connexion d'un utilisateur
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res, next) => {
  try {
    const { identifier, email, password } = req.body;
    const rawLoginId = (identifier || email || '').trim();

    if (!rawLoginId || !password) {
      return res.status(400).json({
        success: false,
        message: 'Veuillez fournir votre email (ou pseudo) et votre mot de passe'
      });
    }

    // Recherche par email OU par gamertag (insensible a la casse)
    const escapedGamertag = rawLoginId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let user = await User.findOne({
      $or: [
        { email: rawLoginId.toLowerCase() },
        { gamertag: { $regex: new RegExp(`^${escapedGamertag}$`, 'i') } }
      ]
    }).select('+password');

    const cleanPassword = typeof password === 'string' ? password.trim() : password;

    // Si le compte utilisateur n'a pas été trouvé directement, vérifier si c'est un candidat accepté avec mot de passe généré
    if (!user) {
      const acceptedApp = await Application.findOne({
        email: rawLoginId.toLowerCase(),
        status: 'accepted'
      });

      if (acceptedApp && acceptedApp.generatedPassword === cleanPassword) {
        // Auto-création sécurisée du compte joueur manquant
        let finalGamertag = acceptedApp.gamertag.trim();
        let suffix = 1;
        while (await User.findOne({ gamertag: { $regex: new RegExp(`^${finalGamertag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') } })) {
          suffix++;
          finalGamertag = `${acceptedApp.gamertag.trim()}_${suffix}`;
        }

        const loginAppParts = splitRealNameParts(acceptedApp.realName || '', finalGamertag);
        user = await User.create({
          gamertag: finalGamertag,
          email: acceptedApp.email.toLowerCase().trim(),
          password: cleanPassword,
          role: 'player',
          firstName: loginAppParts.firstName,
          lastName: loginAppParts.lastName,
          realName: loginAppParts.realName,
          phone: acceptedApp.phone || '',
          discordTag: acceptedApp.discordTag || '',
          favoriteGame: acceptedApp.game || 'Valorant',
          bio: `Joueur officiel Dark Wolf Team sur ${acceptedApp.game}.`
        });
      } else {
        return res.status(401).json({
          success: false,
          message: 'Identifiants incorrects'
        });
      }
    }

    // Verification du mot de passe
    let isMatch = await user.matchPassword(cleanPassword);
    if (!isMatch && typeof password === 'string' && password !== cleanPassword) {
      isMatch = await user.matchPassword(password);
    }

    // Réconciliation mot de passe : si le mot de passe correspond au mot de passe généré officiel de sa candidature acceptée
    if (!isMatch && user.email) {
      const acceptedApp = await Application.findOne({
        email: user.email.toLowerCase(),
        status: 'accepted',
        generatedPassword: cleanPassword
      });
      if (acceptedApp) {
        user.password = cleanPassword;
        user.role = 'player';
        await user.save();
        isMatch = true;
      }
    }

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Identifiants incorrects'
      });
    }

    if (user.isExpelled) {
      return res.status(403).json({
        success: false,
        code: 'PLAYER_EXPELLED',
        message: "Vous avez accumule 7 avertissements et avez ete definitivement exclu de la Dark Wolf Team."
      });
    }

    if (
      user.role !== 'admin' &&
      user.spaceSuspendedUntil &&
      new Date(user.spaceSuspendedUntil) > new Date()
    ) {
      return res.status(403).json({
        success: false,
        code: 'SPACE_SUSPENDED',
        spaceSuspendedUntil: user.spaceSuspendedUntil,
        message: `Votre Espace Joueur est temporairement ferme pendant 2 semaines suite a 5 avertissements (reouverture le ${new Date(
          user.spaceSuspendedUntil
        ).toLocaleDateString('fr-FR')}).`
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Votre compte a été suspendu par l\'administration'
      });
    }

    // Synchronisation automatique du rôle admin si l'email correspond à ADMIN_EMAIL dans .env
    const configuredAdminEmail = readLiveAdminEmail();
    if (
      configuredAdminEmail &&
      user.email &&
      user.email.toLowerCase().trim() === configuredAdminEmail &&
      user.role !== 'admin'
    ) {
      user.role = 'admin';
      clearAuthUserCache(user._id);
    }

    // Mise à jour de la dernière connexion
    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const token = generateToken(user._id);

    // Optionnel : Notification par email de la connexion
    if (process.env.NOTIFY_ON_LOGIN === 'true') {
      const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
      const agent = req.headers['user-agent'];
      sendLoginAlertEmail(user, ip, agent).catch((err) =>
        console.error('Erreur alerte login :', err.message)
      );
    }

    res.status(200).json({
      success: true,
      message: `Ravi de te revoir, ${user.gamertag} !`,
      token,
      user: {
        id: user._id,
        gamertag: user.gamertag,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        bio: user.bio,
        discordTag: user.discordTag,
        favoriteGame: user.favoriteGame,
        socialLinks: user.socialLinks,
        firstName: user.firstName || splitRealNameParts(user.realName, user.gamertag).firstName,
        lastName: user.lastName || splitRealNameParts(user.realName, user.gamertag).lastName,
        realName: splitRealNameParts(user.realName, user.gamertag).realName,
        nationality: user.nationality,
        phone: user.phone || '',
        shippingAddress: user.shippingAddress || {},
        inGameRole: user.inGameRole,
        gamesPlayed: user.gamesPlayed || [],
        gameNicknames: user.gameNicknames || {},
        unifiedNicknameConfirmed: Boolean(user.unifiedNicknameConfirmed),
        dailyCheckIn: user.dailyCheckIn,
        activityScores: user.activityScores,
        nicknameStatus: getUnifiedNicknameStatus(user),
        warningCount: user.warningCount || 0,
        matchBanUntil: user.matchBanUntil || null,
        spaceSuspendedUntil: user.spaceSuspendedUntil || null,
        isExpelled: Boolean(user.isExpelled)
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Obtenir le profil de l'utilisateur connecté
// @route   GET /api/auth/me
// @access  Privé
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Utilisateur introuvable' });
    }
    const configuredAdminEmail = readLiveAdminEmail();
    if (
      configuredAdminEmail &&
      user.email &&
      user.email.toLowerCase().trim() === configuredAdminEmail &&
      user.role !== 'admin'
    ) {
      user.role = 'admin';
      await user.save({ validateBeforeSave: false });
      clearAuthUserCache(user._id);
    }
    const userObj = user.toObject();
    const parsedName = splitRealNameParts(userObj.realName, userObj.gamertag);
    if (!userObj.firstName && parsedName.firstName) userObj.firstName = parsedName.firstName;
    if (!userObj.lastName && parsedName.lastName) userObj.lastName = parsedName.lastName;
    if (userObj.realName && !parsedName.realName) userObj.realName = '';
    userObj.nicknameStatus = getUnifiedNicknameStatus(userObj);
    res.status(200).json({
      success: true,
      user: userObj
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mettre à jour le profil de l'utilisateur connecté
// @route   PUT /api/auth/profile
// @access  Privé
const updateProfile = async (req, res, next) => {
  try {
    const {
      gamertag,
      bio,
      avatar,
      discordTag,
      favoriteGame,
      socialLinks,
      firstName,
      lastName,
      realName,
      nationality,
      phone,
      shippingAddress,
      inGameRole,
      gamesPlayed,
      gameNicknames,
      syncUnifiedNickname
    } = req.body;

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Utilisateur introuvable'
      });
    }

    const oldGamertag = user.gamertag;
    const targetGamertag = gamertag !== undefined ? String(gamertag).trim() : user.gamertag;

    const cleanGamesPlayed = Array.isArray(gamesPlayed)
      ? Array.from(new Set(gamesPlayed.map((g) => String(g || '').trim()).filter(Boolean)))
      : (user.gamesPlayed || []);

    const nextFavoriteGame = favoriteGame !== undefined ? String(favoriteGame).trim() : user.favoriteGame;
    if (nextFavoriteGame && !cleanGamesPlayed.includes(nextFavoriteGame)) {
      cleanGamesPlayed.unshift(nextFavoriteGame);
    }

    let nextDiscordTag = discordTag !== undefined ? String(discordTag).trim() : (user.discordTag || '');
    let nextSocialLinks = socialLinks !== undefined && socialLinks !== null
      ? { ...(user.socialLinks?.toObject ? user.socialLinks.toObject() : user.socialLinks), ...socialLinks }
      : (user.socialLinks?.toObject ? user.socialLinks.toObject() : (user.socialLinks || {}));

    let nextGameNicknames = gameNicknames !== undefined
      ? normalizeGameNicknames(gameNicknames)
      : normalizeGameNicknames(user.gameNicknames);

    if (syncUnifiedNickname === true && targetGamertag) {
      // Aligner automatiquement Discord et tous les jeux sélectionnés sur le Gamertag officiel DWT
      const existingDiscSuffix = nextDiscordTag.includes('#') ? `#${nextDiscordTag.split('#')[1]}` : '';
      nextDiscordTag = `${targetGamertag}${existingDiscSuffix}`;
      nextSocialLinks.discord = nextDiscordTag;
      for (const g of cleanGamesPlayed) {
        nextGameNicknames[g] = targetGamertag;
      }
    }

    // Contrôle strict de la politique du Pseudo Unifié DWT (Espace = Discord = Jeux)
    const nicknameCheck = validateUnifiedNickname({
      gamertag: targetGamertag,
      discordTag: nextDiscordTag,
      socialLinks: nextSocialLinks,
      gameNicknames: nextGameNicknames
    });

    if (!nicknameCheck.valid) {
      return res.status(400).json({
        success: false,
        field: nicknameCheck.field,
        message: nicknameCheck.message
      });
    }

    // Si changement de gamertag, vérifier disponibilité (insensible à la casse)
    if (targetGamertag && targetGamertag.toLowerCase() !== (oldGamertag || '').toLowerCase()) {
      const escaped = targetGamertag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const existing = await User.findOne({
        _id: { $ne: user._id },
        gamertag: { $regex: new RegExp(`^${escaped}$`, 'i') }
      });
      if (existing) {
        return res.status(400).json({
          success: false,
          message: 'Ce gamertag est déjà utilisé par un autre membre'
        });
      }
      user.gamertag = targetGamertag;
    } else if (targetGamertag && targetGamertag !== user.gamertag) {
      user.gamertag = targetGamertag;
    }

    if (bio !== undefined) user.bio = String(bio);
    if (avatar !== undefined) user.avatar = String(avatar).trim();

    if (firstName !== undefined || lastName !== undefined || realName !== undefined) {
      const inFirst = firstName !== undefined ? String(firstName || '').trim() : '';
      const inLast = lastName !== undefined ? String(lastName || '').trim() : '';
      let composedRealName = '';
      if (firstName !== undefined || lastName !== undefined) {
        const finalFirst = firstName !== undefined ? inFirst : (user.firstName || '');
        const finalLast = lastName !== undefined ? inLast : (user.lastName || '');
        composedRealName = `${finalFirst} ${finalLast}`.trim();
        user.firstName = finalFirst;
        user.lastName = finalLast;
      } else {
        composedRealName = String(realName || '').trim().replace(/\s+/g, ' ');
        const parsed = splitRealNameParts(composedRealName, user.gamertag);
        user.firstName = parsed.firstName;
        user.lastName = parsed.lastName;
      }

      if (
        composedRealName &&
        user.gamertag &&
        composedRealName.toLowerCase() === user.gamertag.trim().toLowerCase()
      ) {
        return res.status(400).json({
          success: false,
          field: 'realName',
          message: 'Veuillez saisir votre vrai Nom et Prénom (et non votre pseudo / gamertag).'
        });
      }
      user.realName = composedRealName;
    }

    if (nationality !== undefined) user.nationality = String(nationality).trim();
    if (phone !== undefined) user.phone = String(phone).trim();
    if (shippingAddress && typeof shippingAddress === 'object') {
      user.shippingAddress = {
        address: String(shippingAddress.address ?? user.shippingAddress?.address ?? '').trim(),
        addressComplement: String(shippingAddress.addressComplement ?? user.shippingAddress?.addressComplement ?? '').trim(),
        city: String(shippingAddress.city ?? user.shippingAddress?.city ?? '').trim(),
        governorate: String(shippingAddress.governorate ?? user.shippingAddress?.governorate ?? '').trim(),
        postalCode: String(shippingAddress.postalCode ?? user.shippingAddress?.postalCode ?? '').trim(),
        country: String(shippingAddress.country ?? user.shippingAddress?.country ?? 'Tunisie').trim() || 'Tunisie'
      };
    }
    if (inGameRole !== undefined) user.inGameRole = String(inGameRole).trim();
    if (favoriteGame !== undefined) user.favoriteGame = nextFavoriteGame;
    user.discordTag = nextDiscordTag;
    user.socialLinks = nextSocialLinks;
    user.gamesPlayed = cleanGamesPlayed;
    user.gameNicknames = nextGameNicknames;
    user.markModified('gameNicknames');

    const nicknameStatus = getUnifiedNicknameStatus(user);
    user.unifiedNicknameConfirmed = nicknameStatus.compliant;

    let identityBonusAwarded = false;
    if (nicknameStatus.compliant && !user.certifiedIdentityRewarded) {
      user.certifiedIdentityRewarded = true;
      if (!user.wolfBadges.some((b) => b.id === 'unified_identity')) {
        user.wolfBadges.push({
          id: 'unified_identity',
          title: 'Identité Unifiée DWT',
          description: 'Pseudo identique certifié sur DWT, Discord et ses jeux officiels.',
          icon: 'Shield',
          unlockedAt: new Date()
        });
      }
      await user.addWolfReward(20, 25);
      identityBonusAwarded = true;
    } else {
      await user.save();
    }

    // Synchroniser la fiche joueur Roster si existante pour ce gamertag
    if (oldGamertag) {
      const escapedOld = oldGamertag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const rosterUpdate = {};
      if (user.gamertag && user.gamertag !== oldGamertag) rosterUpdate.gamertag = user.gamertag;
      if (avatar !== undefined && user.avatar) rosterUpdate.avatar = user.avatar;
      if (realName !== undefined && user.realName) rosterUpdate.realName = user.realName;
      if (nationality !== undefined && user.nationality) rosterUpdate.nationality = user.nationality;
      if (inGameRole !== undefined && user.inGameRole) rosterUpdate.role = user.inGameRole;
      if (Object.keys(rosterUpdate).length > 0) {
        await Player.updateMany(
          { gamertag: { $regex: new RegExp(`^${escapedOld}$`, 'i') } },
          { $set: rosterUpdate }
        ).catch(() => null);
      }
    }

    const userObj = user.toObject();
    userObj.nicknameStatus = nicknameStatus;

    res.status(200).json({
      success: true,
      message: identityBonusAwarded
        ? 'Profil mis à jour et Identité Unifiée certifiée (+20 Points & +25 XP) !'
        : 'Profil mis à jour avec succès',
      identityBonusAwarded,
      user: userObj
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mettre à jour directement la photo de profil d'un joueur ou membre
// @route   PUT /api/auth/avatar
// @access  Privé
const updateAvatar = async (req, res, next) => {
  try {
    const rawAvatar = req.body?.avatar;
    const cleanAvatar = String(rawAvatar || '').trim();

    if (!cleanAvatar) {
      return res.status(400).json({
        success: false,
        message: 'Veuillez sélectionner ou fournir une image de profil valide.'
      });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Utilisateur introuvable'
      });
    }

    user.avatar = cleanAvatar;
    await user.save({ validateBeforeSave: false });

    // Synchroniser immédiatement la photo sur toutes les fiches Roster Player associées à ce gamertag
    if (user.gamertag) {
      const escapedTag = String(user.gamertag).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      await Player.updateMany(
        { gamertag: { $regex: new RegExp(`^${escapedTag}$`, 'i') } },
        { $set: { avatar: cleanAvatar } }
      ).catch(() => null);
    }

    const userObj = user.toObject();
    const parsedName = splitRealNameParts(userObj.realName, userObj.gamertag);
    if (!userObj.firstName && parsedName.firstName) userObj.firstName = parsedName.firstName;
    if (!userObj.lastName && parsedName.lastName) userObj.lastName = parsedName.lastName;
    if (userObj.realName && !parsedName.realName) userObj.realName = '';
    userObj.nicknameStatus = getUnifiedNicknameStatus(userObj);

    return res.status(200).json({
      success: true,
      message: 'Photo de profil mise à jour avec succès.',
      avatar: user.avatar,
      user: userObj
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Changer son mot de passe
// @route   PUT /api/auth/change-password
// @access  Privé
const changePassword = async (req, res, next) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        requiresAdminWorkflow: true,
        message: "Pour des raisons de securite, la modification de votre email ou mot de passe doit passer par une demande officielle aupres de l'administration avec double verification email."
      });
    }

    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Veuillez renseigner le mot de passe actuel et le nouveau mot de passe'
      });
    }

    const user = await User.findById(req.user.id).select('+password');
    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Le mot de passe actuel est incorrect'
      });
    }

    user.password = newPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Mot de passe modifié avec succès'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Demander un code de sécurité pour mot de passe oublié
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res, next) => {
  try {
    const cleanId = (req.body.identifier || req.body.email || '').trim();

    if (!cleanId) {
      return res.status(400).json({
        success: false,
        message: 'Veuillez renseigner votre adresse email ou votre pseudo'
      });
    }

    const escapedGamertag = cleanId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const user = await User.findOne({
      $or: [
        { email: cleanId.toLowerCase() },
        { gamertag: { $regex: new RegExp(`^${escapedGamertag}$`, 'i') } }
      ]
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Aucun compte associé à cette adresse email ou ce pseudo.'
      });
    }

    // Générer un code à 6 chiffres et le lien direct de réinitialisation
    const securityCode = generateSecurityCode(6);
    user.resetPasswordCode = securityCode;
    user.resetPasswordCodeExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    await user.save({ validateBeforeSave: false });

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const resetLink = `${frontendUrl}/forgot-password?mode=reset&code=${securityCode}&identifier=${encodeURIComponent(user.email)}`;

    // Envoi par Nodemailer avec le code ET le lien direct
    const emailResult = await sendPasswordResetCodeEmail(user.email, user.gamertag, securityCode, resetLink);

    if (!emailResult.success) {
      return res.status(500).json({
        success: false,
        message: emailResult.error || "Impossible d'envoyer l'email. Veuillez vérifier la configuration SMTP dans .env."
      });
    }

    res.status(200).json({
      success: true,
      message: `Un code de sécurité à 6 chiffres et un lien de modification ont été envoyés par email à ${user.email}.`,
      email: user.email,
      gamertag: user.gamertag
    });
  } catch (error) {
    next(error);
  }
};

// Générateur de gamertag unique pour OAuth
const generateUniqueGamertag = async (baseName) => {
  let cleanName = (baseName || 'WolfMember').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20);
  if (cleanName.length < 3) cleanName = 'Wolf_' + cleanName;
  let candidate = cleanName;
  let count = 1;
  while (await User.findOne({ gamertag: candidate })) {
    candidate = `${cleanName}_${Math.floor(100 + Math.random() * 900)}`;
    count++;
    if (count > 20) break;
  }
  return candidate;
};

// @desc    Redirection vers Google OAuth
// @route   GET /api/auth/google
// @access  Public
const googleAuth = (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5190';
  const serverUrl = process.env.SERVER || 'http://localhost:5000';
  const callbackUrl = process.env.GOOGLE_CALLBACK_URL || `${serverUrl}/api/auth/google/callback`;

  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET) {
    return res.redirect(`${frontendUrl}/login?error=${encodeURIComponent("Google OAuth n'est pas encore configuré. Renseignez GOOGLE_CLIENT_ID et GOOGLE_CLIENT_SECRET dans dwt-backend/.env")}`);
  }

  const googleUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(callbackUrl)}&response_type=code&scope=${encodeURIComponent('openid email profile')}&access_type=offline&prompt=select_account`;
  res.redirect(googleUrl);
};

// @desc    Callback Google OAuth
// @route   GET /api/auth/google/callback
// @access  Public
const googleAuthCallback = async (req, res) => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5190';
  const serverUrl = process.env.SERVER || 'http://localhost:5000';
  const callbackUrl = process.env.GOOGLE_CALLBACK_URL || `${serverUrl}/api/auth/google/callback`;
  const { code, error } = req.query;

  if (error || !code) {
    return res.redirect(`${frontendUrl}/login?error=${encodeURIComponent('Connexion Google annulée ou refusée.')}`);
  }

  try {
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: callbackUrl,
        grant_type: 'authorization_code'
      })
    });

    const tokenData = await tokenResponse.json();
    if (!tokenData.access_token) {
      console.error('Google OAuth token error:', tokenData);
      const reason = tokenData.error_description || tokenData.error || 'Échec de validation du jeton Google.';
      return res.redirect(`${frontendUrl}/login?error=${encodeURIComponent(reason)}`);
    }

    const userinfoResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });
    const profile = await userinfoResponse.json();

    if (!profile.email) {
      return res.redirect(`${frontendUrl}/login?error=${encodeURIComponent('Impossible de récupérer l\'adresse email Google.')}`);
    }

    let user = await User.findOne({
      $or: [
        { googleId: profile.id },
        { email: profile.email.toLowerCase() }
      ]
    });

    const adminEmail = readLiveAdminEmail();
    const isMatchingAdmin = Boolean(adminEmail && profile.email.toLowerCase().trim() === adminEmail);

    if (user) {
      user.googleId = profile.id;
      user.authProvider = 'google';
      if (profile.picture && (!user.avatar || user.avatar.includes('unsplash'))) {
        user.avatar = profile.picture;
      }
      if (isMatchingAdmin) {
        user.role = 'admin';
      }
      user.lastLogin = new Date();
      await user.save({ validateBeforeSave: false });
    } else {
      const gamertag = await generateUniqueGamertag(profile.name || profile.email.split('@')[0]);
      const randomPassword = 'DWT-' + crypto.randomBytes(6).toString('hex').toUpperCase() + '!';
      user = await User.create({
        gamertag,
        email: profile.email.toLowerCase(),
        password: randomPassword,
        googleId: profile.id,
        authProvider: 'google',
        avatar: profile.picture || undefined,
        role: isMatchingAdmin ? 'admin' : 'user',
        lastLogin: new Date()
      });
    }

    const token = generateToken(user._id);
    return res.redirect(`${frontendUrl}/login?token=${token}&provider=google`);
  } catch (err) {
    console.error('Erreur Google OAuth Callback :', err);
    return res.redirect(`${frontendUrl}/login?error=${encodeURIComponent('Erreur lors de la connexion Google : ' + err.message)}`);
  }
};

// @desc    Redirection vers Discord OAuth
// @route   GET /api/auth/discord
// @access  Public
const discordAuth = (req, res) => {
  const clientId = process.env.DISCORD_CLIENT_ID;
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5190';
  const serverUrl = process.env.SERVER || 'http://localhost:5000';
  const callbackUrl = process.env.DISCORD_CALLBACK_URL || `${serverUrl}/api/auth/discord/callback`;

  if (!clientId || !process.env.DISCORD_CLIENT_SECRET) {
    return res.redirect(`${frontendUrl}/login?error=${encodeURIComponent("Discord OAuth n'est pas encore configuré. Ajoutez DISCORD_CLIENT_ID et DISCORD_CLIENT_SECRET dans dwt-backend/.env")}`);
  }

  const discordUrl = `https://discord.com/api/oauth2/authorize?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(callbackUrl)}&response_type=code&scope=${encodeURIComponent('identify email')}&prompt=consent`;
  res.redirect(discordUrl);
};

// @desc    Callback Discord OAuth
// @route   GET /api/auth/discord/callback
// @access  Public
const discordAuthCallback = async (req, res) => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5190';
  const serverUrl = process.env.SERVER || 'http://localhost:5000';
  const callbackUrl = process.env.DISCORD_CALLBACK_URL || `${serverUrl}/api/auth/discord/callback`;
  const { code, error } = req.query;

  if (error || !code) {
    return res.redirect(`${frontendUrl}/login?error=${encodeURIComponent('Connexion Discord annulée ou refusée.')}`);
  }

  try {
    const tokenResponse = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: callbackUrl
      })
    });

    const tokenData = await tokenResponse.json();
    if (!tokenData.access_token) {
      console.error('Discord OAuth token error:', tokenData);
      return res.redirect(`${frontendUrl}/login?error=${encodeURIComponent('Échec de validation du jeton Discord.')}`);
    }

    const userinfoResponse = await fetch('https://discord.com/api/users/@me', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });
    const profile = await userinfoResponse.json();

    const discordEmail = profile.email
      ? profile.email.toLowerCase()
      : `${profile.username.toLowerCase()}@discord.dwt.gg`;

    const avatarUrl = profile.avatar
      ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.png`
      : undefined;

    let user = await User.findOne({
      $or: [
        { discordId: profile.id },
        { email: discordEmail }
      ]
    });

    if (user) {
      user.discordId = profile.id;
      if (!user.discordTag) user.discordTag = profile.username;
      if (avatarUrl && (!user.avatar || user.avatar.includes('unsplash'))) {
        user.avatar = avatarUrl;
      }
      user.lastLogin = new Date();
      await user.save({ validateBeforeSave: false });
    } else {
      const gamertag = await generateUniqueGamertag(profile.global_name || profile.username);
      const randomPassword = crypto.randomBytes(32).toString('hex');
      user = await User.create({
        gamertag,
        email: discordEmail,
        password: randomPassword,
        discordId: profile.id,
        discordTag: profile.username,
        authProvider: 'discord',
        avatar: avatarUrl || undefined,
        role: 'user',
        lastLogin: new Date()
      });
    }

    const token = generateToken(user._id);
    return res.redirect(`${frontendUrl}/login?token=${token}&provider=discord`);
  } catch (err) {
    console.error('Erreur Discord OAuth Callback :', err);
    return res.redirect(`${frontendUrl}/login?error=${encodeURIComponent('Erreur lors de la connexion Discord : ' + err.message)}`);
  }
};

// @desc    Connexion démo pour tester les connexions sociales en dev
// @route   GET /api/auth/social-demo
// @access  Public
const socialDemoLogin = async (req, res) => {
  const provider = (req.query.provider || 'google').toLowerCase();
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5190';

  try {
    const demoEmail = provider === 'discord' ? 'gamer_discord@darkwolfteam.gg' : 'gamer_google@darkwolfteam.gg';
    const demoGamertag = provider === 'discord' ? 'Discord_Wolf' : 'Google_Wolf';

    let user = await User.findOne({ email: demoEmail });
    if (!user) {
      const randomPassword = crypto.randomBytes(32).toString('hex');
      user = await User.create({
        gamertag: demoGamertag,
        email: demoEmail,
        password: randomPassword,
        authProvider: provider,
        role: 'user',
        avatar: provider === 'discord'
          ? 'https://images.unsplash.com/photo-1566492031773-4f4e44671857?auto=format&fit=crop&w=300&q=80'
          : 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=300&q=80',
        lastLogin: new Date()
      });
    }

    const token = generateToken(user._id);
    return res.redirect(`${frontendUrl}/login?token=${token}&provider=${provider}&demo=true`);
  } catch (err) {
    return res.redirect(`${frontendUrl}/login?error=${encodeURIComponent('Erreur démo : ' + err.message)}`);
  }
};

// @desc    Vérifier la validité du code de sécurité pour réinitialisation
// @route   POST /api/auth/verify-code
// @access  Public
const verifyResetCode = async (req, res, next) => {
  try {
    const { identifier, email, code } = req.body;
    const cleanId = (identifier || email || '').trim();

    if (!cleanId || !code) {
      return res.status(400).json({
        success: false,
        message: 'Veuillez renseigner l\'identifiant et le code de sécurité'
      });
    }

    const user = await User.findOne({
      $or: [{ email: cleanId.toLowerCase() }, { gamertag: cleanId }],
      resetPasswordCode: String(code).trim(),
      resetPasswordCodeExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Code de sécurité invalide ou expiré'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Code vérifié avec succès. Vous pouvez maintenant définir un nouveau mot de passe.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Réinitialiser le mot de passe avec le code de sécurité et connecter l'utilisateur
// @route   POST /api/auth/reset-password
// @access  Public
const resetPassword = async (req, res, next) => {
  try {
    const { identifier, email, code, newPassword } = req.body;
    const cleanId = (identifier || email || '').trim();

    if (!cleanId || !code || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Veuillez fournir l\'identifiant, le code de sécurité et le nouveau mot de passe'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Le nouveau mot de passe doit comporter au moins 6 caractères'
      });
    }

    const user = await User.findOne({
      $or: [{ email: cleanId.toLowerCase() }, { gamertag: cleanId }],
      resetPasswordCode: String(code).trim(),
      resetPasswordCodeExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Code de sécurité invalide ou expiré. Veuillez refaire une demande.'
      });
    }

    // Réinitialisation du mot de passe
    user.password = newPassword;
    user.resetPasswordCode = undefined;
    user.resetPasswordCodeExpires = undefined;
    user.lastLogin = new Date();

    await user.save();

    const token = generateToken(user._id);

    res.status(200).json({
      success: true,
      message: 'Votre mot de passe a été réinitialisé avec succès ! Vous êtes maintenant connecté.',
      token,
      user: {
        id: user._id,
        gamertag: user.gamertag,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        bio: user.bio,
        discordTag: user.discordTag
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Obtenir la configuration des comptes administrateurs et l'email système d'alerte
// @route   GET /api/auth/admin-settings
// @access  Privé (Admin uniquement)
const getAdminSettings = async (req, res, next) => {
  try {
    const adminAccounts = await User.find(
      { role: 'admin' },
      'gamertag email realName firstName lastName phone avatar isActive lastLogin createdAt'
    ).sort({ createdAt: 1 });

    res.status(200).json({
      success: true,
      currentAdminId: req.user._id,
      adminAccounts,
      systemEmailConfig: {
        adminAlertEmail: process.env.ADMIN_EMAIL || '',
        smtpSenderEmail: process.env.EMAIL_USER || ''
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Modifier l'adresse email (et/ou identifiants) d'un compte administrateur + email d'alerte système
// @route   PUT /api/auth/admin-settings
// @access  Privé (Admin uniquement)
const updateAdminSettings = async (req, res, next) => {
  try {
    const {
      targetAdminId,
      newEmail,
      gamertag,
      currentPassword,
      newPassword,
      syncSystemAdminEmail
    } = req.body;

    if (!currentPassword) {
      return res.status(400).json({
        success: false,
        message: 'Veuillez saisir votre mot de passe administrateur actuel pour confirmer cette modification.'
      });
    }

    const actingAdmin = await User.findById(req.user.id).select('+password');
    if (!actingAdmin || actingAdmin.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Accès réservé aux administrateurs.'
      });
    }

    const isPwdValid = await actingAdmin.matchPassword(String(currentPassword).trim());
    if (!isPwdValid) {
      return res.status(401).json({
        success: false,
        message: 'Mot de passe administrateur actuel incorrect.'
      });
    }

    const targetId = targetAdminId || actingAdmin._id;
    const targetAdmin = await User.findById(targetId).select('+password');
    if (!targetAdmin || targetAdmin.role !== 'admin') {
      return res.status(404).json({
        success: false,
        message: 'Compte administrateur cible introuvable.'
      });
    }

    let cleanEmail = targetAdmin.email;
    if (newEmail !== undefined && String(newEmail).trim() !== '') {
      cleanEmail = String(newEmail).trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
        return res.status(400).json({
          success: false,
          message: 'Veuillez fournir une adresse email valide.'
        });
      }

      if (cleanEmail !== targetAdmin.email.toLowerCase()) {
        const existingEmailUser = await User.findOne({
          _id: { $ne: targetAdmin._id },
          email: cleanEmail
        });
        if (existingEmailUser) {
          return res.status(400).json({
            success: false,
            message: `Cette adresse email (${cleanEmail}) est déjà associée au compte "${existingEmailUser.gamertag}".`
          });
        }
        targetAdmin.email = cleanEmail;
      }
    }

    if (gamertag !== undefined && String(gamertag).trim() !== '') {
      const cleanTag = String(gamertag).trim();
      if (cleanTag.toLowerCase() !== targetAdmin.gamertag.toLowerCase()) {
        const escaped = cleanTag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const existingTagUser = await User.findOne({
          _id: { $ne: targetAdmin._id },
          gamertag: { $regex: new RegExp(`^${escaped}$`, 'i') }
        });
        if (existingTagUser) {
          return res.status(400).json({
            success: false,
            message: `Ce pseudo (${cleanTag}) est déjà utilisé par un autre compte.`
          });
        }
      }
      targetAdmin.gamertag = cleanTag;
    }

    if (newPassword !== undefined && String(newPassword).trim() !== '') {
      if (String(newPassword).trim().length < 6) {
        return res.status(400).json({
          success: false,
          message: 'Le nouveau mot de passe doit contenir au moins 6 caractères.'
        });
      }
      targetAdmin.password = String(newPassword).trim();
    }

    await targetAdmin.save();
    clearAuthUserCache(targetAdmin._id);
    clearAuthUserCache(actingAdmin._id);

    // Synchroniser optionnellement ADMIN_EMAIL en mémoire et dans .env pour recevoir les alertes officielles
    if (syncSystemAdminEmail && cleanEmail) {
      process.env.ADMIN_EMAIL = cleanEmail;
      try {
        const envPath = path.join(__dirname, '..', '.env');
        if (fs.existsSync(envPath)) {
          let envContent = fs.readFileSync(envPath, 'utf8');
          if (/^ADMIN_EMAIL=/m.test(envContent)) {
            envContent = envContent.replace(/^ADMIN_EMAIL=.*$/m, `ADMIN_EMAIL=${cleanEmail}`);
          } else {
            envContent = `${envContent.trimEnd()}\nADMIN_EMAIL=${cleanEmail}\n`;
          }
          fs.writeFileSync(envPath, envContent, 'utf8');
        }
      } catch (envErr) {
        console.error('Avertissement mise à jour .env ADMIN_EMAIL :', envErr.message);
      }
    }

    const updatedAdmins = await User.find(
      { role: 'admin' },
      'gamertag email realName firstName lastName phone avatar isActive lastLogin createdAt'
    ).sort({ createdAt: 1 });

    const updatedTargetObj = targetAdmin.toObject();
    delete updatedTargetObj.password;

    return res.status(200).json({
      success: true,
      message: `Email et paramètres du compte administrateur (${targetAdmin.gamertag} -> ${targetAdmin.email}) mis à jour avec succès.`,
      updatedAdmin: updatedTargetObj,
      isCurrentSessionAdmin: String(targetAdmin._id) === String(actingAdmin._id),
      adminAccounts: updatedAdmins,
      systemEmailConfig: {
        adminAlertEmail: process.env.ADMIN_EMAIL || '',
        smtpSenderEmail: process.env.EMAIL_USER || ''
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
  updateAvatar,
  changePassword,
  getAdminSettings,
  updateAdminSettings,
  forgotPassword,
  verifyResetCode,
  resetPassword,
  googleAuth,
  googleAuthCallback,
  discordAuth,
  discordAuthCallback,
  socialDemoLogin
};
