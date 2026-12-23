import assert from 'node:assert/strict';
import test from 'node:test';
import { raceServer } from './dist/race.js';
import { Studio } from './dist/studio.js';
import { RecordBook } from './dist/record.js';
import { generate } from './dist/astra.js';

const origin = 'https://fabroover.github.io';
const request = (text, site = origin) => new Request('http://localhost/api/astra', {
  method: 'POST', headers: { origin: site }, body: text,
});

test('no provider calls if disabled, malformed, over budget, or database unavailable', async () => {
  let calls = 0;
  const ledger = {configured: true, reserve: async () => false};
  const make = (key, limit) => new Studio(ledger, key, limit, async () => { calls++; throw Error(); });
  assert.equal((await make('').create(request('hi'))).status, 503);
  assert.equal((await make('server', '0').create(request('hi'))).status, 503);
  assert.equal((await make('server', '11').create(request('hi'))).status, 503);
  assert.equal((await make('server').create(request('hi', 'https://other.example'))).status, 403);
  assert.equal((await make('server').create(request('  '))).status, 400);
  assert.equal((await make('server').create(request('a'.repeat(241)))).status, 400);
  assert.equal((await make('server').create(request('月'.repeat(170)))).status, 400);
  assert.equal((await make('server').create(request('hello'))).status, 429);
  ledger.reserve = async () => {throw Error('private')};
  assert.deepEqual(await (await make('server').create(request('hi'))).json(), {error:'unavailable'});
  assert.equal(calls, 0);
});

test('real HTTP and sandbox, fake Responses transport, one reservation covers both attempts', async t => {
  const log = [];
  let id;
  const ledger = {
    configured: true,
    reserve: async (key, amount) => { log.push(amount); id = key; return true; },
    settle: async (key, amount) => { assert.equal(key, id); log.push(amount); },
  };
  const valid = 'draw("star","red",t,2,.4)';
  const write = (idea,key) => generate(idea,key,async (url,options) => {
    const {model,input,reasoning} = JSON.parse(options.body);
    assert.equal(model,'gpt-6.3-astra');
    assert.equal(input,'paint a red star');
    log.push(reasoning.effort);
    const text = reasoning.effort === 'medium' ? 'void 0' : valid;
    return Response.json({status:'completed',usage:{input_tokens:1000,output_tokens:500},
      output:[{type:'message',content:[{type:'output_text',text}]}]});
  });
  const server = raceServer(new RecordBook(), new Studio(ledger, 'fake', '5', write));
  await server.listen(0, '127.0.0.1');
  t.after(() => server.gracefullyShutdown(false));
  const url = 'http://127.0.0.1:' + server.transport.server.address().port + '/api/astra';
  assert.deepEqual(await (await fetch(url)).json(),{enabled:true});
  const submit = () => fetch(url,{method:'POST',headers:{origin},body:'paint a red star'});
  const result = await submit();
  assert.equal(result.status,200);
  assert.ok([origin,'*'].includes(result.headers.get('access-control-allow-origin')));
  assert.deepEqual(await result.json(),{code:valid,effort:'high'});
  assert.equal((await submit()).status,429);
  assert.deepEqual(log,[5000000,'medium','high',60000]);
});
