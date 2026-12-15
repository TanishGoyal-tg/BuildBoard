import { Router } from 'express'
import { database } from '../config/database.js'
import { requireAuth } from '../middleware/requireAuth.js'

const router = Router()

export const ALLOWED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/svg+xml',
  'image/gif',
])

export const ALLOWED_VIDEO_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
])

const EXT_TO_MIME = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  gif: 'image/gif',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
}

function inferMediaMime(rawContentType, fileName = '') {
  let cleanType = (rawContentType || '').toLowerCase().split(';')[0].trim()
  if (cleanType === 'image/jpg') cleanType = 'image/jpeg'
  if (
    cleanType &&
    cleanType !== 'application/octet-stream' &&
    (ALLOWED_IMAGE_TYPES.has(cleanType) || ALLOWED_VIDEO_TYPES.has(cleanType))
  ) {
    return cleanType
  }
  const ext = String(fileName).toLowerCase().split('.').pop()
  return EXT_TO_MIME[ext] || cleanType
}

export const MAX_IMAGE_SIZE = 10 * 1024 * 1024 // 10 MB
export const MAX_VIDEO_SIZE = 50 * 1024 * 1024 // 50 MB
export const MAX_MEDIA_SIZE = MAX_IMAGE_SIZE

async function findUserId(firebaseUid) {
  try {
    const [rows] = await database.execute(
      'SELECT id FROM users WHERE firebase_uid = ? LIMIT 1',
      [firebaseUid],
    )
    return rows[0]?.id ?? null
  } catch {
    return null
  }
}

/**
 * Ensures media_files table exists in MySQL / TiDB
 */
export async function ensureMediaTable() {
  try {
    await database.execute(`
      CREATE TABLE IF NOT EXISTS media_files (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        file_name VARCHAR(255) NOT NULL,
        mime_type VARCHAR(100) NOT NULL,
        file_size INT UNSIGNED NOT NULL,
        file_data LONGBLOB NOT NULL,
        uploader_id BIGINT UNSIGNED DEFAULT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        KEY idx_media_uploader (uploader_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `)
  } catch (err) {
    // Graceful fallback if tables already exist or connection initializes later
    if (process.env.NODE_ENV !== 'test') {
      console.warn('[BuildBoard Media] Database table initialization notice:', err.message)
    }
  }
}

// Attempt table creation on initialization
ensureMediaTable().catch(() => {})

// ----------------------------------------------------------------------
// GET /api/media/:id (Serve binary image/video with Range & caching support)
// ----------------------------------------------------------------------
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!id || typeof id !== 'string' || !/^[a-zA-Z0-9_-]{6,64}$/.test(id)) {
      return res.status(400).json({ error: 'Invalid media file ID.' })
    }

    const [rows] = await database.execute(
      'SELECT file_name, mime_type, file_size, file_data FROM media_files WHERE id = ? LIMIT 1',
      [id],
    )

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Media file not found.' })
    }

    const file = rows[0]
    const buffer = Buffer.isBuffer(file.file_data) ? file.file_data : Buffer.from(file.file_data || '')
    const totalSize = buffer.length
    const contentType = file.mime_type || 'application/octet-stream'

    res.setHeader('Content-Type', contentType)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Security-Policy', "default-src 'none'; media-src 'self'; style-src 'unsafe-inline'; sandbox")
    res.setHeader('Accept-Ranges', 'bytes')
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')

    const rangeHeader = req.headers?.range
    if (rangeHeader && typeof rangeHeader === 'string' && rangeHeader.startsWith('bytes=') && totalSize > 0) {
      const [rawStart, rawEnd] = rangeHeader.slice('bytes='.length).split(',')[0].trim().split('-')
      let start
      let end

      if (rawStart === '') {
        const suffixLen = Number(rawEnd)
        if (!Number.isInteger(suffixLen) || suffixLen <= 0) {
          res.setHeader('Content-Range', `bytes */${totalSize}`)
          return res.status(416).end()
        }
        start = Math.max(0, totalSize - suffixLen)
        end = totalSize - 1
      } else {
        start = Number(rawStart)
        end = rawEnd === '' || rawEnd === undefined ? totalSize - 1 : Number(rawEnd)
      }

      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 0 ||
        end < start ||
        start >= totalSize
      ) {
        res.setHeader('Content-Range', `bytes */${totalSize}`)
        return res.status(416).end()
      }

      const clampedEnd = Math.min(end, totalSize - 1)
      const chunk = buffer.subarray(start, clampedEnd + 1)

      res.status(206)
      res.setHeader('Content-Range', `bytes ${start}-${clampedEnd}/${totalSize}`)
      res.setHeader('Content-Length', chunk.length)
      return res.end(chunk)
    }

    res.setHeader('Content-Length', file.file_size || totalSize)
    return res.end(buffer)
  } catch (error) {
    return next(error)
  }
})

