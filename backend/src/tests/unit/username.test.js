import test from 'node:test'
import assert from 'node:assert/strict'
import {
  slugifyDisplayName,
  isValidUsername,
  isUsernameTaken,
  generateUniqueUsername,
} from '../../utils/username.js'

test('Username: slugifyDisplayName normalizes display names and handles fallbacks', () => {
  assert.equal(slugifyDisplayName('Kabir Rathod'), 'kabirrathod')
  assert.equal(slugifyDisplayName('  Builder_01!@#  '), 'builder01')
  assert.equal(slugifyDisplayName('VeryLongDisplayNameExceedingLimit'), 'verylongdisplay')
  assert.equal(slugifyDisplayName('!!!'), 'builder')
  assert.equal(slugifyDisplayName(''), 'builder')
  assert.equal(slugifyDisplayName(null), 'builder')
})

test('Username: isValidUsername checks length, characters, and whitespace', () => {
  assert.equal(isValidUsername('dev_user-1'), true)
  assert.equal(isValidUsername('  abc  '), true)
  assert.equal(isValidUsername('ab'), false)
  assert.equal(isValidUsername('a'.repeat(31)), false)
  assert.equal(isValidUsername('UpperCase'), false)
  assert.equal(isValidUsername(null), false)
})

test('Username: isUsernameTaken normalizes query and passes optional excludeUserId', async () => {
  const calls = []
  const mockDb = {
    async execute(query, params) {
      calls.push({ query, params })
      return [[{ user_id: 42 }]]
    },
  }

  assert.equal(await isUsernameTaken(mockDb, ''), false)
  assert.equal(calls.length, 0)

  const taken = await isUsernameTaken(mockDb, '  Kabir_Dev ')
  assert.equal(taken, true)
  assert.deepEqual(calls[0].params, ['kabir_dev'])
  assert.doesNotMatch(calls[0].query, /AND user_id != \?/)

  await isUsernameTaken(mockDb, 'Kabir_Dev', '7')
  assert.deepEqual(calls[1].params, ['kabir_dev', 7])
  assert.match(calls[1].query, /AND user_id != \?/)
})

test('Username: generateUniqueUsername retries on collisions and falls back after 100 attempts', async () => {
  let attempt = 0
  const retryingDb = {
    async execute() {
      attempt += 1
      return attempt <= 2 ? [[{ user_id: 1 }]] : [[]]
    },
  }

  const unique = await generateUniqueUsername(retryingDb, 'Jane Doe')
  assert.equal(attempt, 3)
  assert.match(unique, /^janedoe\d{4}$/)

  let exhaustedAttempts = 0
  const alwaysTakenDb = {
    async execute() {
      exhaustedAttempts += 1
      return [[{ user_id: 99 }]]
    },
  }

  const fallback = await generateUniqueUsername(alwaysTakenDb, 'Jane Doe')
  assert.equal(exhaustedAttempts, 100)
  assert.match(fallback, /^janedoe\d{6}$/)
})
