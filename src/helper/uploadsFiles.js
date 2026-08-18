import multer from 'multer'
import fs from 'fs'

// Allow only theme upload fields
const paths = {
  themePreviewZip: 'public/theme/themePreviewZip',
  themeZip: 'public/theme/themeZip'
}

const createDirectoryIfNotExists = (dirPath, cb) => {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true })
    }
    cb(null, dirPath)
  } catch {
    cb(new Error('Error creating directory'), null)
  }
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    console.log(file, 'file')
    if (file.fieldname.startsWith('previewSmall_')) {
      createDirectoryIfNotExists('public/theme/previewSmall', cb)
      return
    }
    if (file.fieldname.startsWith('previewBig_')) {
      createDirectoryIfNotExists('public/theme/previewBig', cb)
      return
    }

    const fieldPath = paths[file.fieldname]
    if (fieldPath) {
      createDirectoryIfNotExists(fieldPath, cb)
      return
    }
    cb(new Error('Unknown field name'), null)
  },
  filename: function (req, file, cb) {
    let filename = file.originalname
    filename = filename.replace(/\s+/g, '_')
    cb(null, `${Date.now()}-${filename}`)
  }
})

const upload = multer({ storage: storage })

export default upload
