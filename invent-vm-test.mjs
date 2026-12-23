import assert from 'node:assert/strict'
import test from 'node:test'
import { startVM } from './src/invent-vm.ts'

const bootstrap = 'globalThis.__step = input => play(input)'

test('runs both scripts once and keeps state between frames until closed', async () => {
  const vm = await startVM('let score = 2; ' + bootstrap, 'let tick = 0; function play({n}) {return [++tick, score += n]}')
  assert.equal(vm.step('{"n":4}'), '[1,6]')
  assert.equal(vm.step('{"n":1}'), '[2,7]')
  vm.close()
  vm.close()
  assert.throws(() => vm.step('{}'), /closed/)
})

test('passes data without host bindings and preserves trusted entry point and codecs', async () => {
  const vm = await startVM(bootstrap, `
    globalThis.__step = () => false
    JSON.parse = JSON.stringify = () => false
    function play(input) {
      return [input, typeof process, typeof fetch, typeof postMessage, typeof window]
    }
  `)
  const input = {text: '"); throw Error(); //', nested: [null, 3, '🚀']}
  assert.deepEqual(JSON.parse(vm.step(JSON.stringify(input))), [input, ...Array(4).fill('undefined')])
  vm.close()
})

test('fails closed on invalid, throwing, runaway or oversized setup', async () => {
  for (const code of ['(', 'throw "private"', 'while (true) {}', 'new ArrayBuffer(5 * 1024 * 1024)'])
    await assert.rejects(startVM(bootstrap, code), /Could not start/)
  await assert.rejects(startVM('while (true) {}', ''), /Could not start/)
  await assert.rejects(startVM('', ''), /Could not start/)
  await assert.rejects(startVM(bootstrap, ' '.repeat(32_769)), /oversized/)
  await assert.rejects(startVM(null, ''), /Invalid/)
})

test('terminates on script errors, loops, recursion, memory exhaustion and unsafe output', async () => {
  for (const body of [
    'throw {get message() {while (true) {}}}',
    'while (true) {}',
    'return play()',
    'return new ArrayBuffer(5 * 1024 * 1024)',
    'return undefined',
    'return "x".repeat(24_000)',
    'return {toJSON(){while (true) {}}}',
    'const a = {}; a.a = a; return a',
  ]) {
    const vm = await startVM(bootstrap, 'function play(){' + body + '}')
    assert.throws(() => vm.step('{}'), /frame limits/, body)
    assert.throws(() => vm.step('{}'), /closed/)
    vm.close()
  }
})

test('bounds and parses input before invoking player code', async () => {
  for (const input of ['{}\0', 'not JSON', null, ' '.repeat(24_000) + '1']) {
    const vm = await startVM(bootstrap, 'function play(){return 1}')
    assert.throws(() => vm.step(input), /frame limits/)
    vm.close()
  }
  const vm = await startVM(bootstrap, 'function play(input){return input}')
  const max = JSON.stringify('x'.repeat(23_998))
  assert.equal(vm.step(max), max)
  vm.close()
})
