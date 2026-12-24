# Nyanko Voice Changer

**Free real-time RVC v2 voice changer for Windows — bring your own models, no subscription, no account, fully local. Portable & GPU-accelerated.**

Nyanko Voice Changer is a free, local, real-time RVC v2 voice changer for Windows with a clean desktop app for your own voice models. Unlike subscription voice changers, RVC support is free: no subscription, no credits, no coins, no account, and no audio leaves your PC. It is a friendly desktop front-end around the open-source [VC Client v3](https://github.com/w-okada/voice-changer) engine.

## Why Nyanko?

- **RVC v2 for free** — no subscription and no credits or coins. Use any RVC v2 `.pth` model you have permission to use, with its optional `.index`, cover art and per-voice tuning.
- **100% local and private** — no account, no cloud, no telemetry. Your microphone audio is processed on your own GPU and never leaves your PC.
- **Real-time and low latency** — DirectML GPU acceleration with an automatic CPU fallback, live meters, processing time and estimated delay.
- **Works with Discord, games and any app** — send the changed voice through a free virtual audio cable (VB-CABLE, VoiceMeeter, …) and choose it as the microphone in the other app.
- **Portable by design** — the app and all of its data live in one folder (`NyankoData` next to the exe). Copy it to another drive or restore it after a Windows reinstall without setting anything up again.

![Nyanko Voice Changer](docs/screenshot.png)

## Features

- **Voice library** — voice cards with cover art, search, drag-and-drop upload anywhere in the window, and a side-by-side inspector for tuning the selected voice. Everything is stored locally.
- **Add your own RVC v2 models** — drop a `.pth` file with an optional `.index` and cover image. Files are validated before upload, with clear messages when something is not a supported model or index. Per-voice settings (pitch, index ratio, protect, chunk, context, speaker) are saved automatically.
- **Sample voices** — official VC Client sample voices can be downloaded on request from inside the library, each with a link to its own terms of use.
- **Real-time conversion** — Start/Stop from the header, live IN/OUT meters, processing time per block, deadline misses and an estimated end-to-end delay.
- **Audio setup** — pick microphone, output (virtual mic) and headphone monitor devices; live input/output levels; independent input, output and monitor gain; exclusive-mode toggles. Device changes apply immediately, even while you are talking.
- **Virtual microphone guidance** — the app detects virtual audio outputs (VB-CABLE, VB-Audio, VoiceMeeter, MagicMic, Virtual Audio Cable, …) and walks you through installing the free VB-CABLE driver if none is present.
- **GPU acceleration with a safety net** — uses DirectML (DirectX 12) when available and falls back to the CPU backend automatically if the GPU graph cannot be built on your PC.
- **Setup guide** — a four-step onboarding tour (welcome, virtual mic, add a voice, go live) that can be reopened at any time.
- **Portable data folder** — the portable app keeps everything it saves in a `NyankoData` folder right next to the exe. Copy that folder together with the app to back up or move your whole setup, with no re-setup after a Windows reinstall.

![Audio setup](docs/screenshot-audio.png)

## Requirements

- Windows 10 or 11 (64-bit).
- A DirectX 12 / DirectML capable GPU is strongly recommended. It was developed and tested on an AMD Radeon RX 6800 XT, where the engine processes an 80 ms audio block in about 16 ms and the total delay is around 175 ms. The CPU backend works as a fallback but may not keep up with real-time audio on slower CPUs.
- An internet connection the first time you run the app, so the engine can download its shared AI building blocks (HuBERT and RMVPE, about 370 MB). After that, voice changing works offline.
- For talking in Discord, games or any other app: a virtual audio cable. [VB-CABLE](https://vb-audio.com/Cable/) is free and is what the in-app guide recommends. The app does not install drivers for you.

## Install and first run

1. Download `Nyanko-Voice-Changer-1.0.0-portable.exe` from the [Releases page](https://github.com/NyankoGaming/Nyanko-Voice/releases) (or build it yourself with `npm run package`; the output is in `release\`) and put it in the folder where it should live, for example `E:\Nyanko\`.
2. Run it. It is a portable single-file app — there is no installer and nothing is written to Program Files or the registry.
   The build is not code-signed, so Windows SmartScreen may show a warning: choose **More info → Run anyway**.
3. On launch the app creates a `NyankoData` folder next to the exe and keeps everything there: voices, settings, shared AI models, logs and browser storage. If a library already exists in the Windows profile folder (`%APPDATA%\Nyanko Voice Changer`), it is copied into `NyankoData` automatically on the first portable launch — the original is left untouched.
4. The local engine starts in the background, selects the recommended backend (DirectML when available) and sets the audio route to microphone → speaker output.
5. On a completely fresh install the shared AI models download in the background. The **Start voice** button becomes available once they are ready.
6. Follow the setup guide, or skip it and explore on your own.

If the exe sits in a folder that is not writable (for example `C:\Program Files`), the app falls back to `%APPDATA%\Nyanko Voice Changer` and says so in the engine log.

## Quick start

1. **Add a voice.** On the Voices page, click **Add voice** (or drop files anywhere in the window) and pick an RVC v2 `.pth` model. Optionally add its `.index` file and a cover image. No model yet? Download one of the sample voices from the bottom of the library.
2. **Set up a virtual microphone.** Go to **Audio setup**. If no virtual cable is found, follow the VB-CABLE card: install VB-CABLE from [vb-audio.com/Cable](https://vb-audio.com/Cable/) (free), reboot if the installer asks, then click **Re-scan devices**.
3. **Choose the output.** Under **Audio devices**, set **Output device** to `CABLE Input (VB-Audio Virtual Cable)` (or your other virtual cable's input). In Discord or your game, choose `CABLE Output (VB-Audio Virtual Cable)` as the microphone.
4. **Optional: hear yourself.** Set **Monitor device** to your headphones. It must be a different device from the main output, and its volume is controlled only by **Monitor gain**.
5. **Start talking.** Pick a voice card and click **Start voice**. The card shows a `LIVE` badge, and the header shows meters, processing time and delay. Talk and adjust **Pitch shift** to taste.

To test at home without a virtual cable, leave the output on your speakers or headphones — just be careful with feedback.

## Using a virtual microphone (Discord, games, voice chat)

The changed voice is written to a virtual playback device; other apps then read it from the matching virtual recording device.

| Step | Where | Setting |
| --- | --- | --- |
| 1 | Audio setup → Output device | `CABLE Input (VB-Audio Virtual Cable)` |
| 2 | Discord / game / app → Microphone | `CABLE Output (VB-Audio Virtual Cable)` |
| 3 | Audio setup → Microphone | Your real microphone (or System default) |
| 4 | Audio setup → Monitor device (optional) | Your headphones — any output that is **not** the main output |

Already using MagicMic or VoiceMeeter? Start that app so its virtual device becomes active, then click **Re-scan devices** in Audio setup and select its virtual input as the output. No drivers are installed automatically by Nyanko.

If you route your microphone through a virtual cable, remember that Discord's own noise suppression or voice processing can alter the result — if the voice sounds odd, try turning those off for the virtual microphone.

## Adding your own RVC v2 models

- **Model file (required):** an RVC v2 checkpoint (`.pth`) at 32, 40 or 48 kHz. RVC v1 models are not supported and are rejected with a clear message.
- **Index file (optional):** a FAISS IVF Flat index (`IwFl`) as written by RVC training. It improves similarity to the training voice; the **Index ratio** slider controls how strongly it is used. You can add, replace or remove an index later from the card's `⋯` menu.
- **Cover image (optional):** PNG, JPG or WebP up to 2 MB. You can change it later from the card's `⋯` menu.
- **Voice name and description:** the name is pre-filled from the file name and can be edited during upload or later via **Rename / edit**.

Files never leave your PC. Uploads are staged and validated first: an invalid model, an unusable index or an oversized image is rejected with a specific message, and if part of a multi-file drop fails you are told exactly which file was rejected.

Model files are copied into the app's engine data folder, so you can move or delete the originals afterwards.

### Card menu

Click the `⋯` button on a voice card to:

- **Rename / edit** the name and description
- **Change cover image**
- **Add index file** / **Replace index file** / **Remove index file**
- **Delete** the voice (asks for confirmation; removes the model, index and cover from the app's data folder)

### Tuning a voice

Select a card to open the inspector on the right:

| Control | What it does |
| --- | --- |
| **Pitch shift** (−24 to +24 semitones) | Raise or lower the voice. 12 semitones = one octave. |
| **Index ratio** (0.00–1.00) | How strongly the voice leans toward the index's training data. 0 = off. Requires an index. |
| **Protect** (0.00–0.50) | Protects breathy and unvoiced sounds from being replaced. 0.50 = off. |
| **Chunk size** (40–300 ms) | Lower = less delay but heavier CPU/GPU load. 80 ms is a good default. |
| **Context length** (0.2–1.0 s) | How much previous audio the model looks at. More context = steadier voice, slightly slower. |
| **Speaker** | Choose a speaker for multi-speaker models (Speaker 1, Speaker 2, …). |
| **Reset** (↺ button) | Restore this voice's settings to defaults. |

Settings are saved automatically per voice. The bottom of the inspector shows live performance: backend, processing time p50/p99 against the chunk budget, dropped audio, deadline misses and the estimated delay.

## Audio setup in detail

- **Signal flow strip** at the top shows the current chain: microphone → engine (state and backend) → output.
- **Audio devices** — changes apply instantly, even while running. The engine briefly reopens the audio path and the app resumes conversion automatically if it stops during a switch.
- **Network (WebSocket) mode** — choosing **Network input (WebSocket)** or **Network output (WebSocket)** streams audio over the engine's WebSocket interface instead of a sound device. The page then shows a callout explaining how to switch back to microphone → speaker routing, and the exclusive-mode toggles are disabled in this mode.
- **Volume & gains** — **Input gain** (your mic, before conversion), **Output gain** (the changed voice), **Monitor gain** (headphones only, applied before output gain). Range −60 to +24 dB, 0 dB = neutral. Changes apply immediately.
- **Exclusive mode** — **Exclusive microphone** / **Exclusive output** let the engine take exclusive control of a device for lower latency. Many devices do not allow this; if enabling it fails, the page shows the engine's explanation and the engine stops. Turn exclusive mode off and the app resumes automatically.
- **Live levels** — input and changed-voice meters with dB readouts.
- **Re-scan devices** — picks up devices that were plugged in or virtual cables that were installed after launch.

### Headphone monitoring

Monitoring lets you hear the converted voice while the main output goes to the virtual mic. The engine requires the monitor device to be different from the main output device; choosing the same one shows an error and keeps the previous monitor setting. Monitor audio is taken before the output gain and is controlled only by **Monitor gain**. If a monitor device is unplugged, conversion and the main output keep running — the monitor closes and a warning explains why; set the monitor to **None** and choose it again to retry.

## Settings

- **Conversion backend** — cards for every backend the engine knows (for example DirectML and CPU), showing which is recommended, which is in use, and why an unavailable one is not usable. Switching rebuilds the engine and briefly pauses voice changing if it is running.
- **Automatic fallback** — if the GPU graph fails to build (a DirectML error), the app switches to the CPU backend, shows a warning in Settings and tells you with a notification. You can switch back at any time.
- **Quality & processing** — Precision (Auto / FP32 / FP16), Pitch detection F0 mode (Rolling = lowest delay, Full context = slightly more accurate), CPU threads (CPU backend only), Prevent sleep while running, and Passthrough (bypass conversion to compare before/after).
- **AI model files** — status of the shared HuBERT and RMVPE models, plus any extra embedders a voice may need, with a **Download missing** button.
- **Storage & engine** — shows where the voice library lives. In portable mode a **Portable** badge marks that data sits in `NyankoData` next to the app. **Open folder** opens the data folder, **Open log** opens the engine log file, **Show output** / **Hide output** toggles the live engine output, and **Restart engine** restarts the background engine.
- **Setup & help** — **Open setup guide** reopens the onboarding tour, **VB-CABLE virtual audio device** opens VB-Audio's download page, and a link opens the VC Client project page.
- **About** — version, engine port, credits and license notes.

## Where your data lives

**Portable app (the `.exe`):** everything is stored in `NyankoData` right next to the exe.

```
E:\Nyanko\
  Nyanko-Voice-Changer-1.0.0-portable.exe
  NyankoData\
    engine-data\models\      Imported voices (model, index, cover, metadata, per-voice settings)
    engine-data\shared\      Shared AI models (HuBERT, RMVPE) — no re-download needed
    engine-data\settings.json  Engine settings, backend choice, gains, audio route
    engine-data\logs\vcclient-server.log  Engine log
    nyanko-config.json       App-level first-run flags
    Local Storage\           Onboarding seen, backend fallback notice
```

The other files Electron creates in `NyankoData` (`Cache`, `GPUCache`, `ShaderCache`, …) are disposable browser cache.

**Development runs (`npm start`, `npm run dev`):** the same layout lives under `%APPDATA%\Nyanko Voice Changer\` instead, so source work never touches the portable folder. Set `NYANKO_DATA_DIR` to force a specific data folder for any build.

The engine runs as a hidden sidecar bound to `127.0.0.1` on a free local port; only the app talks to it.

### Backup and restore (copy-paste)

- **Backup:** close the app and copy the exe together with its `NyankoData` folder to another drive, e.g. `E:\Nyanko\`. That is the entire app and setup. Because new voices and settings are saved into `NyankoData` as you use them, re-copy the folder whenever you have added voices or changed settings.
- **Restore on a reinstalled Windows:** reinstall your virtual audio cable (VB-CABLE / MagicMic / VoiceMeeter — Windows drivers cannot be copied), copy the `Nyanko` folder back, and run the exe. Voices, covers, tuning, backend choice, gains and shared AI models come back as they were, with no AI re-download and no setup guide.
- **Moving to another PC:** copy the same folder and run it there. If the saved audio device no longer exists on the new machine, the app falls back to the system default and asks you to pick a device once.

## Troubleshooting

- **"DirectML could not start" / backend error** — the app automatically retries on the CPU backend and shows a warning in **Settings → Conversion backend**. If you want to try the GPU again, select DirectML there. On CPUs that are too slow for real time you will see deadline misses and dropped audio in the inspector and header.
- **"Start voice" is disabled** — hover it or check the message: no voice selected, the engine is still starting, or the shared AI models are still downloading (see **Settings → AI model files**).
- **No sound in Discord** — make sure the game/Discord microphone is `CABLE Output`, Nyanko's output is `CABLE Input`, and that the voice is actually running (`Stop voice` visible, meters moving).
- **Exclusive mode failed** — the device does not allow exclusive control (many built-in and USB devices do not). Turn the toggle off; the app resumes automatically.
- **Monitor device rejected** — the monitor must differ from the main output. Pick another output or set it to **None**.
- **A saved device disappeared** — the app notices on startup, falls back to the system default and tells you with a notification.
- **Voice sounds robotic, crackly or laggy** — try a larger chunk size (120–160 ms), switch Precision back to Auto, or lower the context length. Check the inspector's p99 processing time against the chunk budget.
- **Engine log** — **Settings → Storage & engine → Show output** shows the live log; **Open log** opens the log file in your text editor.
- **Portable folder not used** — if the folder containing the exe is read-only (for example `C:\Program Files`), the app keeps its data in `%APPDATA%\Nyanko Voice Changer` instead and notes it in the engine output. Move the exe to a writable folder such as `E:\Nyanko\` to use portable mode; if `%APPDATA%\Nyanko Voice Changer\engine-data` exists, it is copied into a new `NyankoData` folder automatically the next time the exe runs from there.

## Development

Prerequisites: Node.js 20+ (tested with Node 26) on Windows.

```powershell
git clone https://github.com/NyankoGaming/Nyanko-Voice.git
cd Nyanko-Voice
npm install
npm run dev        # Vite dev server + Electron with hot reload
npm run typecheck  # TypeScript check
npm run build      # build the renderer into dist/
npm start          # run Electron against the built dist/
npm run package    # build + package release\Nyanko-Voice-Changer-1.0.0-portable.exe
npm run icon       # regenerate build/icon.svg and build/icon.png
```

Project layout:

| Path | Purpose |
| --- | --- |
| `electron/main.cjs` | Electron main process: window, IPC handlers, first-run engine setup, single-instance lock |
| `electron/preload.cjs` | `contextBridge` API exposed to the renderer as `window.nyanko` |
| `electron/engine.cjs` | Engine sidecar manager: spawn on a free port, health check, REST proxy, WebSocket event forwarding, uploads, restart, shutdown |
| `src/` | React renderer: pages (`VoicesPage`, `AudioPage`, `SettingsPage`), components, Zustand store, types |
| `engine/vcclient-3.0.2-windows-x86_64/` | Bundled VC Client v3.0.2 server (sidecar) and DirectML 1.15.4 runtime |
| `docs/vcclient-api.md`, `docs/vcclient-server-README.md` | Reference documentation for the engine's REST/WebSocket API and command-line options (Japanese, as published upstream) |
| `scripts/` | Dev launcher (`dev.mjs`) and icon generator (`make-icon.mjs`) |

The renderer never contacts the engine directly: REST calls, file uploads and icon binaries are proxied over IPC, and engine status events arrive through the main process. Set `NYANKO_ENGINE_DIR` to override the engine folder (useful for testing a different VC Client build) and `NYANKO_DATA_DIR` to force a specific data folder.

**Portable data mode** is implemented in `electron/main.cjs` (`setupDataPaths`). A packaged app resolves its data folder as follows: the folder of the portable exe (`PORTABLE_EXECUTABLE_DIR`) + `NyankoData`, or — for an unpacked build such as `release\win-unpacked` — `NyankoData` next to the exe. If that folder is not writable, the app falls back to `%APPDATA%\Nyanko Voice Changer`. On first use it copies an existing profile library (`engine-data`, `nyanko-config.json`, `Local Storage`) into `NyankoData`, staging the copy under `.engine-data.migrating` and renaming it when complete so an interrupted copy is retried on the next launch.

When packaging, `engine/vcclient-3.0.2-windows-x86_64` is copied into the app's `resources/engine` folder as `extraResources`, so the portable exe is self-contained (including `DirectML.dll`).

## Credits and licenses

- **VC Client v3.0.2** by w-okada — MIT License — <https://github.com/w-okada/voice-changer>. The bundled engine includes its `LICENSE.txt` and `THIRD-PARTY-LICENSES.txt`.
- **Microsoft DirectML 1.15.4** — the bundled `DirectML.dll` comes from the `Microsoft.AI.DirectML` NuGet package and replaces the older DirectML shipped with Windows, which lacks operators required by the engine's GPU graph. Microsoft's license permits redistribution inside applications; see `engine/vcclient-3.0.2-windows-x86_64/DirectML-LICENSE.txt`.
- **RVC (Retrieval-based Voice Conversion)** — <https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI>.
- **Sample voices** — provided by VC Client's official samples endpoint and downloaded only when you click **Download**; each sample keeps its own author and terms of use.
- **VB-CABLE** by VB-Audio — optional, free, and installed separately by you; it is not bundled with Nyanko Voice Changer.
- Built with Electron, React, Vite, Tailwind CSS, Zustand, lucide-react, and the Inter and Outfit typefaces (via Fontsource).
- Nyanko Voice Changer's own code is MIT-licensed (see [LICENSE](LICENSE)). Cat icon and UI © Nyanko Gaming.

## Disclaimer

Nyanko Voice Changer is an independent project and is not affiliated with MagicMic, VC Client, or any voice model creator. Only use voice models you have permission to use, and follow each model's license or terms. You are responsible for how you use voice conversion — do not impersonate or deceive others.

## Links

- GitHub: <https://github.com/NyankoGaming/Nyanko-Voice>
- YouTube: <https://www.youtube.com/@NyankoGaming>
- Support Nyanko: <https://ko-fi.com/nyankogaming/tip>
- Found a bug or have an idea? [Open an issue](https://github.com/NyankoGaming/Nyanko-Voice/issues).
