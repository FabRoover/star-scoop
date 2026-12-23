# Star Scoop

[**Play in your browser**](https://fabroover.github.io/star-scoop/)

![A green pilot sits in a turquoise flying saucer between two gold stars](art/preview.webp)

Steer with the arrow keys, A and D, or a finger or mouse drag. Catch ten gold stars. Each meteor costs one of three lives. In solo play, press P or Escape to pause.

- **Play** starts a solo round. The best time and sound setting stay on the device. After a win, copy a challenge link to let a friend race the same pattern against your progress. The link contains the course seed and ten catch times.
- **Make a rule** in the field above Play. Try “Turn the meteors into a flock of bats that split in two when I get close.” During a solo flight, tap the field at the bottom or press **R** to change it. Typing pauses the action. Press Enter or the arrow to submit. You can wait or choose **Fly now** while the rule is written.
- **Rockets**, **Orbit** and **Boss** are instant examples that work offline once the game has loaded. Choose one and press Play. In flight, focus the field and select one for an immediate switch. Typing an example name or its exact prompt also runs it locally.
- **Live race** pairs the next two pilots to join. The first to ten stars wins. Leaving or losing all three lives gives the other pilot the win. If the server is asleep, allow about a minute to connect. Everyone can play solo while it is unavailable.

## Make your own game

A custom idea goes to the game server and [OpenAI GPT-6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra). Leave out personal information. There is no model download. Blank starts, the three instant examples, manual code and replays make no model calls. The first connection can take up to a minute while the free server starts.

The server requests JavaScript at Medium reasoning effort. It tests the answer in a disposable worker. A failed code check including a truncated response gets **one** new attempt at High effort. Network errors, provider failures and refusals stop immediately. The browser checks the code again before replacing your current rule. If the creator is unavailable, the instant rules and ordinary flights remain playable.

The isolated [QuickJS](https://github.com/justjake/quickjs-emscripten) runtime simulates an empty field and then three seconds of action. It limits memory, execution time and drawing size. Mechanics can draw moving objects, change falling bodies, test collisions, award points, change lives and set a new goal. A valid rule can still miss your intent or be too difficult. Pause a solo flight and choose **View or edit the flight code** to inspect or change the script. See the [game API](public/invent.txt).

A new rule replaces the previous one. Clear a rule with **×** to return to the original objective. Your star count, remaining lives and time carry over. Custom mission progress resets on replacement. An unfinished request can be used on replay if the round ends first. Returning to the main menu discards it. Altered flights are excluded from personal bests and challenge links. Two-player races and shared courses have fixed rules.

## Run locally

Use Node.js 22.19 or newer on the 22.x line. In the repository root, run `npm ci`, then `npm run dev`. The front end defaults to the public race server. To run your own instance, follow the [server instructions](server/README.md) and set `VITE_RACE_URL=ws://127.0.0.1:2567` in `.env.local`. Set the variable to an empty string for solo play only.

## Design

Codex built the TypeScript application. Vite builds the static game. Phaser 4 runs the game loop, input, particles and audio. Rapier 2D simulates gravity and tests contacts on a fixed timestep. Three.js renders the ship, stars and meteors using WebGPU, with WebGL 2 as the fallback. Devices with neither use images of the same models. To try the fallbacks, open the game with `?gpu=gl` or `?gpu=off`.

The [Blender script](art/saucer.py) constructs the pilot and saucer. The [meteor](art/meteor.py) adapts a Meshy 7.1 model. Backdrops were made with [ChatGPT Image Generation](art/backgrounds.md). The pickup, impact and result sounds come from ElevenLabs. [Asset sources and changes](art/SOURCES.md) · [Credits](public/credits.txt) · [Software and font notices](public/notices.txt).

Colyseus encodes the challenge links and runs real-time two-player races. A single Render Free server matches players and keeps time. Supabase Free stores the fastest ten-star race time, a server token digest and temporary anonymous spending reservations. No player profile is required. The server checks progress increments but accepts browser collision reports. Records are for friendly play.

## Test and publish

`npm run build` type-checks the client and builds `dist/`. Run `npm run preview -- --port 5173` in a separate terminal. The Playwright scripts use the local game by default. Override `GAME_URL` to test a deployment.

- `node graphics-check.mjs` checks the three rendering paths and keyboard controls in Chrome. Set `CHANNEL` to another installed Chromium channel if necessary.
- `node --experimental-strip-types --test rules-test.mjs physics-tests.mjs motion-test.mjs invent-vm-test.mjs game-api-test.mjs examples-test.mjs` checks the interpreters, physics, sandboxes and instant examples.
- `node astra-playtest.mjs` checks rule entry on phone and desktop, concurrent play, validation, undo, replay and delayed results. Playwright intercepts the model endpoint with test responses so this test never bills the API.
- `node playtest.mjs` checks the menus, audio control, solo win and loss, replay links and touch input. Set `RACE=1` to include a two-browser race. The optional `RACE=finish` variant can set a real server record. Use a local server for routine testing.
- In `server/`, run `npm ci` and `npm test` for the Colyseus protocol and PostgreSQL permission checks.

The public game uses [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) from the root of the `gh-pages` branch. Publish the contents of `dist/`, including `.nojekyll`, to that branch. Keep free service limits in mind. Render can suspend the service at its quota, and Supabase can pause after inactivity. Do not add a payment method for Render overages or enable paid resources. See the [deployment notes](server/README.md). Custom Astra generation requires a funded OpenAI API project. No other game feature needs a paid service or trial.
