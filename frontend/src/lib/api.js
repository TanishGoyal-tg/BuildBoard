import { firebaseAuth, isFirebaseConfigured } from './firebase.js'

const env = (typeof import.meta !== 'undefined' && import.meta.env)
  ? import.meta.env
  : (typeof globalThis !== 'undefined' && globalThis.process?.env ? globalThis.process.env : {})

export const API_BASE_URL = (env.VITE_API_URL || 'http://127.0.0.1:3001').replace(/\/$/, '')

async function getAuthHeader() {
  if (!isFirebaseConfigured || !firebaseAuth?.currentUser) {
    return {}
  }
  const token = await firebaseAuth.currentUser.getIdToken()
  return { Authorization: `Bearer ${token}` }
}

export async function request(endpoint, options = {}) {
  const authHeaders = await getAuthHeader()
  const headers = {
    'Content-Type': 'application/json',
    ...authHeaders,
    ...(options.headers || {}),
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    })
  } catch (err) {
    console.error(`[BuildBoard API] Network request failed to ${API_BASE_URL}${endpoint}:`, err)
    throw new Error('Could not reach the BuildBoard API. Make sure the backend server is running.', { cause: err })
  }

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    const error = new Error(data.error || `Request failed with status ${response.status}`)
    error.status = response.status
    error.data = data
    throw error
  }

  return data
}

export async function checkAccountAvailabilityApi(email) {
  const trimmed = (email || '').trim().toLowerCase()
  if (!trimmed) return { exists: null }
  try {
    return await request('/api/auth/account-status', {
      method: 'POST',
      body: JSON.stringify({ email: trimmed }),
    })
  } catch {
    return { exists: null }
  }
}

export async function fetchUserProfile() {
  if (!isFirebaseConfigured || !firebaseAuth?.currentUser) {
    return { profile: null, updatedAt: null, isLocalDemo: true }
  }
  return request('/api/profiles/me', { method: 'GET' })
}

const ALLOWED_PROFILE_KEYS = new Set([
  'displayName',
  'username',
  'participation',
  'experienceLevel',
  'interests',
  'roles',
  'industries',
  'technologies',
  'testingDevices',
  'feedbackFocus',
  'availability',
  'handle',
  'bio',
  'location',
  'website',
  'github',
  'twitter',
  'linkedin',
  'defaultLandingView',
  'reminderCadence',
  'notifyBuilderReplies',
  'notifyHelpfulNotes',
  'notifyWeeklyDigest',
  'soundEffects',
  'cardDensity',
])

export async function saveUserProfile(profile) {
  if (!isFirebaseConfigured || !firebaseAuth?.currentUser) {
    return { profile, updatedAt: new Date().toISOString(), isLocalDemo: true }
  }
  const cleanProfile = {}
  if (profile && typeof profile === 'object') {
    for (const [key, val] of Object.entries(profile)) {
      if (ALLOWED_PROFILE_KEYS.has(key) && val !== undefined) {
        cleanProfile[key] = val
      }
    }
  }
  return request('/api/profiles/me', {
    method: 'PUT',
    body: JSON.stringify({ profile: cleanProfile }),
  })
}

export async function checkUsernameAvailability(username) {
  if (!username) return { available: false, error: 'Username is required.' }
  return request(`/api/profiles/check-username?username=${encodeURIComponent(username)}`, {
    method: 'GET',
  })
}

export async function fetchProducts(options = {}) {
  const params = new URLSearchParams()
  if (options.category && options.category !== 'All') {
    params.set('category', options.category)
  }
  if (options.creator) {
    params.set('creator', options.creator)
  }
  const queryString = params.toString() ? `?${params.toString()}` : ''
  return request(`/api/products${queryString}`, { method: 'GET' })
}

export async function fetchProduct(slugOrId) {
  return request(`/api/products/${encodeURIComponent(slugOrId)}`, { method: 'GET' })
}

export async function createProductListing(productData) {
  return request('/api/products', {
    method: 'POST',
    body: JSON.stringify(productData),
  })
}

export async function updateProductListing(slugOrId, productData) {
  return request(`/api/products/${encodeURIComponent(slugOrId)}`, {
    method: 'PUT',
    body: JSON.stringify(productData),
  })
}

export async function toggleProductPause(slugOrId, enrollmentPaused) {
  return request(`/api/products/${encodeURIComponent(slugOrId)}/pause`, {
    method: 'PATCH',
    body: JSON.stringify(
      typeof enrollmentPaused === 'boolean' ? { enrollmentPaused } : {}
    ),
  })
}

export async function deleteProductListing(slugOrId) {
  return request(`/api/products/${encodeURIComponent(slugOrId)}`, {
    method: 'DELETE',
  })
}

