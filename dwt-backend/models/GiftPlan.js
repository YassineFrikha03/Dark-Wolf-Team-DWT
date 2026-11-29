const mongoose = require('mongoose');

const giftWinnerEntrySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    gamertag: { type: String, default: '' },
    avatar: { type: String, default: '' },
    wolfRank: { type: String, default: 'Cub' },
    wolfPoints: { type: Number, default: 0 },
    wolfXP: { type: Number, default: 0 },
    questsCount: { type: Number, default: 0 },
    metricLabel: { type: String, default: '' },
    claimed: { type: Boolean, default: false },
    claimedAt: { type: Date }
  },
  { _id: false }
);

const giftPlanSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Le titre du gift est obligatoire'],
      trim: true
    },
    giftName: {
      type: String,
      required: [true, 'Le nom du cadeau principal est obligatoire'],
      trim: true
    },
    questsGiftName: {
      type: String,
      trim: true,
      default: ''
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    ruleType: {
      type: String,
      enum: ['monthly_leaderboard_first', 'quests_first', 'both_firsts'],
      default: 'both_firsts'
    },
    monthKey: {
      type: String,
      required: true,
      trim: true // Format 'YYYY-MM'
    },
    monthLabel: {
      type: String,
      trim: true,
      default: ''
    },
    imageUrl: {
      type: String,
      trim: true,
      default: ''
    },
    bonusPoints: {
      type: Number,
      default: 200,
      min: 0
    },
    bonusXP: {
      type: Number,
      default: 150,
      min: 0
    },
    plannedPublishDate: {
      type: Date,
      default: Date.now
    },
    status: {
      type: String,
      enum: ['scheduled', 'published'],
      default: 'scheduled'
    },
    publishedAt: {
      type: Date
    },
    announcedMessage: {
      type: String,
      default: ''
    },
    winners: {
      monthlyLeaderboardFirst: { type: giftWinnerEntrySchema, default: null },
      questsFirst: { type: giftWinnerEntrySchema, default: null }
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('GiftPlan', giftPlanSchema);
