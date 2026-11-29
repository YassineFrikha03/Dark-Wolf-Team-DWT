const mongoose = require('mongoose');

const credentialChangeRequestSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    gamertag: {
      type: String,
      required: true,
      trim: true
    },
    requestType: {
      type: String,
      enum: ['email', 'password', 'both'],
      default: 'both'
    },
    oldEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    requestedNewEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: ''
    },
    approvedNewEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: ''
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    },
    // Etape 1 : Verification de l'ancien email (preuve d'identite du membre)
    oldEmailCode: {
      type: String,
      select: false
    },
    oldEmailCodeExpires: {
      type: Date
    },
    oldEmailSent: {
      type: Boolean,
      default: false
    },
    oldEmailVerified: {
      type: Boolean,
      default: false
    },
    oldEmailVerifiedAt: {
      type: Date,
      default: null
    },
    // Etape 2 : Validation Admin + generation mot de passe securise
    status: {
      type: String,
      enum: [
        'pending_old_email',
        'pending_admin',
        'pending_new_email',
        'completed',
        'rejected',
        'cancelled'
      ],
      default: 'pending_old_email',
      index: true
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    reviewedAt: {
      type: Date,
      default: null
    },
    adminNotes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    },
    // Etape 3 : Envoi mot de passe genere + code de confirmation au nouvel email
    generatedPasswordPending: {
      type: String,
      select: false
    },
    newEmailCode: {
      type: String,
      select: false
    },
    newEmailToken: {
      type: String,
      select: false
    },
    newEmailCodeExpires: {
      type: Date
    },
    newEmailSent: {
      type: Boolean,
      default: false
    },
    newEmailVerified: {
      type: Boolean,
      default: false
    },
    newEmailVerifiedAt: {
      type: Date,
      default: null
    },
    completedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('CredentialChangeRequest', credentialChangeRequestSchema);
