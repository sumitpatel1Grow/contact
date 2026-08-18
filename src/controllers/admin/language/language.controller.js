import Language from '../../../models/language/language.model.js'

function normalizeCode(value) {
  if (typeof value !== 'string') return ''
  return value.trim().toLowerCase()
}

function isValidLanguageCode(code) {
  if (!code) return false
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(code)
}

export async function createLanguage(req, res) {
  try {
    const { name, code } = req.body
    const normalizedName = typeof name === 'string' ? name.trim().toLowerCase() : ''
    const normalizedCode = normalizeCode(code)

    if (!normalizedName) {
      return res.status(400).json({ success: false, message: 'name is required' })
    }
    if (!normalizedCode) {
      return res.status(400).json({ success: false, message: 'code is required' })
    }
    if (!isValidLanguageCode(normalizedCode)) {
      return res.status(400).json({
        success: false,
        message: 'code must be letters, numbers, and single hyphens (e.g. en, en-us)'
      })
    }

    const exists = await Language.findOne({ code: normalizedCode }).lean()
    if (exists) {
      return res.status(409).json({ success: false, message: 'Language code already exists' })
    }

    const created = await Language.create({
      name: normalizedName,
      code: normalizedCode
    })

    return res.status(201).json({
      success: true,
      message: 'Language created',
      language: created
    })
  } catch (error) {
    console.error('createLanguage error:', error)
    return res.status(500).json({ success: false, message: 'Failed to create language' })
  }
}

export async function getLanguages(req, res) {
  try {
    const { page = '1', limit = '10', search = '' } = req.query
    const currentPage = Math.max(1, Number(page) || 1)
    const currentLimit = Math.max(1, Math.min(100, Number(limit) || 10))

    const filter = {}
    if (search) {
      const q = search.trim()
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { code: { $regex: q, $options: 'i' } }
      ]
    }

    const [languages, total] = await Promise.all([
      Language.find(filter)
        .sort({ createdAt: -1 })
        .skip((currentPage - 1) * currentLimit)
        .limit(currentLimit)
        .lean(),
      Language.countDocuments(filter)
    ])

    return res.status(200).json({
      success: true,
      languages,
      meta: {
        page: currentPage,
        limit: currentLimit,
        total,
        totalPages: Math.ceil(total / currentLimit)
      }
    })
  } catch (error) {
    console.error('getLanguages error:', error)
    return res.status(500).json({ success: false, message: 'Failed to fetch languages' })
  }
}

export async function updateLanguage(req, res) {
  try {
    const { id } = req.params
    if (!id) return res.status(400).json({ success: false, message: 'id is required' })

    const { name, code } = req.body
    const update = {}

    if (typeof name === 'string') {
      const normalizedName = name.trim()
      if (!normalizedName) {
        return res.status(400).json({ success: false, message: 'name cannot be empty' })
      }
      update.name = normalizedName
    }

    if (typeof code === 'string') {
      const normalizedCode = normalizeCode(code)
      if (!normalizedCode) {
        return res.status(400).json({ success: false, message: 'code cannot be empty' })
      }
      if (!isValidLanguageCode(normalizedCode)) {
        return res.status(400).json({
          success: false,
          message: 'code must be letters, numbers, and single hyphens (e.g. en, en-us)'
        })
      }

      const duplicate = await Language.findOne({ _id: { $ne: id }, code: normalizedCode }).lean()
      if (duplicate) {
        return res.status(409).json({ success: false, message: 'Language code already exists' })
      }

      update.code = normalizedCode
    }

    if (Object.keys(update).length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update' })
    }

    const updated = await Language.findByIdAndUpdate(id, update, { new: true }).lean()
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Language not found' })
    }

    return res.status(200).json({
      success: true,
      message: 'Language updated',
      language: updated
    })
  } catch (error) {
    console.error('updateLanguage error:', error)
    return res.status(500).json({ success: false, message: 'Failed to update language' })
  }
}

export async function deleteLanguage(req, res) {
  try {
    const { id } = req.params
    if (!id) return res.status(400).json({ success: false, message: 'id is required' })

    const deleted = await Language.findByIdAndDelete(id).lean()
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Language not found' })
    }

    return res.status(200).json({ success: true, message: 'Language deleted' })
  } catch (error) {
    console.error('deleteLanguage error:', error)
    return res.status(500).json({ success: false, message: 'Failed to delete language' })
  }
}

export async function deleteAllLanguages(req, res) {
  try {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids : []

    if (ids.length > 0) {
      await Language.deleteMany({ _id: { $in: ids } })
      return res.status(200).json({ success: true, message: 'Selected languages deleted' })
    }

    await Language.deleteMany({})
    return res.status(200).json({ success: true, message: 'All languages deleted' })
  } catch (error) {
    console.error('deleteAllLanguages error:', error)
    return res.status(500).json({ success: false, message: 'Failed to delete languages' })
  }
}
