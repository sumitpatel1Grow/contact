import jwt from 'jsonwebtoken'
import fs from 'fs'
import path from 'path'
import { URL } from 'url'
import * as Minio from 'minio'
import sharp from 'sharp'
import dotenv from 'dotenv'
dotenv.config()
const {
  CDN_UPLOAD_URL,
  CDN_ACCESS_KEY,
  CDN_SECRET_KEY,
  CDN_BUCKET_NAME,
  CDN_ACCESS_URL,
  TOKEN_STRING
} = process.env

// Helper function to get MIME type based on file extension
const getContentType = (fileName) => {
  const ext = path.extname(fileName).toLowerCase()
  switch (ext) {
    case '.webp': return 'image/webp'
    case '.jpg': case '.jpeg': return 'image/jpeg'
    case '.png': return 'image/png'
    case '.zip': return 'application/zip'
    default: return 'application/octet-stream'
  }
}

function createMinioClient() {
  if (!CDN_UPLOAD_URL || !CDN_ACCESS_KEY || !CDN_SECRET_KEY || !CDN_BUCKET_NAME) {
    console.warn('CDN env is missing. S3 features are disabled until CDN_* vars are configured.')
    return null
  }

  return new Minio.Client({
    endPoint: CDN_UPLOAD_URL,
    useSSL: true,
    accessKey: CDN_ACCESS_KEY,
    secretKey: CDN_SECRET_KEY
  })
}

// Setup Minio client
const minioClient = createMinioClient()


const messages = {
  loginSuccess: 'Login successful.',
  signupSuccess: 'Account created successfully!',
  tokenSuccess: 'Token created successfully!',
  tokenCreateError: 'Token creation failed. Please try again.',
  onlyUserRegister: 'Only user can register!',
  internalServerError: 'Internal Server Error!',
  dataUpdateSuccessful: 'Data update successful!',
  dataDeleteSuccessful: 'Data delete successfully!',
  dataNotDelete: 'Data not deleted.',
  dataUpdateError: 'Data not updated.',
  alreadyEmail: 'Email is already registered!',
  alreadyCategory: 'A category with this name already exists.',
  alreadyTag: 'A tag with this name already exists.',
  emailUnverified: 'Enter the OTP below to verify your Email address!',
  invalidUserPasswordEmail: 'Incorrect email or password.',
  invalidEmail: 'You have entered an invalid email!',
  emailVerificationComplete: 'Email verification complete!',
  invalidIdTokenAndAccessToken: 'Invalid ID token or access token.',
  errorMail: 'Error in mail system!',
  resetPasswordSuccess: 'Your password has been successfully reset!',
  resetPasswordError: 'Error in reset password!',
  oldPasswordError: 'Incorrect old password.',
  passwordChangeSuccess: 'Password has been changed!',
  passwordChangeError: 'During password changing error in database!',
  invalidOldTokenReFreshToken: 'You have entered an invalid old token or refresh token!',
  refreshTokenNotFound: 'Refresh token not found!',
  tokenNotExpire: 'Token has not expired.',
  tokenExpire: 'Token has been expired!',
  refreshTokenSuccess: 'A new token has been successfully generated!',
  differentToken: 'Please use the provided token.',
  tokenNotFound: "We can't find tokens in header!",
  logout: 'Logged out successfully.',
  fileUploadSuccess: 'File uploaded successfully.',
  apiKey: 'api key is the wrong', // This message seems incomplete. Needs review.
  dataNotfound: 'data is not found',
  dataFound: 'Data found.',
  addDataError: 'Oops! Something went wrong!', // Consider providing more specific error messages.
  addDataSuccessful: 'Data added successfully!',
  alreadyAddedData: 'Data is already registered',
  downloadLimit: 'Your download limit of exceed!', // Should be "Your download limit of 10 has been exceeded!"
  paymentSuccess: 'Payment successful!',
  purchaseSuccess: 'Purchase successful!',
  paymentFailed: 'Payment failed!',
  decryptionError: 'Please pass a valid encryption string!',
  decryptionSuccess: 'Your data successfully decrypted!',
  encryptionSuccess: 'Your data successfully encrypted!',
  encryptionError: 'Please pass a valid decryption string!',
  accessDenied: 'Access denied',
  invalidToken: 'Invalid token',
  ImageUploadedSuccessfully: 'Image uploaded successfully',
  imageFoundSuccessfully: 'Images found successfully',
  imageDeleteSuccessfully: 'Image deleted successfully',
  imageNotDeleted: 'Failed to delete image, Please try again!',
  generateEncodeString: 'generateEncodeString successfully!',
  required: 'All required fields are mandatory.'
}

