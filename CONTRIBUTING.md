# Contributing to Stagecraft 2D

For a bug report, include the browser, operating system, steps to reproduce,
expected result, and actual result. A minimal project made from First Light
helps isolate the problem. Remove private assets and personal paths before sharing.

For a pull request, describe the player or editor behavior that changed and
which checks you ran. Include a screenshot for visible changes when useful.
Keep engine features reusable and put story-specific behavior in game scripts.
See the [project map](AGENTS.md) and [game contract](GAME-CONTRACT.md).

## Local checks

Use Node.js 24 and PowerShell 7 from the repository root. No npm install is needed.

```powershell
node studio/export-checks.cjs
.\build.ps1
.\build.ps1 -Game starter
.\build.ps1 -Game neon-rain
node games/neon-rain/make-example.cjs --check
node tests/check-neon.cjs
node tests/check-builds.cjs
```

The first check exports and reopens projects with duplicate asset names.
For Neon Rain, run `node games/neon-rain/make-example.cjs` after changing the
game's original source or art. Commit the regenerated example with its source.
The last check parses all three games and Studio's referenced scripts, verifies
script order, and checks for unfilled HTML placeholders.

- For editor changes, open a project, edit a scene, play it, save and reopen it,
  and compare the exported game with the preview.
- For runtime changes, play The Ledger, walk, use a hotspot, and check the
  browser console. For save changes, save after dialogue finishes and confirm
  inventory and flags after loading.
- For an optional feature, exercise a game with the feature enabled and one
  without it. Describe any checks you could not run.

Commit source and intentional changes to the bundled examples. Leave builds,
downloaded runtimes, local game folders, and credentials out of the pull request.
Only include code and assets you have permission to share.
