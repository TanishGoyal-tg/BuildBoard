import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'

process.env.DB_HOST = process.env.DB_HOST || '127.0.0.1'
process.env.DB_USER = process.env.DB_USER || 'test_unit_user'
process.env.DB_PASSWORD = process.env.DB_PASSWORD || 'test_unit_pass'
process.env.DB_NAME = process.env.DB_NAME || 'test_unit_db'
process.env.DB_PORT = process.env.DB_PORT || '3306'
process.env.FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'test-buildboard'

const { database } = await import('../../config/database.js')
const { resolveAccountAvailability } = await import('../../routes/auth.js')
const { app } = await import('../../server.js')

test('Account Status Helper: detects existing and missing accounts via Firebase Admin SDK', async () => {
  const mockFirebaseExisting = {
    async getUserByEmail(email) {
      return { uid: 'uid-1', email }
    },
  }
  const existingRes = await resolveAccountAvailability('Maker@Example.com', {
    firebaseAuthClient: mockFirebaseExisting,
    db: { execute: async () => assert.fail('Should not query DB when Firebase succeeds') },
  })
  assert.deepEqual(existingRes, { exists: true, source: 'firebase' })

  const mockFirebaseMissing = {
    async getUserByEmail() {
      const err = new Error('There is no user record corresponding to the provided identifier.')
      err.code = 'auth/user-not-found'
      throw err
    },
  }
  const missingRes = await resolveAccountAvailability('missing@example.com', {
    firebaseAuthClient: mockFirebaseMissing,
    db: { execute: async () => assert.fail('Should not query DB when Firebase confirms user-not-found') },
  })
  assert.deepEqual(missingRes, { exists: false, source: 'firebase' })
})

test('Account Status Helper: falls back to MySQL users table when Firebase Admin credentials are unavailable', async () => {
  const mockFirebaseNoCreds = {
    async getUserByEmail() {
      const err = new Error('Could not load default credentials')
      err.code = 'app/invalid-credential'
      throw err
    },
  }

  const dbFound = {
    async execute(sql, params) {
      assert.match(sql, /FROM users/)
      assert.deepEqual(params, ['existing@example.com'])
      return [[{ id: 12 }]]
    },
  }
  const resFound = await resolveAccountAvailability('existing@example.com', {
    firebaseAuthClient: mockFirebaseNoCreds,
    db: dbFound,
  })
  assert.deepEqual(resFound, { exists: true, source: 'database' })

  const dbMissing = {
    async execute() {
      return [[]]
    },
  }
  const resMissing = await resolveAccountAvailability('newuser@example.com', {
    firebaseAuthClient: mockFirebaseNoCreds,
    db: dbMissing,
  })
  assert.deepEqual(resMissing, { exists: false, source: 'database' })
})

test('Account Status Endpoint: POST /api/auth/account-status validates input and returns account availability', async () => {
  const originalExecute = database.execute
  database.execute = async (_sql, params) => {
    if (params[0] === 'registered@example.com') {
      return [[{ id: 99 }]]
    }
    return [[]]
  }

  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  try {
    const badEmailRes = await fetch(`${baseUrl}/api/auth/account-status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email' }),
    })
    assert.equal(badEmailRes.status, 400)

    const extraFieldRes = await fetch(`${baseUrl}/api/auth/account-status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'user@example.com', password: 'secret' }),
    })
    assert.equal(extraFieldRes.status, 400)

    const missingRes = await fetch(`${baseUrl}/api/auth/account-status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'uncreated@example.com' }),
    })
    assert.equal(missingRes.status, 200)
    assert.equal(missingRes.headers.get('cache-control'), 'no-store')
    const missingJson = await missingRes.json()
    assert.equal(missingJson.exists, false)
    assert.equal('source' in missingJson, false)
  } finally {
    database.execute = originalExecute
    await new Promise((resolve) => server.close(resolve))
  }
})
