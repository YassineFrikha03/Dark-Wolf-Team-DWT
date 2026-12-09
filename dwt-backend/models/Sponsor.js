const mongoose = require('mongoose');

const sponsorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Le nom du sponsor ou de la marque est obligatoire'],
      trim: true
    },
    category: {
      type: String,
      default: 'Partenaire Officiel',
      trim: true
    },
    tier: {
      type: String,
      default: 'Partenaire Officiel',
      trim: true
    },
    partnerSince: {
      type: String,
      default: '2024',
      trim: true
    },
    tagline: {
      type: String,
      default: '',
      trim: true
    },
    perk: {
      type: String,
      default: 'PARTENAIRE HOMOLOGUE',
      trim: true
    },
    desc: {
      type: String,
      default: '',
      trim: true
    },
    collaborationDetails: {
      type: String,
      default: '',
      trim: true
    },
    highlights: {
      type: [String],
      default: []
    },
    supportedRosters: {
      type: [String],
      default: []
    },
    keyMetrics: [
      {
        label: { type: String, trim: true, default: '' },
        value: { type: String, trim: true, default: '' }
      }
    ],
    promoCode: {
      type: String,
      default: '',
      trim: true
    },
    websiteUrl: {
      type: String,
      default: '',
      trim: true
    },
    logoUrl: {
      type: String,
      default: '',
      trim: true
    },
    iconName: {
      type: String,
      default: 'Zap',
      trim: true
    },
    accentColor: {
      type: String,
      default: '#cc2222',
      trim: true
    },
    order: {
      type: Number,
      default: 0
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Sponsor', sponsorSchema);
