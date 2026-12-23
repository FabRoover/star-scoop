import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { Leaderboard } from './dist/leaderboard.js';
import { RecordBook } from './dist/record.js';
import { raceServer } from './dist/race.js';

const origin = 'https://fabroover.github.io';
const run = () => ({ runId: randomUUID(), name: 'Cosmo', stars: 12, timeMs: 15100 });

test('global leaderboard protects writes, ranks all runs and handles retries across the HTTP and DB layers', async t => {
  const pg = new PGlite();
  t.after(() => pg.close());
  const key = randomBytes(32).toString('hex');
  const digest = createHash('sha256').update(key).digest('hex');
  const setup = await readFile('leaderboard.sql', 'utf8');
  await pg.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql as $$
      select nullif(current_setting('test.uid', true), '')::uuid;
    $$;
  `);
  await pg.exec(await readFile('record.sql', 'utf8'));
  await pg.exec(setup);
  const save = async (r, token = key) =>
    (await pg.query(`select public.star_scoop_save_score(
      write_token => $1, id => $2, pilot => $3, score => $4, duration_ms => $5
    ) as result`, [token, r.runId, r.name, r.stars, r.timeMs])).rows[0].result;
  const list = async page =>
    (await pg.query('select public.star_scoop_scores(page_number => $1) as result', [page])).rows[0].result;

  await pg.exec('set role anon');
  await assert.rejects(save(run()), /Score write denied/);
  await pg.exec('reset role');
  await pg.query("insert into star_scoop_private.write_key (token_hash) values (decode($1,'hex'))", [digest]);
  for (const role of ['anon', 'authenticated']) {
    await pg.exec('set role ' + role);
    await assert.rejects(pg.query('select run_id from star_scoop_private.runs'), /permission denied/);
    await assert.rejects(pg.query('delete from star_scoop_private.runs'), /permission denied/);
    if (role === 'authenticated') await assert.rejects(save(run()), /permission denied/);
    await pg.exec('reset role');
  }
  await pg.exec('set role anon');
  for (const token of [null, '', digest, key+'0', 'a'.repeat(64)]) {
    await assert.rejects(save(run(), token), /Score write denied/);
  }
  await pg.exec(`set test.uid = '${randomUUID()}'`);
  await assert.rejects(save(run()), /Score write denied/);
  await pg.exec('reset test.uid');
  for (const input of [{ name: '<script>' }, { name: ' ' }, { stars: -1 }, { stars: 63 }, { timeMs: 2900 }]) {
    await assert.rejects(save({ ...run(), ...input }), /violates check constraint/);
  }
  assert.deepEqual(await list(1), { page:1, pages:1, rows:[], total:0 });

  // Local PostgREST adapter. Every real SDK request is passed to the SQL functions above.
  const api = createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    try {
      assert.equal(req.method, 'POST');
      assert.equal(req.headers.apikey, 'local-test-only');
      let body = '';
      for await (const chunk of req) body += chunk;
      const args = JSON.parse(body);
      if (req.url === '/rest/v1/rpc/star_scoop_scores') {
        assert.deepEqual(Object.keys(args), ['page_number']);
        return res.end(JSON.stringify(await list(args.page_number)));
      }
      assert.equal(req.url, '/rest/v1/rpc/star_scoop_save_score');
      assert.deepEqual(Object.keys(args).sort(), ['duration_ms', 'id', 'pilot', 'score', 'write_token']);
      res.end(JSON.stringify(await save({
        runId: args.id, name: args.pilot, stars: args.score, timeMs: args.duration_ms,
      }, args.write_token)));
    } catch {
      res.statusCode = 400;
      res.end('{"message":"Database error"}');
    }
  });
  api.listen(0, '127.0.0.1');
  await once(api, 'listening');
  t.after(() => api.close());
  const dbUrl = 'http://127.0.0.1:' + api.address().port;
  const server = raceServer(new RecordBook(dbUrl, 'local-test-only', key));
  await server.listen(0, '127.0.0.1');
  t.after(() => server.gracefullyShutdown(false));
  const url = 'http://127.0.0.1:' + server.transport.server.address().port + '/api/scores';
  const post = (r, site = origin) => fetch(url, { method:'POST', headers:{ origin:site }, body:JSON.stringify(r) });
  const get = async (query='') => {
    const response = await fetch(url+query, { headers:{origin} });
    assert.equal(response.status, 200);
    assert.ok([origin,'*'].includes(response.headers.get('access-control-allow-origin')));
    return response.json();
  };

  assert.deepEqual(await get(), { page:1, pages:1, rows:[], total:0 });
  assert.equal((await fetch(url+'?page=-1')).status, 400);
  assert.equal((await post(run(), 'https://other.example')).status, 403);
  const zero = { ...run(), stars:0, name:'  E\u0301toile 一-1  ' };
  const top = { ...run(), stars:30, name:'Cosmo' };
  const posts = await Promise.all([post(zero), post(zero)]);
  for (const saved of posts) {
    assert.equal(saved.status, 200);
    assert.deepEqual(await saved.json(), { rank:1, page:1 });
  }
  assert.equal((await post({ ...zero, stars:1 })).status, 409);
  assert.equal((await post({ ...zero, name:'Change' })).status, 409);
  assert.deepEqual(await (await post(top)).json(), {rank:1,page:1});
  assert.equal((await post(run())).status, 429);
  const second = { ...run(), stars:30, name:'Same score', timeMs:11000 };
  assert.deepEqual(await save(second), {rank:2,page:1});
  for (let i=0;i<49;i++) await save(run());
  // Re-applying the schema leaves all entries and the original insertion order intact.
  await pg.exec('reset role');
  await pg.exec(setup);
  await pg.exec('set role anon');
  const first = await get('?page=1'), middle = await get('?page=2'), last = await get('?page=3');
  assert.deepEqual([first.page,middle.page,last.page], [1,2,3]);
  assert.deepEqual([first.rows.length,middle.rows.length,last.rows.length], [25,25,2]);
  assert.deepEqual(await get('?page=100'),last);
  assert.equal(last.total,52);
  assert.equal(first.pages,3);
  const rows = [...first.rows,...middle.rows,...last.rows];
  assert.equal(rows[0].name,top.name);
  assert.equal(rows[1].name,second.name);
  assert.equal(rows.at(-1).name,'Étoile 一-1');
  assert.equal(rows.at(-1).stars,0);
  for (const [i,row] of rows.entries()) {
    assert.deepEqual(Object.keys(row).sort(), ['createdAt','name','rank','stars','timeMs']);
    assert.equal(row.rank,i+1);
    assert.ok(Number.isFinite(Date.parse(row.createdAt)));
    if(i>0)assert.ok(row.stars<=rows[i-1].stars);
  }
  assert.deepEqual(await save({ ...zero, name:'Étoile 一-1' }), { rank:52, page:3 });
  assert.equal((await list(1)).total,52);
});

test('server rejects malformed and implausible submissions and distinguishes unavailable storage', async () => {
  const url = 'http://localhost/api/scores';
  const board = new Leaderboard(new RecordBook());
  const request = (payload, type='text/plain',site=origin) => new Request(url, {
    method:'POST', headers:{ 'content-type': type, origin:site },
    body:typeof payload === 'string' ? payload : JSON.stringify(payload),
  });
  const invalid = async (input, error) => {
    const res = await board.save(input);
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(),{error});
  };
  for(const payload of ['{', ' ', '{}', null, 'x'.repeat(1025)]) await invalid(request(payload),'run');
  for(const name of ['','  ','😎','<b>','abc\n123','x'.repeat(17),{}])
    await invalid(request({...run(),name}),'name');
  for(const change of [{ runId:'123' },{ runId:4 },{ stars:-1 },{ stars:63 },{ stars:2.5 },{ stars:'5' },
    {timeMs:'5700'},{timeMs:2800},{timeMs:12345.6},{timeMs:86400001}])
    await invalid(request({...run(),...change}),'run');
  await invalid(request(run(),'application/json'),'run');
  assert.equal((await board.save(request(run(),'text/plain','http://localhost:5173'))).status,403);
  assert.equal((await board.save(request(run()))).status,503);
  assert.equal((await board.list(new Request(url))).status,503);
  const local = new Leaderboard(new RecordBook(),true);
  assert.equal((await local.save(request(run(),'text/plain','http://127.0.0.1:5173'))).status,503);
});