const MEDIA_EXT_TO_MIME = {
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

function resolveUploadContentType(file) {
  if (file?.type && file.type.trim()) {
    return file.type === 'image/jpg' ? 'image/jpeg' : file.type
  }
  const ext = String(file?.name || '').toLowerCase().split('.').pop()
  return MEDIA_EXT_TO_MIME[ext] || 'application/octet-stream'
}

export async function uploadMediaToApi(file) {
  const authHeaders = await getAuthHeader()
  const contentType = resolveUploadContentType(file)
  const isVideo = contentType.startsWith('video/')
  const timeoutMs = isVideo ? 120000 : 45000
  const fileName = encodeURIComponent(file.name || 'media')
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timerId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null

  try {
    const response = await fetch(`${API_BASE_URL}/api/media`, {
      method: 'POST',
      headers: {
        ...authHeaders,
        'Content-Type': contentType,
        'X-File-Name': fileName,
      },
      body: file,
      ...(controller ? { signal: controller.signal } : {}),
    })

    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      throw new Error(data.error || `Media upload failed (${response.status}).`)
    }
    return data
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error(
        isVideo
          ? 'Video upload timed out after 120 seconds. Please retry or use a smaller video.'
          : 'Image upload timed out after 45 seconds. Please retry or use a smaller image.',
        { cause: err },
      )
    }
    throw err
  } finally {
    if (timerId) clearTimeout(timerId)
  }
}

export async function enrollInProductApi(slugOrId) {
  return request(`/api/products/${encodeURIComponent(slugOrId)}/enroll`, {
    method: 'POST',
  })
}

export async function unenrollFromProductApi(slugOrId) {
  return request(`/api/products/${encodeURIComponent(slugOrId)}/enroll`, {
    method: 'DELETE',
  })
}

export async function fetchProductEnrollmentStatus(slugOrId) {
  return request(`/api/products/${encodeURIComponent(slugOrId)}/enrollment`, {
    method: 'GET',
  })
}

export async function fetchMyEnrollments() {
  return request('/api/enrollments/me', {
    method: 'GET',
  })
}

export async function submitProductFeedback(slugOrId, feedbackData) {
  return request(`/api/products/${encodeURIComponent(slugOrId)}/feedback`, {
    method: 'POST',
    body: JSON.stringify(feedbackData),
  })
}

export async function fetchProductFeedback(slugOrId) {
  return request(`/api/products/${encodeURIComponent(slugOrId)}/feedback`, {
    method: 'GET',
  })
}

export async function replyToFeedbackApi(feedbackId, text) {
  return request(`/api/feedback/${encodeURIComponent(feedbackId)}/reply`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  })
}

export async function toggleFeedbackHelpfulApi(feedbackId) {
  return request(`/api/feedback/${encodeURIComponent(feedbackId)}/helpful`, {
    method: 'PATCH',
  })
}

export async function fetchMyFeedback() {
  return request('/api/feedback/me', {
    method: 'GET',
  })
}

// ----------------------------------------------------------------------
// Problems API Methods
// ----------------------------------------------------------------------

export async function fetchProblems(params = {}) {
  const query = new URLSearchParams()
  if (params.category && params.category !== 'All') query.set('category', params.category)
  if (params.stage && params.stage !== 'All') query.set('stage', params.stage)
  if (params.role) query.set('role', params.role)
  if (params.industry) query.set('industry', params.industry)
  if (params.search) query.set('search', params.search)

  const queryString = query.toString()
  const endpoint = queryString ? `/api/problems?${queryString}` : '/api/problems'
  return request(endpoint, { method: 'GET' })
}

export async function fetchProblemDetails(slugOrId) {
  return request(`/api/problems/${encodeURIComponent(slugOrId)}`, {
    method: 'GET',
  })
}

export async function createProblemApi(data) {
  return request('/api/problems', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export async function deleteProblemApi(slugOrId) {
  return request(`/api/problems/${encodeURIComponent(slugOrId)}`, {
    method: 'DELETE',
  })
}

export async function toggleProblemValidationApi(slugOrId) {
  return request(`/api/problems/${encodeURIComponent(slugOrId)}/validate`, {
    method: 'POST',
  })
}

export async function toggleProblemTesterSignupApi(slugOrId) {
  return request(`/api/problems/${encodeURIComponent(slugOrId)}/tester-signup`, {
    method: 'POST',
  })
}

export async function addProblemCommentApi(slugOrId, commentData) {
  return request(`/api/problems/${encodeURIComponent(slugOrId)}/comments`, {
    method: 'POST',
    body: JSON.stringify(commentData),
  })
}

export async function attachProblemSolutionApi(slugOrId, solutionData) {
  return request(`/api/problems/${encodeURIComponent(slugOrId)}/solutions`, {
    method: 'POST',
    body: JSON.stringify(solutionData),
  })
}

// ----------------------------------------------------------------------
// Public Profile & View Counter
// ----------------------------------------------------------------------
export async function fetchPublicProfile(username) {
  if (!username) throw new Error('Username is required.')
  return request(`/api/profiles/u/${encodeURIComponent(username)}`, { method: 'GET' })
}

export async function recordProductViewApi(slugOrId) {
  if (!slugOrId) return { success: false }
  try {
    return await request(`/api/products/${encodeURIComponent(slugOrId)}/view`, {
      method: 'POST',
    })
  } catch {
    // Graceful view counter tracking error swallow
    return { success: false }
  }
}

// ----------------------------------------------------------------------
// Notifications
// ----------------------------------------------------------------------
export async function fetchNotifications() {
  if (!isFirebaseConfigured || !firebaseAuth?.currentUser) {
    return { notifications: [], unreadCount: 0 }
  }
  return request('/api/notifications', { method: 'GET' })
}

export async function markNotificationRead(id) {
  if (!id) return { success: false }
  return request(`/api/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
  })
}

export async function markAllNotificationsRead() {
  return request('/api/notifications/read-all', {
    method: 'POST',
  })
}




