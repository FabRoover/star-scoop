import assert from 'node:assert/strict'
import test from 'node:test'
import { compile } from './src/rules.ts'

const catchRule = 'on catch every 2 -> shield 3'

test('executes independent counters in source order, repeating after each trigger', () => {
  const program = compile(`  ${catchRule}\r\non wave every 1 -> magnet 4\r\non  catch every 3 -> double 8\n`)
  assert.equal(program.lines.length, 3)
  assert.equal(program.source.split('\n')[2], 'on catch every 3 -> double 8')
  assert.deepEqual(program.fire('miss'), [])
  assert.deepEqual(program.fire('catch'), [])
  assert.deepEqual(program.fire('wave'), [{ effect: 'magnet', seconds: 4 }])
  const shield = { effect: 'shield', seconds: 3 }
  const twin = { effect: 'double', seconds: 8 }
  assert.deepEqual(program.fire('catch'), [shield])
  assert.deepEqual(program.fire('catch'), [twin])
  assert.deepEqual(program.fire('catch'), [shield])
  assert.deepEqual(program.fire('catch'), [])
  assert.deepEqual(program.fire('catch'), [shield, twin])
})

test('handles every allowed event and effect at both timing limits', () => {
  for (const event of ['hit', 'wave', 'catch', 'miss']) {
    for (const effect of ['shield', 'magnet', 'slow', 'drift', 'surge', 'double', 'rockets']) {
      const program = compile(`on ${event} every 5 -> ${effect} 1`)
      for (let i = 0; i < 4; i++) assert.deepEqual(program.fire(event), [])
      assert.deepEqual(program.fire(event), [{ effect, seconds: 1 }])
    }
  }
})

test('rejects malformed, excessive and non-game instructions without changing the running program', () => {
  const active = compile(catchRule)
  active.fire('catch')
  for (const source of [
    null, {}, '', ' ', ' '.repeat(257) + catchRule, Array(4).fill(catchRule).join('\n'),
    'on win every 1 -> shield 1', 'on wave every 0 -> slow 3', 'on wave every 6 -> slow 3',
    'on start every 2 -> rockets 3', 'on start -> rockets 9', 'on wave -> rockets 2',
    'on miss every 2 -> score 3', 'on hit every 2 -> slow 9', 'on hit every 2 -> slow 0',
    'on hit every 1.5 -> slow 2', catchRule + '; alert(1)', catchRule + '\nwhile (true) {}',
    'on catch every 2 -> constructor 2', 'on wave every 1 -> shield 3 -> magnet 2'
  ]) assert.throws(() => compile(source))
  assert.deepEqual(active.fire('catch'), [{ effect: 'shield', seconds: 3 }])
})

test('each installation is independent and its instructions cannot be modified', () => {
  const first = compile(catchRule)
  first.fire('catch')
  const second = compile(first.source)
  assert.deepEqual(second.fire('catch'), [])
  assert.throws(() => { first.fire = () => [] }, TypeError)
  assert.throws(() => first.lines.pop(), TypeError)
  assert.throws(() => { first.lines[0].seconds = 100 }, TypeError)
  first.fire('catch')[0].effect = 'slow'
  first.fire('catch')
  assert.deepEqual(first.fire('catch'), [{ effect: 'shield', seconds: 3 }])
})
