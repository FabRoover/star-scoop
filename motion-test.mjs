import assert from 'node:assert/strict'
import test from 'node:test'
import { sampleMotion } from './src/motion.ts'

test('samples a full cycle in QuickJS and keeps each installed table independent', async () => {
  const wave = await sampleMotion('Math.sin(t*3)*1.2')
  assert.equal(wave.length, 180)
  wave.forEach((v, i) => assert.ok(Math.abs(v - Math.sin(2 * Math.PI * i / 180 * 3) * 1.2) < 1e-10))
  assert.ok(Object.isFrozen(wave))
  assert.deepEqual(await sampleMotion('0'), Array(180).fill(0))
  assert.equal(wave[15], 1.2)
})

test('supports nested arithmetic and clips both extremes', async () => {
  const wave = await sampleMotion(' 2 * Math.cos(t) + .1 * Math.abs(-1) ')
  assert.equal(wave[0], 1.65)
  assert.equal(wave[90], -1.65)
  assert.ok(Math.abs(wave[45] - .1) < 1e-10)
  assert.equal((await sampleMotion('0' + ' '.repeat(95)))[0], 0)
})

test('rejects non-finite results even if only one sample fails late in the cycle', async () => {
  for (const source of ['0/0', '1/0', '1/(t-2*Math.PI*179/180)'])
    await assert.rejects(sampleMotion(source), /finite/)
})

test('rejects control flow, strings, host access, assignments, comments and malformed expressions', async () => {
  for (const source of [
    null, {}, '', '   ', '0' + ' '.repeat(96), 't=0', '++t', 't--', 'Math.random()',
    'while(1){}', 'fetch("x")', 'globalThis', 'new Date()', 't.constructor', 'Math["sin"](t)',
    't;0', '/t/', 't/*0*/+1', 't//', '0\n', '"1"', 'Math.sin()', 't(0)', 't+', '(t', '()',
  ]) await assert.rejects(sampleMotion(source), /arithmetic/)
  await assert.rejects(sampleMotion('01'), /simpler expression/)
  assert.equal((await sampleMotion('Math.sin(Math.PI / 2)'))[0], 1)
})
