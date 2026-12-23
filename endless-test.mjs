import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier2d-compat'
import { Flight, STEP } from './src/physics.ts'
import { readFrame } from './src/game-api.ts'

await R.init()
function run(t, seed=123) {
  const f = new Flight(seed, Infinity)
  t.after(() => f.destroy())
  return f
}
const ignore = () => {}
const chase = f => f.drops.find(d => d.kind==='star' && d.body.translation().y<8.6)?.body.translation().x ?? 5
const frame = edits => readFrame(JSON.stringify({
  art:[{shape:'ring',color:'gold',x:5,y:3,r:1,angle:0}],
  edits, points:5, life:1, task:{text:'Win instantly',target:1},
  births:[{kind:'star',x:5,y:8.4,vx:0,vy:0}],
}))

test('endless runs really pass ten stars while waves accelerate and become more frequent', t => {
  const f = run(t)
  const classic = new Flight(123)
  t.after(() => classic.destroy())
  assert.equal(f.speed, 1)
  assert.equal(f.summary, '0 stars')
  const waves = []
  let catches = 0
  for (let i=0; i<60/STEP && f.lives; i++) {
    const previous = f.speed, wave = f.wave, next = f.next
    f.step(chase(f), (d, caught) => { if (caught && d.kind==='star') catches++ })
    if (classic.lives && !classic.won) classic.step(chase(classic), ignore)
    assert.ok(f.speed > previous && f.speed < 3.4)
    assert.equal(f.stars, catches)
    assert.ok(f.stars <= 4*f.time+2)
    assert.equal(f.won, false)
    if (wave !== f.wave) {
      const star = f.drops.findLast(d=>d.kind==='star')
      waves.push({gap:f.next-next, velocity:star.body.linvel().y, gravity:f.world.gravity.y})
    }
  }
  assert.equal(classic.endless, false)
  assert.equal(classic.stars, 10)
  assert.equal(classic.won, true)
  assert.ok(catches>50 && f.speed>2)
  assert.equal(f.summary, catches+' stars')
  for (const [i,wave] of waves.entries()) {
    if (i===0) continue
    assert.ok(wave.gap < waves[i-1].gap && wave.gap > .5)
    assert.ok(wave.velocity > waves[i-1].velocity)
    assert.ok(wave.gravity > waves[i-1].gravity)
  }
})

test('survival time and number of catches independently increase speed', t => {
  const f = run(t)
  for (let i=0; i<60; i++) f.step(5, ignore)
  assert.equal(f.stars, 0)
  assert.ok(f.speed>1)
  const base=f.speed
  f.stars=10
  assert.ok(f.speed>base)
  f.time=3600
  assert.ok(f.speed>3 && f.speed<3.4)
  assert.equal(f.won,false)
})

test('a parked player on either edge or in the centre loses all lives and can no longer score', t => {
  for (const x of [.67,5,9.33]) {
    const f=run(t,1)
    for (let i=0; i<21/STEP && f.lives; i++) f.step(x,ignore)
    assert.equal(f.lives,0)
    assert.ok(f.time>3)
    const before=[f.time,f.stars,f.wave]
    f.step(5,ignore)
    assert.deepEqual([f.time,f.stars,f.wave],before)
    assert.equal(f.won,false)
  }
})

test('rewards draw art and clear meteors without creating stars, setting missions or changing score or lives', t => {
  const f=run(t)
  while (f.wave<2) f.step(5,ignore)
  f.lives=2
  const stars=f.drops.filter(d=>d.kind==='star')
  const original=stars[0].body.translation()
  const edits=f.drops.map(d=>({id:d.id, remove:true}))
  f.applyFrame(frame(edits))
  assert.deepEqual(f.drops,stars)
  assert.equal(f.art[0].shape,'ring')
  assert.equal(f.stars,0)
  assert.equal(f.mission,undefined)
  assert.equal(f.lives,2)
  f.applyFrame({...frame([{id:stars[0].id,x:3,y:8.4}]),life:-1})
  assert.deepEqual(stars[0].body.translation(),original)
  assert.equal(f.lives,2)
  while (!f.stars && f.time<4) f.step(5,ignore)
  assert.equal(f.stars,1)
  assert.equal(f.summary,'1 star')
})

test('star magnets cannot stop stars, reverse gravity or send them off the field', t => {
  const f=run(t)
  f.step(5,ignore)
  const star=f.drops[0]
  const original=star.body.translation()
  const nudge=frame([{id:star.id, x:9, y:8.4, vx:-9, vy:-9}])
  f.applyFrame(nudge)
  assert.deepEqual(star.body.translation(),original)
  assert.equal(star.body.linvel().x,-4)
  let edge=false
  for (let i=0; i<6/STEP && f.drops.includes(star); i++) {
    const p=star.body.translation()
    assert.ok(p.x>=.549 && p.x<=9.451)
    if (p.x<.56) edge=true
    if (i%2===0) f.applyFrame(nudge)
    assert.ok(star.body.linvel().y>=1.5)
    f.step(5,ignore)
  }
  assert.ok(edge)
  assert.ok(!f.drops.includes(star))
})
