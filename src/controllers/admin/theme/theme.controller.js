import Theme from '../../../models/theme/theme.model.js'
import Version from '../../../models/version/version.model.js'
import { deleteFromBucket, getS3FilePath, handleFileUpload } from '../../../helper/helper.js'

function toBoolean(value) {
  if (value === true || value === false) return value
  if (value === 'true') return true
  if (value === 'false') return false
  return undefined
}

function mapMulterFiles(files) {
  if (!files) return {}
  if (Array.isArray(files)) {
    return files.reduce((acc, file) => {
      if (!acc[file.fieldname]) acc[file.fieldname] = []
      acc[file.fieldname].push(file)
      return acc
    }, {})
  }
  return files
}

function parseSelectedLanguages(rawValue) {
  if (typeof rawValue !== 'string' || !rawValue.trim()) return null
  try {
    const parsed = JSON.parse(rawValue)
    if (!Array.isArray(parsed)) return null
    return [...new Set(parsed.map((id) => String(id).trim()).filter(Boolean))]
  } catch {
    return null
  }
}

async function buildLanguagePreviews(files, selectedLanguageIds, existingTheme = null) {
  if (!Array.isArray(selectedLanguageIds)) return null
  if (selectedLanguageIds.length === 0) return []

  const existingPreviews = Array.isArray(existingTheme?.previews) ? existingTheme.previews : []
  const existingByLanguage = new Map(
    existingPreviews.map((item) => [String(item.language), item])
  )

  const nextPreviews = []
  for (const languageId of selectedLanguageIds) {
    const existingPreview = existingByLanguage.get(languageId) ?? null
    const merged = {}

    await handleFileUpload(
      files,
      `previewSmall_${languageId}`,
      'theme/previewSmall',
      'smallPreview',
      merged,
      existingPreview
    )
    await handleFileUpload(
      files,
      `previewBig_${languageId}`,
      'theme/previewBig',
      'bigPreview',
      merged,
      existingPreview
    )

    nextPreviews.push({
      language: languageId,
      smallPreview: merged.smallPreview ?? existingPreview?.smallPreview ?? '',
      bigPreview: merged.bigPreview ?? existingPreview?.bigPreview ?? ''
    })
  }

  return nextPreviews
}

function formatThemePreviews(previews) {
  if (!Array.isArray(previews)) return []
  return previews.map((item) => ({
    ...item,
    smallPreview: item.smallPreview ? getS3FilePath(item.smallPreview) : null,
    bigPreview: item.bigPreview ? getS3FilePath(item.bigPreview) : null
  }))
}

export async function addTheme(req, res) {
  try {
    const { themeTitle, themeZip, isActive, isPremium, isTop, isLatest, versionId } = req.body
    if (!themeTitle?.trim()) {
      return res.status(400).json({ success: false, message: 'themeTitle is required' })
    }

    const normalizedVersionId = typeof versionId === 'string' ? versionId.trim() : ''
    if (normalizedVersionId) {
      const versionExists = await Version.exists({ _id: normalizedVersionId })
      if (!versionExists) {
        return res.status(400).json({ success: false, message: 'Invalid versionId' })
      }
    }

    const files = mapMulterFiles(req.files)
    const input = {
      themeTitle: themeTitle.trim(),
      themeZip: themeZip ?? '',
      isActive: toBoolean(isActive) ?? true,
      isPremium: toBoolean(isPremium) ?? false,
      isTop: toBoolean(isTop) ?? false,
      isLatest: toBoolean(isLatest) ?? false,
      versionId: normalizedVersionId || null
    }

    await handleFileUpload(files, 'themeZip', 'theme/themeZip', 'themeZip', input)
    const selectedLanguageIds = parseSelectedLanguages(req.body?.selectedLanguages)
    if (selectedLanguageIds) {
      input.previews = await buildLanguagePreviews(files, selectedLanguageIds)
    }

    const highestPriority = await Theme.findOne().sort({ priority: -1 }).select('priority').lean()
    const priority = (highestPriority?.priority || 0) + 1

    const created = await Theme.create({
      ...input,
      priority
    })

    return res.status(201).json({ success: true, message: 'Theme added', data: created })
  } catch (error) {
    console.error('addTheme error:', error)
    return res.status(500).json({ success: false, message: 'Failed to add theme' })
  }
}

