import express from 'express'
import {
  createLanguage,
  deleteAllLanguages,
  deleteLanguage,
  getLanguages,
  updateLanguage
} from '../../../controllers/admin/language/language.controller.js'
import { tokenAuthentication } from '../../../middlewares/tokenAuthentication.js'

const router = express.Router()

router.post('/createLanguage', tokenAuthentication, createLanguage)
router.get('/getLanguages', tokenAuthentication, getLanguages)
router.put('/updateLanguage/:id', tokenAuthentication, updateLanguage)
router.delete('/deleteLanguage/:id', tokenAuthentication, deleteLanguage)
router.delete('/deleteAllLanguages', tokenAuthentication, deleteAllLanguages)

export default router
