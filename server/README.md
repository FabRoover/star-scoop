# Star Scoop leaderboard, races and Astra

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

1. In a dedicated [Supabase Free](https://supabase.com/pricing) project, run [record.sql](record.sql) and then [leaderboard.sql](leaderboard.sql) in the SQL editor. Keep the `star_scoop_private` schema outside the Data API's exposed schemas. Follow the token setup below. The race tables store one time and a token digest. No player IDs are stored. Inactive free projects can pause after a week. If the database is unavailable, matches continue with an in-memory record that can be lost on restart.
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

Anyone can read the fastest time through `public.star_scoop_best(null, '')`. The server uses the token for score submissions, race updates and spending reservations, with a publishable database key and no user session. The database checks the token and accepts only records from 5 to 300 seconds. Missing credentials leave new times in memory.

## Global leaderboard

After a solo flight, pilots can choose to publish a nickname, star count and duration. The board includes every submitted run, even repeated names and zero scores. Higher scores come first. Earlier submissions break ties. The server stores a timestamp and a random submission ID for safe retries. The private ID is omitted from public pages. No account or login is needed.

- `GET /api/scores?page=1` returns a ranked page of 25 runs, total count and page count.
- `POST /api/scores` accepts a plain text JSON body containing `name`, `stars`, `timeMs` and a version 4 UUID `runId`. It returns the rank and page at submission time. Only the server has the token needed to insert a run in Supabase.
- The browser simulates solo play. Format checks, pacing checks, duplicate protection and a short request limit reduce accidental or casual misuse. The scores are for friendly competition. If the database is offline, reads and writes fail visibly and the player can retry.

## Astra and spending controls

Run [astra.sql](astra.sql) once after setting up [record.sql](record.sql). Use a dedicated OpenAI project key with Responses API access. Store it as `OPENAI_API_KEY` in the server environment and redeploy. The default `ASTRA_DAILY_USD` is 1 USD per UTC day for the entire public game. Set it to a whole number from 1 to 10, or use 0 to turn off new generations. A missing key, invalid limit or unavailable budget ledger prevents API calls. Never put credentials in the client.

`GET /api/astra` reports whether the server has the required configuration. It never invokes the model or confirms available funds. `POST /api/astra` takes a plain text idea up to 240 characters and 500 UTF-8 bytes. It returns validated code and the successful effort. A prompt starting with `Fuse ` uses the timed Forge instructions and requires both a visible effect and a change to a falling object during rehearsal. The server accepts the GitHub Pages origin and, for local servers, localhost. Origin and short per-IP cooldowns reduce casual misuse. The endpoint is public, so anyone could exhaust the shared allowance.

Each request reserves $0.60 before calling [GPT-6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra) at Standard rates. Output ceilings are 4,200 tokens on Medium and 7,200 on the single High retry, including reasoning. Each input is limited to 5,000 bytes plus request framing. At [$10 per million input tokens including short cache writes and $40 per million output tokens](https://developers.openai.com/api/docs/pricing), the pair fits inside this reservation. Review these assumptions when rates change. The app limit is for this game and excludes taxes, price changes and unrelated project traffic.

The private ledger stores random request IDs, the UTC date of admission and estimated spend. It keeps the full amount if usage is unknown. Otherwise the server settles at the conservative rates above and releases the difference. New requests stop whenever less than $0.60 is available. Database row locking serializes concurrent reservations. Rows older than yesterday are removed during admission. No prompts or generated scripts are persisted by the game server. The API request sets `store: false`. OpenAI's own data policies apply.

The isolated worker validates an empty world, then 61 simulation frames. Syntax errors, unsafe runtime behavior, invalid frame data, truncated output and no effect all trigger one retry. Infrastructure failures and refusals do not. Local tests use simulated Responses API calls.

## Race protocol

Join `race` with `@colyseus/sdk` and send `ready` with an empty object after registering handlers. A waiting room closes after 90 seconds. A race expires after five minutes.

| Message | Direction | Data |
| --- | --- | --- |
| `start` | To both pilots | `{seed, countdownMs, bestMs}` |
| `progress` | To server on each change | `{stars, lives}` |
| `rival` | To other pilot | `{stars, lives}` |
| `finish` | To each pilot | `{won, reason, timeMs, bestMs}` |

The server times the race and checks that scores change one step at a time, starting at zero stars and three lives. Each star requires at least half a second of elapsed time cumulatively. The server trusts browser collision reports, so the record is for friendly play. The fastest time starts at `null`. Results use `stars`, `lives` or `disconnect` as the reason.
