import assert from 'node:assert/strict'
import test from 'node:test'
import R from '@dimforge/rapier2d-compat'
import { Flight } from './src/physics.ts'
import { compile } from './src/rules.ts'

await R.init()

function flight(t, source) {
  const f = new Flight(123, source ? 30 : undefined)
  t.after(() => f.destroy())
  if (source) f.install(compile(source))
  return f
}

function advance(f, steps, x = 5) {
  for (let i = 0; i < steps; i++) f.step(x, () => {})
}

test('a wave handler applies before the first spawn, with the classic mode unchanged', t => {
  const solo = flight(t)
  const live = flight(t, 'on wave every 1 -> double 1')
  advance(solo, 1)
  advance(live, 1)
  assert.equal(solo.goal, 10)
  assert.equal(live.goal, 30)
  assert.equal(solo.drops.length, 1)
  assert.deepEqual(live.drops.map(d => [d.kind, d.body.translation().x]), [['star', 5], ['star', 7]])
  advance(live, 60)
  assert.equal(live.remaining('double'), 0)
})

test('a miss fires once and a shield prevents both damage and hit handlers', t => {
  // Seed 123 places the first meteor directly above x=6.
  const hit = flight(t, 'on hit every 1 -> slow 2')
  const safe = flight(t, 'on miss every 1 -> shield 3\non hit every 1 -> slow 2')
  advance(hit, 220, 6)
  advance(safe, 220, 6)
  assert.equal(hit.lives, 2)
  assert.ok(hit.active('slow'))
  assert.equal(safe.misses, 1)
  assert.equal(safe.lives, 3)
  assert.ok(safe.active('shield'))
  assert.equal(safe.active('slow'), false)
})

test('magnet pulls a distant star into the ship and fires catch', t => {
  const f = flight(t, 'on wave every 1 -> magnet 4\non catch every 1 -> surge 2')
  advance(f, 160, 9)
  assert.equal(f.stars, 1)
  assert.ok(f.active('surge'))
})

test('sampled motion uses simulation time and each star’s own phase, then stops on replacement', t => {
  const f = flight(t, 'on wave every 1 -> double 4')
  const period = 2 * Math.PI
  const samples = Array.from({ length: 180 }, (_, i) => 1.2 * Math.sin(3 * period * i / 180))
  f.install(f.program, samples)
  advance(f, 90)
  for (const {body,kind,id} of f.drops) {
    const index = Math.floor(((f.time + id) % period) / period * samples.length)
    const expected = kind === 'star' ? samples[index] : 0
    assert.ok(Math.abs(body.linvel().x - expected) < 1e-6)
  }
  f.install(compile('on miss every 1 -> shield 3'))
  for (const drop of f.drops) assert.equal(drop.body.linvel().x, 0)
})

test('magnet overrides the sampled motion and extreme values cannot push stars off screen', t => {
  const f = flight(t, 'on wave every 1 -> magnet 4')
  f.install(f.program, [-1])
  advance(f, 90, 9)
  assert.ok(f.drops[0].body.linvel().x > 0)
  f.install(compile('on wave every 1 -> shield 3'), [100])
  for (let i = 0; i < 500; i++) {
    advance(f, 1)
    for (const {body, kind} of f.drops) if (kind === 'star') {
      assert.ok(body.translation().x < 9.46)
      assert.ok(Math.abs(body.linvel().x) <= 2.001)
    }
  }
})

test('speed modifiers are bounded and restore the normal fall rate on expiry', t => {
  const base = flight(t)
  const slow = flight(t, 'on wave every 1 -> slow 1')
  const fast = flight(t, 'on wave every 1 -> surge 1')
  const speed = f => f.drops[0].body.linvel().y
  for (const f of [base, slow, fast]) advance(f, 60)
  assert.ok(speed(slow) < speed(base) && speed(fast) > speed(base))
  for (const f of [base, slow, fast]) advance(f, 1)
  for (const f of [slow, fast]) assert.ok(Math.abs(speed(f) - speed(base)) < 0.001)
})

test('installing new code stops drift and slow without resetting the flight', t => {
  const f = flight(t, 'on wave every 1 -> drift 5\non wave every 1 -> slow 3')
  advance(f, 110)
  const rock = f.drops.find(d => d.kind === 'rock').body
  assert.ok(Math.abs(rock.translation().x - 6) > 0.5)
  const before = [f.wave, f.time, f.lives, f.stars, rock.translation()]
  f.install(compile('on catch every 1 -> double 2'))
  assert.deepEqual([f.wave, f.time, f.lives, f.stars, rock.translation()], before)
  assert.equal(f.active('drift'), false)
  assert.equal(f.active('slow'), false)
  assert.equal(rock.linvel().x, 0)
  assert.equal(rock.gravityScale(), 1)
  advance(f, 100)
  assert.ok(f.active('double'))
})

test('rockets launch immediately and intercept the meteor without costing a life or scoring a star', t => {
  const f = flight(t, 'on start -> rockets 4\non hit every 1 -> shield 3')
  const plain = flight(t)
  const hits = []
  advance(f, 1, 6)
  assert.equal(f.rockets.length, 1)
  assert.ok(f.rockets[0].y < 8)
  for (let i = 1; i < 220; i++) {
    f.step(6, () => {}, rock => hits.push(rock.kind))
    assert.ok(f.rockets.length <= 3)
  }
  advance(plain, 220, 6)
  assert.ok(hits.length >= 2 && hits.every(kind => kind === 'rock'))
  assert.equal(plain.lives, 2)
  assert.equal(f.lives, 3)
  assert.equal(f.active('shield'), false)
  assert.equal(f.stars, plain.stars)
  assert.equal(f.misses, plain.misses)
  assert.equal(plain.rockets.length, 0)
  advance(f, 120)
  assert.equal(f.active('rockets'), false)
  assert.equal(f.rockets.length, 0)
})

test('a timed rocket trigger waits for its event and replacement clears live shots', t => {
  const f = flight(t, 'on wave every 2 -> rockets 2')
  advance(f, 60)
  assert.equal(f.rockets.length, 0)
  advance(f, 15)
  assert.equal(f.rockets.length, 1)
  f.install(compile('on start -> magnet 2'))
  assert.equal(f.rockets.length, 0)
  assert.equal(f.active('rockets'), false)
  assert.equal(f.active('magnet'), true)
})

test('dense twin waves stay bounded, finite and inside the field', t => {
  const f = flight(t, 'on wave every 1 -> double 8\non wave every 1 -> drift 8\non wave every 1 -> shield 8')
  for (let i = 0; i < 3600 && f.stars < f.goal; i++) {
    advance(f, 1)
    assert.ok(f.drops.length < 25)
    for (const d of f.drops) {
      const p = d.body.translation()
      assert.ok(p.x > 0.54 && p.x < 9.46 && Number.isFinite(p.y))
    }
  }
  assert.ok(f.wave > 15)
  assert.equal(f.lives, 3)
})
