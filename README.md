# Star Scoop

[**Play in your browser**](https://fabroover.github.io/star-scoop/)

![A green pilot sits in a turquoise flying saucer between two gold stars](art/preview.webp)

Catch as many gold stars as you can before you lose three lives. Steer with the arrow keys, A and D, or a finger or mouse drag. Each meteor hit costs a life. Press P or Escape to pause a solo run.

- **Play** starts an endless flight. The speed multiplier increases with both time and stars. The best solo score and sound setting stay on your device.
- **Astra Forge** opens at 5, 15, 30, 50 and 75 stars, then every 30. Choose two of three power cards, optionally add a twist, then press **Fuse & fly**. You get eight seconds of both powers while Astra invents a six-second bonus. Try a magnetic shockwave or moons that ricochet like pinballs. If you earn another upgrade during a power, it waits until the power ends. You can also skip an upgrade.
- **Leaderboard** shows every saved solo run worldwide. Save at game over with a public nickname of up to 16 characters. Your name, star count, run duration and submission time are public. Keep personal information out of your nickname. Ties are sorted by earliest submission. Saving is optional.
- **Live race** pairs two pilots for a separate race to ten stars. The first to lose all three lives or leave the race forfeits. Links to earlier ten-star challenges still work. Neither mode has upgrades or posts a solo score.

## How the Forge works

Fusing a new pair sends the two power names and optional twist to the game server and [OpenAI GPT-6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra). Leave out personal information. The game reuses a checked bonus in the same tab for an identical pair and twist. Starting a run, skipping, browsing scores or racing makes no model calls. A free server waking up may take around a minute.

The server requests JavaScript at Medium reasoning effort. A disposable worker checks that the code runs, draws something visible and affects a falling object. A failed validation, including truncation, gets one new attempt at High effort. Network failures and refusals stop immediately. The browser tests the bonus again in [QuickJS](https://github.com/justjake/quickjs-emscripten) before it activates.

The basic pair works without a model. If a bonus is slow, keep playing and it will start when ready after the basic powers expire. A new upgrade can supersede a bonus still pending after 25 seconds of flight. Finishing the run discards any outstanding bonus. If the server, model or daily allowance is unavailable, you still get both cards.

The game only awards stars for real catches. Upgrades can draw moving objects, deflect or remove meteors, and steer stars within limits. They cannot set a score, change lives, create extra stars or replace the objective. See the [Forge API](public/invent.txt).

## Run locally

Use Node.js 22.19 or newer on the 22.x line. In the repository root, run `npm ci`, then `npm run dev`. The front end defaults to the public race server. To run your own instance, follow the [server instructions](server/README.md) and set `VITE_RACE_URL=ws://127.0.0.1:2567` in `.env.local`. Set the variable to an empty string for solo play only.

## Design

Codex built the TypeScript application. Vite builds the static game. Phaser 4 runs the game loop, input, particles and audio. Rapier 2D simulates gravity and tests contacts on a fixed timestep. Three.js renders the ship, stars and meteors using WebGPU, with WebGL 2 as the fallback. Devices with neither use images of the same models. To try the fallbacks, open the game with `?gpu=gl` or `?gpu=off`.

The [Blender script](art/saucer.py) constructs the pilot and saucer. The [meteor](art/meteor.py) adapts a Meshy 7.1 model. Backdrops were made with [ChatGPT Image Generation](art/backgrounds.md). The pickup, impact and result sounds come from ElevenLabs. [Asset sources and changes](art/SOURCES.md) · [Credits](public/credits.txt) · [Software and font notices](public/notices.txt).

Colyseus encodes the challenge links and runs real-time two-player races. A single Render Free server matches players and keeps time. Supabase Free stores submitted solo scores, the fastest ten-star race time, a server token digest and temporary anonymous spending reservations. No player profile is required. The server checks progress increments but accepts browser collision reports. Records are for friendly play.

## Test and publish

`npm run build` type-checks the client and builds `dist/`. Run `npm run preview -- --port 5173` in a separate terminal. The Playwright scripts use the local game by default. Override `GAME_URL` to test a deployment.

- `node graphics-check.mjs` checks the three rendering paths and keyboard controls in Chrome. Set `CHANNEL` to another installed Chromium channel if necessary.
- `node --experimental-strip-types --test rules-test.mjs physics-tests.mjs motion-test.mjs invent-vm-test.mjs game-api-test.mjs examples-test.mjs endless-test.mjs powers-test.mjs` checks the interpreters, physics, sandboxes and instant examples.
- `node astra-playtest.mjs` checks a two-card fusion, a delayed bonus, and game over. The model is mocked by default. The separate opt-in LIVE_ASTRA=1 allows one real generation on the published site and can incur API charges. SAVE_LOCAL=1 is restricted to the loopback test fixture on port 2598 and checks submission, highlighting and paging.
- `node playtest.mjs` checks the menus, acceleration beyond ten stars, loss, leaderboard reads, replay, legacy links and touch input. It needs a working leaderboard endpoint. Set `RACE=1` to include a two-browser race. The optional `RACE=finish` variant is restricted to local servers.
- In `server/`, run `npm ci` and `npm test` for the Colyseus protocol and PostgreSQL permission checks.

The public game uses [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) from the root of the `gh-pages` branch. Publish the contents of `dist/`, including `.nojekyll`, to that branch. Keep free service limits in mind. Render can suspend the service at its quota, and Supabase can pause after inactivity. Do not add a payment method for Render overages or enable paid resources. See the [deployment notes](server/README.md). Custom Astra generation requires a funded OpenAI API project. No other game feature needs a paid service or trial.
