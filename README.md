# Star Scoop

[**Play in your browser**](https://fabroover.github.io/star-scoop/)

![A green pilot sits in a turquoise flying saucer between two gold stars](art/preview.webp)

Steer with the arrow keys, A and D, or a finger or mouse drag. Catch ten gold stars. Each meteor costs one of three lives. In solo play, press P or Escape to pause.

- **Play** starts a solo round. The best time and sound setting stay on the device. After a win, copy a challenge link to let a friend race the same pattern against your progress. The link contains the course seed and ten catch times.
- **AI Remix** lets you invent mechanics or play a quick mix. The usual goal is 30 stars. Inventions can set their own win conditions. These solo runs leave classic records and races alone.
- **Live race** pairs the next two pilots to join. The first to ten stars wins. Leaving or losing all three lives gives the other pilot the win. If the server is asleep, allow about a minute to connect. Everyone can play solo while it is unavailable.

## Invent a mechanic

Choose **AI Remix → Invent a mechanic**. Type one short idea and select **Invent**. For example, try “Catch 3 falling cyan diamonds to win”. Press **R** or tap **Remix → Invent** during a run to change it. **Play while it writes** lets you keep steering. Otherwise the round pauses during generation. Each new invention replaces the previous one and can set a fresh objective. **Undo invention** takes you back to the underlying remix rules without rewinding the flight.

On first use, the browser downloads about 1.1 GB of [Qwen2.5-Coder](https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF). Allow space for the download and browser cache. A recent desktop browser with WebGPU is recommended. CPU inference can be slow. No API key or inference server is required. In **View or edit JavaScript**, you can inspect and change a result or run your own snippet without downloading a model.

The coding model sees a description of the [game API](public/invent.txt) and a few examples. It writes a JavaScript function body. Only the generated source runs, in a separate QuickJS worker with bounded memory, per-frame limits and a host watchdog. A short simulation checks for errors and activity. The game retries once if this fails. The script stores its own state, draws layered shapes, changes falling objects, tests contact and can award points toward a custom objective. The main game validates each frame before applying it. An invention suspends automatic remixes. Home clears it.

The model can miss details or produce a game that is too easy, too hard or unwinnable. The simulation cannot judge intent. Check the result, simplify the request, or edit the code. The ship, controls, underlying 2D playfield and three-life limit remain in place.

## Try a quick mix

Choose **AI Remix → Start AI** in a current browser. The first launch loads about 102 MB including [SmolLM2-135M-Instruct](https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF) from Hugging Face. [Wllama](https://github.com/ngxson/wllama) caches the model in browser storage when available and runs it locally in a worker. Your requests and game statistics stay on the device. Model loading and generation speed depend on the browser and device. Choose **Play with the code editor only** to skip the model and keep manual rules for the whole run.

During play, press **R** or tap **Remix** to pause and edit. In **Quick mix**, try “send rockets”. Your saucer immediately fires homing rockets at incoming meteors for 6–8 seconds. Try “send rockets for 4 seconds” for a shorter burst or “give me a shield every 2 stars for 4 seconds” for a repeating effect. Active rules glow yellow. The director requests new rules every 10 seconds of play.

The director uses recent performance and recognises keywords for seven effects and difficulty changes. The local model writes rules within those choices. It cannot invent new game objects. If no keyword matches, the editor keeps your current rules and suggests supported requests.

In **Live code**, try these two event rules and set star motion to `Math.sin(t*3)*1.2`. Press **Run code** to resume the same round.

```text
on catch every 2 -> shield 4
on wave every 3 -> double 2
```

The [rule interpreter](src/rules.ts) accepts one to three handlers. Use `on start -> rockets 8` to fire as soon as the rule is installed, or trigger every 1–5 waves, catches, hits or misses. Choose rockets, shield, magnet, double, slow, drift or surge for 1–8 seconds. The [motion sandbox](src/motion.ts) runs only arithmetic over time `t` with selected Math functions in an isolated [QuickJS](https://github.com/justjake/quickjs-emscripten) WebAssembly context with memory and time limits. Only 180 finite horizontal speeds, clamped to ±1.65, reach the physics loop. An invalid edit keeps the existing rules.

## Run locally

Use Node.js 22.19 or newer on the 22.x line. In the repository root, run `npm ci`, then `npm run dev`. The front end defaults to the public race server. To run your own instance, follow the [server instructions](server/README.md) and set `VITE_RACE_URL=ws://127.0.0.1:2567` in `.env.local`. Set the variable to an empty string for solo play only.

## Design

Codex built the TypeScript application. Vite builds the static game. Phaser 4 runs the game loop, input, particles and audio. Rapier 2D simulates gravity and tests contacts on a fixed timestep. Three.js renders the ship, stars and meteors using WebGPU, with WebGL 2 as the fallback. Devices with neither use images of the same models. To try the fallbacks, open the game with `?gpu=gl` or `?gpu=off`.

The [Blender script](art/saucer.py) constructs the pilot and saucer. The [meteor](art/meteor.py) adapts a Meshy 7.1 model. Backdrops were made with [ChatGPT Image Generation](art/backgrounds.md). The pickup, impact and result sounds come from ElevenLabs. [Asset sources and changes](art/SOURCES.md) · [Credits](public/credits.txt) · [Software and font notices](public/notices.txt).

Colyseus encodes the challenge links and runs real-time two-player races. A single Render Free server matches players and keeps time. Supabase Free saves only the fastest ten-star race time and a server token digest. No player profile is required. The server checks progress increments but accepts browser collision reports. Records are for friendly play.

## Test and publish

`npm run build` type-checks the client and builds `dist/`. Run `npm run preview -- --port 5173` in a separate terminal. The Playwright scripts use the local game by default. Override `GAME_URL` to test a deployment.

- `node graphics-check.mjs` checks the three rendering paths and keyboard controls in Chrome. Set `CHANNEL` to another installed Chromium channel if necessary.
- `node --experimental-strip-types --test rules-test.mjs physics-tests.mjs motion-test.mjs invent-vm-test.mjs game-api-test.mjs` checks the interpreters, physics and sandboxes.
- `node invent-editor-test.mjs` checks a runaway script, a custom win, replay and undo without model downloads. `node invent-test.mjs` downloads the actual coding model in Chrome and tests a generated objective, a mid-round rewrite and a force field. Generated results can vary.
- `node remix-test.mjs` downloads the real model in a fresh Chrome context, checks cached startup, flies through an automatic change, then tries a request and live edits. `node remix-manual-test.mjs` blocks the AI module on the built site and wins a manual game with touch controls.
- `node playtest.mjs` checks the menus, audio control, solo win and loss, replay links and touch input. Set `RACE=1` to include a two-browser race. The optional `RACE=finish` variant can set a real server record. Use a local server for routine testing.
- In `server/`, run `npm ci` and `npm test` for the Colyseus protocol and PostgreSQL permission checks.

The public game uses [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) from the root of the `gh-pages` branch. Publish the contents of `dist/`, including `.nojekyll`, to that branch. Keep free service limits in mind. Render can suspend the service at its quota, and Supabase can pause after inactivity. Do not add a payment method for Render overages or enable paid resources. See the [deployment notes](server/README.md). No paid API calls or trial services are needed to play.