const query = {
  create: 'create',
  find: 'find',
  findOne: 'findOne',
  findOneAndUpdateNew: 'findOneAndUpdateNew',
  findOneAndUpdate: 'findOneAndUpdate',
  findOneAndDelete: 'findOneAndDelete',
  upsert: 'upsert',
  findById: 'findById',
  countDocument: 'countDocument'
}

const helperObject = {
  query,
  messages,
  commonQuery: async (model, query, data = {}, update = {}, select = '', populate = null, page = 0, perPage = 0) => {
    try {
      let res
      switch (query) {
        case 'create':
          res = await model.create(data)
          break

        case 'find':
          res = await model.find(data).sort(update).skip(perPage * (page - 1)).limit(perPage).select(select).populate(populate).lean()
          break

        case 'findOne':
          res = await model.findOne(data).select(update).populate(populate)
          break

        case 'findById':
          res = await model.findById(data)
          break

        case 'findOneAndUpdate':
          res = await model.findOneAndUpdate(data, update, { new: false }).select(select).populate(populate)
          break

        case 'findOneAndUpdateNew':
          res = await model.findOneAndUpdate(data, update, { new: true }).select(select).populate(populate)
          break

        case 'findOneAndDelete':
          res = await model.findOneAndDelete(data)
          break

        case 'upsert':
          res = await model.findOneAndUpdate(data, update, { upsert: true, new: true })
          break

        case 'countDocument':
          res = await model.countDocument(data)
          break
      }
      if (!res || !data) {
        return {
          status: false,
          message: 'Something get wrong'
        }
      } else {
        return {
          status: true,
          data: res
        }
      }
    } catch (error) {
      console.log(error, '=====Error======')
      return {
        status: false,
        message: error
      }
    };
  },

  createToken: (data) => {
    try {
      const token = jwt.sign(data, TOKEN_STRING, { expiresIn: '8h' })
      // const token = jwt.sign(data, configObject.TOKEN_STRING)
      if (token) {
        return {
          status: true,
          token
        }
      } else {
        return {
          status: false,
          message: 'Token not generated'
        }
      }
    } catch (error) {
      return {
        status: false,
        message: error
      }
    };
  },

  numberFormatter: (value) => {
    let newValue = value
    const suffixes = ['', 'K', 'M', 'B', 'T']
    let suffixNum = 0
    while (newValue >= 1000) {
      newValue /= 1000
      suffixNum++
    };
    newValue = Math.abs(value) > 999 ? Number(newValue?.toPrecision(3).split('.')[1]) > 90 ? Math.abs(newValue?.toPrecision(1)).toFixed(1) : Math.abs(newValue?.toPrecision(3)).toFixed(1) : Math.abs(newValue).toFixed(1)

    let newNumber = parseInt(newValue)
    newNumber += Math.abs(value) > 1000 ? `${suffixes[suffixNum]}+` : `${suffixes[suffixNum]}`
    return newNumber
  },
  copyDirectory: (src, dest) => {
    // create destination directory if it doesn't exist
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest)
    }

    // get all files and subdirectories in the source directory
    const files = fs.readdirSync(src)

    // loop through each file/directory and copy it
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const srcPath = path.join(src, file)
      const destPath = path.join(dest, file)
      // return
      // check if the current item is a directory
      if (fs.lstatSync(srcPath).isDirectory()) {
        // recursively copy the subdirectory
        this.copyDirectory(srcPath, destPath)
      } else {
        try {
          fs.copyFileSync(srcPath, destPath)
        } catch (error) {
          return {
            status: false
          }
        }
      }
    }
  },
  removeDirectory: (folderPath) => {
    function deleteFolderRecursive(folderPath) {
      if (fs.existsSync(folderPath)) {
        fs.readdirSync(folderPath).forEach(function (file, index) {
          const curPath = path.join(folderPath, file)
          if (fs.lstatSync(curPath).isDirectory()) { // recurse
            deleteFolderRecursive(curPath)
          } else { // delete file
            fs.unlinkSync(curPath)
          }
        })
        fs.rmdirSync(folderPath)
      }
    };

    deleteFolderRecursive(folderPath)
  },
  // Function to append the file path to the base URL
  appendPathToUrl: (baseUrl, filePath) => {
    const relativePath = filePath.split('\\').slice(-3).join('\\')
    const parsedURL = new URL(baseUrl)
    parsedURL.pathname = parsedURL.pathname.endsWith('/')
      ? parsedURL.pathname + relativePath
      : parsedURL.pathname + '/' + relativePath
    return parsedURL.toString()
  },
  removeFile: (filePath) => {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath)
    }
  },
  removeFileAsync: async (filePath) => {
    try {
      if (!filePath || !fs.existsSync(filePath)) return false
      await fs.promises.unlink(filePath)
      return true
    } catch (error) {
      console.error(`Failed to remove file: ${filePath}`, error)
      return false
    }
  },
  renameFile: async (oldFilePath, newFilePath) => {
    if (fs.existsSync(newFilePath)) {
      fs.unlinkSync(newFilePath)
    }
    fs.renameSync(oldFilePath, newFilePath)
  },
  deleteFilesByIdAndPath(fileName, fileDirectory) {
    fs.readdir(fileDirectory, (err, files) => {
      if (err) {
        console.error('Error reading directory:', err)
        return
      }

      const matchingFiles = files.filter(file => file.startsWith(fileName))

      matchingFiles.forEach(file => {
        const filePath = path.join(fileDirectory, file)
        fs.unlink(filePath, err => {
          if (err) {
            console.error('Error deleting file:', err)
          } else {
            console.log('Deleted file:', file)
          }
        })
      })
    })
  },
  replaceSpacesInFileName: (filename) => {
    return filename.replace(/\s+/g, '_')
  },
  getChangedValues: (oldData, newData, changedValues = { oldData: {}, newData: {} }, path = []) => {
    const compareArrays = (arr1, arr2) => {
      if (arr1.length !== arr2.length) return false
      for (let i = 0; i < arr1.length; i++) {
        if (arr1[i] !== arr2[i]) return false
      }
      return true
    }

    if (oldData) {
      oldData = JSON.parse(JSON.stringify(oldData))
    }
    if (newData) {
      newData = JSON.parse(JSON.stringify(newData))
    }
    if (oldData === undefined) {
      for (const key in newData) {
        changedValues.newData[key] = newData[key]
      }
      return changedValues
    }
    for (const key in newData) {
      const currentPath = [...path, key]
      if (oldData && Array.isArray(oldData[key]) && Array.isArray(newData[key])) {
        if (!compareArrays(oldData[key], newData[key])) {
          changedValues.oldData[currentPath.join('.')] = oldData[key]
          changedValues.newData[currentPath.join('.')] = newData[key]
        }
      } else if (oldData && typeof oldData[key] === 'object' && typeof newData[key] === 'object') {
        helperObject.getChangedValues(oldData[key], newData[key], changedValues, currentPath)
      } else if (oldData && Object.prototype.hasOwnProperty.call(oldData, key)) {
        const oldValue = oldData[key]
        const newValue = newData[key]
        if (typeof oldValue === 'number' && typeof newValue === 'number') {
          if (oldValue !== newValue) {
            changedValues.oldData[currentPath.join('.')] = oldValue
            changedValues.newData[currentPath.join('.')] = newValue
          }
        } else if (typeof oldValue === 'string' && typeof newValue === 'string') {
          if (oldValue !== newValue) {
            changedValues.oldData[currentPath.join('.')] = oldValue
            changedValues.newData[currentPath.join('.')] = newValue
          }
        } else {
          // Skip conversion if values are mixed types
          changedValues.oldData[currentPath.join('.')] = oldValue
          changedValues.newData[currentPath.join('.')] = newValue
        }
      }
    }
    // Remove unchanged values from the result
    for (const key in changedValues.oldData) {
      if (changedValues.oldData[key] === changedValues.newData[key]) {
        delete changedValues.oldData[key]
        delete changedValues.newData[key]
      }
    }
    return changedValues
  },
  // Main function to upload files to Minio bucket
  uploadToBucket: async (filePath, fileName, isRemove = true) => {
    try {
      if (!minioClient) return false
      if (!filePath || !fileName) throw new Error('Invalid filePath or fileName provided.')
      if (!fs.existsSync(filePath)) throw new Error(`File not found: ${filePath}`)

      const ext = path.extname(fileName).toLowerCase()
      let finalFileName = fileName
      let fileBuffer

      // Get original file size
      const originalSize = fs.statSync(filePath).size
      console.log(`Original file size: ${(originalSize / 1024).toFixed(2)} KB`)

      // Process images (Compress, Convert to WebP, Remove Metadata)
      if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
        finalFileName = fileName.replace(ext, '.webp')
        try {
          console.log(`Compressing ${fileName} to WebP...`)

          // Convert to WebP with metadata removed
          fileBuffer = await sharp(filePath)
            .webp({ quality: 80 }) // Compress and convert to WebP
            .toBuffer()

          // Check new size after compression
          const newSize = Buffer.byteLength(fileBuffer)
          console.log(`Compressed file size: ${(newSize / 1024).toFixed(2)} KB`)

          // Log percentage reduction
          const reduction = ((originalSize - newSize) / originalSize) * 100
          console.log(`File size reduced by: ${reduction.toFixed(2)}%`)
        } catch (err) {
          console.error(`Image processing failed: ${err.message}`)
          throw new Error('Failed to process image.')
        }
      } else {
        console.log(`Skipping compression for: ${fileName} (not an image)`)
        fileBuffer = fs.readFileSync(filePath)
      }

      // Ensure fileBuffer is defined before uploading
      if (!fileBuffer) {
        throw new Error('fileBuffer is undefined. Compression may have failed.')
      }

      // Get MIME type
      const contentType = getContentType(finalFileName)
      console.log(`Uploading file: ${finalFileName} | contentType: ${contentType}`)

      // Upload the **compressed image** to Minio (S3)
      await minioClient.putObject(CDN_BUCKET_NAME, finalFileName, fileBuffer, { 'Content-Type': contentType })

      console.log(`File uploaded successfully: ${finalFileName}`)

      // Remove original file if required
      if (isRemove) {
        const deleted = await helperObject.removeFileAsync(filePath)
        if (deleted) {
          console.log(`Original file deleted: ${filePath}`)
        }
      }

      return true
    } catch (error) {
      console.error('Upload failed:', error)
      return false
    }
  },
  deleteFromBucket: async (filePath) => {
    try {
      if (!minioClient) return false
      // Check if the file exists
      await minioClient.statObject(CDN_BUCKET_NAME, filePath)

      // Delete the file
      await minioClient.removeObject(CDN_BUCKET_NAME, filePath)

      console.log(`File "${filePath}" deleted successfully from bucket "${CDN_BUCKET_NAME}".`)
      return true
    } catch (err) {
      if (err.code === 'NoSuchKey') {
        console.log(`File "${filePath}" does not exist.`)
        return false
      }
      console.error('Error deleting file:', err)
      return false
    }
  },
  deleteMultipleFromBucket: async (keys) => {
    if (!keys.length) return false

    try {
      if (!minioClient) return false
      const params = {
        Bucket: process.env.CDN_BUCKET_NAME,
        Delete: {
          Objects: keys.map(key => ({ Key: key })),
          Quiet: false
        }
      }

      const result = await minioClient.deleteObjects(params).promise()

      if (result.Deleted.length === keys.length) {
        console.log(`Successfully deleted ${keys.length} files from S3.`)
        return true
      } else {
        console.error('Some files were not deleted from S3:', result)
        return false
      }
    } catch (error) {
      console.error('Error deleting files from S3:', error)
      return false
    }
  },
  getS3FilePath: (filePath) => {
    if (!CDN_ACCESS_URL || !CDN_BUCKET_NAME) return filePath
    return `${CDN_ACCESS_URL}/${CDN_BUCKET_NAME}/${filePath}`
  },
  isConvertibleImage: (filename) => {
    const allowedExtensions = ['.jpg', '.jpeg', '.png']
    const ext = path.extname(filename).toLowerCase()
    return allowedExtensions.includes(ext) ? ext : null
  },
  generateUniqueFileName: (originalName) => {
    const timestamp = Date.now()
    const random = Math.floor(Math.random() * 10000)
    const ext = path.extname(originalName)
    return `${timestamp}-${random}${ext}`
  },
  handleFileUpload: async (files, fileKey, baseFolder, fieldName, input, existingData = null) => {
    if (files?.[fileKey]) {
      const fileArray = Array.isArray(files[fileKey]) ? files[fileKey] : [files[fileKey]]

      // Delete old files if they exist during update
      if (existingData?.[fieldName]) {
        const oldFiles = Array.isArray(existingData[fieldName])
          ? existingData[fieldName]
          : [existingData[fieldName]]

        for (const oldFile of oldFiles) {
          if (oldFile) await helperObject.deleteFromBucket(oldFile)
        }
      }

      const uploadedFiles = []

      for (const file of fileArray) {
        const originalExt = path.extname(file.filename).toLowerCase()
        const isImageExt = helperObject.isConvertibleImage(file.filename)

        let finalFileName
        if (isImageExt) {
          const filenameWithoutExt = path.basename(file.filename, originalExt)
          const uniqueFileName = helperObject.generateUniqueFileName(`${filenameWithoutExt}.webp`)
          finalFileName = `${baseFolder}/${uniqueFileName}`
        } else {
          const uniqueFileName = helperObject.generateUniqueFileName(file.filename)
          finalFileName = `${baseFolder}/${uniqueFileName}`
        }

        const isUploaded = await helperObject.uploadToBucket(file.path, finalFileName)
        if (isUploaded) {
          uploadedFiles.push(finalFileName)
        } else {
          // If upload failed, try to clean up the temp file
          await helperObject.removeFileAsync(file.path)
        }
      }

      // Update input object based on whether we expect single or multiple files
      if (uploadedFiles.length > 0) {
        // For specific fields that should always be arrays, store as array
        if (fieldName === 'themeBigPreview') {
          input[fieldName] = uploadedFiles // Always store as array for themeBigPreview
        } else if (Array.isArray(existingData?.[fieldName])) {
          input[fieldName] = uploadedFiles // Store as array if the field was array before
        } else {
          input[fieldName] = uploadedFiles[0] // Store just the first path if field was single value
        }
      }
    } else if (existingData) {
      // Keep existing file(s) if no new files uploaded during update
      input[fieldName] = existingData[fieldName]
    }
  },
}

const {
  commonQuery,
  createToken,
  numberFormatter,
  copyDirectory,
  removeDirectory,
  appendPathToUrl,
  removeFile,
  removeFileAsync,
  renameFile,
  deleteFilesByIdAndPath,
  replaceSpacesInFileName,
  getChangedValues,
  uploadToBucket,
  deleteFromBucket,
  deleteMultipleFromBucket,
  getS3FilePath,
  isConvertibleImage,
  generateUniqueFileName,
  handleFileUpload
} = helperObject

export {
  query,
  messages,
  commonQuery,
  createToken,
  numberFormatter,
  copyDirectory,
  removeDirectory,
  appendPathToUrl,
  removeFile,
  removeFileAsync,
  renameFile,
  deleteFilesByIdAndPath,
  replaceSpacesInFileName,
  getChangedValues,
  uploadToBucket,
  deleteFromBucket,
  deleteMultipleFromBucket,
  getS3FilePath,
  isConvertibleImage,
  generateUniqueFileName,
  handleFileUpload
}

export default helperObject
