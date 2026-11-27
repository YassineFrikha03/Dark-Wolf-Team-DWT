const mongoose = require('mongoose');

const highlightSchema = new mongoose.Schema(
  {
    highlightId: {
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
    tournamentName: {
      type: String,
      default: 'Tournoi Officiel DWT'
    },
    game: {
      type: String,
      required: true
    },
    opponent: {
      type: String,
      required: true
    },
    opponentLogo: {
      type: String,
      default: ''
    },
    matchDate: {
      type: Date
    },
    format: {
      type: String,
      default: 'BO3'
    },
    scoreDWT: {
      type: Number,
      default: 0
    },
    scoreOpponent: {
      type: Number,
      default: 0
    },
    broadcastMode: {
      type: String,
      enum: ['native', 'external'],
      default: 'native'
    },
    confirmedPlayers: [
      {
        type: String,
        trim: true
      }
    ],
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
      votesCount: {
        type: Number,
        default: 0
      }
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      default: ''
    },
    duration: {
      type: String,
      default: '05:00'
    },
    totalMatchDurationSeconds: {
      type: Number,
      default: 0
    },
    startSeconds: {
      type: Number,
      default: 0
    },
    endSeconds: {
      type: Number,
      default: 300
    },
    clipTimestamp: {
      type: String,
      default: ''
    },
    player: {
      type: String,
      default: ''
    },
    impactScore: {
      type: Number,
      default: 90
    },
    category: {
      type: String,
      default: 'Action Clé'
    },
    videoUrl: {
      type: String,
      default: ''
    },
    sourceUploadUrl: {
      type: String,
      default: ''
    },
    gridfsFileId: {
      type: String,
      default: ''
    },
    storageType: {
      type: String,
      enum: ['gridfs', 'local_upload', 'external'],
      default: 'local_upload'
    },
    mimeType: {
      type: String,
      default: ''
    },
    fileSizeBytes: {
      type: Number,
      default: 0
    },
    thumbnailUrl: {
      type: String,
      default: ''
    },
    isPublishedToVideos: {
      type: Boolean,
      default: false
    },
    publishedVideoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Video'
    },
    isPublishedToNews: {
      type: Boolean,
      default: false
    },
    publishedNewsId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'News'
    },
    isPublishedToYoutube: {
      type: Boolean,
      default: false
    },
    youtubeUrl: {
      type: String,
      default: ''
    },
    publishedAt: {
      type: Date
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Highlight', highlightSchema);
