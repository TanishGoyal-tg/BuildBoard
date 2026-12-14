import test from 'node:test'
import assert from 'node:assert/strict'
import { getRecommendedProducts } from '../utils/recommendations.js'
import { getFeedbackReminderInfo } from '../utils/feedbackReminder.js'

test('Recommendations: returns empty array when profile has no matching preferences', () => {
  const products = [
    { id: '1', categories: ['AI & Machine Learning'], targetRoles: ['Frontend Engineer'] },
  ]
  const emptyProfile = { interests: [], roles: [], industries: [], technologies: [] }
  assert.deepEqual(getRecommendedProducts(products, emptyProfile), [])
  assert.deepEqual(getRecommendedProducts(products, null), [])
})

test('Recommendations: calculates deterministic match scores and reasons', () => {
  const products = [
    {
      id: 'prod-ai',
      name: 'AI Code Assist',
      categories: ['Developer Tools', 'AI & Machine Learning'],
      targetRoles: ['Frontend Engineer'],
      targetIndustries: ['SaaS / B2B'],
      targetTechnologies: ['React', 'TypeScript'],
    },
    {
      id: 'prod-fintech',
      name: 'Crypto Vault',
      categories: ['Fintech'],
      targetRoles: ['Security Engineer'],
      targetIndustries: ['Finance'],
      targetTechnologies: ['Rust'],
    },
  ]

  const userProfile = {
    interests: ['AI & Machine Learning'],
    roles: ['Frontend Engineer'],
    industries: ['SaaS / B2B'],
    technologies: ['React'],
  }

  const results = getRecommendedProducts(products, userProfile)
  assert.equal(results.length, 1)
  assert.equal(results[0].product.id, 'prod-ai')
  assert.equal(results[0].score >= 4, true)
  assert.equal(results[0].reasons.length >= 3, true)
})

test('Feedback Reminders: handles valid and missing enrollment dates without false claims', () => {
  const mockProduct = {
    name: 'DevTool',
    feedbackRequest: 'core editor latency',
    whatToTry: ['Run a benchmark'],
  }

  // Missing enrollment date
  const missing = getFeedbackReminderInfo(null, mockProduct)
  assert.equal(missing.hasElapsed, false)
  assert.match(missing.body, /core editor latency/)

  // Recent enrollment (< 24 hours)
  const recentDate = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
  const recent = getFeedbackReminderInfo(recentDate, mockProduct)
  assert.equal(recent.hasElapsed, true)
  assert.equal(recent.badge, 'Enrolled recently')

  // Multi-day enrollment (> 48 hours)
  const pastDate = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
  const past = getFeedbackReminderInfo(pastDate, mockProduct)
  assert.equal(past.hasElapsed, true)
  assert.match(past.badge, /3 days ago/)
})

test('Recommendations: ranks by match score descending and normalizes casing/experience', () => {
  const products = [
    {
      id: 'low-match',
      categories: ['Developer Tools'],
      targetExperience: 'Senior',
    },
    {
      id: 'high-match',
      categories: ['Developer Tools'],
      targetRoles: ['Backend Engineer'],
      targetExperienceLevels: ['Mid-Level', 'Senior'],
    },
  ]

  const profile = {
    interests: ['  developer tools '],
    roles: ['BACKEND ENGINEER'],
    experienceLevel: 'senior',
  }

  const results = getRecommendedProducts(products, profile)
  assert.equal(results.length, 2)
  assert.equal(results[0].product.id, 'high-match')
  assert.equal(results[0].score, 3)
  assert.equal(results[1].product.id, 'low-match')
  assert.equal(results[1].score, 2)
})

test('Feedback Reminders: handles null product, invalid dates, fallback prompt, and early tier', () => {
  assert.equal(getFeedbackReminderInfo(new Date().toISOString(), null), null)

  const fallbackProduct = {
    name: 'BuildTool',
    feedbackRequest: '',
    whatToTry: ['Test the onboarding checklist'],
  }

  const invalidDate = getFeedbackReminderInfo('not-a-date', fallbackProduct)
  assert.equal(invalidDate.hasElapsed, false)
  assert.match(invalidDate.body, /Test the onboarding checklist/)

  const thirtySixHoursAgo = new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString()
  const early = getFeedbackReminderInfo(thirtySixHoursAgo, fallbackProduct)
  assert.equal(early.hasElapsed, true)
  assert.equal(early.tier, 'early')
  assert.equal(early.badge, 'Enrolled 1 day ago')
})

