import express from 'express'
import { addTheme, deleteTheme, getTheme, updateTheme } from '../../../controllers/admin/theme/theme.controller.js'
import { tokenAuthentication } from '../../../middlewares/tokenAuthentication.js'
import upload from '../../../helper/uploadsFiles.js'
const router = express.Router()

// ThemeWallpaper
router.post('/add-theme', tokenAuthentication, upload.any(), addTheme)
router.post('/update-theme', tokenAuthentication, upload.any(), updateTheme)
router.post('/get-theme', tokenAuthentication, getTheme)
router.get('/get-theme', tokenAuthentication, getTheme)
router.delete('/delete-theme', tokenAuthentication, deleteTheme)


export default router