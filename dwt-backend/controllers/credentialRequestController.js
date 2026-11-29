const crypto = require('crypto');
const CredentialChangeRequest = require('../models/CredentialChangeRequest');
const User = require('../models/User');
const Notification = require('../models/Notification');
const generateSecurityCode = require('../utils/generateCode');
const {
  sendEmail,
  sendCredentialOldEmailCodeEmail,
  sendCredentialNewEmailInviteEmail,
  sendCredentialChangedAlertEmail
} = require('../config/mailer');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sanitizeRequest = (doc) => {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete obj.oldEmailCode;
  delete obj.newEmailCode;
  delete obj.newEmailToken;
  delete obj.generatedPasswordPending;
  return obj;
};

const applyCredentialUpdateAndFinalize = async (reqDoc) => {
  const emailChanging = reqDoc.requestType !== 'password' && reqDoc.approvedNewEmail && reqDoc.approvedNewEmail !== reqDoc.oldEmail;

  if (emailChanging) {
    const conflict = await User.findOne({
      email: reqDoc.approvedNewEmail,
      _id: { $ne: reqDoc.user }
    });
    if (conflict) {
      const err = new Error('Le nouvel email choisi est deja utilise par un autre compte.');
      err.statusCode = 400;
      throw err;
    }
  }

  const user = await User.findById(reqDoc.user).select('+password');
  if (!user) {
    const err = new Error('Compte utilisateur introuvable.');
    err.statusCode = 404;
    throw err;
  }

  if (reqDoc.generatedPasswordPending) {
    user.password = reqDoc.generatedPasswordPending;
  }
  if (emailChanging && reqDoc.approvedNewEmail) {
    user.email = reqDoc.approvedNewEmail;
  }
  await user.save();

  reqDoc.newEmailVerified = true;
  reqDoc.newEmailVerifiedAt = new Date();
  reqDoc.completedAt = new Date();
  reqDoc.status = 'completed';
  reqDoc.oldEmailCode = undefined;
  reqDoc.newEmailCode = undefined;
  reqDoc.newEmailToken = undefined;
  reqDoc.generatedPasswordPending = undefined;
  await reqDoc.save();

  const finalEmail = user.email;
  const targets = Array.from(new Set([reqDoc.oldEmail, finalEmail].filter(Boolean)));
  for (const addr of targets) {
    await sendCredentialChangedAlertEmail({
      to: addr,
      gamertag: reqDoc.gamertag,
      oldEmail: reqDoc.oldEmail,
      newEmail: finalEmail,
      requestType: reqDoc.requestType
    }).catch(() => null);
  }

  await Notification.create({
    recipient: user._id,
    recipientRole: 'user',
    type: 'credential_change',
    title: 'Identifiants mis a jour avec succes',
    message: `Votre nouvel email (${finalEmail}) et votre nouveau mot de passe genere par l'administration sont desormais actifs.`,
    metadata: { credentialRequestId: reqDoc._id }
  }).catch(() => null);

  await Notification.create({
    recipient: null,
    recipientRole: 'admin',
    type: 'credential_change',
    title: `Identifiants actives : ${reqDoc.gamertag}`,
    message: `${reqDoc.gamertag} a confirme son nouvel email (${finalEmail}). Les nouveaux identifiants sont desormais actifs.`,
    metadata: { credentialRequestId: reqDoc._id, userId: user._id }
  }).catch(() => null);

  return {
    user: {
      _id: user._id,
      id: user._id,
      gamertag: user.gamertag,
      email: user.email,
      role: user.role
    },
    request: sanitizeRequest(reqDoc)
  };
};