// ----------------------------------------------------------------------
// POST /api/media (Native binary image & video upload into MySQL / TiDB)
// ----------------------------------------------------------------------
router.post('/', requireAuth, async (req, res, next) => {
  try {
    let uploaderId = null
    if (req.authUser?.firebaseUid) {
      uploaderId = await findUserId(req.authUser.firebaseUid)
    }

    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({ error: 'No media data uploaded.' })
    }

    let rawName = req.headers['x-file-name'] || 'prototype_media'
    try {
      rawName = decodeURIComponent(rawName)
    } catch {
      // keep raw if URI decoding fails
    }
    const sanitizedName = String(rawName).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 200)

    const mimeType = inferMediaMime(req.headers['content-type'], sanitizedName)
    const isImage = ALLOWED_IMAGE_TYPES.has(mimeType)
    const isVideo = ALLOWED_VIDEO_TYPES.has(mimeType)

    if (!mimeType || (!isImage && !isVideo)) {
      return res.status(400).json({
        error: `Unsupported media format (${mimeType || 'unknown'}). Allowed images: PNG, JPG, WebP, SVG, GIF. Allowed videos: MP4, WebM, MOV.`,
      })
    }

    const maxAllowedSize = isVideo ? MAX_VIDEO_SIZE : MAX_IMAGE_SIZE
    if (req.body.length > maxAllowedSize) {
      return res.status(400).json({
        error: isVideo
          ? 'Video exceeds maximum allowed size of 50MB.'
          : 'Image exceeds maximum allowed size of 10MB.',
      })
    }

    if (mimeType === 'image/svg+xml') {
      const svgText = req.body.toString('utf8')
      if (/<script\b|<foreignObject\b|javascript:|vbscript:|\bon[a-z]+\s*=/i.test(svgText)) {
        return res.status(400).json({
          error: 'SVG file contains potentially unsafe scripts or event handlers and was rejected.',
        })
      }
    }

    const mediaId = `med_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`

    try {
      await database.execute(
        `INSERT INTO media_files (id, file_name, mime_type, file_size, file_data, uploader_id)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [mediaId, sanitizedName, mimeType, req.body.length, req.body, uploaderId],
      )
    } catch (dbErr) {
      if (dbErr.code === 'ER_NO_SUCH_TABLE') {
        await ensureMediaTable()
        await database.execute(
          `INSERT INTO media_files (id, file_name, mime_type, file_size, file_data, uploader_id)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [mediaId, sanitizedName, mimeType, req.body.length, req.body, uploaderId],
        )
      } else if (dbErr.code === 'ER_DATA_TOO_LONG') {
        return res.status(413).json({
          error: 'Media file exceeds database storage capacity. Please upload a smaller file or apply migration 012.',
        })
      } else {
        throw dbErr
      }
    }

    const host = String(req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim()
    const proto = String(req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim()
    const publicUrl = `${proto}://${host}/api/media/${mediaId}`

    return res.status(201).json({
      success: true,
      mediaId,
      url: publicUrl,
      name: sanitizedName,
      size: req.body.length,
      type: mimeType,
    })
  } catch (error) {
    return next(error)
  }
})

export default router
