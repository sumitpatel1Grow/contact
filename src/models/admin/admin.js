import mongoose from 'mongoose'
import bcrypt from 'bcrypt'

const adminSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  password: { type: String, default: '' },
  email: { type: String, default: '' },
  userId: { type: String, default: '' },
  type: { type: String, default: 'standard' },
  uid: { type: String, default: '' },
  profile_img: { type: String },
  token: { type: String }
}, { timestamps: true, versionKey: false })

adminSchema.pre('save', function (next) {
  if (this.password) {
    const salt = bcrypt.genSaltSync(10)
    this.password = bcrypt.hashSync(this.password, salt)
  }
  next()
})
const admin = mongoose.model('admin', adminSchema)

export default admin
