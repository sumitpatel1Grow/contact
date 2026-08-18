import express from 'express'
import {
  createVersion,
  deleteAllVersions,
  deleteVersion,
  getVersions,
  updateVersion
} from '../../../controllers/admin/version/version.controller.js'
import { tokenAuthentication } from '../../../middlewares/tokenAuthentication.js'

const router = express.Router()

router.post('/createVersion', tokenAuthentication, createVersion)
router.get('/getVersions', tokenAuthentication, getVersions)
router.put('/updateVersion/:id', tokenAuthentication, updateVersion)
router.delete('/deleteVersion/:id', tokenAuthentication, deleteVersion)
router.delete('/deleteAllVersions', tokenAuthentication, deleteAllVersions)

export default router
