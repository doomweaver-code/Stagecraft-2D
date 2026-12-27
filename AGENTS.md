# Stagecraft 2D

This repository contains Stagecraft Studio, a reusable HTML5 Canvas adventure engine,
three example games, and an optional Electron launcher. Keep shared behavior in
`engine/` and game-specific scenes, puzzles, and artwork in the game project.

## Project map

| Path | Where to work |
| --- | --- |
| `README.md`, `CONTRIBUTING.md` | Getting started, project boundaries, and contribution checks |
| `studio/showcase.html`, `studio/js/tour.js` | Interactive vector layer demo and 20 practice lessons. Keep practice sessions isolated from normal autosaves |
| `studio/guide.html` | Editor walkthrough, interactive sprite reference, and export checklist |
| `ROADMAP.md` | Proposed milestones and acceptance criteria. Mark items complete only after verification |
| `LICENSE.md` | MIT terms and copyright notice to retain in distributions |
| `.github/workflows/checks.yml`, `tests/check-builds.cjs` | GitHub Actions and built HTML checks |
| `GAME-CONTRACT.md` | Required globals, game hooks, controls, and scene formats |
| `ENGINE-HANDOVER.md` | Historical design notes. Some paths refer to the Ashworth Estate workspace |
| `build.ps1` | Web build, script order, asset handling, and output paths |
| `build-play.ps1`, `play/index.html` | Build and package the browser launcher and three offline games. Share only the generated play ZIP |
| `games/the-ledger/game.json` | Sample title and ordered script list |
| `games/the-ledger/content.js` | Generated legacy export. Studio's harbour sample is defined in `studio/js/sample.js`. Check the folder and save ID before replacing the export |
| `games/starter/` | First Light. Edit `starter.pcproj.json` in Studio and export `game.json` and `content.js` together |
| `games/neon-rain/` | Complete MIT example. Edit the original scripts and assets, then run `node games/neon-rain/make-example.cjs` to refresh `example.js` |
| `studio/js/neon-rain.js` | Scripted project loader, inspector source links and compiler for the separate `neon_rain_remix` export |
| `games/neon-rain/guide.html`, `docs/neon-rain/` | Illustrated tutorial and screenshots |
| `studio/index.html`, `studio/editor.css` | Editor layout, styles, and script loading order |
| `studio/js/app.js`, `util.js`, `model.js` | Editor lifecycle, save/open, helpers, project schema, and history |
| `studio/js/graph.js`, `forms.js`, `scene.js`, `tables.js` | Boards, inspectors, scene editing, tables, and playtest controls |
| `studio/js/scan.js`, `validate.js` | Project analysis and validation |
| `studio/js/starter.js`, `sample.js` | New project factory and built-in samples |
| `studio/js/export.js`, `studio/playtest.html` | Compile projects for folder/ZIP export and live engine previews |
| `studio/export-checks.cjs` | Export round trips, unique asset paths, and preview checks |
| `engine/shell.html` | HTML template with `{{TITLE}}`, `{{AUDIO}}`, and `{{SCRIPT}}` insertion points |
| `engine/gfx.js`, `engine/city.js` | Canvas, sprites, backgrounds, lighting, effects, and procedural city rendering |
| `engine/core.js` | State, input, verbs, hotspots, speech, localization, audio, and updates |
| `engine/walk.js` | Walkable surfaces, pathfinding, falling, and camera movement |
| `engine/sim.js`, `engine/rel.js` | Clock, NPC schedules, witnesses, relationships, and secrets |
| `engine/case.js`, `engine/det.js`, `engine/ded.js` | Case generation, detective profiles, deductions, and accusations |
| `engine/act.js`, `engine/chase.js`, `engine/cine.js` | Object interactions, pursuits, and cutscenes |
| `engine/ui.js`, `engine/deco.js` | In-game interface, rendering, and optional Art Deco skin |
| `engine/menu.js` | Pause menu, settings, dialogue log, and save/load slots |
| `engine/adbg.js` | Animation debugger. Use F4 in games with sprite animation |
| `engine/boot.js` | Startup and background loading |
| `wrapper/main.js`, `wrapper/package.json` | Electron window, shortcuts, and launcher metadata |
| `build-steam.ps1` | Windows and Linux packaging. Regenerates the staged app manifest |
| `dist/`, `.electron-cache/` | Ignored build output and downloaded Electron archives. Make changes in source |

