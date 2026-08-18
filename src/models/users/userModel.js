import mongoose from 'mongoose'

const usersSchema = new mongoose.Schema(
  {
    appName: { type: String, required: true },
    appVersion: { type: String, required: true },
    deviceVersion: { type: String, required: true },
    appLanguage: { type: String },
    device: { type: String },
    deviceId: { type: String, required: true },
    deviceType: { type: String },
    appVersionCode: { type: String },
    fcmToken: { type: String },
    country: { type: String }
  },
  { timestamps: true, versionKey: false }
)

usersSchema.index({ deviceId: 1 })

export default mongoose.model('users', usersSchema)
