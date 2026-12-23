import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import test from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { Client } from '@colyseus/sdk';
import { PGlite } from '@electric-sql/pglite';
import { raceServer } from './dist/race.js';
import { RecordBook } from './dist/record.js';

test('Two real WebSocket clients race, lose lives, and disconnect', { timeout: 25000 }, async t => {
  const server = raceServer(new RecordBook());
  await server.listen(0, '127.0.0.1');
  t.after(() => server.gracefullyShutdown(false));
  const host = '127.0.0.1:' + server.transport.server.address().port;
  const response = await fetch('http://' + host + '/health');
  assert.deepEqual(await response.json(), { ok: true });

  async function join() {
    const room = await new Client('ws://' + host).joinOrCreate('race');
    const rivals = [];
    room.onMessage('rival', score => rivals.push(score));
    const started = new Promise(resolve => room.onMessage('start', resolve));
    const finished = new Promise(resolve => room.onMessage('finish', resolve));
    room.send('ready', {});
    return { room, rivals, started, finished };
  }

  const a = await join();
  const b = await join();
  const start = await a.started;
  assert.deepEqual(start, await b.started);
  assert.ok(start.seed > 0);
  assert.equal(start.bestMs, null);
  assert.equal(start.countdownMs, 3000);
  a.room.send('progress', { stars: 0, lives: 2 }); // Before countdown
  await sleep(start.countdownMs + 5050);
  a.room.send('progress', { stars: 10, lives: 3 }); // Invalid jump
  a.room.send('progress', { stars: 0.5, lives: 3 });
  for (let stars = 1; stars <= 10; stars++) a.room.send('progress', { stars, lives: 3 });
  const win = await a.finished;
  assert.equal(win.won, true);
  assert.equal(win.reason, 'stars');
  assert.ok(win.timeMs >= 5000);
  assert.equal(win.bestMs, win.timeMs);
  assert.deepEqual(await b.finished, { ...win, won: false });
  assert.deepEqual(b.rivals, Array.from({ length: 10 }, (_, i) => ({ stars: i + 1, lives: 3 })));
  await Promise.all([a.room.leave(), b.room.leave()]);

  const c = await join();
  const d = await join();
  assert.equal((await c.started).bestMs, win.timeMs);
  await sleep(start.countdownMs + 50);
  for (const lives of [2, 1, 0]) c.room.send('progress', { stars: 0, lives });
  const loss = await c.finished;
  assert.equal(loss.reason, 'lives');
  assert.equal(loss.won, false);
  assert.equal(loss.bestMs, win.timeMs);
  assert.deepEqual(await d.finished, { ...loss, won: true });
  await Promise.all([c.room.leave(), d.room.leave()]);

  const e = await join();
  const f = await join();
  await f.started;
  await f.room.leave();
  const disconnect = await e.finished;
  assert.equal(disconnect.won, true);
  assert.equal(disconnect.reason, 'disconnect');
  assert.equal(disconnect.bestMs, win.timeMs);
  await e.room.leave();
});

test('Supabase allows public record reads and protects writes with a scoped token', async t => {
  const pg = new PGlite();
  t.after(() => pg.close());
  await pg.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql as $$
      select nullif(current_setting('test.uid', true), '')::uuid;
    $$;
  `);
  const setup = await readFile('record.sql', 'utf8');
  await pg.exec(setup);
  const token = randomBytes(32).toString('hex');
  const digest = createHash('sha256').update(token, 'utf8').digest('hex');
  const rpc = (time, key) => pg.query(
    'select public.star_scoop_best($1::integer, $2::text) as best', [time, key]);
  await pg.exec('set role anon');
  await assert.rejects(rpc(10000, token), /Race write denied/); // no configured key
  await pg.exec('reset role');
  await pg.query(`insert into star_scoop_private.write_key (token_hash)
    values (pg_catalog.decode($1, 'hex'))
    on conflict (singleton) do update set token_hash = excluded.token_hash`, [digest]);
  await pg.exec(setup); // safe to reapply, preserves key
  for (const role of ['anon', 'authenticated']) {
    await pg.exec('set role ' + role);
    assert.equal((await rpc(null, '')).rows[0].best, null);
    for (const table of ['star_scoop_private.write_key', 'star_scoop_private.record']) {
      await assert.rejects(pg.query('select * from ' + table), /permission denied/);
      await assert.rejects(pg.query('delete from ' + table), /permission denied/);
    }
    for (const bad of [null, '', '0'.repeat(64), digest, token + '0']) {
      await assert.rejects(rpc(9500, bad), /Race write denied/);
    }
    await assert.rejects(pg.query("select star_scoop_private.best(9500, '')"), /Race write denied/);
    if (role === 'authenticated') {
      await pg.exec("set test.uid = '10000000-0000-0000-0000-000000000001'");
      await assert.rejects(rpc(9500, token), /Race write denied/);
      await pg.exec('reset test.uid');
    }
    await pg.exec('reset role');
  }
  await pg.exec('set role anon');
  for (const time of [4999, 300001]) await assert.rejects(rpc(time, token), /check constraint/);

  // Local PostgREST stand-in. The SDK and Postgres function both run for real.
  const api = createServer(async (req, res) => {
    assert.equal(req.method, 'POST');
    assert.equal(req.url, '/rest/v1/rpc/star_scoop_best');
    assert.equal(req.headers.apikey, 'local-test-only');
    let body = '';
    for await (const chunk of req) body += chunk;
    const { candidate_ms, write_token } = JSON.parse(body);
    assert.equal(write_token, candidate_ms === null ? '' : token);
    const result = await rpc(candidate_ms, write_token);
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(result.rows[0].best));
  });
  api.listen(0, '127.0.0.1');
  await once(api, 'listening');
  t.after(() => api.close());
  const book = (key = token) => new RecordBook('http://127.0.0.1:' + api.address().port, 'local-test-only', key);
  const first = book();
  await first.sync();
  assert.equal(first.bestMs, null);
  await first.sync(23000);
  await book().sync(34000);
  const next = book();
  await next.sync();
  assert.equal(next.bestMs, 23000);
  await next.sync(18000);
  const readOnly = book('');
  await readOnly.sync();
  assert.equal(readOnly.bestMs, 18000);
  await readOnly.sync(10000); // memory only
  const last = book();
  await last.sync();
  assert.equal(last.bestMs, 18000);
});
