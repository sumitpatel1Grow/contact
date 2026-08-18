const mongoose = require('mongoose')

const inspirationSchema = new mongoose.Schema({
  inspirationTitle: { type: String },
  inspirationDescription: { type: String },
  inspirationPreview: { type: String },
  userHit: { type: Number, default: 0 },
  priority: { type: Number, default: 0 },
  viewType: { type: String },
  isActive: { type: Boolean, default: true },
  isPremium: { type: Boolean, default: false },
  isTop: { type: Boolean, default: false },
  isLatest: { type: Boolean, default: false },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'admin' },
  updateBy: { type: mongoose.Schema.Types.ObjectId, ref: 'admin' }
}, { timestamps: true, versionKey: false })

const inspirationModel = mongoose.model('inspiration', inspirationSchema)

module.exports = inspirationModel
