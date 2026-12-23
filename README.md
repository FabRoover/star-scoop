# Star Scoop

[**Play in your browser**](https://fabroover.github.io/star-scoop/)

![A green pilot sits in a turquoise flying saucer between two gold stars](art/preview.webp)

Steer with the arrow keys, A and D, or a finger or mouse drag. Catch ten gold stars. Each meteor costs one of three lives. In solo play, press P or Escape to pause.

- **Play** starts a solo round. The best time and sound setting stay on the device. After a win, copy a challenge link to let a friend race the same pattern against your progress. The link contains the course seed and ten catch times.
- **Live race** pairs the next two pilots to join. The first to ten stars wins. Leaving or losing all three lives gives the other pilot the win. If the server is asleep, allow about a minute to connect. Everyone can play solo while it is unavailable.

## Run locally

Use Node.js 22.19 or newer on the 22.x line. In the repository root, run `npm ci`, then `npm run dev`. The front end defaults to the public race server. To run your own instance, follow the [server instructions](server/README.md) and set `VITE_RACE_URL=ws://127.0.0.1:2567` in `.env.local`. Set the variable to an empty string for solo play only.

## Design

Codex built the TypeScript application. Vite builds the static game. Phaser 4 runs the game loop, input, particles and audio. Rapier 2D simulates gravity and tests contacts on a fixed timestep. Three.js renders the ship, stars and meteors using WebGPU, with WebGL 2 as the fallback. Devices with neither use images of the same models. To try the fallbacks, open the game with `?gpu=gl` or `?gpu=off`.

The [Blender script](art/saucer.py) constructs the pilot and saucer. The [meteor](art/meteor.py) adapts a Meshy 7.1 model. Backdrops were made with [ChatGPT Image Generation](art/backgrounds.md). The pickup, impact and result sounds come from ElevenLabs. [Asset sources and changes](art/SOURCES.md) · [Credits](public/credits.txt) · [Software and font notices](public/notices.txt).

Colyseus encodes the challenge links and runs real-time two-player races. A single Render Free server matches players and keeps time. Supabase Free saves only the fastest ten-star race time and a server token digest. No player profile is required. The server checks progress increments but accepts browser collision reports. Records are for friendly play.

## Test and publish

`npm run build` type-checks the client and builds `dist/`. Run `npm run preview -- --port 5173` in a separate terminal. The Playwright scripts use the local game by default. Override `GAME_URL` to test a deployment.

- `node graphics-check.mjs` checks the three rendering paths and keyboard controls in Chrome. Set `CHANNEL` to another installed Chromium channel if necessary.
- `node playtest.mjs` checks the menus, audio control, solo win and loss, replay links and touch input. Set `RACE=1` to include a two-browser race. The optional `RACE=finish` variant can set a real server record. Use a local server for routine testing.
- In `server/`, run `npm ci` and `npm test` for the Colyseus protocol and PostgreSQL permission checks.

The public game uses [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) from the root of the `gh-pages` branch. Publish the contents of `dist/`, including `.nojekyll`, to that branch. Keep free service limits in mind. Render can suspend the service at its quota, and Supabase can pause after inactivity. Do not add a payment method for Render overages or enable paid resources. See the [deployment notes](server/README.md). No paid API calls or trial services are needed to play.
