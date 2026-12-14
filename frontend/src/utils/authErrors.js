const AUTH_ERROR_MESSAGES = {
  'auth/email-already-in-use': 'An account already exists for this email. Try signing in instead.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/invalid-credential': 'Email or password is incorrect.',
  'auth/user-not-found': 'Account not available. No account exists for this email — please create an account first.',
  'auth/wrong-password': 'Incorrect password. Please check your password and try again.',
  'auth/weak-password': 'Choose a stronger password with at least 8 characters.',
  'auth/too-many-requests': 'Too many attempts. Wait a little and try again.',
  'auth/network-request-failed': 'Could not reach Firebase. Check your internet connection and try again.',
  'auth/operation-not-allowed': 'Email and password sign-in is not enabled for this Firebase project.',
  'auth/email-not-verified': 'We sent a verification link. Verify your email, then sign in again.',
  'auth/invalid-action-code': 'This password reset link is invalid or has expired. Please request a new one.',
  'auth/expired-action-code': 'This password reset link has expired. Please request a new one.',
  'auth/popup-closed-by-user': 'Sign-in cancelled. The Google popup was closed before completing.',
  'auth/popup-blocked': 'Sign-in popup was blocked by your browser. Please allow popups for BuildBoard.',
  'auth/account-exists-with-different-credential': 'An account already exists with this email address using another sign-in method.',
  'auth/cancelled-popup-request': 'Only one popup request is allowed at a time.',
}

export function getAuthErrorMessage(error) {
  return AUTH_ERROR_MESSAGES[error?.code] || error?.message || 'Authentication failed. Please try again.'
}

/**
 * Disambiguates Firebase's generic `auth/invalid-credential` error (returned when
 * Email Enumeration Protection is enabled) into `auth/user-not-found` vs
 * `auth/wrong-password` using backend account status lookup.
 */
export async function resolveSignInError(error, email, checkAccountAvailability) {
  if (error?.code === 'auth/invalid-credential' && typeof checkAccountAvailability === 'function') {
    try {
      const status = await checkAccountAvailability(email)
      if (status?.exists === false) {
        const notFoundError = new Error(AUTH_ERROR_MESSAGES['auth/user-not-found'])
        notFoundError.code = 'auth/user-not-found'
        return notFoundError
      }
      if (status?.exists === true) {
        const wrongPasswordError = new Error(AUTH_ERROR_MESSAGES['auth/wrong-password'])
        wrongPasswordError.code = 'auth/wrong-password'
        return wrongPasswordError
      }
    } catch {
      // Fall back to original Firebase error if lookup fails
    }
  }
  return error
}
