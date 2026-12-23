import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const game = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/')
const live = process.env.LIVE_ASTRA === '1'
const save = process.env.SAVE_LOCAL === '1'
const loopback = url => url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)
if (live) assert.equal(game.origin, 'https://fabroover.github.io', 'LIVE_ASTRA requires the published game')
if (save) assert.ok(loopback(game), 'SAVE_LOCAL requires a local game')
const twist = 'Sweep a glowing comet arc across the sky to deflect meteors.'
const code = '// Comet Arc | Catch the wave.\ndraw("diamond","violet",5,4,.4,t)'
const mock = Promise.withResolvers()
const errors = []
let fusions = 0, saves = 0, pair = ''
const out = 'output/playwright'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' })
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' })
const shot = name => page.screenshot({ path: out + '/' + name + '.png' })
page.on('pageerror', e => errors.push(e.message))

// Exercise the real worker with a delayed fixture. The two opt-ins are mutually
// exclusive, single-use and restricted to their respective destinations.
await page.route('**/*', async route => {
  const request = route.request()
  const url = new URL(request.url())
  const method = request.method()
  const send = json => route.fulfill({ json, headers: { 'Access-Control-Allow-Origin': '*' } })
  try {
    assert.doesNotMatch(url.href, /\.gguf|wllama|huggingface|api\.openai/i)
    if (method === 'GET' && url.pathname === '/api/astra' && !live) return send({ enabled: true })
    if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return route.continue()
    assert.equal(method, 'POST')
    assert.equal(new URL(page.url()).origin, game.origin)
    if (url.pathname === '/api/astra') {
      assert.equal(++fusions, 1)
      const prompt = request.postData() || ''
      assert.ok(pair && prompt.startsWith('Fuse ' + pair))
      assert.ok(prompt.includes(twist))
      if (!live) {
        await mock.promise
        return send({ code, effort: 'medium' })
      }
      assert.equal(url.href, 'https://star-scoop-race.onrender.com/api/astra')
    } else {
      assert.ok(save && loopback(url) && url.port === '2598' && url.pathname === '/api/scores',
        'Blocked unexpected POST to ' + url.origin + url.pathname)
      assert.equal(++saves, 1)
    }
    const response = await route.fetch({ maxRedirects: 0, timeout: 175000 })
    if (!response.ok()) throw Error(url.pathname + ' returned ' + response.status() + ' ' + (await response.json()).error)
    if (live) {
      const data = await response.json()
      assert.ok(data.code && ['medium', 'high'].includes(data.effort))
      console.log('Astra response validated at', data.effort, 'effort')
    }
    await route.fulfill({ response })
  } catch (error) {
    errors.push(error.message)
    await route.abort()
  }
})

// Follow rendered stars with the pointer while waiting for the bonus. Never
// invoke another fusion, even if a slow response spans several milestones.
async function fly(until, kind = 'star') {
  const { width, height } = page.viewportSize()
  const y = height * .84
  let x = width / 2
  const drag = async () => {
    await page.mouse.move(x, y)
    await page.mouse.down()
  }
  const deadline = Date.now() + 120000
  await drag()
  try {
    while (Date.now() < deadline) {
      assert.deepEqual(errors, [])
      const view = await page.evaluate(() => {
        const field = document.querySelector('#field').dataset
        const effect = document.querySelector('#effect')
        return {
          state: document.body.dataset.state,
          count: Number(document.querySelector('#count').textContent),
          charge: document.querySelector('#chargeLabel').textContent,
          effect: effect.hidden ? '' : effect.textContent,
          phase: effect.dataset.phase,
          art: JSON.parse(field.art || '[]'),
          objects: JSON.parse(field.objects || '[]'),
        }
      })
      if (until(view)) return view
      assert.notEqual(view.state, 'over', 'Run ended too early: ' + view.effect)
      assert.ok(!['offline', 'shield'].includes(view.phase), view.effect)
      if (view.state === 'forge') {
        await page.mouse.up()
        await page.click('#skip')
        await page.locator('body[data-state=playing]').waitFor()
        await drag()
        continue
      }
      const target = view.objects.filter(o => o.kind === kind && o.y <= height * .88)
        .sort((a, b) => b.y - a.y)[0]
      const blocked = kind === 'star' && target && view.objects.some(o => o.kind === 'rock' &&
        o.y > target.y + height * .08 && o.y > height * .75 && o.y < height * .89)
      if (target && !blocked && Math.abs(x - target.x) > 1) {
        x = target.x
        await page.mouse.move(x, y)
      }
      await page.waitForTimeout(30)
    }
    throw Error('Flight timed out: ' + await page.innerText('#effect'))
  } finally {
    await page.mouse.up()
  }
}

