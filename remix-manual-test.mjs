import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.GAME_URL || 'http://127.0.0.1:5173/'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const errors = []
  let blocked = false, weightGets = 0
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/assets/pilot-ai-*.js', route => {
    blocked = true
    return route.abort()
  })
  await page.route(/\.gguf(?:\?|$)/i, route => {
    if (route.request().method() === 'GET') weightGets++
    return route.abort()
  })
  const records = () => page.evaluate(() => ['scoop.time', 'scoop.stars'].map(k => localStorage.getItem(k)))
  const state = value => page.locator(`body[data-state="${value}"]`).waitFor({ timeout: 60000 })

  await page.goto(url)
  const before = await records()
  await page.tap('#remix')
  await page.tap('#apply')
  await page.locator('#manual').waitFor()
  assert.ok(blocked, 'Expected the AI module to be unavailable')
  assert.match(await page.textContent('#labStatus'), /model/i)
  await page.tap('#manual')
  await state('playing')
  await page.tap('#tune')
  assert.equal(await page.isVisible('#ask'), false)
  await page.fill('#script', ['shield', 'magnet', 'double'].map(e => `on wave every 1 -> ${e} 8`).join('\n'))
  await page.fill('#expression', '0')
  await page.tap('#apply')
  await page.locator('#ruleList .active').nth(2).waitFor()
  console.log('Manual fallback and three simultaneous effects passed')

  // A stationary ship with magnets and twin stars wins without synthetic score changes.
  await state('over')
  assert.match(await page.textContent('#heading'), /remix complete/i)
  assert.equal(await page.textContent('#count'), '30')
  assert.equal(await page.isVisible('#share'), false)
  assert.deepEqual(await records(), before)
  await page.tap('#again')
  await state('playing')
  assert.equal(await page.textContent('#target'), '/ 30')
  assert.equal(await page.textContent('#count'), '0')
  assert.equal(await page.locator('#lives .empty').count(), 0)
  await page.tap('#hold')
  await page.tap('#home')
  await state('menu')
  assert.equal(await page.textContent('#best'), '0/10')
  assert.equal(await page.isVisible('#mixHud'), false)
  assert.equal(weightGets, 0)
  assert.deepEqual(errors, [])
  console.log('Manual win, isolated records, replay and home passed with zero model downloads')
} finally {
  await browser.close()
}
