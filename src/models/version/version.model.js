import mongoose from 'mongoose'

const versionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true, versionKey: false }
)

const Version = mongoose.model('Version', versionSchema)

export default Version
