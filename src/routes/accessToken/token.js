import express from 'express'
const router = express.Router()

// Themes Controller
import { createToken } from '../../controllers/accessToken/token.controller.js'

// router.post('/addDiyFontlist', tokenAuthentication, upload.fields([{ name: "largePreviewImg", maxCount: 1 }, { name: "smallPreview", maxCount: 1 }, { name: "fontFile", maxCount: 1 }]), addDiyFontList);
router.post('/createToken', createToken)

export default router