async function saveLocal(stars) {
  const name = 'Pilot ' + Date.now().toString(36)
  await page.fill('#pilotName', 'Invalid<>')
  await page.click('#submitScore')
  await page.locator('#saveStatus').filter({ hasText: /letters/i }).waitFor()
  assert.equal(saves, 0)
  await page.fill('#pilotName', name)
  await page.click('#submitScore')
  const mine = page.locator('#board[open] #rows tr.mine')
  await mine.waitFor()
  assert.equal(saves, 1)
  assert.equal(await mine.locator('td').nth(1).textContent(), name)
  assert.equal(await mine.locator('td').last().textContent(), String(stars))
  const rank = await mine.locator('td').first().innerText()
  assert.ok((await page.innerText('#saveStatus')).includes(rank))
  await shot('local-leaderboard')
  const [current, pages] = (await page.innerText('#pageNumber')).split('/').map(Number)
  assert.ok(pages > 1, 'Start the local leaderboard with multiple pages of test runs')
  const step = current === 1 ? 1 : -1
  await page.click(step === 1 ? '#nextPage' : '#prevPage')
  await page.getByText((current + step) + ' / ' + pages, { exact: true }).waitFor()
  assert.equal(await mine.count(), 0)
  await page.click(step === 1 ? '#prevPage' : '#nextPage')
  await mine.waitFor()
  await page.click('#closeBoard')
  assert.ok(await page.locator('#postScore').isHidden())
  await page.click('#showBoard')
  await mine.waitFor()
  assert.equal(await mine.locator('td').first().innerText(), rank)
  await page.click('#closeBoard')
  console.log('Passed local name validation, save, rank, pagination and reopening')
}

try {
  await page.goto(game.href)
  await page.locator('#go:enabled').waitFor({ timeout: 60000 })
  await page.click('#go')
  const earned = await fly(v => v.state === 'forge')
  assert.equal(earned.count, 5)
  const cards = page.locator('#forge[open] #cards .card')
  await cards.first().waitFor()
  assert.ok(await page.isDisabled('#fuse'))
  await cards.first().click()
  assert.ok(await page.isDisabled('#fuse'))
  await cards.nth(1).click()
  assert.ok(await page.isEnabled('#fuse'))
  const selected = page.locator('#cards .card[aria-pressed=true] .name')
  assert.equal(await selected.count(), 2)
  pair = (await selected.allTextContents()).join(' + ')
  await page.click('#addTwist summary')
  await page.fill('#idea', twist)
  await shot('forge-choice')
  assert.equal(await page.innerText('#count'), '5')
  assert.equal(fusions, 0)
  await page.click('#fuse')
  await page.locator('body[data-state=playing]').waitFor()
  const immediate = await fly(v => v.art.length && v.charge.startsWith(pair) && /\d+s/.test(v.charge) &&
    (/forging/i.test(v.effect) || (live && v.phase === 'ready')))
  assert.equal(fusions, 1)
  await shot('forge-powers')
  if (live && immediate.phase === 'pending') {
    // Preserve the one live generation if a cold start outlasts the next upgrade.
    await page.click('#hold')
    await page.locator('body[data-state=paused]').waitFor()
    await page.locator('#effect[data-phase=ready], #effect[data-phase=offline]').waitFor({
      state: 'attached', timeout: 180000,
    })
    assert.deepEqual(errors, [])
    assert.equal(await page.getAttribute('#effect', 'data-phase'), 'ready')
    await page.click('#again')
    await page.locator('body[data-state=playing]').waitFor()
  } else if (!live) {
    await page.waitForTimeout(700)
    mock.resolve()
  }
  const bonus = await fly(v => v.state === 'playing' && v.phase === 'bonus' && v.effect.trim() &&
    (live ? v.art.length > 0 : v.art.some(a => a.shape === 'diamond' && a.color === 'violet')))
  assert.ok(await page.isVisible('#effect'))
  if (!live) assert.match(bonus.effect, /Comet Arc/)
  await page.waitForTimeout(375)
  await shot(live ? 'astra-live-bonus' : 'forge-bonus')
  console.log(live ? 'Live Astra' : 'Fixture', immediate.charge, '→', bonus.effect)
  const end = await fly(v => v.state === 'over', 'rock')
  assert.equal(await page.locator('#lives .empty').count(), 3)
  assert.equal(await page.innerText('#finalScore'), String(end.count))
  if (save) await saveLocal(end.count)
  assert.equal(fusions, 1)
  assert.equal(saves, save ? 1 : 0)
  assert.deepEqual(errors, [])
  console.log('Passed Forge, instant powers, delayed bonus and game over')
} finally {
  mock.resolve()
  await browser.close()
}
