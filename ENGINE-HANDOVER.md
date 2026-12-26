# Historical engine handover

This document records the earlier Point & Click Engine. References to its game
folders, artwork, tools, and tags describe that workspace. For current setup
see [the README](README.md) and [the game contract](GAME-CONTRACT.md).

## What the engine is
- An HTML5 canvas engine for Rise of the Dragon–style point-and-click adventures, at 960×600 (480 px scene and a verb/inventory panel).
- A game is a folder of plain JS files plus assets. `build.ps1` packs it into **one self-contained HTML file** with every asset inlined.
- `build-steam.ps1` wraps that HTML in Electron and produces Windows and Linux (SteamOS) builds.

## Features in v1.0
| Area | What's included |
|---|---|
| Scenes | Painted backgrounds with patches and variants, walk bounds, perspective scale, tint, darkness, wet reflections, animated lights. Scenes can override player lighting with `plit`. |
| Characters | Sprite sheets and single-frame sprites, mirroring with `face`, rim lighting with `litFig`, walk cycle. |
| Interaction | Verbs (look, take, use, talk…), inventory with item-on-hotspot use, dialogue trees with conditional options, keypad and text input prompts. |
| Speech | Speech bubbles with speaker anchors. Three text speeds: Normal, Slow and Click (waits for a click or Space). A dialogue log keeps the last 200 lines. |
| Pause menu | Opened with Esc or ☰. Contains: text speed, language, quick save plus 3 save slots, load, dialogue log, resume, quit to title, and quit to desktop (Electron only). Quitting asks for a second click to confirm. |
| Localization | English and Swedish out of the box. Languages come from the `LP` list, translations from `SV`/`NM`/`SCNAME`. Switch with the L key or from the menu. |
| Effects | Rain, steam, neon flicker, glow, vignette, background baking. `cityModel()`/`drawCity()` draws a procedural night skyline. |
| Audio | Optional `window.GameAudio` hook: music per scene, sound effects, jukebox, mute (M key). |
| Desktop | Electron 45 wrapper: fullscreen with F11 or Alt+Enter, Ctrl+Q to quit, and `--no-sandbox` for SteamOS. |

## Change log in this version
1. The engine and game content were split; the engine has no Neon Rain code in it (`2c6624e`).
2. Added text speed, the dialogue log and save/load (`3454e89`).
3. Added the procedural city renderer. A 3D street renderer was tried and then reverted because it ran too slowly (`3cf85f7` → `dccda19`).
4. Language selection moved into the pause menu, and the quit buttons were added (`bae0137`, `7749e9c`).

## Rules for game code
- Every file is concatenated into one script. Game code may call engine **functions** at load time, but may use engine state (`S`, `LANG`, `VERBS`) only inside functions.
- Keep all progress in `S.f` (flags) and `S.inv`, otherwise save games will miss it.
- Saving is blocked while a line is playing, because speech callbacks can't be serialized.
- Sprites should natively face right; `face:-1` mirrors them.

## Toolchain
- PowerShell 7 is required. `gh` is needed for the first Electron download, which is cached in `.electron-cache`.
- `tools/` has the asset pipeline: `img.ps1` and `key.cs` for green-screen keying and alpha cleanup, and `build_sheet.ps1`/`build_idle.ps1` for sprite sheets. `ffmpeg.exe` and `ffprobe.exe` are kept local only and are not in Git.
- No Node or Python is needed.

## Starting a new game
1. Copy `games/neon-rain` to `games/<new>`.
2. Edit `game.json` and the `GAME` object.
3. Replace the assets.
4. Run `.\build.ps1 -Game <new>`.
5. Run `.\build-steam.ps1 -Game <new> -Name <ExeName>`.

## Known limitations
- Content lives in JS, not in data files.
- No gamepad support; on the Steam Deck it relies on the Web Browser controller layout.
- Saves use `localStorage`, so they stay on each machine and Steam Cloud doesn't sync them.
- A large build (about 150 MB zipped) is mostly Electron itself.

## Historical ideas
- Add gamepad and Steam Deck controls.
- Move scenes, items and dialogue to JSON.
- Add a `new-game.ps1` template generator.
- Optionally, integrate Steamworks for achievements and cloud saves.

## v2.0 Ashworth 4K Animation & Streaming Architecture (2026-11-28)
- **Native 4K (`3×`) Character Sprite Sheets (`pcChar` in `editor\js\export.js` & `games\ashworth\content.js`)**:
  - Upright character cells run at `414×708` (`ax = 207, ay = 696`, `targetFigH = 612 px` standing / `468 px` seated) and wide collapse/attack cells run at `828×708` (`ax = 414, ay = 696`), delivering 1:1 native pixel crispness on 2K and 4K displays (`K = 3.6`).
  - `pcChar` dynamically inspects `(im.naturalWidth || im.width) / (o.cols * o.cw)` so `1×`, `2×`, and `3×` sheets render at identical logical room coordinates (`960×480` scene).
