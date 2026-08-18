import mongoose from 'mongoose'

const themeSchema = new mongoose.Schema(
  {
    themeTitle: { type: String, required: true, trim: true },
    themeZip: { type: String, default: '' },

    userHit: { type: Number, default: 0 },
    priority: { type: Number, default: 0 },
    versionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Version', default: null },
    previews: [
      {
        language: { type: mongoose.Schema.Types.ObjectId, ref: 'Language', required: true },
        smallPreview: { type: String, default: '' },
        bigPreview: { type: String, default: '' }
      }
    ],

    isActive: { type: Boolean, default: true },
    isPremium: { type: Boolean, default: false },
    isTop: { type: Boolean, default: false },
    isLatest: { type: Boolean, default: false }
  },
  { timestamps: true, versionKey: false }
)

const Theme = mongoose.model('Theme', themeSchema)

export default Theme

