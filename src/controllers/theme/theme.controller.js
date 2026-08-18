import Theme from '../../models/theme/theme.model.js'
import Language from '../../models/language/language.model.js'
import { getS3FilePath } from '../../helper/helper.js'

function toBoolean(value) {
  if (value === true || value === false) return value
  if (value === 'true') return true
  if (value === 'false') return false
  return undefined
}

export async function getTheme(req, res) {
  try {
    const {
      page = '1',
      perPage = '10',
      search = '',
      sortName = 'priority',
      sortType = 'desc',
      isPremium,
      isTop,
      isLatest,
      languageCode
    } = req.query

    const pageNumber = Math.max(1, Number(page) || 1)
    const perPageNumber = Math.max(1, Math.min(100, Number(perPage) || 10))
    const sortDirection = sortType === 'asc' ? 1 : -1

    const filter = { isActive: true }
    const isPremiumBool = toBoolean(isPremium)
    const isTopBool = toBoolean(isTop)
    const isLatestBool = toBoolean(isLatest)

    if (isPremiumBool !== undefined) filter.isPremium = isPremiumBool
    if (isTopBool !== undefined) filter.isTop = isTopBool
    if (isLatestBool !== undefined) filter.isLatest = isLatestBool
    if (search) filter.themeTitle = { $regex: search, $options: 'i' }

    const normalizedCode = typeof languageCode === 'string' && languageCode.trim()
      ? languageCode.trim().toLowerCase()
      : 'en'
    const languageDoc = normalizedCode
      ? await Language.findOne({ code: normalizedCode }).select('_id code').lean()
      : null

    const [themeData, total] = await Promise.all([
      Theme.find(filter)
        .populate({ path: 'versionId', select: 'name' })
        .populate({ path: 'previews.language', select: 'name code' })
        .sort({ [sortName]: sortDirection })
        .skip((pageNumber - 1) * perPageNumber)
        .limit(perPageNumber)
        .lean(),
      Theme.countDocuments(filter)
    ])

    const data = themeData.map((theme) => ({
      ...theme,
      versionName: theme.versionId?.name ?? '',
      themeZip: theme.themeZip ? getS3FilePath(theme.themeZip) : null,
      ...(function () {
        const match = Array.isArray(theme.previews)
          ? theme.previews.find((item) => {
            const populatedCode = item?.language?.code
            if (typeof populatedCode === 'string' && populatedCode.toLowerCase() === normalizedCode) return true
            if (!languageDoc?._id) return false
            const rawLanguageId =
              typeof item?.language === 'string'
                ? item.language
                : item?.language?._id
            return String(rawLanguageId ?? '') === String(languageDoc._id)
          })
          : null
        if (!match) {
          return {
            languageSmallPreview: null,
            languageBigPreview: null
          }
        }
        return {
          languageSmallPreview: match.smallPreview ? getS3FilePath(match.smallPreview) : null,
          languageBigPreview: match.bigPreview ? getS3FilePath(match.bigPreview) : null
        }
      })()
    }))
    for (const item of data) {
      delete item.previews
      delete item.themePreviewZip
    }

    return res.status(200).json({
      success: true,
      message: 'Theme list',
      data,
      currentPage: pageNumber,
      perPage: perPageNumber,
      totalPage: Math.ceil(total / perPageNumber),
      totalCount: total
    })
  } catch (error) {
    console.error('theme getTheme error:', error)
    return res.status(500).json({ success: false, message: 'Failed to fetch themes' })
  }
}

export async function getThemeById(req, res) {
  try {
    const { id, languageCode } = req.query
    if (!id) return res.status(400).json({ success: false, message: 'id is required' })

    const normalizedCode = typeof languageCode === 'string' && languageCode.trim()
      ? languageCode.trim().toLowerCase()
      : 'en'
    const languageDoc = normalizedCode
      ? await Language.findOne({ code: normalizedCode }).select('_id code').lean()
      : null

    const theme = await Theme.findOne({ _id: id, isActive: true })
      .populate({ path: 'versionId', select: 'name' })
      .populate({ path: 'previews.language', select: 'name code' })
      .lean()
    if (!theme) return res.status(404).json({ success: false, message: 'Theme not found' })

    const data = {
      ...theme,
      versionName: theme.versionId?.name ?? '',
      themeZip: theme.themeZip ? getS3FilePath(theme.themeZip) : null,
      ...(function () {
        const match = Array.isArray(theme.previews)
          ? theme.previews.find((item) => {
            const populatedCode = item?.language?.code
            if (typeof populatedCode === 'string' && populatedCode.toLowerCase() === normalizedCode) return true
            if (!languageDoc?._id) return false
            const rawLanguageId =
              typeof item?.language === 'string'
                ? item.language
                : item?.language?._id
            return String(rawLanguageId ?? '') === String(languageDoc._id)
          })
          : null
        if (!match) {
          return {
            languageSmallPreview: "",
            languageBigPreview: ""
          }
        }
        return {
          languageSmallPreview: match.smallPreview ? getS3FilePath(match.smallPreview) : "",
          languageBigPreview: match.bigPreview ? getS3FilePath(match.bigPreview) : ""
        }
      })()
    }
    
    delete data.themePreviewZip
    delete data.previews

    return res.status(200).json({
      success: true,
      message: 'Theme details',
      data
    })
  } catch (error) {
    console.error('theme getThemeById error:', error)
    return res.status(500).json({ success: false, message: 'Failed to fetch theme' })
  }
}
