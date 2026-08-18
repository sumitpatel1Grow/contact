import mongoose from 'mongoose'

const languageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      lowercase: true
    }
  },
  { timestamps: true, versionKey: false }
)

const Language = mongoose.model('Language', languageSchema)

export default Language
