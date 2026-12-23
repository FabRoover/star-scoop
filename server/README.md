# Star Scoop races

The optional Colyseus service matches two pilots. Both browsers receive one seed and a three-second countdown. The first to ten stars wins. Running out of lives or leaving a started race awards the win to the other pilot. Only a ten-star finish can set the fastest time.

## Local play

With Node.js 22, run these commands from the `server` folder.

```sh
npm ci
npm test
npm start
```

The tests compile the server and use pairs of real Colyseus clients on loopback sockets. They also test the Supabase client and SQL permissions using an in-memory PostgreSQL instance (PGlite) and a local HTTP adapter. No cloud credentials are used in the tests.

The server defaults to [127.0.0.1 on port 2567](http://127.0.0.1:2567/health). Set `VITE_RACE_URL=ws://127.0.0.1:2567` in the game's root `.env.local`, restart Vite, then join a race in two tabs. Without Supabase, the fastest finish stays in memory until the server restarts. Solo play runs independently.

## Hosting without charges

1. In a dedicated [Supabase Free](https://supabase.com/pricing) project, run [record.sql](record.sql) in the SQL editor. Keep the `star_scoop_private` schema outside the Data API's exposed schemas. Follow the token setup below. The database stores one race time and a token digest. No player IDs are stored. Inactive free projects can pause after a week. If the database is unavailable, matches continue with an in-memory record that can be lost on restart.
2. Deploy the repository's [Blueprint](../render.yaml) on a [Render Free](https://render.com/docs/free) web service **in a workspace without a payment method**. Confirm the instance plan is Free and decline paid resources or trials. Render can bill bandwidth and build overages if a payment method is present. With none, exceeding a free allowance can suspend service or builds. The Blueprint adds no Render database and disables automatic deploys.
3. In the Render service's environment, set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` from that project, plus the private `RACE_WRITE_TOKEN` described below. Redeploy. No elevated database key is needed. Never put a secret in a `VITE_` variable, the repository or a public build.
4. Check `https://<your-service>.onrender.com/health` for a successful response. Set `VITE_RACE_URL=wss://<your-service>.onrender.com` when building the web game and deploy that build. A service that has spun down may take about a minute to wake up.

## Race write token

Generate a random 32-byte value in a secure local environment. Save its 64 lowercase hexadecimal characters as the Render secret `RACE_WRITE_TOKEN`. Compute the SHA-256 digest of the UTF-8 **text** of that token without a trailing newline. This Node.js example prints both values, so use a private terminal with logging disabled.

```sh
node -e "const c=require('node:crypto'),t=c.randomBytes(32).toString('hex'); console.log('Token',t); console.log('Digest',c.createHash('sha256').update(t,'utf8').digest('hex'))"
```

In the Supabase SQL editor, substitute only the digest in the following statement. To rotate the token, repeat this process and update the Render secret.

```sql
insert into star_scoop_private.write_key (token_hash)
values (pg_catalog.decode('<64-character digest>', 'hex'))
on conflict (singleton) do update set token_hash = excluded.token_hash;
```

Anyone can read the fastest time through `public.star_scoop_best(null, '')`. The server sends the write token only when reporting a faster time, using the publishable key with no user session. The database checks the token and accepts only records from 5 to 300 seconds. Missing credentials leave new times in memory.

## Race protocol

Join `race` with `@colyseus/sdk` and send `ready` with an empty object after registering handlers. A waiting room closes after 90 seconds. A race expires after five minutes.

| Message | Direction | Data |
| --- | --- | --- |
| `start` | To both pilots | `{seed, countdownMs, bestMs}` |
| `progress` | To server on each change | `{stars, lives}` |
| `rival` | To other pilot | `{stars, lives}` |
| `finish` | To each pilot | `{won, reason, timeMs, bestMs}` |

The server times the race and checks that scores change one step at a time, starting at zero stars and three lives. Each star requires at least half a second of elapsed time cumulatively. The server trusts browser collision reports, so the record is for friendly play. The fastest time starts at `null`. Results use `stars`, `lives` or `disconnect` as the reason.
