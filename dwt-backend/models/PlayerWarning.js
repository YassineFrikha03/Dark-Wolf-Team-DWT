const mongoose = require('mongoose');

const playerWarningSchema = new mongoose.Schema(
  {
    playerUser: {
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
    issuedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    issuedByGamertag: {
      type: String,
      default: 'Admin DWT'
    },
    ruleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TeamRule',
      default: null
    },
    ruleTitle: {
      type: String,
      required: true,
      trim: true
    },
    reason: {
      type: String,
      required: [true, 'Le motif de l avertissement est obligatoire'],
      trim: true,
      maxlength: 600
    },
    conversationPeerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    conversationPeerGamertag: {
      type: String,
      default: ''
    },
    messageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message',
      default: null
    },
    messageExcerpt: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    },
    warningNumberAtIssue: {
      type: Number,
      required: true
    },
    triggeredSanction: {
      type: String,
      enum: ['none', 'match_ban_1w', 'space_closed_2w', 'expelled'],
      default: 'none'
    },
    sanctionUntil: {
      type: Date,
      default: null
    },
    isRevoked: {
      type: Boolean,
      default: false
    },
    revokedAt: {
      type: Date,
      default: null
    },
    revokedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    revokeReason: {
      type: String,
      trim: true,
      default: ''
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('PlayerWarning', playerWarningSchema);
