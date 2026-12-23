import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier2d-compat'
import { examples } from './src/examples.ts'
import { bootstrap, snippet, readFrame, rehearse } from './src/game-api.ts'
import { startVM } from './src/invent-vm.ts'
import { Flight } from './src/physics.ts'

await R.init()

async function load(t, name) {
  const vm = await startVM(bootstrap, snippet(examples.find(e => e.name === name).code))
  t.after(() => vm.close())
  await rehearse(json => readFrame(vm.step(json)))
  return (time, overrides = {}) => {
    const frame = readFrame(vm.step(JSON.stringify({
      t: time, dt: 1/30, reset: time === 0,
      player: {x: 5, y: 8.4, lives: 3, score: 0}, stars: [], rocks: [], ...overrides,
    })))
    assert.ok(frame.art.length < 64)
    return frame
  }
}

test('Rockets fire immediately, intercept a moving meteor and reload', async t => {
  const tick = await load(t, 'Rockets')
  const launch = tick(0).art.find(a => a.shape === 'spike' && a.angle === 0)
  assert.ok(launch && launch.y < 8.4)
  let burst
  for (let i=1; i<=15; i++) {
    const frame = tick(i/30, {rocks:[{id:9,kind:'rock',x:5.7,y:4+i*.1,vx:0,vy:3}]})
    if (frame.edits.length) {burst = frame; break}
  }
  assert.deepEqual(burst?.edits, [{id:9,remove:true}])
  assert.ok(burst.art.some(a => a.shape === 'ring'))
  assert.deepEqual(tick(.5).art.find(a => a.shape === 'spike' && a.angle === 0), launch)
})

test('Orbit pulls nearby stars toward the ship and smashes rocks on both sides', async t => {
  const tick = await load(t, 'Orbit')
  const frame = tick(0, {
    stars: [3,7,9].map(x => ({id:x,kind:'star',x,y:5,vx:0,vy:3})),
    rocks: [3.68,6.32].map((x,id) => ({id,kind:'rock',x,y:7.21,vx:0,vy:3})),
  })
  assert.deepEqual(frame.edits, [
    {id:3,remove:false,vx:4}, {id:7,remove:false,vx:-4}, {id:0,remove:true}, {id:1,remove:true},
  ])
  const moons = art => art.filter(a => a.shape === 'moon')
  assert.equal(moons(frame.art).length, 2)
  assert.notDeepEqual(moons(frame.art), moons(tick(.1).art))
})

test('Boss is dangerous when idle and winnable by tracking the eye', async t => {
  const tick = await load(t, 'Boss')
  for (const track of [false, true]) {
    const f = new Flight(123)
    t.after(() => f.destroy())
    for (let i=0; i<600 && !f.won && f.lives>0; i++) {
      const bodies = kind => f.drops.filter(d => d.kind === kind).map(d => ({
        id:d.id, kind, ...d.body.translation(), vx:0, vy:d.body.linvel().y,
      }))
      const frame = tick(i/30, {
        stars:bodies('star'), rocks:bodies('rock'),
        player:{x:f.pilot.translation().x, y:8.4, lives:f.lives, score:f.mission?.progress ?? 0},
      })
      f.applyFrame(frame)
      const x = track ? frame.art.find(a => a.shape === 'eye').x : 5
      f.step(x, () => {})
      f.step(x, () => {})
    }
    assert.equal(f.stars, 0)
    assert.equal(f.mission.target, 6)
    if (track) assert.equal(f.won, true)
    else assert.equal(f.lives, 0)
  }
})
