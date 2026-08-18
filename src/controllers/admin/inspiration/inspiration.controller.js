const path = require('path')
const fs = require('fs')
// Auto
const historyModel = require('../../../models/history/history.model')
// Helper Object
const { removeFile, commonQuery, replaceSpacesInFileName, getChangedValues, messages } = require('../../../helper/helper')
// Status Code
const { StatusCodes } = require('http-status-codes')
const { OK, BAD_REQUEST, INTERNAL_SERVER_ERROR } = StatusCodes
const { BASE_URL } = require('../../../config')
const inspirationModel = require('../../../models/inspiration/inspiration.model')
const { internalServerError, addDataError, addDataSuccessful, dataUpdateError, dataUpdateSuccessful, dataNotDelete, dataDeleteSuccessful } = messages

const inspirationController = {
  addInspiration: async (req, res) => {
    try {
      const { user, files, body } = req
      const { inspirationTitle, inspirationDescription, isActive, isPremium, isTop, isLatest, viewType } = body
      // Fetch the highest priority and set the next priority
      const highestPriority = await inspirationModel.findOne().sort({ priority: -1 }).select('priority').lean()
      const priority = (highestPriority?.priority || 0) + 1

      const input = {
        inspirationDescription,
        inspirationTitle,
        isActive,
        isTop,
        isLatest,
        viewType,
        isPremium,
        priority
      }

      if (files?.inspirationPreview?.[0]?.filename) {
        const replacedFilename = replaceSpacesInFileName(files.inspirationPreview[0].filename)
        input.inspirationPreview = `${BASE_URL}/inspirationPreview/${replacedFilename}`
      }

      const addInspirations = await commonQuery(inspirationModel, 'create', input)
      if (!addInspirations?.status || !addInspirations?.data) {
        return res.status(BAD_REQUEST).json({ status: false, message: addDataError })
      }

      await historyModel.create({
        id: addInspirations.data._id.toString(),
        section: 'inspiration',
        action: 'Added',
        name: addInspirations.data.inspirationTitle,
        oldData: {},
        newData: input,
        updatedBy: user.id
      })

      return res.status(OK).json({
        status: true,
        message: addDataSuccessful,
        data: addInspirations.data
      })
    } catch (error) {
      console.error('Error in addInspirations:', error.message)
      return res.status(INTERNAL_SERVER_ERROR).json({ status: false, message: internalServerError })
    }
  },
  updateInspiration: async (req, res) => {
    try {
      const { user, files, query: { id }, body } = req
      const { inspirationTitle, inspirationDescription, isActive, isTop, isLatest, viewType, isPremium } = body

      const input = {
        inspirationDescription,
        inspirationTitle,
        isActive,
        isTop,
        isLatest,
        isPremium,
        viewType
      }

      // Retrieve the old inspiration data before updating
      const oldInspiration = await commonQuery(inspirationModel, 'findOne', { _id: id }, {}, '-updatedAt -createdAt -updatedBy -createdBy')

      // Handle inspirationPreview file processing (if available)
      if (files?.inspirationPreview?.[0]?.filename) {
        const replacedFilename = replaceSpacesInFileName(files.inspirationPreview[0].filename)
        input.inspirationPreview = `${BASE_URL}/inspirationPreview/${replacedFilename}`

        // Remove the old file if it exists
        if (oldInspiration?.data?.inspirationPreview) {
          const oldFilePath = path.join(__dirname, '..', 'public', oldInspiration.data.inspirationPreview.replace(BASE_URL, ''))

          if (fs.existsSync(oldFilePath)) {
            fs.unlinkSync(oldFilePath)
          }
        }
      }

      const updateInspiration = await commonQuery(inspirationModel, 'findOneAndUpdate', { _id: id }, input)

      if (!updateInspiration.status) {
        return res.status(BAD_REQUEST).json({ status: false, message: dataUpdateError })
      }

      // Track changes in history
      const { oldData, newData } = getChangedValues(updateInspiration.data, oldInspiration.data)
      await commonQuery(historyModel, 'create', {
        id,
        section: 'inspiration',
        action: 'Updated',
        name: updateInspiration.data.inspirationTitle,
        oldData,
        newData,
        updatedBy: user.id
      })

      return res.status(OK).json({ status: true, message: dataUpdateSuccessful })
    } catch (error) {
      console.error('Error in updateInspiration:', error.message)
      return res.status(INTERNAL_SERVER_ERROR).json({ status: false, message: error.message })
    }
  },
  deleteInspiration: async (req, res) => {
    try {
      const { id } = req.query
      const user = req.user

      // Perform delete operation and fetch inspiration data in parallel
      const [deleteInspiration, inspiration] = await Promise.all([
        commonQuery(inspirationModel, 'findOneAndDelete', { _id: id }),
        commonQuery(inspirationModel, 'findOne', { _id: id })
      ])

      if (!deleteInspiration?.status) {
        return res.status(BAD_REQUEST).json({
          status: false,
          message: dataNotDelete
        })
      }

      // Utility function to handle file deletion
      const deleteFileIfExists = (filePath) => {
        if (filePath) {
          const fileName = filePath.split('/').pop()
          removeFile(path.join(__dirname, `/../../../public/inspirationPreview/${fileName}`))
        }
      }

      // Delete inspiration preview file if exists (from both deleted inspiration and current inspiration)
      deleteFileIfExists(deleteInspiration.data?.inspirationPreview)
      deleteFileIfExists(inspiration?.data?.inspirationPreview)

      // Create history entry for deletion
      const historyInput = {
        id,
        section: 'inspiration',
        action: 'Deleted',
        name: deleteInspiration.data.inspirationDescription,
        oldData: deleteInspiration.data,
        newData: {},
        updatedBy: user.id
      }
      await commonQuery(historyModel, 'create', historyInput)

      return res.status(OK).json({
        status: true,
        message: dataDeleteSuccessful
      })
    } catch (error) {
      console.error('Error in deleteInspiration:', error.message)
      return res.status(INTERNAL_SERVER_ERROR).json({
        status: false,
        message: error.message
      })
    }
  },
  deleteAllInspiration: async (req, res) => {
    try {
      const { id } = req.body
      const { user } = req

      // Fetch inspirations and delete them in parallel
      const [inspirations, deleteResult] = await Promise.all([
        commonQuery(inspirationModel, 'find', { _id: { $in: id } }),
        inspirationModel.deleteMany({ _id: { $in: id } })
      ])

      // If the deletion was successful
      if (deleteResult?.acknowledged) {
        const historyInput = {
          section: 'inspiration',
          action: 'Deleted All',
          oldData: { count: inspirations.data.length, data: inspirations.data },
          newData: {},
          updatedBy: user.id
        }
        await commonQuery(historyModel, 'create', historyInput)

        return res.status(OK).json({
          status: true,
          message: dataDeleteSuccessful
        })
      }

      // If deletion wasn't acknowledged
      return res.status(BAD_REQUEST).json({
        status: false,
        message: dataNotDelete
      })
    } catch (error) {
      console.error('Error in deleteAllInspiration:', error.message)
      return res.status(INTERNAL_SERVER_ERROR).json({
        status: false,
        message: error.message
      })
    }
  },
  getInspiration: async (req, res) => {
    try {
      const { page = 1, perPage = 10, search, sortName, sortType } = req.query
      const { isActive, isPremium, isTop, isLatest } = req.body

      // Sorting logic
      const sortFilter = sortName ? { [sortName]: sortType === 'true' ? 1 : -1 } : { priority: -1 }

      const filterObject = {}
      if (isActive === true || isActive === false) {
        filterObject.isActive = isActive
      }
      if (isPremium === true || isPremium === false) {
        filterObject.isPremium = isPremium
      }
      if (isTop === true || isTop === false) {
        filterObject.isTop = isTop
      }
      if (isLatest === true || isLatest === false) {
        filterObject.isLatest = isLatest
      }

      // Search & Filter Combination
      const searchAndFilterObject = search
        ? { $and: [{ tagCategory: { $regex: search, $options: 'i' } }, filterObject] }
        : filterObject

      // Fetch data
      const [getTheme, inspirationCount] = await Promise.all([
        commonQuery(inspirationModel, 'find', searchAndFilterObject, sortFilter, '', null, page, perPage),
        inspirationModel.aggregate([{ $match: searchAndFilterObject }, { $count: 'count' }])
      ])

      // Response handling
      if (getTheme.status) {
        res.status(OK).json({
          status: true,
          message: 'dataFound',
          data: getTheme.data,
          currentPage: Number(page),
          perPage: Number(perPage),
          totalPage: inspirationCount[0]?.count ? Math.ceil(inspirationCount[0].count / perPage) : 0
        })
      } else {
        res.status(BAD_REQUEST).json({ status: false, message: 'badRequest' })
      }
    } catch (error) {
      res.status(INTERNAL_SERVER_ERROR).json({ status: false, message: error.message })
    }
  },
  updateInspirationPriority: async (req, res) => {
    try {
      const { updates } = req.body

      // Validate input - check if updates array is provided and not empty
      if (!Array.isArray(updates) || updates.length === 0) {
        return res.status(BAD_REQUEST).json({
          status: false,
          message: 'Invalid input: updates array is required'
        })
      }

      // Construct update operations for bulkWrite
      const updateOperations = updates.map(({ _id, priority }) => ({
        updateOne: {
          filter: { _id },
          update: { $set: { priority } }
        }
      }))

      // Perform the bulk write operation
      const { modifiedCount } = await inspirationModel.bulkWrite(updateOperations)

      // Respond based on the number of modified documents
      if (modifiedCount > 0) {
        return res.status(OK).json({
          status: true,
          message: dataUpdateSuccessful
        })
      }
      // If no documents were modified
      return res.status(BAD_REQUEST).json({
        status: false,
        message: dataUpdateError
      })
    } catch (error) {
      console.error('Error updating inspiration priorities:', error.message)
      return res.status(INTERNAL_SERVER_ERROR).json({
        status: false,
        message: error?.message || internalServerError
      })
    }
  }
}

module.exports = inspirationController
