import Version from '../../../models/version/version.model.js'

function toBoolean(value) {
  if (value === true || value === false) return value
  if (value === 'true') return true
  if (value === 'false') return false
  return undefined
}

function isNumericString(value) {
  return /^\d+$/.test(value)
}

export async function createVersion(req, res) {
  try {
    const { name, isActive } = req.body
    const normalizedName = typeof name === 'string' ? name.trim() : ''

    if (!normalizedName) {
      return res.status(400).json({ success: false, message: 'name is required' })
    }
    if (!isNumericString(normalizedName)) {
      return res.status(400).json({ success: false, message: 'name must be numeric only' })
    }

    const exists = await Version.findOne({ name: normalizedName }).lean()
    if (exists) {
      return res.status(409).json({ success: false, message: 'Version already exists' })
    }

    const created = await Version.create({
      name: normalizedName,
      isActive: toBoolean(isActive) ?? true
    })

    return res.status(201).json({
      success: true,
      message: 'Version created',
      version: created
    })
  } catch (error) {
    console.error('createVersion error:', error)
    return res.status(500).json({ success: false, message: 'Failed to create version' })
  }
}

export async function getVersions(req, res) {
  try {
    const { page = '1', limit = '10', search = '', isActive } = req.query
    const currentPage = Math.max(1, Number(page) || 1)
    const currentLimit = Math.max(1, Math.min(100, Number(limit) || 10))

    const filter = {}
    const parsedIsActive = toBoolean(isActive)
    if (parsedIsActive !== undefined) filter.isActive = parsedIsActive
    if (search) filter.name = { $regex: search, $options: 'i' }

    const [versions, total] = await Promise.all([
      Version.find(filter)
        .sort({ createdAt: -1 })
        .skip((currentPage - 1) * currentLimit)
        .limit(currentLimit)
        .lean(),
      Version.countDocuments(filter)
    ])

    return res.status(200).json({
      success: true,
      versions,
      meta: {
        page: currentPage,
        limit: currentLimit,
        total,
        totalPages: Math.ceil(total / currentLimit)
      }
    })
  } catch (error) {
    console.error('getVersions error:', error)
    return res.status(500).json({ success: false, message: 'Failed to fetch versions' })
  }
}

export async function updateVersion(req, res) {
  try {
    const { id } = req.params
    if (!id) return res.status(400).json({ success: false, message: 'id is required' })

    const { name, isActive } = req.body
    const update = {}

    if (typeof name === 'string') {
      const normalizedName = name.trim()
      if (!normalizedName) {
        return res.status(400).json({ success: false, message: 'name cannot be empty' })
      }
      if (!isNumericString(normalizedName)) {
        return res.status(400).json({ success: false, message: 'name must be numeric only' })
      }

      const duplicate = await Version.findOne({ _id: { $ne: id }, name: normalizedName }).lean()
      if (duplicate) {
        return res.status(409).json({ success: false, message: 'Version already exists' })
      }

      update.name = normalizedName
    }

    if (toBoolean(isActive) !== undefined) {
      update.isActive = toBoolean(isActive)
    }

    const updated = await Version.findByIdAndUpdate(id, update, { new: true }).lean()
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Version not found' })
    }

    return res.status(200).json({
      success: true,
      message: 'Version updated',
      version: updated
    })
  } catch (error) {
    console.error('updateVersion error:', error)
    return res.status(500).json({ success: false, message: 'Failed to update version' })
  }
}

export async function deleteVersion(req, res) {
  try {
    const { id } = req.params
    if (!id) return res.status(400).json({ success: false, message: 'id is required' })

    const deleted = await Version.findByIdAndDelete(id).lean()
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Version not found' })
    }

    return res.status(200).json({ success: true, message: 'Version deleted' })
  } catch (error) {
    console.error('deleteVersion error:', error)
    return res.status(500).json({ success: false, message: 'Failed to delete version' })
  }
}

export async function deleteAllVersions(req, res) {
  try {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids : []

    if (ids.length > 0) {
      await Version.deleteMany({ _id: { $in: ids } })
      return res.status(200).json({ success: true, message: 'Selected versions deleted' })
    }

    await Version.deleteMany({})
    return res.status(200).json({ success: true, message: 'All versions deleted' })
  } catch (error) {
    console.error('deleteAllVersions error:', error)
    return res.status(500).json({ success: false, message: 'Failed to delete versions' })
  }
}
