import { Router } from 'express'
import { database } from '../config/database.js'
import { firebaseAuth } from '../config/firebase.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { generateUniqueUsername } from '../utils/username.js'
import { validateAllowedFields } from '../utils/validation.js'

const router = Router()

const EMAIL_FORMAT_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function resolveAccountAvailability(
  email,
  { firebaseAuthClient = firebaseAuth, db = database, timeoutMs = 2500 } = {},
) {
  const normalizedEmail = String(email || '').trim().toLowerCase()
  if (!normalizedEmail) {
    return { exists: null, source: 'invalid' }
  }

  const shouldSkipDefaultFirebaseInTest =
    process.env.NODE_ENV === 'test' &&
    firebaseAuthClient === firebaseAuth &&
    !process.env.GOOGLE_APPLICATION_CREDENTIALS &&
    !process.env.FIREBASE_SERVICE_ACCOUNT_JSON

  if (!shouldSkipDefaultFirebaseInTest && firebaseAuthClient && typeof firebaseAuthClient.getUserByEmail === 'function') {
    let timerId = null
    try {
      const userRecord = await Promise.race([
        firebaseAuthClient.getUserByEmail(normalizedEmail).finally(() => {
          if (timerId) clearTimeout(timerId)
        }),
        new Promise((_, reject) => {
          timerId = setTimeout(() => reject(new Error('Firebase lookup timed out')), timeoutMs)
        }),
      ])
      if (userRecord) {
        return { exists: true, source: 'firebase' }
      }
    } catch (fbErr) {
      if (fbErr?.code === 'auth/user-not-found') {
        return { exists: false, source: 'firebase' }
      }
      // Fall back to MySQL check if Firebase Admin credentials are unavailable locally
    }
  }

  try {
    const [rows] = await db.execute(
      'SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1',
      [normalizedEmail],
    )
    return { exists: rows.length > 0, source: 'database' }
  } catch {
    return { exists: null, source: 'unavailable' }
  }
}

router.post('/account-status', async (req, res, next) => {
  try {
    const fieldErr = validateAllowedFields(req.body, new Set(['email']), 'account status lookup')
    if (fieldErr) {
      return res.status(400).json({ error: fieldErr })
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    if (!email || email.length > 320 || !EMAIL_FORMAT_REGEX.test(email)) {
      return res.status(400).json({ error: 'Enter a valid email address.' })
    }

    const result = await resolveAccountAvailability(email)
    res.setHeader('Cache-Control', 'no-store')
    return res.json({ exists: result.exists })
  } catch (error) {
    return next(error)
  }
})

router.post('/me', requireAuth, async (req, res, next) => {
  try {
    const { firebaseUid, email, emailVerified, displayName: tokenDisplayName } = req.authUser
    await database.execute(
      `INSERT INTO users (firebase_uid, email, email_verified)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE email = VALUES(email), email_verified = VALUES(email_verified)`,
      [firebaseUid, email, emailVerified],
    )

    const [rows] = await database.execute(
      'SELECT id, firebase_uid, email, email_verified, created_at FROM users WHERE firebase_uid = ? LIMIT 1',
      [firebaseUid],
    )

    const user = rows[0]
    const userId = user.id

    // Check existing profile
    const [profileRows] = await database.execute(
      'SELECT profile_data FROM user_profiles WHERE user_id = ? LIMIT 1',
      [userId],
    )

    const providedDisplayName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : ''
    const effectiveDisplayName =
      providedDisplayName || tokenDisplayName || (email ? email.split('@')[0] : 'Member')

    let profile = profileRows[0]?.profile_data || null

    if (!profile) {
      // First-time sync: generate unique random username matching display name
      const uniqueUsername = await generateUniqueUsername(database, effectiveDisplayName, userId)

      const initialProfile = {
        displayName: effectiveDisplayName,
        username: uniqueUsername,
        handle: uniqueUsername,
        roles: [],
        interests: [],
        industries: [],
        technologies: [],
        testingDevices: [],
        feedbackFocus: [],
        participation: [],
        experienceLevel: '',
        availability: '',
        bio: '',
        location: '',
        website: '',
        github: '',
        twitter: '',
        linkedin: '',
        defaultLandingView: 'explore',
        reminderCadence: 'standard',
        notifyBuilderReplies: true,
        notifyHelpfulNotes: true,
        notifyWeeklyDigest: true,
        soundEffects: true,
        cardDensity: 'comfortable',
      }

      await database.execute(
        `INSERT INTO user_profiles (user_id, profile_data) VALUES (?, ?)`,
        [userId, JSON.stringify(initialProfile)],
      )
      profile = initialProfile
    } else {
      // Profile exists: ensure username is present and unique
      let needsUpdate = false
      let updatedProfile = { ...profile }

      if (!updatedProfile.username || typeof updatedProfile.username !== 'string' || !updatedProfile.username.trim()) {
        const uniqueUsername = await generateUniqueUsername(
          database,
          updatedProfile.displayName || effectiveDisplayName,
          userId,
        )
        updatedProfile.username = uniqueUsername
        updatedProfile.handle = uniqueUsername
        needsUpdate = true
      }

      if (providedDisplayName && (!updatedProfile.displayName || updatedProfile.displayName === email.split('@')[0])) {
        updatedProfile.displayName = providedDisplayName
        needsUpdate = true
      }

      if (needsUpdate) {
        await database.execute(
          'UPDATE user_profiles SET profile_data = ? WHERE user_id = ?',
          [JSON.stringify(updatedProfile), userId],
        )
        profile = updatedProfile
      }
    }

    return res.json({
      user: {
        ...user,
        displayName: profile.displayName || effectiveDisplayName,
        username: profile.username || '',
      },
    })
  } catch (error) {
    return next(error)
  }
})

export default router
