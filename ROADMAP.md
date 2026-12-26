# Stagecraft 2D development roadmap

The first public release should let a new creator build, play, and share a
short browser adventure using only this repository. The milestones below are
proposed priorities. They have no fixed dates or assigned maintainers.

## What works today

Studio supports scene editing, dialogue graphs, validation, playtesting, and
folder or ZIP export. The web builder packages First Light, The Ledger and Neon Rain.
Automated checks cover export round trips, asset naming, script references,
and build structure. Playing through the games still requires manual testing.

## 1. Public web preview

**Goal** — A first-time contributor can reproduce the examples from a clean checkout.

- [x] Include the [MIT License](LICENSE.md) in the repository and source archive.
- [ ] Confirm redistribution rights for the engine, Studio, and bundled examples.
- [ ] Review the public snapshot for private paths, credentials, and game-specific
      material. Publish from the reviewed history and run GitHub Actions.
- [ ] Test the documented quick start in Chromium and Firefox. Record browser
      versions, export method, and any local-file restrictions.
- [ ] Add a short tutorial that takes First Light from one room to two, with
      a collectible key and a locked exit.

**Done when** a tester can follow the tutorial, reopen the saved project,
export it, and unlock the second room in the built HTML without private files.
The [contribution checks](CONTRIBUTING.md) must pass on GitHub.

## 2. Reliable editing and saves

**Goal** — Authors can iterate without losing custom code or player progress.

- [ ] Preserve custom manifest entries such as audio and additional scripts
      on re-export, or show exactly what will be replaced before writing.
- [ ] Add fixtures for older project formats, duplicate asset names, missing
      files, and project IDs that differ from their export folders.
- [ ] Automate a browser playthrough of The Ledger. Collect the keycard, save,
      reload, unlock the office, and verify that the door stays unlocked after
      another save and reload.
- [ ] Compare Studio preview with the exported game for the same puzzle.
      Capture console errors and report the first step where behavior differs.

**Done when** round-trip tests preserve the project ID, assets, and custom
scripts, and the browser test verifies both inventory and puzzle flags.

## 3. Reusable mystery systems

**Goal** — An author can create a mystery outside the estate setting.

- [ ] Identify remaining estate-specific dialogue and room assumptions in
      `engine/case.js`. Move story content behind optional game hooks and
      document defaults in the [game contract](GAME-CONTRACT.md).
- [ ] Build a small public mystery fixture with a different setting and a
      fixed seed. Exercise witness accounts, evidence, and an accusation.
- [ ] Check that games without mystery configuration retain their existing
      movement, menus, and save behavior.

**Done when** the fixture can be solved without estate files or dialogue,
the same seed reproduces the case, and both existing examples still pass.

## 4. Desktop distribution and controls

**Goal** — A developer can ship a tested Windows or Linux build.

- [ ] Package external assets alongside the game. Test both a small inline
      game and a fixture above the 50 MB external-asset threshold.
- [ ] Remove the Linux launcher's default `--no-sandbox` flag and verify
      startup with sandboxing enabled on supported systems.
- [ ] Add keyboard and gamepad navigation for hotspots, dialogue, inventory,
      and menus. Test focus visibility and switching back to the mouse.

**Done when** extracted Windows and Linux packages work offline without the
source checkout, and a tester can complete the tutorial using only a controller.
Record the platforms and devices tested before claiming support.

## How to contribute

Start with one unchecked item. Describe the current behavior, proposed change,
and a reproducible check in an issue or pull request. Link the change here and
mark the item complete after verification. Browser releases can proceed
independently of desktop work. The separate 3D Theatre project is outside this roadmap.