export async function updateTheme(req, res) {
  try {
    const { id } = req.query
    if (!id) return res.status(400).json({ success: false, message: 'id is required' })

    const { themeTitle, themeZip, isActive, isPremium, isTop, isLatest, versionId } = req.body
    const existingTheme = await Theme.findById(id).lean()
    if (!existingTheme) return res.status(404).json({ success: false, message: 'Theme not found' })

    const files = mapMulterFiles(req.files)
    const update = {}
    if (typeof themeTitle === 'string') update.themeTitle = themeTitle.trim()
    if (typeof themeZip === 'string') update.themeZip = themeZip
    if (toBoolean(isActive) !== undefined) update.isActive = toBoolean(isActive)
    if (toBoolean(isPremium) !== undefined) update.isPremium = toBoolean(isPremium)
    if (toBoolean(isTop) !== undefined) update.isTop = toBoolean(isTop)
    if (toBoolean(isLatest) !== undefined) update.isLatest = toBoolean(isLatest)
    if (typeof versionId === 'string') {
      const normalizedVersionId = versionId.trim()
      if (!normalizedVersionId) {
        update.versionId = null
      } else {
        const versionExists = await Version.exists({ _id: normalizedVersionId })
        if (!versionExists) {
          return res.status(400).json({ success: false, message: 'Invalid versionId' })
        }
        update.versionId = normalizedVersionId
      }
    }

    await handleFileUpload(files, 'themeZip', 'theme/themeZip', 'themeZip', update, existingTheme)
    const selectedLanguageIds = parseSelectedLanguages(req.body?.selectedLanguages)
    if (selectedLanguageIds) {
      const removedPreviews = (existingTheme.previews ?? []).filter(
        (preview) => !selectedLanguageIds.includes(String(preview.language))
      )
      for (const preview of removedPreviews) {
        if (preview.smallPreview) await deleteFromBucket(preview.smallPreview)
        if (preview.bigPreview) await deleteFromBucket(preview.bigPreview)
      }
      update.previews = await buildLanguagePreviews(files, selectedLanguageIds, existingTheme)
    }

    const updated = await Theme.findByIdAndUpdate(id, update, { new: true })

    return res.status(200).json({ success: true, message: 'Theme updated', data: updated })
  } catch (error) {
    console.error('updateTheme error:', error)
    return res.status(500).json({ success: false, message: 'Failed to update theme' })
  }
}

export async function deleteTheme(req, res) {
  try {
    const { id } = req.query
    if (!id) return res.status(400).json({ success: false, message: 'id is required' })

    const deleted = await Theme.findById(id).lean()
    if (!deleted) return res.status(404).json({ success: false, message: 'Theme not found' })

    if (deleted.themeZip) await deleteFromBucket(deleted.themeZip)

    await Theme.findByIdAndDelete(id)

    return res.status(200).json({ success: true, message: 'Theme deleted' })
  } catch (error) {
    console.error('deleteTheme error:', error)
    return res.status(500).json({ success: false, message: 'Failed to delete theme' })
  }
}

export async function getTheme(req, res) {
  try {
    const { page = '1', perPage = '10', search = '', sortName = 'priority', sortType = 'desc', isActive, isPremium, isTop, isLatest, languageCode } = req.query
    const pageNumber = Math.max(1, Number(page) || 1)
    const perPageNumber = Math.max(1, Math.min(100, Number(perPage) || 10))

    const sortDirection = sortType === 'asc' ? 1 : -1
    const sort = { [sortName]: sortDirection }

    const filter = {}
    const isActiveBool = toBoolean(isActive)
    const isPremiumBool = toBoolean(isPremium)
    const isTopBool = toBoolean(isTop)
    const isLatestBool = toBoolean(isLatest)
    if (isActiveBool !== undefined) filter.isActive = isActiveBool
    if (isPremiumBool !== undefined) filter.isPremium = isPremiumBool
    if (isTopBool !== undefined) filter.isTop = isTopBool
    if (isLatestBool !== undefined) filter.isLatest = isLatestBool
    if (search) filter.themeTitle = { $regex: search, $options: 'i' }

    const [themeData, total] = await Promise.all([
      Theme.find(filter)
        .populate({ path: 'versionId', select: 'name' })
        .populate({ path: 'previews.language', select: 'name code' })
        .sort(sort)
        .skip((pageNumber - 1) * perPageNumber)
        .limit(perPageNumber)
        .lean(),
      Theme.countDocuments(filter)
    ])

    const data = themeData.map((theme) => ({
      ...theme,
      versionName: theme.versionId?.name ?? '',
      themeZip: theme.themeZip ? getS3FilePath(theme.themeZip) : null,
      previews: formatThemePreviews(theme.previews),
      preview: (() => {
        const normalizedCode = typeof languageCode === 'string' && languageCode.trim()
          ? languageCode.trim().toLowerCase()
          : 'en'
        const match = Array.isArray(theme.previews)
          ? theme.previews.find((item) => item?.language?.code?.toLowerCase?.() === normalizedCode)
          : null
        if (!match) return null
        return {
          language: match.language,
          smallPreview: match.smallPreview ? getS3FilePath(match.smallPreview) : null,
          bigPreview: match.bigPreview ? getS3FilePath(match.bigPreview) : null
        }
      })()
    }))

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
    console.error('getTheme error:', error)
    return res.status(500).json({ success: false, message: 'Failed to fetch themes' })
  }
}

