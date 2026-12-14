import { ref, uploadBytes, getDownloadURL } from 'firebase/storage'
import { firebaseStorage, isStorageConfigured } from '../lib/firebase.js'
import { saveMediaFile } from './indexedDB.js'
import { uploadMediaToApi } from '../lib/api.js'

export const MAX_IMAGE_SIZE = 10 * 1024 * 1024 // 10 MB
export const MAX_VIDEO_SIZE = 50 * 1024 * 1024 // 50 MB
export const CLOUD_IMAGE_TIMEOUT_MS = 30000 // 30 seconds max per image upload
export const CLOUD_VIDEO_TIMEOUT_MS = 120000 // 120 seconds max per video upload

/**
 * Race a promise against a timeout to prevent hanging when Cloud Storage or network is stalled.
 */
function withTimeout(promise, ms, message) {
  let timerId
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      reject(new Error(message || `Operation timed out after ${ms}ms`))
    }, ms)
  })

  return Promise.race([
    promise.finally(() => clearTimeout(timerId)),
    timeoutPromise,
  ])
}

export const ALLOWED_IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/svg+xml',
  'image/gif',
]

const IMAGE_EXT_TO_MIME = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  gif: 'image/gif',
}

const VIDEO_EXT_TO_MIME = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
}

function getEffectiveMimeType(file) {
  if (file?.type && file.type.trim()) return file.type.toLowerCase().trim()
  const ext = String(file?.name || '').toLowerCase().split('.').pop()
  return IMAGE_EXT_TO_MIME[ext] || VIDEO_EXT_TO_MIME[ext] || ''
}

export const ALLOWED_VIDEO_TYPES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
]

/**
 * Validate media file format and size limits.
 * @param {File|Blob} file
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateMediaFile(file) {
  if (!file) {
    return { valid: false, error: 'No file provided.' }
  }

  const effectiveType = getEffectiveMimeType(file)
  const isVideo = effectiveType.startsWith('video/')
  const isImage = effectiveType.startsWith('image/')

  if (!isImage && !isVideo) {
    return {
      valid: false,
      error: 'Unsupported file type. Please upload an image (PNG, JPG, WebP, GIF, SVG) or video (MP4, WebM).',
    }
  }

  if (isImage) {
    if (effectiveType && !ALLOWED_IMAGE_TYPES.includes(effectiveType)) {
      return {
        valid: false,
        error: `Unsupported image format (${effectiveType}). Allowed: PNG, JPG, WebP, GIF, SVG.`,
      }
    }
    if (file.size > MAX_IMAGE_SIZE) {
      return {
        valid: false,
        error: `Image exceeds maximum allowed size of 10MB (${(file.size / (1024 * 1024)).toFixed(1)}MB).`,
      }
    }
  }

  if (isVideo) {
    if (effectiveType && !ALLOWED_VIDEO_TYPES.includes(effectiveType)) {
      return {
        valid: false,
        error: `Unsupported video format (${effectiveType}). Allowed: MP4, WebM.`,
      }
    }
    if (file.size > MAX_VIDEO_SIZE) {
      return {
        valid: false,
        error: `Video exceeds maximum allowed size of 50MB (${(file.size / (1024 * 1024)).toFixed(1)}MB).`,
      }
    }
  }

  return { valid: true }
}

/**
 * Upload product media file to Cloud Storage (Firebase Storage) with fallback to IndexedDB.
 *
 * @param {Object} options
 * @param {File|Blob} options.file - File object to upload
 * @param {string} [options.userId] - Current user ID or UID
 * @param {string} [options.folder='images'] - Target subfolder ('covers', 'gallery', 'videos')
 * @returns {Promise<{ url?: string, mediaId?: string, isCloud: boolean, name: string, size: number, type: string }>}
 */
export async function uploadProductMedia({ file, userId = 'anonymous', folder = 'images', requireCloud = false }) {
  const validation = validateMediaFile(file)
  if (!validation.valid) {
    throw new Error(validation.error)
  }

  // 1. Native Database Media Storage (Zero-billing, stores in TiDB via Express API)
  let lastCloudError = null
  try {
    const apiResult = await uploadMediaToApi(file)
    if (apiResult?.url) {
      return {
        url: apiResult.url,
        mediaId: apiResult.mediaId,
        isCloud: true,
        name: apiResult.name || file.name || 'media',
        size: apiResult.size || file.size,
        type: apiResult.type || file.type,
      }
    }
  } catch (apiErr) {
    lastCloudError = apiErr
    console.warn('[BuildBoard] Native API media upload failed:', apiErr.message)
  }

  // 2. Attempt Firebase Cloud Storage upload if configured
  if (isStorageConfigured && firebaseStorage) {
    try {
      const effectiveType = getEffectiveMimeType(file)
      const isVideo = effectiveType.startsWith('video/')
      const timeoutMs = isVideo ? CLOUD_VIDEO_TIMEOUT_MS : CLOUD_IMAGE_TIMEOUT_MS
      const sanitizedName = (file.name || 'media').replace(/[^a-zA-Z0-9._-]/g, '_')
      const storagePath = `products/${userId}/${folder}/${Date.now()}_${sanitizedName}`
      const storageRef = ref(firebaseStorage, storagePath)

      const snapshot = await withTimeout(
        uploadBytes(storageRef, file, {
          contentType: effectiveType || 'application/octet-stream',
        }),
        timeoutMs,
        'Cloud storage upload timed out'
      )

      const downloadUrl = await withTimeout(
        getDownloadURL(snapshot.ref),
        timeoutMs,
        'Cloud storage download URL fetch timed out'
      )

      return {
        url: downloadUrl,
        path: storagePath,
        isCloud: true,
        name: file.name || 'media',
        size: file.size,
        type: file.type,
      }
    } catch (err) {
      lastCloudError = err
      console.warn('[BuildBoard] Cloud storage upload failed or timed out:', err.message)
    }
  }

  // When cloud persistence is required (authenticated submission), fail loudly so
  // the builder never silently submits an image-less listing to other users.
  if (requireCloud) {
    throw new Error(
      lastCloudError?.message ||
        'Could not upload media to BuildBoard Cloud. Please try again or paste a public media URL.'
    )
  }

  // 3. Fallback to local IndexedDB (unauthenticated local demo mode only)
  try {
    const saved = await saveMediaFile(file)
    return {
      mediaId: saved.id,
      isCloud: false,
      name: saved.name,
      size: saved.size,
      type: saved.type,
    }
  } catch (idbErr) {
    console.warn('[BuildBoard] IndexedDB fallback also failed:', idbErr.message)
    return {
      isCloud: false,
      name: file.name || 'media',
      size: file.size || 0,
      type: file.type || '',
    }
  }
}
