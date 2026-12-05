# Audio assets

The published app includes 42 mono MP3 files encoded with LAME at 24 kHz and 64 kbps. The model, voice embeddings and rendering tools are used during asset authoring and are outside the web release.

| Location | Source and redistribution |
| --- | --- |
| `audio/sounds/` | Original synthesized compositions made for Routine Timer. Chime uses a rising three-note figure, Bell uses inharmonic partials, Digital uses short electronic tones, Zen uses slow rounded partials, and Pulse uses three accented strikes. These recordings are available under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). |
| `audio/prepare.mp3` | An original 160 ms silent PCM signal encoded to MP3 for gesture initialization. [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). |
| `audio/voices/` | New recordings rendered from fixed English text using the Apache-2.0 [Kokoro-82M v1.0 model](https://huggingface.co/hexgrad/Kokoro-82M) with the [Kokoro ONNX v1.0 int8 export and voice embeddings](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.1). The recordings generated for this app are available under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Upstream model and software licenses remain their own. The [model card](https://huggingface.co/hexgrad/Kokoro-82M#creative-commons-attribution) credits its CC BY training sources. |

| App voice | Kokoro voice | Render speed |
| --- | --- | --- |
| Female — Calm | `af_heart` | 0.96 |
| Female — Clear | `af_bella` | 1.03 |
| Male — Calm | `am_michael` | 0.96 |
| Male — Clear | `am_adam` | 1.02 |

Each voice has a sample with the same text, “Take a breath. You are ready to begin.” The other takes cover Get ready, Next activity, Transition, Five seconds remaining, Routine complete, and combined phase-start and five-second phrases. The recordings contain fixed English phrases. Optional Device voice uses the browser’s local voice for dynamic speech.

The source signals were gain-matched before encoding with peak headroom. Decoded effects measured approximately −21.4 dBFS RMS, and voice previews measured −20.4 to −20.5 dBFS RMS. The highest decoded sample across all 42 assets was 0.754 of full scale. Perceived loudness on iPhone speakers remains part of the device test.
