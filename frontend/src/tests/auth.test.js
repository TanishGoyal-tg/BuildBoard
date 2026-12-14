import test from 'node:test'
import assert from 'node:assert/strict'
import { getAuthErrorMessage, resolveSignInError } from '../utils/authErrors.js'

test('Auth Errors: maps auth/user-not-found to account not available message', () => {
  const msg = getAuthErrorMessage({ code: 'auth/user-not-found' })
  assert.match(msg, /account not available/i)
})

test('Auth Errors: resolves Firebase auth/invalid-credential using account availability lookup', async () => {
  const firebaseGenericError = Object.assign(new Error('Firebase: Error (auth/invalid-credential).'), {
    code: 'auth/invalid-credential',
  })

  // Account has not been created -> shows account not available
  const resolvedMissing = await resolveSignInError(
    firebaseGenericError,
    'newuser@example.com',
    async () => ({ exists: false }),
  )
  assert.equal(resolvedMissing.code, 'auth/user-not-found')
  assert.match(getAuthErrorMessage(resolvedMissing), /account not available/i)

  // Account exists -> shows incorrect password
  const resolvedWrongPass = await resolveSignInError(
    firebaseGenericError,
    'existing@example.com',
    async () => ({ exists: true }),
  )
  assert.equal(resolvedWrongPass.code, 'auth/wrong-password')
  assert.match(getAuthErrorMessage(resolvedWrongPass), /incorrect password/i)

  // Lookup unavailable -> keeps safe generic fallback
  const resolvedFallback = await resolveSignInError(
    firebaseGenericError,
    'user@example.com',
    async () => ({ exists: null }),
  )
  assert.equal(resolvedFallback.code, 'auth/invalid-credential')
  assert.equal(getAuthErrorMessage(resolvedFallback), 'Email or password is incorrect.')
})
