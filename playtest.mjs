import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'

const url = process.env.GAME_URL || 'http://127.0.0.1:5173/'
const channel = process.env.CHANNEL || (existsSync(chromium.executablePath()) ? undefined : 'msedge')
const browser = await chromium.launch({ channel })
const errors = []
const state = (page, value) => page.locator(`body[data-state="${value}"]`).waitFor({ timeout: 90000 })

async function open(link, phone = false) {
  const page = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    hasTouch: phone, isMobile: phone, permissions: ['clipboard-read', 'clipboard-write'],
  })
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(link)
  await page.locator('#go:enabled').waitFor({ timeout: 60000 })
  return page
}

// Observe the rendered drops and send pointer inputs. Never change game state.
async function pilot(page, kind = 'star', touch = false) {
  const { width, height } = page.viewportSize()
  const y = height * .84
  let x = width / 2
  if (!touch) {
    await page.mouse.move(x, y)
    await page.mouse.down()
  }
  try {
    const deadline = Date.now() + 90000
    while (Date.now() < deadline) {
      const { phase, objects, count } = await page.evaluate(() => ({
        phase: document.body.dataset.state,
        objects: JSON.parse(document.querySelector('#field').dataset.objects || '[]'),
        count: Number(document.querySelector('#count').textContent),
      }))
      if (phase === 'over' || (touch && count >= 3)) return count
      const target = objects.filter(o => o.kind === kind && o.y <= y + height * .04)
        .sort((a, b) => b.y - a.y)[0]
      // Let the last wave's meteors clear the pilot before crossing their path.
      const blocked = kind === 'star' && target && objects.some(o => o.kind === 'rock' &&
        o.y > target.y + height * .08 && o.y > height * .75 && o.y < height * .89)
      if (target && !blocked && Math.abs(x - target.x) > 1) {
        x = target.x
        if (touch) await page.touchscreen.tap(x, y)
        else await page.mouse.move(x, y)
      }
      await page.waitForTimeout(30)
    }
    throw new Error('Round did not finish within 90 seconds')
  } finally {
    if (!touch) await page.mouse.up()
  }
}

try {
  const page = await open(url)
  const sound = page.locator('#audio use')
  const before = await sound.getAttribute('href')
  await page.click('#audio')
  assert.notEqual(await sound.getAttribute('href'), before)
  await page.click('#audio')
  assert.equal(await sound.getAttribute('href'), before)
  await page.click('#credits')
  await page.locator('#sources').waitFor()
  await page.click('#again')
  await page.click('#go')
  await state(page, 'playing')
  await page.click('#hold')
  await state(page, 'paused')
  await page.click('#again')
  await state(page, 'playing')
  assert.equal(await pilot(page), 10, 'Expected a ten-star win')
  await page.click('#share')
  const copied = await page.waitForFunction(async () => {
    const text = await navigator.clipboard.readText()
    return text.startsWith(location.origin + '/') && /[\w-]{36}/.test(text) && text
  }, undefined, { timeout: 5000 })
  const challenge = await copied.jsonValue()
  await page.click('#home')
  await state(page, 'menu')
  console.log('Passed desktop audio, credits, pause, resume, solo win and copy')

  const phone = await open(challenge, true)
  await phone.tap('#go')
  await state(phone, 'playing')
  await phone.locator('#rival').waitFor()
  assert.ok(await pilot(phone, 'star', true) >= 3, 'Expected three stars with touch controls')
  await phone.tap('#hold')
  await state(phone, 'paused')
  await phone.tap('#home')
  await state(phone, 'menu')
  await phone.close()
  console.log('Passed challenge replay and touch controls')

  await page.click('#go')
  await state(page, 'playing')
  await pilot(page, 'rock')
  assert.equal(await page.locator('#lives .empty').count(), 3)
  assert.match(await page.innerText('#heading'), /game over/i)
  await page.click('#again')
  await state(page, 'playing')
  assert.equal(await page.locator('#lives .empty').count(), 0)
  await page.click('#hold')
  await page.click('#home')
  console.log('Passed meteor loss and fresh round')

  if (process.env.RACE === '1' || process.env.RACE === 'finish') {
    const rival = await open(url)
    await page.click('#race')
    await rival.click('#race')
    await Promise.all([state(page, 'playing'), state(rival, 'playing')])
    const finish = process.env.RACE === 'finish'
    await Promise.all([pilot(page), pilot(rival, finish ? 'star' : 'rock')])
    const headings = await Promise.all([page, rival].map(p => p.innerText('#heading')))
    assert.notEqual(headings[0], headings[1])
    if (!finish) assert.equal(await rival.locator('#lives .empty').count(), 3)
    else assert.ok((await page.innerText('#detail')).includes('Race time'))
    console.log('Passed two-player race', headings)
    console.log(await page.innerText('#detail'))
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
