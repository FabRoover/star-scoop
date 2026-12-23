import assert from 'node:assert/strict'
import test from 'node:test'
import { bootstrap, readFrame, snippet } from './src/game-api.ts'
import { startVM } from './src/invent-vm.ts'

const input = {
  t: 0, dt: .125, player: {x: 5, y: 8.4},
  stars: [{id: 0, x: 2, y: 4, vx: 0, vy: 3}, {id: 1, x: 7, y: 3, vx: 0, vy: 2}],
  rocks: [{id: 2, x: 5, y: 8, vx: 0, vy: 3}, {id: 3, x: 9, y: 2, vx: 0, vy: 4}],
}

async function mechanic(test, code) {
  const vm = await startVM(bootstrap, snippet(code))
  test.after(() => vm.close())
  return overrides => readFrame(vm.step(JSON.stringify({...input, ...overrides})))
}

test('twin sparks move independently, charge a shield, steer stars and repel rocks', async t => {
  const tick = await mechanic(t, `
    goal("Catch sparks", 8)
    s.sparks ??= [{x:3,v:8}, {x:7,v:-8}]
    for (const spark of s.sparks) {
      spark.x += spark.v * dt
      draw("bolt","gold",spark.x,8.4,.3,t)
      if (touch(spark.x,8.4,.3)) {
        spark.spent = true
        s.shield = .25
        point()
      }
    }
    s.sparks = s.sparks.filter(spark => !spark.spent)
    if (s.shield > 0) {
      s.shield -= dt
      draw("ring","cyan",player.x,player.y)
      for (const star of stars) star.vx = player.x - star.x
      for (const rock of meteors) {
        if (touch(rock.x,rock.y)) {rock.remove = true; heal()}
        else rock.vy = -Math.abs(rock.vy)
      }
    } else if (rocks.some(rock => touch(rock.x,rock.y))) hurt()
  `)
  const first = tick({rocks: []})
  assert.deepEqual(first.task, {text: 'Catch sparks', target: 8})
  assert.deepEqual(first.art.map(a => a.x), [4, 6])
  assert.equal(first.points, 0)
  assert.deepEqual(first.edits, [])
  const charged = tick({t: .125})
  assert.deepEqual(charged.art.map(a => [a.shape, a.x, a.angle]), [['bolt', 5, .125], ['bolt', 5, .125], ['ring', 5, 0]])
  assert.deepEqual(charged.edits, [
    {id: 0, remove: false, vx: 3}, {id: 1, remove: false, vx: -2},
    {id: 2, remove: true}, {id: 3, remove: false, vy: -4},
  ])
  assert.equal(charged.points, 2)
  assert.equal(charged.life, 1)
  const fading = tick({t: .25, rocks: []})
  assert.deepEqual(fading.art.map(a => a.shape), ['ring'])
  assert.equal(fading.points, 0)
  assert.equal(fading.life, 0)
  const expired = tick({t: .375})
  assert.equal(expired.life, -1)
  assert.deepEqual(expired.edits, [])
  assert.deepEqual(expired.art, [])
  assert.deepEqual(tick({reset: true, rocks: []}), first)
})

test('turns removed bodies into new falling objects using ordinary JS arrays', async t => {
  const tick = await mechanic(t, `
    const rock = rocks.shift()
    stars.push({x:rock.x,y:rock.y,vx:-2}, {x:rock.x,y:rock.y,vx:2})
  `)
  const frame = tick()
  assert.deepEqual(frame.edits, [{id:2,remove:true}])
  assert.deepEqual(frame.births, [{kind:'star',x:5,y:8,vx:-2,vy:2}, {kind:'star',x:5,y:8,vx:2,vy:2}])
})

test('keeps original object IDs, ignores forged IDs and bounds guest output', async t => {
  const tick = await mechanic(t, `
    Object.assign(stars[0], {id:999, x:-30, y:80, vx:99, vy:-99, extra:1})
    rocks.push({id:678, remove:true})
    for(let i=0;i<100;i++) draw("diamond","red",77,-20,100,-900000)
    goal("  Collect diamonds  ", 10)
    point(500)
  `)
  const frame = tick()
  assert.deepEqual(frame.edits, [{id: 0, x: .4, y: 11, vx: 9, vy: -9, remove: false}])
  assert.equal(frame.art.length, 64)
  assert.deepEqual(frame.art[0], {shape: 'diamond', color: 'red', x: 15, y: -5, r: 2.5, angle: -1e5})
  assert.deepEqual(frame.task, {text: 'Collect diamonds', target: 10})
  assert.equal(frame.points, 5)
})

test('rejects invalid scripts, non-finite guest math and malicious frames', async t => {
  assert.throws(() => snippet('  '))
  assert.throws(() => snippet('x'.repeat(6001)))
  const tick = await mechanic(t, 'stars[0].vx = 0/0')
  assert.throws(() => tick(), /number/)
  const base = {art: [], edits: [], points: 0, life: 0}
  const mark = {shape: 'ring', color: 'red', x: 1, y: 1, r: .4, angle: 0}
  for (const patch of [
    {art: {}}, {art: Array(65).fill(mark)}, {art: [{...mark, color: {}}]}, {art: [{...mark, r: null}]},
    {edits: Array(41).fill({id: 0})}, {edits: [{id: '0'}]}, {edits: [{id: 2 ** 53}]}, {edits: [{id: 1, vx: []}]},
    {task: {text: ' ', target: 3}}, {task: {text: 'Win', target: 1000}}, {task: {text: 'Win', target: .5}},
    {points: '5'}, {life: true},
  ]) assert.throws(() => readFrame(JSON.stringify({...base, ...patch})))
  const json = JSON.stringify(base)
  for (const bad of ['null', '{', json.replace('"points":0', '"points":1e400'), json.padStart(24001)])
    assert.throws(() => readFrame(bad))
  assert.deepEqual(readFrame('{"__proto__":{"points":5},"html":"<b>","art":[],"edits":[],"points":-8,"life":100}'),
    {...base, task: undefined, life: 1})
})