## Sprite work

- Start with [the editor guide](studio/guide.html) for board-driven characters.
  For scripted Neon Rain characters, read [the mapping guide](games/neon-rain/guide.html)
  and inspect `assets.js`, `characters.js`, and `scenes.js` in that game.
- Prefer supplied character references. When available, use `imagegen` for
  original character art or transparent poses. For a rigged Blender model,
  keep the camera, scale, lighting and ground plane fixed across renders.
  These tools are optional. Check the installed skill descriptions before use.
- `skill-creator` is for authoring a reusable skill if requested.
  `work-pets:create-pet` targets ChatGPT pets and `ashworth-design-evolution`
  covers gameplay design reviews. Neither is required for Stagecraft sprites.
- Keep each animation in a regular grid of equal transparent cells. Record
  frame size, columns, valid count, fps, playback, facing and foot anchor.
  Check for clipped limbs, stray backgrounds, padding frames and foot drift.
- Verify state fields in `studio/js/model.js`, preview in `studio/js/forms.js`,
  and playback in `studio/js/export.js`. Test idle and movement in Play and
  in an exported build. Use F4 for Studio state machines. Preserve the example
  originals and save experiments under a separate project ID.

## Runtime conventions

- Keep Studio preview and web builds aligned. When adding runtime files, review
  both `build.ps1` and `studio/playtest.html`. Preserve existing project files
  when changing Studio defaults. Exercise both preview and exported scripts.
- Use `Export.folder()` for disk paths and preserve the separate game ID.
  Keep asset names unique even when two source files share a basename.

- Read `GAME-CONTRACT.md` before changing game-facing APIs. Keep optional systems
  inactive for games that omit their configuration. Preserve floor-line movement
  for scenes without walk polygons.
- The main script shares one global scope. `build.ps1` inserts graphics and city
  helpers first, then the game's scripts in manifest order, then the remaining
  engine files from `core.js` through `boot.js`. Register new files in the
  appropriate list and check for name collisions. Access `S`, `LANG`, and
  `VERBS` inside callbacks after initialization.
- Store puzzle flags in `S.f` and inventory in `S.inv` so progress survives
  save/load. Keep `GAME.id` stable because it identifies stored game data.
- Use literal `ASSET('path/to/file.png')` calls with single quotes in game
  scripts and audio. Paths are relative to the game's `assets/` directory.
  Above 50 MB of assets, the default build loads files from
  `../games/<game>/assets/`. Preserve that layout or use `-InlineAll`.

## Build and verify

Run PowerShell from the repository root. The web build needs no npm install.

```powershell
node studio/export-checks.cjs
.\build.ps1
.\build.ps1 -Game starter
.\build.ps1 -Game neon-rain
node games/neon-rain/make-example.cjs --check
node tests/check-neon.cjs
node tests/check-builds.cjs
```

`-ProjectRoot` selects the project's `games/` and `dist/` directories. The
engine still comes from this checkout. For desktop packaging, run
`.\build-steam.ps1` with PowerShell 7 and GitHub CLI. Check asset availability
when packaging large games because the script stages the HTML and wrapper only.

The automated checks cover exports and build structure. After runtime changes,
rebuild The Ledger, open the HTML in a browser, start a game, walk, interact
with a hotspot, and check the console. For persistence changes, wait for
dialogue to finish, save, reload, and confirm flags and inventory. Test optional
features in a game that enables them. Report which checks ran.

## Shared workspace

The public checkout works independently. In the original development workspace,
Ashworth Estate uses Windows junctions to this checkout's `engine/` and
`wrapper/`. Edits through either path affect both projects. Moving the checkout
requires updating both junctions. Neon Rain was restored from its archived build.
Preserve the archive. Ashworth loads `household.js` after `content.js` to supply
`GAME.household`. Preserve that script and its manifest entry during re-export.
Keep external games, art, local paths, and build artifacts out of public commits.
