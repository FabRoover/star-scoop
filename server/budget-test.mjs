import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { RecordBook } from './dist/record.js';

async function setupLedger(t) {
  const pg = new PGlite();
  t.after(() => pg.close());
  const token = randomBytes(32).toString('hex');
  const digest = createHash('sha256').update(token).digest('hex');
  const setup = await readFile('astra.sql', 'utf8');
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
  const reserve = async (id, limit = 1_000_000, key = token) =>
    (await pg.query(`select public.star_scoop_reserve(
      write_token => $1, request_id => $2, daily_limit => $3) as ok`, [key, id, limit])).rows[0].ok;
  const settle = async (id, cost, key = token) =>
    (await pg.query(`select public.star_scoop_settle(
      write_token => $1, request_id => $2, cost_micros => $3) as ok`, [key, id, cost])).rows[0].ok;
  const installKey = () => pg.query(`insert into star_scoop_private.write_key (token_hash)
    values (pg_catalog.decode($1, 'hex'))`, [digest]);
  return { pg, setup, token, digest, reserve, settle, installKey };
}

test('Astra spending reservations use a single private UTC ledger', async t => {
  const { pg, setup, token, digest, reserve, settle, installKey } = await setupLedger(t);
  const first = randomUUID();
  const second = randomUUID();
  await pg.exec('set role anon');
  await assert.rejects(reserve(first), /Astra write denied/);
  await pg.exec('reset role');
  await installKey();
  for (const role of ['anon', 'authenticated']) {
    await pg.exec('set role ' + role);
    await assert.rejects(pg.query('select * from star_scoop_private.astra_spend'), /permission denied/);
    await assert.rejects(pg.query('delete from star_scoop_private.astra_spend'), /permission denied/);
    if (role === 'authenticated') {
      await assert.rejects(reserve(first), /permission denied/);
      await assert.rejects(settle(first, 10), /permission denied/);
    }
    await pg.exec('reset role');
  }
  await pg.exec('set role anon');
  for (const key of [null, '', digest, '0'.repeat(64), token + '0']) {
    await assert.rejects(reserve(first, 1_000_000, key), /Astra write denied/);
    await assert.rejects(settle(first, 1, key), /Astra write denied/);
  }
  await assert.rejects(pg.query(`select star_scoop_private.astra_budget('', $1, 1000000, null)`,
    [first]), /Astra write denied/);
  await pg.exec(`set test.uid = '${randomUUID()}'`);
  await assert.rejects(reserve(first), /Astra write denied/);
  await pg.exec('reset test.uid');
  await pg.exec('begin isolation level repeatable read');
  assert.equal(await reserve(first), false);
  await pg.exec('rollback');
  for (const amount of [null, 0, -1, 10_000_001]) assert.equal(await reserve(first, amount), false);
  assert.equal(await reserve(null), false);
  assert.equal(await settle(first, 100_000), false);
  assert.equal(await reserve(first), true);
  assert.equal(await reserve(first, 5_000_000), false);

  // A lost response, restart or deployment keeps the full amount reserved.
  await pg.exec('reset role');
  await pg.exec(setup);
  await pg.exec('set role anon');
  assert.equal(await reserve(second), false);
  for (const amount of [null, -1, 0, 600_001]) assert.equal(await settle(first, amount), false);
  assert.equal(await reserve(second), false);
  assert.equal(await settle(first, 400_000), true);
  assert.equal(await settle(first, 1), false);
  assert.equal(await reserve(second), true); // exactly $1 with both requests
  assert.equal(await reserve(randomUUID()), false);
  assert.equal(await settle(second, 600_000), true);
  assert.equal(await reserve(randomUUID()), false);

  // Simulate midnight. A previous day's settlement cannot credit today's allowance.
  await pg.exec(`reset role;
    update star_scoop_private.astra_spend set utc_day = utc_day - 2;
    insert into star_scoop_private.astra_spend (id, utc_day)
      values ('${randomUUID()}', (now() at time zone 'UTC')::date - 1);
    set role anon;`);
  const accepted = await pg.query(`
    select public.star_scoop_reserve($1, gen_random_uuid(), 10000000) as ok
    from generate_series(1, 20)`, [token]);
  assert.equal(accepted.rows.filter(r => r.ok).length, 16);
  await pg.exec('reset role');
  const ledger = await pg.query(`select id, utc_day = (now() at time zone 'UTC')::date as today
    from star_scoop_private.astra_spend`);
  assert.equal(ledger.rows.length, 17);
  assert.equal(ledger.rows.filter(r => r.today).length, 16);
  await pg.exec('set role anon');
  assert.equal(await settle(ledger.rows.find(r => !r.today).id, 1), true);
  assert.equal(await reserve(randomUUID(), 10_000_000), false);
});

test('RecordBook reserves and settles through the Supabase SDK and real SQL', async t => {
  const { pg, token, digest, reserve, settle, installKey } = await setupLedger(t);
  await installKey();
  await pg.exec('set role anon');
  // Only the PostgREST transport is simulated. No remote requests or secrets.
  const api = createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    try {
      assert.equal(req.method, 'POST');
      assert.equal(req.headers.apikey, 'local-test-only');
      let body = '';
      for await (const chunk of req) body += chunk;
      const args = JSON.parse(body);
      const booking = req.url === '/rest/v1/rpc/star_scoop_reserve';
      if (!booking) assert.equal(req.url, '/rest/v1/rpc/star_scoop_settle');
      const amount = booking ? 'daily_limit' : 'cost_micros';
      assert.deepEqual(Object.keys(args).sort(), [amount, 'request_id', 'write_token']);
      const ok = await (booking ? reserve : settle)(args.request_id, args[amount], args.write_token);
      res.end(JSON.stringify(ok));
    } catch (error) {
      res.statusCode = error.code === '42501' ? 403 : 400;
      res.end(JSON.stringify({ message: error.message }));
    }
  });
  api.listen(0, '127.0.0.1');
  await once(api, 'listening');
  t.after(() => api.close());
  const book = (key = token) =>
    new RecordBook('http://127.0.0.1:' + api.address().port, 'local-test-only', key);
  const limit = 1_000_000;
  await assert.rejects(book('').reserve(randomUUID(), limit), /Missing ledger/);
  await assert.rejects(book(digest).reserve(randomUUID(), limit), /Ledger unavailable/);
  const ids = [randomUUID(), randomUUID()];
  const admitted = await Promise.all(ids.map(id => book().reserve(id, limit)));
  assert.equal(admitted.filter(Boolean).length, 1);
  await book().settle(ids[admitted.indexOf(true)], 400_000);
  assert.equal(await book().reserve(ids[admitted.indexOf(false)], limit), true);
  assert.equal(await book().reserve(randomUUID(), limit), false);
});
