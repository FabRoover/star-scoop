import assert from 'node:assert/strict'
import test from 'node:test'
import { AstraError, generate, sandboxReady } from './dist/astra.js'

const script = 's.y ??= 8; s.y -= dt * 5; draw("triangle","cyan",player.x,s.y,.3)'
const usage = { input_tokens: 700, output_tokens: 1200, output_tokens_details: { reasoning_tokens: 900 } }
const expected = 700 * 10 + 1200 * 40
const message = text => ({
  status: 'completed', usage,
  output: [{type:'reasoning'}, {type:'message',content:[{type:'output_text', text}]}]
})

function provider(...replies) {
  const calls = []
  async function request(url, init) {
    const outcome = replies[calls.length]
    calls.push({url, ...init, body: JSON.parse(init.body)})
    if (outcome instanceof Error) throw outcome
    return outcome instanceof Response ? outcome : Response.json(outcome)
  }
  return { calls, run: (idea = 'send rockets') => generate(idea, 'test-key', request) }
}

test('cold worker runs a complete rehearsal without an API key', async () => {
  assert.equal(await sandboxReady(), true)
})

test('a working Astra mechanic uses just one medium call and accounts for all output tokens', async () => {
  const {run, calls} = provider(message('```js\n' + script + '\n```'))
  assert.deepEqual(await run(), { code:script, effort:'medium', costMicros:expected })
  assert.equal(calls.length, 1)
  const [{url, method, body, headers, redirect, signal}] = calls
  assert.equal(url, 'https://api.openai.com/v1/responses')
  assert.equal(method, 'POST')
  assert.equal(headers.Authorization, 'Bearer test-key')
  assert.equal(redirect, 'error')
  assert.ok(signal instanceof AbortSignal)
  assert.equal(body.model, 'gpt-6.3-astra')
  assert.equal(body.reasoning.effort, 'medium')
  assert.equal(body.input, 'send rockets')
  assert.equal(body.store, false)
  assert.equal(body.service_tier, 'default')
  assert.equal(body.max_output_tokens, 4200)
})

test('a failed validation triggers exactly one high attempt, with bounded feedback and cost', async () => {
  for (const reply of [
    message('('), message(' '), message('x'.repeat(6001)), message('goal("Only a title",5)'),
    message('draw("circle","cyan",0/0,5,.3)'), message('draw("ring","pink",-4,-4)'),
    message('throw Error("Never include me in the retry")'),
    message(script+'; if (t>=3) while(true){}'),
    message('stars[0].vx = 3'), message('process.exit(1)'), message('self.postMessage({})'),
    {status:'incomplete', incomplete_details:{reason:'max_output_tokens'},usage,output:[]}
  ]) {
    const {run,calls} = provider(reply,message(script))
    const idea = '🚀'.repeat(125)
    assert.deepEqual(await run(idea), {code: script, effort:'high', costMicros:expected*2})
    const attempts = calls.map(c=>c.body)
    assert.deepEqual(attempts.map(b=>b.reasoning.effort), ['medium','high'])
    assert.equal(attempts[1].input, idea)
    assert.match(attempts[1].instructions, /rejected/)
    assert.ok(!JSON.stringify(attempts[1]).includes('Never include me'))
    assert.deepEqual(attempts.map(b=>b.max_output_tokens), [4200,7200])
    const maximum = attempts.reduce((sum,b) => {
      const bytes = Buffer.byteLength(b.instructions)+Buffer.byteLength(b.input)
      assert.ok(bytes <= 5000)
      return sum + (bytes+1000)*10 + b.max_output_tokens*40
    },0)
    assert.ok(maximum <= 600_000)
  }
})

test('second failed validation stops, counts both calls and never returns code', async () => {
  const {run,calls} = provider(message('if ('), message('while(true){}'), message(script))
  await assert.rejects(run(), error => error instanceof AstraError && error.kind==='validation' && error.costMicros===expected*2)
  assert.equal(calls.length,2)
})

test('provider failures and refusals never retry or expose details', async () => {
  for (const [reply,kind] of [
    [new Error('internal key details'), 'unavailable'],
    [new Response('internal key details', {status:429}), 'unavailable'],
    [new Response('not JSON'), 'unavailable'],
    [{status:'failed', usage, error:{message:'internal key details'}}, 'unavailable'],
    [{status:'incomplete', usage, incomplete_details:{reason:'content_filter'}}, 'refused'],
    [{status:'completed', usage, output:[{type:'message',content:[{type:'refusal',refusal:'internal key details'}]}]}, 'refused']
  ]) {
    const {run,calls} = provider(reply,message(script))
    await assert.rejects(run(), error=>error instanceof AstraError && error.kind===kind && error.message===kind &&
      error.costMicros === (reply.usage ? expected : 600_000))
    assert.equal(calls.length,1)
  }
})

test('unknown usage holds the reservation, and oversize player input never goes upstream', async () => {
  const {run,calls} = provider({...message(script),usage:null})
  assert.equal((await run()).costMicros,600_000)
  await assert.rejects(run('🚀'.repeat(126)), AstraError)
  await assert.rejects(run(' '), AstraError)
  assert.equal(calls.length,1)
})

test('a fusion needs a visible bonus and an actual effect on falling objects', async () => {
  const bonus='// Tide Wave | A wave pulls stars toward you\n'+script+';for(const s of stars)s.vx=player.x-s.x'
  for(const invalid of [script, 'for(const r of rocks)r.remove=true', bonus+';point(3)']){
    const {run,calls}=provider(message(invalid),message(bonus))
    const result=await run('Fuse Rockets + Frost. Twist: Use a wave')
    assert.equal(result.effort,'high')
    assert.equal(result.code,bonus)
    assert.match(calls[0].body.instructions,/six-second/)
    assert.match(calls[1].body.instructions,/six-second/)
    assert.equal(calls.length,2)
  }
})