// @desc    Creer une demande de changement Email / Mot de passe (envoi code a l'ancien email)
// @route   POST /api/credential-requests
// @access  Prive (Membre)
const createCredentialRequest = async (req, res, next) => {
  try {
    const { requestType = 'both', newEmail = '', reason = '' } = req.body;

    if (!['email', 'password', 'both'].includes(requestType)) {
      return res.status(400).json({
        success: false,
        message: 'Type de demande invalide (email, password ou both).'
      });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Utilisateur introuvable.' });
    }

    const oldEmail = (user.email || '').toLowerCase().trim();
    let targetNewEmail = oldEmail;

    if (requestType === 'email' || requestType === 'both') {
      const cleanNew = String(newEmail || '').toLowerCase().trim();
      if (!EMAIL_REGEX.test(cleanNew)) {
        return res.status(400).json({
          success: false,
          message: 'Veuillez saisir un nouvel email valide.'
        });
      }
      if (cleanNew === oldEmail) {
        return res.status(400).json({
          success: false,
          message: 'Le nouvel email doit etre different de votre adresse actuelle.'
        });
      }
      const existingUser = await User.findOne({ email: cleanNew, _id: { $ne: user._id } });
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: 'Cette nouvelle adresse email est deja utilisee par un autre compte.'
        });
      }
      targetNewEmail = cleanNew;
    }

    const activeOngoing = await CredentialChangeRequest.findOne({
      user: user._id,
      status: { $in: ['pending_admin', 'pending_new_email'] }
    });
    if (activeOngoing) {
      return res.status(400).json({
        success: false,
        message: 'Vous avez deja une demande active en attente de validation Admin ou de confirmation du nouvel email.'
      });
    }

    // Annuler les anciennes demandes non verifiees sur l'ancien email pour repartir proprement
    await CredentialChangeRequest.updateMany(
      { user: user._id, status: 'pending_old_email' },
      { $set: { status: 'cancelled' } }
    );

    const oldEmailCode = generateSecurityCode(6);
    const expires = new Date(Date.now() + 30 * 60 * 1000);

    const reqDoc = await CredentialChangeRequest.create({
      user: user._id,
      gamertag: user.gamertag,
      requestType,
      oldEmail,
      requestedNewEmail: targetNewEmail,
      approvedNewEmail: targetNewEmail,
      reason: String(reason || '').trim().slice(0, 500),
      oldEmailCode,
      oldEmailCodeExpires: expires,
      status: 'pending_old_email'
    });

    const mailRes = await sendCredentialOldEmailCodeEmail({
      to: oldEmail,
      gamertag: user.gamertag,
      oldEmail,
      requestedNewEmail: targetNewEmail,
      requestType,
      code: oldEmailCode
    });

    reqDoc.oldEmailSent = Boolean(mailRes?.success);
    await reqDoc.save();

    res.status(201).json({
      success: true,
      emailSent: reqDoc.oldEmailSent,
      emailError: mailRes?.success ? null : (mailRes?.error || null),
      message: reqDoc.oldEmailSent
        ? `Un code de securite a 6 chiffres a ete envoye a votre ancien email (${oldEmail}) pour verifier votre identite.`
        : `Demande creee, mais l'envoi SMTP vers ${oldEmail} a rencontre un probleme (${mailRes?.error || 'SMTP non configure'}).`,
      request: sanitizeRequest(reqDoc)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verifier le code envoye a l'ancien email (Etape 1)
// @route   POST /api/credential-requests/:id/verify-old-email
// @access  Prive (Membre)
const verifyOldEmailCode = async (req, res, next) => {
  try {
    const cleanCode = String(req.body.code || '').replace(/\s+/g, '').trim();
    if (!cleanCode) {
      return res.status(400).json({ success: false, message: 'Veuillez saisir le code a 6 chiffres recu sur votre ancien email.' });
    }

    const reqDoc = await CredentialChangeRequest.findById(req.params.id).select('+oldEmailCode');
    if (!reqDoc) {
      return res.status(404).json({ success: false, message: 'Demande introuvable.' });
    }
    if (reqDoc.user.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: 'Acces refuse.' });
    }
    if (reqDoc.status !== 'pending_old_email') {
      return res.status(400).json({ success: false, message: 'Cette etape de verification est deja terminee ou expiree.' });
    }
    if (!reqDoc.oldEmailCodeExpires || reqDoc.oldEmailCodeExpires < new Date()) {
      return res.status(400).json({ success: false, message: 'Le code a expire. Cliquez sur Renvoyer le code.' });
    }
    if (reqDoc.oldEmailCode !== cleanCode) {
      return res.status(400).json({ success: false, message: 'Code incorrect. Verifiez votre ancien email.' });
    }

    reqDoc.oldEmailVerified = true;
    reqDoc.oldEmailVerifiedAt = new Date();
    reqDoc.oldEmailCode = undefined;
    reqDoc.status = 'pending_admin';
    await reqDoc.save();

    await Notification.create({
      recipient: null,
      recipientRole: 'admin',
      type: 'credential_change',
      title: `Demande Email / Mot de passe : ${reqDoc.gamertag}`,
      message: `${reqDoc.gamertag} a verifie son ancien email (${reqDoc.oldEmail}) via le code a 6 chiffres et demande ${
        reqDoc.requestType === 'password'
          ? 'un nouveau mot de passe genere'
          : `le changement vers ${reqDoc.requestedNewEmail} avec un nouveau mot de passe genere`
      }.`,
      metadata: {
        credentialRequestId: reqDoc._id,
        userId: reqDoc.user,
        gamertag: reqDoc.gamertag
      }
    }).catch(() => null);

    const adminDest = process.env.ADMIN_EMAIL || process.env.EMAIL_USER;
    if (adminDest) {
      await sendEmail({
        to: adminDest,
        subject: `[DWT Securite] Demande Email / Mot de passe de ${reqDoc.gamertag} (Ancien email verifie)`,
        html: `<p>Le joueur <strong>${reqDoc.gamertag}</strong> a confirme son identite via le code envoye a <strong>${reqDoc.oldEmail}</strong>.</p><p>Demande : <strong>${reqDoc.requestType}</strong> | Nouvel email demande : <strong>${reqDoc.requestedNewEmail}</strong>.</p><p>Connectez-vous au Dashboard Admin (onglet Securite & Acces) pour generer son nouveau mot de passe et l'envoyer au nouvel email.</p>`
      }).catch(() => null);
    }

    res.status(200).json({
      success: true,
      message: "Identite verifiee via l'ancien email ! Votre demande a ete transmise a l'administration.",
      request: sanitizeRequest(reqDoc)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Renvoyer le code de verification a l'ancien email
// @route   POST /api/credential-requests/:id/resend-old-code
// @access  Prive (Membre)
const resendOldEmailCode = async (req, res, next) => {
  try {
    const reqDoc = await CredentialChangeRequest.findById(req.params.id).select('+oldEmailCode');
    if (!reqDoc) {
      return res.status(404).json({ success: false, message: 'Demande introuvable.' });
    }
    if (reqDoc.user.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: 'Acces refuse.' });
    }
    if (reqDoc.status !== 'pending_old_email') {
      return res.status(400).json({ success: false, message: 'Impossible de renvoyer ce code pour le statut actuel.' });
    }

    const oldEmailCode = generateSecurityCode(6);
    reqDoc.oldEmailCode = oldEmailCode;
    reqDoc.oldEmailCodeExpires = new Date(Date.now() + 30 * 60 * 1000);

    const mailRes = await sendCredentialOldEmailCodeEmail({
      to: reqDoc.oldEmail,
      gamertag: reqDoc.gamertag,
      oldEmail: reqDoc.oldEmail,
      requestedNewEmail: reqDoc.requestedNewEmail,
      requestType: reqDoc.requestType,
      code: oldEmailCode
    });

    reqDoc.oldEmailSent = Boolean(mailRes?.success);
    await reqDoc.save();

    res.status(200).json({
      success: true,
      emailSent: reqDoc.oldEmailSent,
      emailError: mailRes?.success ? null : (mailRes?.error || null),
      message: reqDoc.oldEmailSent
        ? `Nouveau code envoye a ${reqDoc.oldEmail}.`
        : `Code regenere mais SMTP non disponible (${mailRes?.error || 'configuration requise'}).`,
      request: sanitizeRequest(reqDoc)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Annuler sa propre demande en cours
// @route   POST /api/credential-requests/:id/cancel
// @access  Prive (Membre)
const cancelMyRequest = async (req, res, next) => {
  try {
    const reqDoc = await CredentialChangeRequest.findById(req.params.id);
    if (!reqDoc) {
      return res.status(404).json({ success: false, message: 'Demande introuvable.' });
    }
    if (reqDoc.user.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: 'Acces refuse.' });
    }
    if (!['pending_old_email', 'pending_admin', 'pending_new_email'].includes(reqDoc.status)) {
      return res.status(400).json({ success: false, message: 'Cette demande ne peut plus etre annulee.' });
    }

    reqDoc.status = 'cancelled';
    reqDoc.oldEmailCode = undefined;
    reqDoc.newEmailCode = undefined;
    reqDoc.newEmailToken = undefined;
    reqDoc.generatedPasswordPending = undefined;
    await reqDoc.save();

    res.status(200).json({
      success: true,
      message: 'Demande annulee.',
      request: sanitizeRequest(reqDoc)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Recuperer les demandes du joueur connecte
// @route   GET /api/credential-requests/my
// @access  Prive (Membre)
const getMyCredentialRequests = async (req, res, next) => {
  try {
    const list = await CredentialChangeRequest.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(15);
    res.status(200).json({
      success: true,
      requests: list.map(sanitizeRequest)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Lister toutes les demandes pour l'Admin
// @route   GET /api/credential-requests
// @access  Prive (Admin/Staff)
const getAllCredentialRequests = async (req, res, next) => {
  try {
    const { status } = req.query;
    const query = {};
    if (status && status !== 'all') query.status = status;

    const list = await CredentialChangeRequest.find(query)
      .populate('user', 'gamertag email role avatar favoriteGame discordTag')
      .populate('reviewedBy', 'gamertag email')
      .sort({ createdAt: -1 });

    const pendingAdminCount = await CredentialChangeRequest.countDocuments({ status: 'pending_admin' });

    res.status(200).json({
      success: true,
      pendingAdminCount,
      requests: list.map(sanitizeRequest)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin approuve, genere le nouveau mot de passe et envoie code + lien au nouvel email
// @route   POST /api/credential-requests/:id/admin-approve
// @access  Prive (Admin/Staff)
const adminApproveCredentialRequest = async (req, res, next) => {
  try {
    const { newEmail, adminNotes = '' } = req.body;
    const reqDoc = await CredentialChangeRequest.findById(req.params.id);
    if (!reqDoc) {
      return res.status(404).json({ success: false, message: 'Demande introuvable.' });
    }
    if (!reqDoc.oldEmailVerified) {
      return res.status(400).json({
        success: false,
        message: "Impossible d'approuver : le joueur n'a pas encore verifie son ancien email via le code a 6 chiffres."
      });
    }
    if (reqDoc.status !== 'pending_admin' && reqDoc.status !== 'pending_new_email') {
      return res.status(400).json({
        success: false,
        message: 'Cette demande n est plus en attente de validation Admin.'
      });
    }

    let targetEmail = reqDoc.requestedNewEmail || reqDoc.oldEmail;
    if (newEmail && String(newEmail).trim()) {
      const cleanOverride = String(newEmail).toLowerCase().trim();
      if (!EMAIL_REGEX.test(cleanOverride)) {
        return res.status(400).json({ success: false, message: 'Format de nouvel email invalide.' });
      }
      targetEmail = cleanOverride;
    }

    if (targetEmail !== reqDoc.oldEmail) {
      const conflict = await User.findOne({ email: targetEmail, _id: { $ne: reqDoc.user } });
      if (conflict) {
        return res.status(400).json({
          success: false,
          message: `L'adresse ${targetEmail} est deja utilisee par un autre compte.`
        });
      }
    }

    // Generation d'un nouveau mot de passe securise (meme format que lors de l'inscription / recrutement)
    const generatedPassword = 'DWT-' + crypto.randomBytes(4).toString('hex').toUpperCase();
    const newEmailCode = generateSecurityCode(6);
    const newEmailToken = crypto.randomBytes(24).toString('hex');

    reqDoc.approvedNewEmail = targetEmail;
    reqDoc.generatedPasswordPending = generatedPassword;
    reqDoc.newEmailCode = newEmailCode;
    reqDoc.newEmailToken = newEmailToken;
    reqDoc.newEmailCodeExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    reqDoc.reviewedBy = req.user.id;
    reqDoc.reviewedAt = new Date();
    reqDoc.adminNotes = String(adminNotes || '').trim().slice(0, 500);
    reqDoc.status = 'pending_new_email';

    const mailRes = await sendCredentialNewEmailInviteEmail({
      to: targetEmail,
      gamertag: reqDoc.gamertag,
      oldEmail: reqDoc.oldEmail,
      newEmail: targetEmail,
      requestType: reqDoc.requestType,
      generatedPassword,
      verificationCode: newEmailCode,
      requestId: reqDoc._id.toString(),
      verificationToken: newEmailToken
    });

    reqDoc.newEmailSent = Boolean(mailRes?.success);
    await reqDoc.save();

    await Notification.create({
      recipient: reqDoc.user,
      recipientRole: 'user',
      type: 'credential_change',
      title: 'Demande validee : verifiez votre nouvel email',
      message: `L'administration a genere votre nouveau mot de passe et envoye le code de confirmation vers ${targetEmail}. Consultez cette boite mail pour activer vos nouveaux identifiants.`,
      metadata: {
        credentialRequestId: reqDoc._id,
        targetEmail
      }
    }).catch(() => null);

    res.status(200).json({
      success: true,
      generatedPassword,
      newEmailSent: reqDoc.newEmailSent,
      emailError: mailRes?.success ? null : (mailRes?.error || null),
      message: reqDoc.newEmailSent
        ? `Mot de passe genere et envoye avec le code de confirmation vers ${targetEmail}.`
        : `Mot de passe genere mais l'envoi email vers ${targetEmail} a echoue (${mailRes?.error || 'SMTP non configure'}).`,
      request: sanitizeRequest(reqDoc)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verifier le code envoye au nouvel email et activer les identifiants (Etape finale)
// @route   POST /api/credential-requests/:id/verify-new-email
// @access  Prive (Membre)
const verifyNewEmailCode = async (req, res, next) => {
  try {
    const cleanCode = String(req.body.code || '').replace(/\s+/g, '').trim();
    if (!cleanCode) {
      return res.status(400).json({ success: false, message: 'Veuillez saisir le code a 6 chiffres recu sur votre nouvel email.' });
    }

    const reqDoc = await CredentialChangeRequest.findById(req.params.id).select(
      '+newEmailCode +generatedPasswordPending +newEmailToken'
    );
    if (!reqDoc) {
      return res.status(404).json({ success: false, message: 'Demande introuvable.' });
    }
    if (reqDoc.user.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: 'Acces refuse.' });
    }
    if (reqDoc.status !== 'pending_new_email' || !reqDoc.oldEmailVerified) {
      return res.status(400).json({ success: false, message: "Cette demande n'est pas en attente de confirmation du nouvel email." });
    }
    if (!reqDoc.newEmailCodeExpires || reqDoc.newEmailCodeExpires < new Date()) {
      return res.status(400).json({ success: false, message: 'Le code de confirmation a expire. Demandez un renvoi a l administration.' });
    }
    if (reqDoc.newEmailCode !== cleanCode) {
      return res.status(400).json({ success: false, message: 'Code de confirmation incorrect.' });
    }

    const result = await applyCredentialUpdateAndFinalize(reqDoc);

    res.status(200).json({
      success: true,
      message: 'Nouvel email verifie ! Votre email et votre nouveau mot de passe genere sont desormais actifs.',
      updatedUser: result.user,
      request: result.request
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verifier via lien direct envoye dans le nouvel email
// @route   POST /api/credential-requests/confirm-token
// @access  Public (protege par jeton aleatoire 48 hex + ancien email verifie)
const confirmByToken = async (req, res, next) => {
  try {
    const { requestId, token } = req.body;
    if (!requestId || !token) {
      return res.status(400).json({ success: false, message: 'Lien de confirmation incomplet.' });
    }

    const reqDoc = await CredentialChangeRequest.findById(requestId).select(
      '+newEmailToken +generatedPasswordPending +newEmailCode'
    );
    if (!reqDoc) {
      return res.status(404).json({ success: false, message: 'Demande introuvable.' });
    }
    if (reqDoc.status === 'completed' && reqDoc.newEmailVerified) {
      return res.status(200).json({
        success: true,
        alreadyCompleted: true,
        message: 'Vos identifiants ont deja ete verifies et actives.',
        request: sanitizeRequest(reqDoc)
      });
    }
    if (reqDoc.status !== 'pending_new_email' || !reqDoc.oldEmailVerified) {
      return res.status(400).json({ success: false, message: 'Demande invalide ou expiree.' });
    }
    if (!reqDoc.newEmailCodeExpires || reqDoc.newEmailCodeExpires < new Date()) {
      return res.status(400).json({ success: false, message: 'Ce lien de confirmation a expire.' });
    }
    if (reqDoc.newEmailToken !== String(token).trim()) {
      return res.status(400).json({ success: false, message: 'Jeton de verification invalide.' });
    }

    const result = await applyCredentialUpdateAndFinalize(reqDoc);

    res.status(200).json({
      success: true,
      message: 'Nouvel email verifie ! Vous pouvez desormais vous connecter avec votre nouvel email et votre nouveau mot de passe.',
      updatedUser: result.user,
      request: result.request
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin rejette la demande
// @route   POST /api/credential-requests/:id/reject
// @access  Prive (Admin/Staff)
const adminRejectCredentialRequest = async (req, res, next) => {
  try {
    const { rejectionReason = 'Demande refusee par l administration.' } = req.body;
    const reqDoc = await CredentialChangeRequest.findById(req.params.id);
    if (!reqDoc) {
      return res.status(404).json({ success: false, message: 'Demande introuvable.' });
    }
    if (!['pending_old_email', 'pending_admin', 'pending_new_email'].includes(reqDoc.status)) {
      return res.status(400).json({ success: false, message: 'Cette demande ne peut plus etre refusee.' });
    }

    reqDoc.status = 'rejected';
    reqDoc.rejectionReason = String(rejectionReason || '').trim().slice(0, 500);
    reqDoc.reviewedBy = req.user.id;
    reqDoc.reviewedAt = new Date();
    reqDoc.oldEmailCode = undefined;
    reqDoc.newEmailCode = undefined;
    reqDoc.newEmailToken = undefined;
    reqDoc.generatedPasswordPending = undefined;
    await reqDoc.save();

    await Notification.create({
      recipient: reqDoc.user,
      recipientRole: 'user',
      type: 'credential_change',
      title: 'Demande Email / Mot de passe refusee',
      message: `Votre demande de modification d'identifiants a ete refusee par l'administration. Motif : ${reqDoc.rejectionReason}`,
      metadata: { credentialRequestId: reqDoc._id }
    }).catch(() => null);

    res.status(200).json({
      success: true,
      message: 'Demande refusee et joueur notifie.',
      request: sanitizeRequest(reqDoc)
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createCredentialRequest,
  verifyOldEmailCode,
  resendOldEmailCode,
  cancelMyRequest,
  getMyCredentialRequests,
  getAllCredentialRequests,
  adminApproveCredentialRequest,
  verifyNewEmailCode,
  confirmByToken,
  adminRejectCredentialRequest
};
