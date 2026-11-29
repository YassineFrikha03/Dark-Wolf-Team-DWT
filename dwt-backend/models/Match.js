const mongoose = require('mongoose');

const matchSchema = new mongoose.Schema(
  {
    tournamentName: {
      type: String,
      required: [true, 'Le nom du tournoi ou de la compétition est obligatoire'],
      trim: true
    },
    game: {
      type: String,
      required: [true, 'Le jeu est obligatoire'],
      trim: true
    },
    matchMode: {
      type: String,
      enum: ['versus', 'multi_team', 'solo_ranked', 'internal_scrim'],
      default: 'versus'
    },
    hasOpponent: {
      type: Boolean,
      default: true
    },
    opponent: {
      type: String,
      trim: true,
      default: ''
    },
    opponentLogo: {
      type: String,
      default: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=200&q=80'
    },
    matchDate: {
      type: Date,
      required: [true, 'La date et heure du match sont obligatoires']
    },
    format: {
      type: String,
      default: 'BO3' // BO1, BO3, BO5, Lobby, Tournoi
    },
    status: {
      type: String,
      enum: ['upcoming', 'live', 'finished', 'cancelled'],
      default: 'upcoming'
    },
    lineupStatus: {
      type: String,
      enum: ['awaiting_confirmations', 'validated', 'cancelled'],
      default: 'awaiting_confirmations'
    },
    lineupValidatedAt: {
      type: Date
    },
    cancelledAt: {
      type: Date
    },
    cancellationReason: {
      type: String,
      default: ''
    },
    notes: {
      type: String,
      default: ''
    },
    invitedPlayers: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        playerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
        gamertag: { type: String, required: true, trim: true },
        email: { type: String, trim: true, lowercase: true, default: '' },
        originGame: { type: String, default: '' },
        status: { type: String, enum: ['pending', 'accepted', 'declined'], default: 'pending' },
        invitedAt: { type: Date, default: Date.now },
        respondedAt: { type: Date },
        emailSent: { type: Boolean, default: false }
      }
    ],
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
      trim: true,
      default: ''
    },
    streamUrl: {
      type: String,
      default: ''
    },
    broadcastMode: {
      type: String,
      enum: ['native', 'external'],
      default: 'native'
    },
    vodUrl: {
      type: String,
      default: ''
    },
    vodGridfsFileId: {
      type: String,
      default: ''
    },
    vodFileSizeBytes: {
      type: Number,
      default: 0
    },
    isRecorded: {
      type: Boolean,
      default: false
    },
    recordingDuration: {
      type: Number,
      default: 0
    },
    recordedAt: {
      type: Date
    },
    mvp: {
      type: String,
      default: ''
    },
    mvpVoting: {
      status: {
        type: String,
        enum: ['open', 'closed'],
        default: 'open'
      },
      closedAt: {
        type: Date
      },
      votes: [
        {
          voterId: { type: String, required: true },
          voterName: { type: String, default: 'Spectateur' },
          voterType: { type: String, enum: ['player', 'viewer'], default: 'viewer' },
          candidateGamertag: { type: String, required: true },
          votedAt: { type: Date, default: Date.now }
        }
      ]
    },
    isScrim: {
      type: Boolean,
      default: false
    },
    confirmedPlayers: [
      {
        type: String,
        trim: true
      }
    ],
    analysis: {
      analyzedAt: {
        type: Date
      },
      summary: {
        type: String,
        default: ''
      },
      mvp: {
        gamertag: { type: String, default: '' },
        rating: { type: Number, default: 0 },
        reason: { type: String, default: '' }
      },
      roundsOrMaps: [
        {
          mapName: { type: String, default: 'Map 1' },
          scoreDWT: { type: Number, default: 0 },
          scoreOpponent: { type: Number, default: 0 },
          winner: { type: String, default: 'DWT' },
          duration: { type: String, default: '' }
        }
      ],
      keyEvents: [
        {
          time: { type: String, default: '' },
          title: { type: String, default: '' },
          description: { type: String, default: '' },
          type: {
            type: String,
            default: 'play_of_match'
          }
        }
      ],
      playerStats: [
        {
          gamertag: { type: String, required: true },
          team: { type: String, enum: ['DWT', 'opponent'], default: 'DWT' },
          agentOrChampion: { type: String, default: '' },
          kills: { type: Number, default: 0 },
          deaths: { type: Number, default: 0 },
          assists: { type: Number, default: 0 },
          rating: { type: Number, default: 1.0 },
          adr: { type: Number, default: 0 },
          acs: { type: Number, default: 0 },
          headshotPct: { type: Number, default: 0 },
          firstBloods: { type: Number, default: 0 },
          mvpBadge: { type: Boolean, default: false }
        }
      ],
      highlights: [
        {
          highlightId: { type: String, required: true },
          title: { type: String, required: true },
          description: { type: String, default: '' },
          duration: { type: String, default: '05:00' },
          startSeconds: { type: Number, default: 0 },
          endSeconds: { type: Number, default: 300 },
          videoUrl: { type: String, default: '' },
          sourceUploadUrl: { type: String, default: '' },
          gridfsFileId: { type: String, default: '' },
          storageType: { type: String, default: 'local_upload' },
          fileSizeBytes: { type: Number, default: 0 },
          thumbnailUrl: { type: String, default: '' },
          clipTimestamp: { type: String, default: '' },
          player: { type: String, default: '' },
          impactScore: { type: Number, default: 90 },
          category: { type: String, default: 'Clutch' },
          isPublishedToVideos: { type: Boolean, default: false },
          publishedVideoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Video' },
          isPublishedToNews: { type: Boolean, default: false },
          publishedNewsId: { type: mongoose.Schema.Types.ObjectId, ref: 'News' },
          isPublishedToYoutube: { type: Boolean, default: false },
          youtubeUrl: { type: String, default: '' },
          publishedAt: { type: Date }
        }
      ]
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Match', matchSchema);