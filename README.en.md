<div align="center">

<img src="docs/media/banner.jpg" alt="Dạ Nguyệt Sát Thủ" width="100%" />

# Dạ Nguyệt Sát Thủ

**A top-down action roguelite · Web · Windows · Android**

[Tiếng Việt](README.md) &nbsp;|&nbsp; [English](README.en.md)

<a href="https://github.com/leepluss/DaNguyetSatThu/releases/tag/v0.0.1"><img alt="Release" src="https://img.shields.io/github/v/release/leepluss/DaNguyetSatThu?style=flat-square&label=release&color=BB464B" /></a>
<a href="https://github.com/leepluss/DaNguyetSatThu/releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/leepluss/DaNguyetSatThu/total?style=flat-square&label=downloads&color=2EA043" /></a>
<img alt="Platforms" src="https://img.shields.io/badge/platforms-Web%20%7C%20Windows%20%7C%20Android-6E7681?style=flat-square" />
<a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-6E7681?style=flat-square" /></a>

<br/>

<a href="https://github.com/leepluss/DaNguyetSatThu/releases/download/v0.0.1/DaNguyetSatThu-0.0.1-portable.exe"><img alt="Download for Windows" src="https://img.shields.io/badge/Windows-Download%20(125%20MB)-0078D4?style=for-the-badge&logo=data:image/svg%2bxml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCI%2BPHBhdGggZmlsbD0id2hpdGUiIGQ9Ik0zIDNoOC40djguNEgzek0xMi42IDNIMjF2OC40aC04LjR6TTMgMTIuNmg4LjRWMjFIM3pNMTIuNiAxMi42SDIxVjIxaC04LjR6Ii8%2BPC9zdmc%2B" /></a>
<a href="https://github.com/leepluss/DaNguyetSatThu/releases/download/v0.0.1/DaNguyetSatThu-Android.apk"><img alt="Download for Android" src="https://img.shields.io/badge/Android-Download%20(29.9%20MB)-3DDC84?style=for-the-badge&logo=android&logoColor=white" /></a>
<a href="https://github.com/leepluss/DaNguyetSatThu/releases/tag/v0.0.1"><img alt="Release notes v0.0.1" src="https://img.shields.io/badge/Release%20notes-v0.0.1-24292F?style=for-the-badge&logo=github&logoColor=white" /></a>

<br/><br/>

<img src="docs/media/gameplay.gif" alt="Gameplay" width="780" />

<sub>🎬 Watch the full 42-second clip with sound: <a href="docs/media/gameplay.mp4">gameplay.mp4</a></sub>

<br/><br/>

| 🗺 **3 chapters · 9 stages** | 👹 **20 enemy types · 3 bosses** | 🔊 **118 SFX synthesized in code** | 🤝 **4-player LAN co-op** |
|:---:|:---:|:---:|:---:|

