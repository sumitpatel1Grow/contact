import express from 'express'
import { getTheme, getThemeById } from '../../controllers/theme/theme.controller.js'
import { guestTokenAuthentication } from '../../middlewares/tokenAuthentication.js'
const router = express.Router()

router.use(guestTokenAuthentication)
router.post('/get-theme', getTheme)
router.get('/get-theme-by-id', getThemeById)
router.post('/get-theme-by-id', getThemeById)
export default router