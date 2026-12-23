import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.GAME_URL || 'http://127.0.0.1:5173/'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' })
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
const errors = []
let downloads = 0
page.on('pageerror', error => errors.push(error.message))
page.on('request', req => {
  if (req.method() === 'GET' && /SmolLM2.*\.gguf/.test(req.url())) downloads++
})
const read = () => page.evaluate(() => ({
  mode: document.body.dataset.state,
  time: parseFloat(document.querySelector('#clock').textContent),
  score: Number(document.querySelector('#count').textContent),
  mood: document.querySelector('#mood').textContent,
  rules: document.querySelector('#ruleList').innerText,
  objects: JSON.parse(document.querySelector('#field').dataset.objects || '[]'),
}))

async function launch() {
  await page.goto(url)
  await page.click('#remix')
  await page.click('#apply')
  await page.locator('#mixHud:visible, #manual:visible').first().waitFor({ timeout: 180000 })
  assert.equal(await page.isVisible('#manual'), false, await page.innerText('#labStatus'))
  assert.equal(await page.innerText('#target'), '/ 30')
  const start = await read()
  assert.equal(start.mood, 'Warm-up')
  assert.equal(start.rules.split('\n').length, 2)
  return start
}

// Use the displayed objects to drag towards stars and avoid nearby incoming rocks.
async function flyUntilSwap(start) {
  await page.mouse.move(640, 672)
  await page.mouse.down()
  let time = 0, score = 0, x = 640
  try {
    const deadline = Date.now() + 60000
    while (Date.now() < deadline) {
      const s = await read()
      assert.equal(s.mode, 'playing')
      assert.ok(s.time >= time && s.score >= score)
      if (s.mood !== start.mood) {
        assert.ok(s.time >= 10 && s.score > 0)
        assert.notEqual(s.rules, start.rules)
        return s
      }
      time = s.time
      score = s.score
      const rocks = s.objects.filter(o => o.kind === 'rock' && o.y > 525 && o.y < 720)
      const safe = pos => rocks.every(o => Math.abs(pos - o.x) > 119)
      const star = s.objects.filter(o => o.kind === 'star' && o.y < 704 && safe(o.x))
        .sort((a,b) => b.y - a.y)[0]
      const lanes = Array.from({ length: 21 }, (_, i) => 88 + i * 55)
      x = star?.x ?? (safe(x) ? x : lanes.filter(safe).sort((a,b) => Math.abs(a-x) - Math.abs(b-x))[0] ?? x)
      await page.mouse.move(x, 672)
      await page.waitForTimeout(35)
    }
    assert.fail('No automatic remix within 60 seconds')
  } finally {
    await page.mouse.up()
  }
}

try {
  await launch()
  assert.ok(downloads > 0, 'Expected a real SmolLM2 download')
  const cold = downloads
  await page.click('#tune')
  const unchanged = await read()
  await page.fill('#request', 'add a rainbow')
  await page.click('#apply')
  await page.locator('#labStatus').filter({hasText: /haven’t changed/}).waitFor()
  assert.deepEqual(await read(), unchanged)
  await page.fill('#request', 'send rockets')
  await page.keyboard.press('Enter')
  await page.locator('#lab').waitFor({ state: 'hidden' })
  await page.waitForFunction(() => JSON.parse(document.querySelector('#field').dataset.rockets || '[]').some(r => r.y < 560))
  const launched = await read()
  assert.match(launched.rules, /Homing rockets/)
  assert.ok(launched.time - unchanged.time < 1, 'Rocket fire should begin immediately')
  console.log('Unsupported request preserved the round and “send rockets” launched visible rockets')
  await page.click('#hold')
  await page.click('#home')
  const start = await launch()
  assert.equal(downloads, cold, 'Warm start downloaded weights again')
  console.log('Real model download and cached launch passed', start.rules)
  const swapped = await flyUntilSwap(start)
  console.log('Director swap', swapped.time, swapped.score, swapped.mood, swapped.rules)
  await page.click('#tune')
  const request = 'Give me a shield every 2 stars for 4 seconds'
  await page.locator('#request').pressSequentially(request)
  assert.equal(await page.inputValue('#request'), request)
  await page.click('#apply')
  await page.locator('#lab').waitFor({ state: 'hidden' })
  assert.match((await read()).rules, /Shield for 4s every 2 catches/i)
  await page.keyboard.press('r')
  await page.click('#code')
  assert.match(await page.inputValue('#script'), /on catch every 2 -> shield 4/)
  const before = await read()
  await page.fill('#script', 'on wave every 1 -> shield 4\non wave every 1 -> double 2')
  await page.fill('#expression', 'Math.random()')
  await page.click('#apply')
  await page.locator('#labStatus').filter({ hasText: /arithmetic/ }).waitFor()
  assert.deepEqual(await read(), before, 'Rejected edit changed the active round')
  await page.fill('#expression', 'Math.sin(t*3)*1.2')
  await page.click('#apply')
  await page.locator('#ruleList .active').nth(1).waitFor()
  const live = await read()
  assert.ok(live.time > before.time && live.score >= before.score)
  assert.match(live.rules, /Twin stars/)
  assert.equal(live.mode, 'playing')
  console.log('Request, sandbox rejection, live code and continued score passed', live.time, live.score)
  await page.click('#hold')
  await page.click('#home')
  await page.click('#go')
  assert.equal(await page.innerText('#target'), '/ 10')
  assert.equal(await page.isVisible('#mixHud'), false)
  assert.deepEqual(errors, [])
  console.log('Back to classic passed')
} finally {
  await browser.close()
}
