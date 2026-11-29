const mongoose = require('mongoose');

const teamRuleSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Le titre de la regle est obligatoire'],
      trim: true,
      maxlength: 140
    },
    tunisianCodeLabel: {
      type: String,
      trim: true,
      maxlength: 120,
      default: ''
    },
    description: {
      type: String,
      required: [true, 'La description de la regle est obligatoire'],
      trim: true,
      maxlength: 800
    },
    category: {
      type: String,
      enum: ['respect', 'language', 'fairplay', 'discipline', 'security'],
      default: 'respect'
    },
    severity: {
      type: String,
      enum: ['standard', 'majeure', 'critique'],
      default: 'majeure'
    },
    order: {
      type: Number,
      default: 1
    },
    isActive: {
      type: Boolean,
      default: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('TeamRule', teamRuleSchema);
