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
const { setTokenVerifierForTesting, resetTokenVerifierForTesting } = await import('../../middleware/requireAuth.js')
const { app } = await import('../../server.js')

test('Media API: uploads video/mp4 and video/webm and streams full and partial Range responses', async () => {
  const originalExecute = database.execute
  const originalEnableTestAuth = process.env.ENABLE_TEST_AUTH
  const storedMedia = new Map()

  process.env.ENABLE_TEST_AUTH = 'true'
  setTokenVerifierForTesting(async (token) => {
    if (token === 'valid-video-token') {
      return { uid: 'uid-video-1', email: 'maker@example.com', email_verified: true, name: 'Video Maker' }
    }
    return null
  })

  database.execute = async (sql, params = []) => {
    if (sql.includes('SELECT id FROM users WHERE firebase_uid')) {
      return [[{ id: 42 }]]
    }
    if (sql.includes('INSERT INTO media_files')) {
      const [id, fileName, mimeType, fileSize, fileData, uploaderId] = params
      storedMedia.set(id, { id, file_name: fileName, mime_type: mimeType, file_size: fileSize, file_data: fileData, uploader_id: uploaderId })
      return [{ affectedRows: 1 }]
    }
    if (sql.includes('SELECT file_name, mime_type, file_size, file_data FROM media_files WHERE id = ?')) {
      const item = storedMedia.get(params[0])
      return [item ? [item] : []]
    }
    return [[]]
  }

  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  try {
    const sampleVideoBytes = Buffer.from('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ')
    const uploadRes = await fetch(`${baseUrl}/api/media`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-video-token',
        'Content-Type': 'video/mp4',
        'X-File-Name': 'walkthrough.mp4',
      },
      body: sampleVideoBytes,
    })

    assert.equal(uploadRes.status, 201)
    const uploadJson = await uploadRes.json()
    assert.equal(uploadJson.success, true)
    assert.equal(uploadJson.type, 'video/mp4')
    assert.equal(uploadJson.size, sampleVideoBytes.length)
    assert.ok(uploadJson.mediaId)
    assert.match(uploadJson.url, new RegExp(`/api/media/${uploadJson.mediaId}$`))

    // Extension inference fallback when browser sends application/octet-stream for .webm
    const webmRes = await fetch(`${baseUrl}/api/media`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-video-token',
        'Content-Type': 'application/octet-stream',
        'X-File-Name': 'demo.webm',
      },
      body: sampleVideoBytes,
    })
    assert.equal(webmRes.status, 201)
    const webmJson = await webmRes.json()
    assert.equal(webmJson.type, 'video/webm')

    // Full GET without Range header (available to any unauthenticated viewer)
    const fullRes = await fetch(`${baseUrl}/api/media/${uploadJson.mediaId}`)
    assert.equal(fullRes.status, 200)
    assert.equal(fullRes.headers.get('content-type'), 'video/mp4')
    assert.equal(fullRes.headers.get('accept-ranges'), 'bytes')
    const fullBytes = Buffer.from(await fullRes.arrayBuffer())
    assert.deepEqual(fullBytes, sampleVideoBytes)

    // Partial Range request (used by browser <video> players for streaming & seeking)
    const rangeRes = await fetch(`${baseUrl}/api/media/${uploadJson.mediaId}`, {
      headers: { Range: 'bytes=10-19' },
    })
    assert.equal(rangeRes.status, 206)
    assert.equal(rangeRes.headers.get('content-range'), `bytes 10-19/${sampleVideoBytes.length}`)
    assert.equal(rangeRes.headers.get('content-length'), '10')
    const partialBytes = Buffer.from(await rangeRes.arrayBuffer())
    assert.equal(partialBytes.toString('utf8'), 'ABCDEFGHIJ')

    // Invalid Range request returns 416
    const badRangeRes = await fetch(`${baseUrl}/api/media/${uploadJson.mediaId}`, {
      headers: { Range: 'bytes=999-1000' },
    })
    assert.equal(badRangeRes.status, 416)

    // Unsupported format is still rejected with 400
    const badTypeRes = await fetch(`${baseUrl}/api/media`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-video-token',
        'Content-Type': 'application/pdf',
        'X-File-Name': 'notes.pdf',
      },
      body: Buffer.from('%PDF-1.4'),
    })
    assert.equal(badTypeRes.status, 400)

    // Executable SVG XSS payload is rejected with 400
    const xssSvgRes = await fetch(`${baseUrl}/api/media`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-video-token',
        'Content-Type': 'image/svg+xml',
        'X-File-Name': 'evil.svg',
      },
      body: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
    })
    assert.equal(xssSvgRes.status, 400)

    // Safe SVG uploads succeed and are served with strict CSP sandbox + nosniff
    const safeSvgRes = await fetch(`${baseUrl}/api/media`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-video-token',
        'Content-Type': 'image/svg+xml',
        'X-File-Name': 'logo.svg',
      },
      body: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>'),
    })
    assert.equal(safeSvgRes.status, 201)
    const safeSvgJson = await safeSvgRes.json()
    const svgGetRes = await fetch(`${baseUrl}/api/media/${safeSvgJson.mediaId}`)
    assert.equal(svgGetRes.status, 200)
    assert.equal(svgGetRes.headers.get('x-content-type-options'), 'nosniff')
    assert.match(svgGetRes.headers.get('content-security-policy') || '', /sandbox/i)
  } finally {
    database.execute = originalExecute
    resetTokenVerifierForTesting()
    process.env.ENABLE_TEST_AUTH = originalEnableTestAuth
    await new Promise((resolve) => server.close(resolve))
  }
})
