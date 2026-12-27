# Stagecraft 2D

Build point-and-click adventures with a browser-based editor and an HTML5 Canvas
engine. Arrange rooms and hotspots, connect dialogue and puzzles, then play the
result in Studio or export a game that runs in a browser.

## Play without building

For the original **Neon Rain**, [download the playable ZIP](https://github.com/doomweaver-code/Stagecraft-2D/releases/download/neon-rain-build-20/Neon-Rain-Play.zip).
Extract it and open `Neon-Rain.html`. Click once to enable audio and again to start.

[Download the three-game Play Pack](https://github.com/doomweaver-code/Stagecraft-2D/releases/download/play-pack-1/Stagecraft-2D-Play.zip), extract the ZIP and open
`index.html`. Pick a game and use the browser's Back button to return.
The pack uses the current engine for all three examples.

## Take the interactive tour

Open [the showcase](studio/showcase.html) from your extracted copy or choose
**Tour** in Studio. The MIT-licensed North Lake Jetty study contains the Ashworth exterior only. Explore 18 masks across six layers, or switch to [Mech Lotus](studio/mech-lotus.html). Move the depth slider, toggle vector overlays, then choose
**Edit these shapes**. The 20 lessons cover every editor board. They start
with fresh practice copies, so use Save before switching lessons.

## Try Studio

1. Download and extract the repository or clone it. Open [studio/index.html](studio/index.html)
   from your local copy in a desktop browser. No npm install is required.
2. On the first visit, double-click the waiting room in **First Light** to edit it.
   Press **Play** to try the scene. Studio can restore a previous session on later visits.
3. Save a `.pcproj.json` file to keep an editable copy. To explore a complete
   mystery, save your work first and choose **Sample: harbour** under **Game settings**.

Open only projects you trust. Playtesting runs generated JavaScript in the browser.

## Editor guide and 2D sprites

Open the [Studio editor guide](studio/guide.html) from your downloaded copy or
choose **Game → Editor guide** in Studio. It walks through editing a room,
importing a sprite sheet, testing animation, and exporting a game.

Try **Cast → Traveller → Open state machine → idle** in First Light. Upload
[`rat.webp`](games/neon-rain/assets/sprites/rat.webp) under **Sprite sheet**.
Set the frame size to 80 × 98, columns to 12, frame count to 96, playback to
**Ping-pong**, speed to 12 fps, and anchors to (40, 97). The guide includes an
interactive frame viewer. For the scripted game, see the
[Neon Rain mapping guide](games/neon-rain/guide.html).

Studio accepts existing artwork. If available, the optional Codex `imagegen`
skill can help create character art, and Blender can render poses from a
rigged model. Check frame spacing and foot alignment before import. Neither
tool is required to run Studio.

## Explore Neon Rain

[Download the game and Studio example](https://github.com/doomweaver-code/Stagecraft-2D/releases/tag/neon-rain-build-20)
or open **Game → Open Neon Rain** in Studio. Save your current work first.
The full Jack Voss mystery includes English and Swedish text, original audio,
seven background images and fourteen sprite and item images.

![Neon Rain rooms and exits in Studio](docs/neon-rain/world.png)

Double-click **Apartment**, select the terminal, then choose **View original
handler** to follow the puzzle into JavaScript. The [illustrated mapping guide](games/neon-rain/guide.html)
opens locally in a browser. It shows which edits the boards control and how
to export a remix without changing the shipped game.

## Build the examples

Run these commands in PowerShell 7 from the repository root. The web build
works without Node.js, Electron, or a separate game installation.

To prepare all three examples for testers, run `.\build-play.ps1`. Share
`dist/Stagecraft-2D-Play.zip`. Only the person preparing the ZIP needs PowerShell.

| Game | Command | Open locally |
| --- | --- | --- |
| The Ledger, a four-scene mystery | `.\build.ps1` | `dist/the-ledger.html` |
| First Light, a single room and player | `.\build.ps1 -Game starter` | `dist/starter.html` |
| Neon Rain, the full scripted adventure | `.\build.ps1 -Game neon-rain` | `dist/neon-rain.html` |

You can also open [the starter project](games/starter/starter.pcproj.json)
in Studio. Use **New project** to give your own game a separate ID and save slots.

## Export your own game

Choose **Export** and select the repository's `games` directory. If Studio
downloads a ZIP, extract it under `games`. Check that the exported folder
contains `game.json`, `content.js`, and the editable project file.
Use the actual folder name in place of `mygame` below.

```powershell
.\build.ps1 -Game mygame
```

Open `dist/mygame.html`. When the assets exceed 50 MB, keep
`games/mygame/assets/` alongside the `dist/` directory in the same relative
layout. Add `-InlineAll` to embed the assets in one HTML file.

To keep your work in a separate project, put the game under
`../MyProject/games/mygame/` and run the following from Stagecraft.

```powershell
.\build.ps1 -Game mygame -ProjectRoot '..\MyProject' -OutputName preview
```

This writes `../MyProject/dist/preview.html`. Save edits in the project file
before exporting again. Export replaces the generated scripts and manifest.

## Development

See the [development roadmap](ROADMAP.md) for the public web preview,
editor reliability, reusable mystery systems, and desktop release plans.

- [Studio](studio/) contains the editor and exporter. [Engine](engine/) contains
  rendering, movement, dialogue, inventory, saves, and optional mystery systems.
- [Game contract](GAME-CONTRACT.md) describes the JavaScript hooks for custom games.
  [Project map](AGENTS.md) lists the files behind each feature.
- [Contributing](CONTRIBUTING.md) covers local checks and pull requests.

The optional [Electron packager](build-steam.ps1) targets Windows and Linux x64
and uses PowerShell 7.3+ and GitHub CLI. It stages the HTML and launcher only.
Test desktop builds separately before distribution. The Linux launch script
currently disables Chromium sandboxing. Use the web build for the examples.

## License

Stagecraft 2D, Studio, and the bundled examples are free to use under the
[MIT License](LICENSE.md). You can modify the engine and sell games made with it.
Include the copyright and license notices when distributing copies or
substantial portions of Stagecraft, including games that embed the engine.