- **On-Demand Lazy Sprite Loading & LRU GPU Texture Eviction (`engine\gfx.js` & `engine\walk.js`)**:
  - `SPR(src)` creates image objects lazily on first draw (`ensureSprLoaded`), `warmSceneSprites(scId)` prefetches the current room's character sheets (`idle`, `walk`, `talk`, `turn_front`, `turn_back`, `idle_back`), and `touchSpr()` enforces an LRU cap (`SPR_LRU_MAX = 80` active textures, `~350 MB` VRAM) by evicting cold off-scene textures (`img.src = ''`).
  - `build.ps1` automatically switches to external asset streaming (`window.ASSET = p => '../games/<game>/assets/' + p`) when a game's `assets/` folder exceeds `50 MB`, keeping `dist\ashworth.html` compact (`1.48 MB`) and instant to load.
- **Non-Linear Frame-Stepping State Machines & Automatic Turn/Sit Transitions (`pcAnim` & `engine\cine.js`)**:
  - Zero 2D affine warping or 2D mouth-oval splicing is used anywhere in the pipeline.
  - Full-body states (`STATE_SEQS` in `pcAnim`) and close-up dialogue portraits (`CU_SPEAK_SEQ` / `CU_IDLE_SEQ` in `engine\cine.js`) step through curated non-linear frame sequences (`[0, 3, 6, 2, 5, 10, 11, ...]`) for lifelike, non-repetitive acting.
  - `pcAnim` automatically inserts one-shot transition animations when a character changes facing direction (`turn_front` for `S↔D`, `turn_back` for `S↔U`), uses `idle_back` when stopped facing `U`, and plays `sit_to_stand` when rising from `sit_side`, `sit_front`, or `sit_back`.
- **Unified Photorealistic Cast & Asset Sync Pipeline**:
  - All 15 characters (`1,010` 4K sheets) are unified under the photorealistic 1920s style with right-facing (`+90°`) side profiles, standardized `828×708` (`cw = 276`) wide collapse/attack states (`dead`, `die_blunt`, `die_drown`, `die_poison`, `die_burn`, `attack`), and synchronized asset outputs across `art\estate\anim\`, `games\ashworth\assets\img\`, and all hashed `PCIMG` filenames in `games\ashworth\content.js`.

## v2.1 Pure Gen-1 40-Scene Environment & Detail-Map Retrospective (2026-11-30)
- **Coordinate Space & Master Frame Sync (`1376×768` → `960×480`)**:
  - Approved master renders live in `art\estate\new_renders\*_EE_Master.png` (`1376×768` lossless PNG) and map to the logical `960×480` scene space (`scaleX = 960/1376`, `scaleY = 480/768`).
  - Every approved master frame must be synced to three locations: `art\estate\<FrameName>.png` (editor & `tools\geo_overlay.ps1`), `games\ashworth\assets\img\<lowercase>.png` (runtime background asset), and `ESTATE_ART` in `editor\js\estate.js`.
- **Multi-Layer Foreground Occlusion Masks (`base` + `layer: 1..8`)**:
  - In `art\estate\geo\<key>.json`, each foreground mask's `base` (Y-sort threshold in `0..480`) must sit at the floor-contact line of the occluding furniture so characters walking behind `y < base` are occluded (`layer: 1` closest to camera, `layer: 8` farthest) while standing in front (`y >= base`) renders the character cleanly on top.
  - Sitting (`sit`, `sit_back`, `sit_side`) and sleeping (`sleep`) spots require matching foreground masks on chair backs, armrests, and bed footboards/posts so seated or sleeping characters tuck naturally into the furniture.
- **Override Hygiene (`art\estate\geo\user\overrides.json`)**:
  - `Ovr.apply()` in `editor\js\overrides.js` overwrites scene `walk`, `blocks`, `masks`, `y0`/`y1`/`s0`/`s1`, and hotspot polygons on top of `ESTATE_GEO`. Whenever a scene's `art\estate\geo\<key>.json` is re-authored for a new master render, any stale entry for `<key>` in `art\estate\geo\user\overrides.json` must be removed so legacy geometry does not overwrite the new detail map.
- **Lossless Project Compilation (`games\ashworth\ashworth.pcproj.json`)**:
  - Always use Node (`JSON.parse` / `JSON.stringify` + `vm` running `buildEstateSample()` and `compileProject("files")`) rather than PowerShell `ConvertFrom-Json` (which fails on case-variant keys in `P.strings`).
  - In `editor\js\model.js`, sheets in `P.sheets` are keyed by `s.board` (`'world'`, `'cast'`, `'items'`, `'quests'`, `'dialogue'`, `'anim'`). Remapping `buildEstateSample()` node IDs to existing `ashworth.pcproj.json` node IDs by `n.data.key` preserves all existing dialogue graphs, case motives/means, NPC agendas, and character animation state machines (`40 scenes, 0 warnings`).



