import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'

const url = process.env.GAME_URL || 'http://127.0.0.1:5173/'
const channel = process.env.CHANNEL || (existsSync(chromium.executablePath()) ? undefined : 'msedge')
const browser = await chromium.launch({ channel })
const errors = []
const state = (page, value) => page.locator(`body[data-state="${value}"]`).waitFor({ timeout: 90000 })
const race = process.env.RACE === '1' || process.env.RACE === 'finish'
const finish = process.env.RACE === 'finish'
const local = hostname => ['localhost', '127.0.0.1', '[::1]'].includes(hostname)

async function open(link, phone = false) {
  const page = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    hasTouch: phone, isMobile: phone, serviceWorkers: 'block',
  })
  page.on('pageerror', error => errors.push(error.message))
  // Never send a score or generate a power. Only Colyseus may need a POST.
  await page.route('**/*', route => {
    const request = route.request()
    const { hostname, pathname } = new URL(request.url())
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method())) return route.continue()
    if (race && request.method() === 'POST' && pathname.startsWith('/matchmake/') &&
      (!finish || local(hostname))) return route.continue()
    errors.push('Blocked unexpected ' + request.method() + ' to ' + pathname)
    return route.abort()
  })
  await page.goto(link)
  await page.locator('#go:enabled').waitFor({ timeout: 60000 })
  return page
}

async function checkBoard(page, opener) {
  const response = page.waitForResponse(r => {
    const api = new URL(r.url())
    return api.pathname === '/api/scores' && api.searchParams.get('page') === '1' && r.request().method() === 'GET'
  }, { timeout: 90000 })
  await page.click(opener)
  await page.locator('#board[open]').waitFor()
  const result = await response
  assert.ok(result.ok(), 'Leaderboard GET returned ' + result.status())
  const { rows, total } = await result.json()
  await page.locator('#refreshBoard').waitFor()
  assert.match(await page.innerText('#boardNote'), /Global.*All time/i)
  assert.equal(await page.locator('#rows tr').count(), rows.length)
  if (total) {
    assert.equal(rows[0].rank, 1)
    const cells = page.locator('#rows tr').first().locator('td')
    assert.equal(await cells.nth(1).textContent(), rows[0].name)
    assert.equal(await cells.last().textContent(), String(rows[0].stars))
  } else {
    assert.match(await page.innerText('#emptyBoard'), /no scores/i)
  }
  await page.click('#closeBoard')
  await page.locator('#board').waitFor({ state: 'hidden' })
  return new URL(result.url()).hostname
}

// Observe the rendered drops and send pointer inputs. Never change game state.
async function pilot(page, { kind = 'star', touch = false, stopAt = Infinity, skips = [] } = {}) {
  const { width, height } = page.viewportSize()
  const y = height * .84
  let x = width / 2
  const steer = async () => {
    await page.mouse.move(x, y)
    await page.mouse.down()
  }
  if (!touch) await steer()
  try {
    const deadline = Date.now() + 90000
    while (Date.now() < deadline) {
      const { phase, objects, count } = await page.evaluate(() => ({
        phase: document.body.dataset.state,
        objects: JSON.parse(document.querySelector('#field').dataset.objects || '[]'),
        count: Number(document.querySelector('#count').textContent),
      }))
      if (phase === 'forge') {
        if (!touch) await page.mouse.up()
        await page.locator('#forge[open]').waitFor()
        assert.equal(await page.innerText('#earnedCount'), String(count))
        skips.push(count)
        await page.click('#skip')
        await state(page, 'playing')
        if (!touch) await steer()
        continue
      }
      if (phase === 'over' || count >= stopAt) return count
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
  const server = await checkBoard(page, '#rankings')
  await state(page, 'menu')
  await page.click('#go')
  await state(page, 'playing')
  assert.ok(await page.locator('#target').isHidden())
  await page.locator('#clock').filter({ hasText: /^1\.0×$/ }).waitFor({ timeout: 5000 })
  await page.click('#hold')
  await state(page, 'paused')
  await page.click('#again')
  await state(page, 'playing')
  const skips = []
  assert.equal(await pilot(page, { stopAt: 11, skips }), 11, 'Endless play must continue past ten stars')
  assert.deepEqual(skips, [5])
  await state(page, 'playing')
  assert.ok(parseFloat(await page.innerText('#clock')) > 1, 'Flight should have accelerated')
  const stars = await pilot(page, { kind: 'rock' })
  await state(page, 'over')
  assert.equal(await page.locator('#lives .empty').count(), 3)
  await page.locator('#result').waitFor()
  assert.equal(await page.innerText('#finalScore'), String(stars))
  await page.fill('#pilotName', 'Test Pilot')
  assert.ok(await page.isEnabled('#submitScore'))
  await checkBoard(page, '#showBoard')
  assert.equal(await page.inputValue('#pilotName'), 'Test Pilot')
  console.log('Passed audio, credits, pause, resume, upgrade skip, acceleration, loss and leaderboard reads')

  await page.click('#again')
  await state(page, 'playing')
  assert.ok(await page.locator('#result').isHidden())
  assert.equal(await page.innerText('#count'), '0')
  await page.locator('#clock').filter({ hasText: /^1\.0×$/ }).waitFor({ timeout: 5000 })
  assert.equal(await page.locator('#lives .empty').count(), 0)
  await page.click('#hold')
  await page.click('#home')
  await state(page, 'menu')
  console.log('Passed replay with fresh lives, speed and score')

  const phone = await open(url, true)
  await phone.tap('#go')
  await state(phone, 'playing')
  assert.equal(await pilot(phone, { touch: true, stopAt: 3 }), 3)
  await phone.tap('#hold')
  await state(phone, 'paused')
  await phone.tap('#home')
  await state(phone, 'menu')
  await phone.close()

  // Real version-1 binary challenge, seed 123 and ten catches ending at 16.5 s.
  const link = new URL(url)
  link.hash = 'AXsAAAAsAZYAlgCWAJYAlgCWAJYAlgCWALV1'
  const challenge = await open(link.href)
  await challenge.click('#go')
  await state(challenge, 'playing')
  await challenge.locator('#rival').waitFor()
  await challenge.locator('#target').waitFor()
  assert.match(await challenge.innerText('#target'), /\/\s*10/)
  const legacySkips = []
  assert.equal(await pilot(challenge, { skips: legacySkips }), 10)
  assert.deepEqual(legacySkips, [])
  assert.ok(await challenge.locator('#result').isHidden())
  await challenge.close()
  console.log('Passed touch controls and legacy ten-star challenge')

  if (race) {
    if (finish) assert.ok(local(server), 'RACE=finish requires a local race server')
    const rival = await open(url)
    await page.click('#race')
    await rival.click('#race')
    await Promise.all([state(page, 'playing'), state(rival, 'playing')])
    await Promise.all([pilot(page), pilot(rival, { kind: finish ? 'star' : 'rock' })])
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
