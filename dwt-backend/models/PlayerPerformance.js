const mongoose = require('mongoose');

const playerPerformanceSchema = new mongoose.Schema(
  {
    performanceId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    match: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      required: true,
      index: true
    },
    playerUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },
    playerRecord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Player',
      default: null
    },
    gamertag: {
      type: String,
      required: true,
      trim: true
    },
    gamertagLower: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true
    },
    roleOrAgent: {
      type: String,
      default: 'Titulaire DWT'
    },
    // Informations completes du match au moment de la generation
    tournamentName: {
      type: String,
      default: 'Tournoi Officiel DWT'
    },
    game: {
      type: String,
      required: true
    },
    format: {
      type: String,
      default: 'BO3'
    },
    matchDate: {
      type: Date
    },
    matchMode: {
      type: String,
      default: 'versus'
    },
    hasOpponent: {
      type: Boolean,
      default: true
    },
    opponent: {
      type: String,
      default: ''
    },
    opponentLogo: {
      type: String,
      default: ''
    },
    scoreEnabled: {
      type: Boolean,
      default: false
    },
    scoreDWT: {
      type: Number,
      default: null
    },
    scoreOpponent: {
      type: Number,
      default: null
    },
    placement: {
      type: String,
      default: ''
    },
    allMatchPlayers: [
      {
        type: String,
        trim: true
      }
    ],
    teammates: [
      {
        type: String,
        trim: true
      }
    ],
    // Highlight prive individuel (different du highlight global du match et propre a ce joueur)
    highlight: {
      highlightId: { type: String, required: true },
      title: { type: String, required: true },
      description: { type: String, default: '' },
      duration: { type: String, default: '00:20' },
      durationSeconds: { type: Number, default: 20 },
      startSeconds: { type: Number, default: 0 },
      endSeconds: { type: Number, default: 20 },
      clipTimestamp: { type: String, default: '' },
      videoUrl: { type: String, default: '' },
      sourceUploadUrl: { type: String, default: '' },
      gridfsFileId: { type: String, default: '' },
      storageType: {
        type: String,
        enum: ['gridfs', 'local_upload', 'external', 'none'],
        default: 'local_upload'
      },
      fileSizeBytes: { type: Number, default: 0 },
      thumbnailUrl: { type: String, default: '' },
      isPrivate: { type: Boolean, default: true },
      focusWindows: [
        {
          startSeconds: { type: Number, default: 0 },
          endSeconds: { type: Number, default: 10 },
          durationSec: { type: Number, default: 10 },
          label: { type: String, default: '' }
        }
      ]
    },
    // Statistiques individuelles du joueur sur ce match
    stats: {
      kills: { type: Number, default: 0 },
      deaths: { type: Number, default: 0 },
      assists: { type: Number, default: 0 },
      rating: { type: Number, default: 7.5 },
      adr: { type: Number, default: 0 },
      acs: { type: Number, default: 0 },
      headshotPct: { type: Number, default: 0 },
      firstBloods: { type: Number, default: 0 },
      mvpBadge: { type: Boolean, default: false },
      displayMetrics: [
        {
          label: { type: String, default: '' },
          value: { type: String, default: '' },
          subtext: { type: String, default: '' }
        }
      ]
    },
    // Rapport de performance & coaching : Points forts, Points faibles a ameliorer, Erreurs a eviter
    report: {
      overallScore: { type: Number, default: 78 },
      grade: { type: String, default: 'B+' },
      rankInSquad: { type: Number, default: 1 },
      squadSize: { type: Number, default: 1 },
      teamAverageRating: { type: Number, default: 7.5 },
      verdictTitle: { type: String, default: '' },
      executiveSummary: { type: String, default: '' },
      strengths: [
        {
          title: { type: String, default: '' },
          detail: { type: String, default: '' },
          metricBadge: { type: String, default: '' }
        }
      ],
      weaknessesToImprove: [
        {
          title: { type: String, default: '' },
          detail: { type: String, default: '' },
          targetGoal: { type: String, default: '' }
        }
      ],
      mistakesToAvoid: [
        {
          title: { type: String, default: '' },
          detail: { type: String, default: '' },
          riskLevel: { type: String, default: 'Modere' }
        }
      ],
      focusMoments: [
        {
          timestampLabel: { type: String, default: '00:00' },
          secondOffset: { type: Number, default: 0 },
          matchTimeSec: { type: Number, default: 0 },
          type: {
            type: String,
            enum: ['point_fort', 'a_ameliorer', 'a_eviter'],
            default: 'point_fort'
          },
          title: { type: String, default: '' },
          coachingNote: { type: String, default: '' }
        }
      ]
    },
    generatedAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

playerPerformanceSchema.index({ match: 1, gamertagLower: 1 }, { unique: true });

module.exports = mongoose.model('PlayerPerformance', playerPerformanceSchema);
