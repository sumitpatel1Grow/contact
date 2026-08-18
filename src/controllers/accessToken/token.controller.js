import jwt from 'jsonwebtoken'
import { StatusCodes } from 'http-status-codes'
import dotenv from 'dotenv'
import usersModel from '../../models/users/userModel.js'
import { commonQuery } from '../../helper/helper.js'
const { TOKEN_STRING } = process.env
function pickTokenPayload(body) {
  const { deviceId, appVersionCode, appVersionName, appName, country } = body ?? {}
  return { deviceId, appVersionCode, appVersionName, appName, country }
}
dotenv.config()

export async function createToken(req, res) {
  try {
    const {
      deviceId,
      appVersionCode,
      appName,
      appVersionName,
      country,
      sdkVersion,
      deviceVersion,
      appLanguage,
      timeZone,
      entryDate,
      device,
      deviceType,
      deviceRoot,
      deviceDetail,
      fcmToken
    } = req.body ?? {}

    if (!deviceId) {
      return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: 'deviceId is required' })
    }

    const input = {
      appName,
      appVersion: appVersionName,
      sdkVersion,
      deviceVersion,
      appLanguage,
      timeZone,
      entryDate,
      device,
      deviceId,
      deviceType,
      deviceRoot,
      deviceDetail,
      appVersionCode,
      fcmToken,
      country
    }

    const user = await commonQuery(usersModel, 'upsert', { deviceId }, input)
    if (user.status) {
      const token = jwt.sign(pickTokenPayload(req.body), TOKEN_STRING, { expiresIn: '365d' })
      return res.status(StatusCodes.OK).json({
        status: true,
        message: 'tokenSuccess',
        token
      })
    } else {
      return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        status: false,
        message: 'tokenCreateError'
      })
    }
  } catch (error) {
    console.error('createToken error:', error)
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      status: false,
      message: 'tokenCreateError'
    })
  }
}