[About](#-about) · [Download](#-download) · [Screenshots](#-screenshots) · [Features](#-features) · [Engineering](#-engineering-highlights) · [Architecture](#-architecture) · [Controls](#-controls) · [Development](#-development) · [License](#-license-and-credits)

</div>

---

## 📖 About

> *A thousand years ago, the Eclipse bit off half of the moon. The shard fell and pierced the earth, leaving the Abyss.*

You play **Dạ Liêm**, a dual-blade assassin bearing the forbidden Blood Moon Seal, cutting a path down through the floors of the Abyss.
Each run is 10 combat rooms: clear the enemies, pick 1 of 3 boons, then face a two-phase boss. Between runs you return to the
campfire to upgrade gear, unlock the Moon Sigil tree and push deeper.

```
 Camp ─► Stage select ─► 10 rooms: clear → pick a boon ─► Boss ─► Results
   ▲                                                                │
   └──────────── gear · sigils · chests · codex · memories ◄────────┘
```

This is a solo project covering the full life cycle of a game: gameplay design, engine and UI programming, sound design,
asset pipeline tooling, automated testing and packaging for three platforms.

## 📥 Download

> [!TIP]
> **Latest release: [v0.0.1](https://github.com/leepluss/DaNguyetSatThu/releases/tag/v0.0.1)**. Windows and Android builds are ready to download and play.
> See the [release notes](https://github.com/leepluss/DaNguyetSatThu/releases/tag/v0.0.1) or [all releases](https://github.com/leepluss/DaNguyetSatThu/releases).

| Platform | File | Size | How to install |
|---|---|:---:|---|
| 🖥 **Windows 10/11** (64-bit) | [`DaNguyetSatThu-0.0.1-portable.exe`](https://github.com/leepluss/DaNguyetSatThu/releases/download/v0.0.1/DaNguyetSatThu-0.0.1-portable.exe) | 125 MB | Double-click to run, no installation. If SmartScreen warns you, choose **More info → Run anyway** |
| 📱 **Android 8.0+** | [`DaNguyetSatThu-Android.apk`](https://github.com/leepluss/DaNguyetSatThu/releases/download/v0.0.1/DaNguyetSatThu-Android.apk) | 29.9 MB | Open the file, allow installs from unknown sources, then install |
| 🌐 **Browser** | [Source code (ZIP)](https://github.com/leepluss/DaNguyetSatThu/archive/refs/heads/main.zip) | | Follow the [guide below](#play-in-the-browser) |

<details>
<summary><b>SHA-256 checksums</b></summary>
<br/>

| File | SHA-256 |
|---|---|
| `DaNguyetSatThu-0.0.1-portable.exe` | `ebec43b439d75b5320fe6bb02b69469ab15bc3f974c37eca20f7ef85aa7445a5` |
| `DaNguyetSatThu-Android.apk` | `2731e69810570bddf865fefb4c39c08fcf3b68ec1d1053089527d9720b8d0a33` |

On Windows, open PowerShell in the folder with the file, run `Get-FileHash <file name>` and compare with the table.

</details>

### Play in the browser

> [!NOTE]
> There is no online build yet. You run the game on your own computer. The setup is needed only once.

1. **Install Node.js.** Download the **LTS** version from [nodejs.org](https://nodejs.org) and install it like any other program.
2. **Download the game.** Get the [source code (ZIP)](https://github.com/leepluss/DaNguyetSatThu/archive/refs/heads/main.zip) and **extract** it. Don't run it from inside the ZIP.
3. **Start the game.** In the extracted folder:
   - **Windows**: double-click `play.bat`. If Windows shows *"Windows protected your PC"*, choose **More info → Run anyway**.
   - **macOS**: right-click `play.command` and choose **Open**. If it won't run, open Terminal, type `chmod +x ` (with a trailing space), drag `play.command` into the window and press Enter.
   - **Linux**: open a terminal in that folder and run `bash play.command`.
4. **Wait for the first run.** The console window downloads the libraries (about 800 MB, internet required) and builds the game in a few minutes. Your browser then opens the game. **Chrome** or **Edge** is recommended.
5. **Play.** Keep the console window open while playing, and close it to quit. Next time just double-click again, and the game starts much faster.

<details>
<summary><b>Play on a phone or tablet</b></summary>
<br/>

1. Start the game on your computer as above. The phone and the computer must be on **the same Wi-Fi network**.
2. In the console window, find the `Network:` line, for example `http://192.168.1.5:4173/`.
3. Open that address in Chrome (Android) or Safari (iPhone, iPad).
4. If Windows asks whether Node.js may access the network, choose **Allow access**. Otherwise the phone can't connect.

</details>

<details>
<summary><b>Troubleshooting</b></summary>
<br/>

| Problem | Fix |
|---|---|
| The window says Node.js is not installed | Install Node.js from step 1, close the window and run `play.bat` again |
| An error appears while downloading libraries | Check your connection, delete the `node_modules` folder in the game folder (if present) and run again |
| The browser doesn't open by itself | Copy the address from the `Local:` line (for example `http://localhost:4173/`) into your browser |
| Progress is missing after restarting | Saves belong to the address in the browser. If port 4173 is busy, the game runs on another port (4174, 4175...) with a separate save. Close old game windows and start again, or use **Settings → Save file → Export / Import** to move your progress |
| The game is slow or stutters | Lower the quality in **Settings → Graphics** |

</details>

## 📸 Screenshots

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/shot-menu.jpg" alt="Main menu" width="100%" /><br/>
      <b>Main menu</b><br/>
      <sub>Crossfading ink-painting backdrops, embers, hover effects</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/shot-combat.jpg" alt="Combat" width="100%" /><br/>
      <b>Combat</b><br/>
      <sub>Combo counter, cooldown rings, ultimate gauge</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/shot-camp.jpg" alt="Camp" width="100%" /><br/>
      <b>Camp</b><br/>
      <sub>NPCs, power rating, upgrade panels</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/shot-gear.jpg" alt="Equipment" width="100%" /><br/>
      <b>Equipment</b><br/>
      <sub>6 slots, 5 rarities, quick equip, quick salvage</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/shot-stage.jpg" alt="Stage select" width="100%" /><br/>
      <b>Stage select</b><br/>
      <sub>Room route, badge conditions, milestone rewards</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/shot-story.jpg" alt="Story comics" width="100%" /><br/>
      <b>Story comics</b><br/>
      <sub>Prologue and chapter introductions</sub>
    </td>
  </tr>
</table>

<p align="center"><img src="docs/media/screens.jpg" alt="Combat highlights" width="100%" /></p>

<sub>The game UI is in Vietnamese by default. English can be selected in Settings → Language.</sub>

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">

**⚔️ Combat**
- 4-hit combo, invulnerable dash, 3 skills and the Blood Eclipse ultimate
- Backstabs, mark-and-execute, combo milestones
- Regular enemies, elites and two-phase bosses with intro cut-ins
- Auto battle on cleared stages: the AI dodges, uses skills and picks boons

**🗺️ Progression**
- 3 chapters: Rừng Rễ Đen (Black Root Forest), Hang Tinh Thể (Crystal Cave), Thành Chìm (Sunken City)
- In-run boons: skill variants, elemental orbs, stat boosts
- Each stage has its own traits and 3 badge conditions
- 20 Abyss Depth levels after beating the campaign

</td>
<td width="50%" valign="top">

**🏕️ Between runs**
- 6 gear slots, 5 rarities, character look changes with equipped gear
- 17-node Moon Sigil tree across 6 branches
- Chests with pity, an enemy codex, 21 memory fragments
- IndexedDB saves with file export and import to move between devices

**🎨 Presentation**
- Toon shading with ink outlines to match the ink-painted comics
- Grayscale VFX textures tinted at runtime by a gradient-map shader
- Story comics, campfire dialogue, first-time tutorial
- Vietnamese and English UI

</td>
</tr>
</table>

## 🧠 Engineering Highlights

<table>
  <tr>
    <td width="30%" valign="top"><b>🎯 Deterministic simulation</b></td>
    <td valign="top">Game rules run at a fixed <b>60 Hz</b> step with a seeded RNG and <b>no DOM or Babylon imports</b>. A dedicated <code>tsconfig</code> and a boundary test enforce this. The same simulation powers the game, headless tests in Node, a balance simulator and network co-op.</td>
  </tr>
  <tr>
    <td valign="top"><b>📡 Serverless LAN co-op</b></td>
    <td valign="top">Up to 4 players over <b>WebRTC DataChannel</b>. The connection info (SDP) is compressed to about <b>120 characters</b> so it fits in a <b>QR code</b>: scan it to join, with no signaling server or STUN. The host runs the only simulation and sends <b>delta-compressed snapshots 30 times per second</b>.</td>
  </tr>
  <tr>
    <td valign="top"><b>💥 Data-driven game feel</b></td>
    <td valign="top">Every move is data: active frames, hit shapes, cancel windows, input buffering. <b>Per-entity hitstop</b>, accumulated camera shake, damage numbers and three-phase enemy telegraphs all react to events, so combat pacing can be tuned without touching logic.</td>
  </tr>
  <tr>
    <td valign="top"><b>🔊 Procedural audio, adaptive mix</b></td>
    <td valign="top"><b>118 SFX synthesized entirely in code</b> (Python DSP, fixed seeds, automatic checks for clipping, clicks, DC offset and loop seams). UI sounds are synthesized at runtime with the <b>Web Audio API</b>. Music crossfades between areas, ducks on finishing blows and boss kills, and gets a low-pass filter plus a heartbeat at low health. Sword swing pitch follows the combo.</td>
  </tr>
  <tr>
    <td valign="top"><b>🧰 Automated asset pipeline</b></td>
    <td valign="top">Node (glTF-Transform, meshoptimizer) and Python (Pillow, numpy, scipy) scripts normalize models, attach weapons, trim animations, pack texture atlases, recolor enemies per chapter, and process VFX textures and UI art.</td>
  </tr>
  <tr>
    <td valign="top"><b>📦 One codebase, three platforms</b></td>
    <td valign="top">An offline <b>PWA</b> with a hand-written service worker, a portable Windows EXE via <b>Electron</b> and an Android APK via <b>Capacitor</b>. Keyboard, mouse and touch input, with three graphics quality levels.</td>
  </tr>
  <tr>
    <td valign="top"><b>✅ Code quality</b></td>
    <td valign="top">The strictest TypeScript settings (<code>exactOptionalPropertyTypes</code>, <code>noUncheckedIndexedAccess</code>), <b>653 Vitest tests</b> in 68 files, and GitHub Actions CI that typechecks, tests and builds on every push.</td>
  </tr>
</table>

**Tech stack**

<p>
  <img alt="Babylon.js" src="https://img.shields.io/badge/Babylon.js-9-BB464B?style=flat-square&logo=babylondotjs&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" />
  <img alt="Web Audio API" src="https://img.shields.io/badge/Web%20Audio-API-E8590C?style=flat-square&logo=data:image/svg%2bxml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCI%2BPHBhdGggZmlsbD0id2hpdGUiIGQ9Ik0zIDloNGw1LTR2MTRsLTUtNEgzeiIvPjxwYXRoIGZpbGw9Im5vbmUiIHN0cm9rZT0id2hpdGUiIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBkPSJNMTUuNSA4LjVhNSA1IDAgMCAxIDAgN00xOC41IDUuNWE5IDkgMCAwIDEgMCAxMyIvPjwvc3ZnPg%3D%3D" />
  <img alt="WebRTC" src="https://img.shields.io/badge/WebRTC-DataChannel-333333?style=flat-square&logo=webrtc&logoColor=white" />
  <img alt="PWA" src="https://img.shields.io/badge/PWA-offline-5A0FC8?style=flat-square&logo=pwa&logoColor=white" />
  <img alt="Electron" src="https://img.shields.io/badge/Electron-Windows-47848F?style=flat-square&logo=electron&logoColor=white" />
  <img alt="Capacitor" src="https://img.shields.io/badge/Capacitor-Android-119EFF?style=flat-square&logo=capacitor&logoColor=white" />
  <img alt="Vitest" src="https://img.shields.io/badge/Vitest-653%20tests-6E9F18?style=flat-square&logo=vitest&logoColor=white" />
  <img alt="Python" src="https://img.shields.io/badge/Python-asset%20tools-3776AB?style=flat-square&logo=python&logoColor=white" />
</p>

## 🧩 Architecture

Everything you see and hear only reacts to events emitted by the simulation. That makes co-op a matter of sending input
one way and state the other way.

```mermaid
flowchart LR
  input["input/<br/>keyboard, mouse, touch"] -->|InputCommand| sim
  net["net/<br/>WebRTC co-op"] -->|InputCommand from peers| sim
  sim["sim/ + data/<br/>fixed 60 Hz step<br/>seeded RNG, no DOM"] -->|SimEvent| bus((event bus))
  bus --> render["render/<br/>Babylon scene"]
  bus --> vfx["vfx/"]
  bus --> audio["audio/"]
  bus --> ui["ui/<br/>HTML HUD"]
  sim -->|WorldSnapshot| net
  meta["meta/<br/>saves, gear, sigils"] --> sim
```

<details>
<summary><b>Project structure</b></summary>
<br/>

| Folder | Contents |
|---|---|
| `src/sim` | Pure game rules: entities, combat, enemy AI, run flow |
| `src/data` | Every tunable number: moves, enemies, boons, stages, gear, sigil tree, story text |
| `src/render` | Babylon scene, characters, animation blending, arenas, camp, ink outlines |
| `src/vfx`, `src/audio` | Visual and audio effects driven by `SimEvent` |
| `src/ui` | HUD, menus, camp panels, localization, UI effects |
| `src/input` | Merges keyboard, mouse and touch into one `InputCommand` per player |
| `src/net` | Co-op sessions, SDP compression, delta snapshots, QR codes |
| `src/meta` | Save files, loot, chests, progression |
| `src/game` | Wires the layers together, main loop, auto battle |
| `public/assets` | Models, music, SFX, textures, comics, UI art |
| `tools/` | Asset pipeline and balance simulator |
| `sandbox/` | Standalone test pages for VFX, HUD, camp, co-op and the model viewer |
| `electron/`, `android/` | Windows and Android packaging shells |

More detail (in Vietnamese): [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

</details>

## 🎮 Controls

| Action | Keyboard & mouse | Touch |
|---|:---:|:---:|
| Move | <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or arrow keys | Left virtual stick |
| Attack (hold to keep attacking) | Left mouse button | Attack button |
| Dash | <kbd>Space</kbd> | Dash button |
| Skills | <kbd>Q</kbd> <kbd>E</kbd> <kbd>R</kbd> | Skill buttons |
| Blood Eclipse ultimate | <kbd>F</kbd> | Ultimate button |
| Show collected boons | <kbd>Tab</kbd> | |
| Auto battle (on cleared stages) | <kbd>T</kbd> | Auto button |
| Pause, settings | <kbd>Esc</kbd> | Pause button |
| At camp: Gear, Moon Sigil, Chests, Codex, Depart | <kbd>C</kbd> <kbd>N</kbd> <kbd>B</kbd> <kbd>J</kbd> <kbd>F</kbd> | Tap the buttons |

## 💻 Development

Requires Node 22 or newer.

```bash
git clone https://github.com/leepluss/DaNguyetSatThu.git
cd DaNguyetSatThu
npm install
npm run dev          # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run dev:lan` | HTTPS dev server on the LAN (port 5182) so phones can scan the co-op QR code |
| `npm test` | Unit and simulation tests |
| `npm run typecheck` | Typecheck everything, plus the DOM-free simulation on its own |
| `npm run build` | Typecheck, then build to `dist/` |
| `npm run preview` | Serve the `dist/` folder |
| `npm run build:exe` | Package the portable Windows EXE |
| `npm run build:apk` | Package the Android APK (requires the Android SDK and a JDK) |

URL parameters: `?seed=123` fixes the layout, `?run` skips the camp, `?trial` opens the combat sandbox, `?debug` enables the tuning panel.

## 📄 License and Credits

- **Source code**: [MIT](LICENSE), copyright leepluss.
- **Art, models, textures and SFX made for this game**: owned by the author and not covered by the MIT license.
- **Models and music**: CC0 assets by KayKit (Kay Lousberg), Quaternius, Tennessippi, the Meshy community and OpenGameArt authors.
- **SFX**: synthesized in code in [`tools/sfx/`](tools/sfx/README.md).
- **Comics, codex art, UI art, VFX textures**: made for this project with GPT Image (OpenAI), processed by scripts in `tools/`.

The full list with authors, source links and the license of every file: [docs/ASSET_CREDITS.md](docs/ASSET_CREDITS.md) (in Vietnamese).

## 👤 Author

<table>
  <tr>
    <td>
      <b>Lê Văn Phú</b> · Game Developer<br/>
      <sub>Gameplay design, programming, audio and asset pipeline</sub><br/>
      <a href="https://github.com/leepluss">github.com/leepluss</a>
    </td>
  </tr>
</table>

<div align="center">
<br/>
<sub>If you like the project, consider giving the repo a ⭐.</sub>
</div>
