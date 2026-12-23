# Source notes for the game assets

## Meteor

Scenario provides this model under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) in the [Scenario 3D Collection](https://huggingface.co/datasets/scenario-labs/3d-collection). The [metadata](https://huggingface.co/datasets/scenario-labs/3d-collection/blob/main/data/train-00000-of-00001.parquet) identifies row `scenario:asset_C5PMkQ13mwg9UrEkfCRp6jCP` as text-to-3D generation with `model_meshy-7-1-txt23d`. SHA-256 of [the original mountain GLB](https://huggingface.co/datasets/scenario-labs/3d-collection/resolve/main/assets/scenario_asset_C5PMkQ13mwg9UrEkfCRp6jCP/output.glb) is `361b97fe21ab224a817302f4cf981dc81860337b7ab2dfe6b0f64bae20095cda`. Its adaptation uses the actual mountain vertices, reformed into a concave-edged rocky meteor. Run meteor.py with mountain.glb as the original in the working directory. Dependencies are Python 3.11, numpy, scipy, trimesh and Pillow.

## Audio

Source downloads from the free ElevenLabs Sound Effects library. Each collection's FAQ requests attribution to elevenlabs.io. In this project they are included only as in-game sound effects. Editing included a high-pass filter, volume reduction, trailing silence removal and fade-out, followed by mono MP3 conversion using FFmpeg.

- [Chiptune collection](https://elevenlabs.io/sound-effects/chiptune). [Pickup](https://eleven-public-cdn.elevenlabs.io/payloadcms/5h50eiyw5jo.mp3) and [victory](https://eleven-public-cdn.elevenlabs.io/payloadcms/fn26a9lo2bu.mp3).
- [8-bit collection](https://elevenlabs.io/sound-effects/8bit). [Impact](https://eleven-public-cdn.elevenlabs.io/payloadcms/7qq3zuio3pi.mp3) and [loss](https://eleven-public-cdn.elevenlabs.io/payloadcms/h0g5gpln96.mp3).

No runtime requests to these services are required.
