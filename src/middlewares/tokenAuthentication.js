import { createRequire } from 'module'
import dotenv from 'dotenv'
import adminModal from '../models/admin/admin.js'
import { query, messages, commonQuery } from '../helper/helper.js'
const require = createRequire(import.meta.url)
const jwt = require('jsonwebtoken')
const { StatusCodes } = require('http-status-codes')
const { FORBIDDEN, UNAUTHORIZED } = StatusCodes

// Config values
dotenv.config()
const { TOKEN_STRING, SUPER_TOKEN_STRING } = process.env

const { upsert } = query
const { tokenNotFound, tokenExpire, invalidToken } = messages

const extractToken = (req) => {
  const authHeader = req.headers.authorization
  if (!authHeader) return null
  const tokenParts = authHeader.split(' ')
  return tokenParts.length === 2 ? tokenParts[1] : null
}

const tokenAuthentication = async (req, res, next) => {
  try {
    // Extract and validate token
    const token = req.headers.authorization?.split(' ')[1]
    if (!token) {
      return res.status(UNAUTHORIZED).json({
        status: false,
        messages: tokenNotFound
      })
    }

    // Verify token using primary key
    let decoded
    try {
      decoded = jwt.verify(token, TOKEN_STRING)
    } catch (err) {
      // If primary verification fails, try with secondary key
      try {
        decoded = jwt.verify(token, SUPER_TOKEN_STRING)
      } catch {
        console.error('JWT verification failed with both keys')
        return res.status(FORBIDDEN).json({
          status: false,
          messages: tokenExpire
        })
      }
    }

    // Handle user lookup and creation logic based on `loginType`
    let user
    if (decoded.loginType === 'ldap') {
      const input = {
        name: decoded.name,
        type: decoded.loginType,
        email: decoded.email,
        userId: decoded.userId,
        uid: decoded.uid
      }
      user = await commonQuery(adminModal, upsert, { uid: decoded.uid }, input)
    } else if (decoded.loginType === 'standard') {
      const standardInput = {
        name: decoded.name,
        type: decoded.loginType
      }
      user = await commonQuery(adminModal, upsert, { name: decoded.name }, standardInput)
    } else {
      user = await adminModal.findOne({ _id: decoded.id })
    }

    const normalizedUser = user?.data ?? user

    // Check if user exists
    if (!normalizedUser) {
      return res.status(FORBIDDEN).json({
        status: false,
        messages: tokenExpire
      })
    }

    // Attach user to the request and proceed
    req.user = normalizedUser
    req.user.id = normalizedUser._id
    next()
  } catch (err) {
    console.error('Token authentication error:', err)

    // Map specific JWT errors to appropriate messages
    const errorMessages = {
      'jwt expired': tokenExpire,
      'invalid token': invalidToken,
      'invalid signature': invalidToken
    }
    const message = errorMessages[err.message] || invalidToken

    return res.status(FORBIDDEN).json({
      status: false,
      messages: message
    })
  }
}
/**
 * Middleware for guest token authentication.
 */
const guestTokenAuthentication = async (req, res, next) => {
  try {
    const token = extractToken(req)
    if (!token) {
      return res.status(UNAUTHORIZED).json({ status: false, messages: tokenNotFound })
    }

    const user = jwt.verify(token, TOKEN_STRING)
    if (!user) {
      return res.status(UNAUTHORIZED).json({ status: false, messages: tokenExpire })
    }

    req.user = user
    next()
  } catch (error) {
    console.error('Guest Token Authentication Error:', error)
    return res.status(UNAUTHORIZED).json({ status: false, messages: tokenNotFound })
  }
}

export { guestTokenAuthentication, tokenAuthentication }

