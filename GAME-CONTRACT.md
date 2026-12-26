## Game contract
A game must define these globals:

| Global | Purpose |
|---|---|
| `GAME` | Hooks and settings (below). |
| `SCENES` | `{id: {fy, minX, maxX, psc, tint, dark, refl, lights, plights, draw(), ...}}`; see `games/the-ledger/content.js`. Optional 2D walking (see `engine/walk.js`): `walk:[{t:'floor'|'stairs'|'water'|'deep'|'hole', p:[x,y,...], sc, show(), trap, to, x, y, on, drop, fatal:'fall'|'impact', kill, ks, kt}]`, `links:[{a:[x,y], b:[x,y]}]` (ladders), `depth:[y0,scale0,y1,scale1]`, `world:[w,h]`, `cam:{type:'wide', z, follow, intro:'none'|'pan'|'tilt'|'reveal', dur, caption}`. Scenes without `walk` use the floor line (`fy`, `minX`, `maxX`). |
| `ITEMS` | Inventory items `{id: {n, look}}`; `drawItem(id, x, y)` draws an inventory icon. |
| `SPK` | Speaker names (`n`, shown in the dialogue log), colours and bubble anchors for `say()`. |
| `BGSRC`, `BGPATCH` | Painted backgrounds per scene, and optional patch rectangles. `BGVAR` (engine) holds derived variants. |
| `SV`, `NM`, `SCNAME` | Swedish translations, noun forms, scene display names. Leave empty `{}` for English only. |
| `drawTitle()`, `drawEnd()` | Title and ending screens. |

`GAME` fields:
```js
const GAME={
  id:'nr',                       // localStorage prefix (language is saved as <id>_lang)
  title:{en:'...',sv:'...'},     // document / window title per language
  city:'NEO-KOWLOON',            // label in the UI radar box
  boot:{scene:'street',x:300},   // scene and x shown behind the title screen
  start(){...},                  // "click to begin": go() to the first scene, opening lines
  walkPhase(sp){...},            // walk-cycle phase increment for a step of sp pixels
  drawPlayer(p,s){...},          // draw the player at p.x on scene s (e.g. litFig + sprite)
  onLoad(){...},                 // optional: called after a save game is loaded
  combine(a,b){...},             // optional: inventory item a used on item b; return true if handled
};
```
Audio is optional. If `window.GameAudio` (`init`, `setScene`, `sfx`, `setJukebox`, `toggleMute`) is missing, the game is silent.

## Engine features
- **Text speed**: Normal, Slow, or Click (each line waits for a click/Space, with a ▼ marker). Saved per game in localStorage.
- **Dialogue log**: every spoken line is kept (last 200), so one-time conversations can be re-read. It is also stored in save games.
- **Game over**: on death the player animates, then a YOU DIED panel offers Try again (back to the moment you entered the scene; Enter/Space), Load (latest save) and To title. A checkpoint is taken on every scene change. Call `die(cause, text)` from game code, set `GAME.onDeath(cause)` to react, and `GAME.ownPose:true` if `drawPlayer` handles the dead/landing pose itself (`S.p.mode` is `'dead'`/`'land'`, `S.p.cause`).
- **Save/load**: quick slot plus 3 slots in localStorage (`<id>_save0..3`). A save holds scene, inventory, flags (`S.f`), player position, log and music. Saving is blocked while a line is playing or input is open, because speech callbacks can't be serialized. Keep all game progress in `S.f` and `S.inv`.
- **Pause menu** (Esc or the ☰ button): text speed, language (one button per entry in `LP`), save, load, dialogue log, resume, Quit to title and (desktop/Electron build only) Quit to desktop. Quitting asks for a second click while playing.
- **Player lighting**: a scene can set `plit:{tint,dark}` to light the player differently from the scene's NPC defaults.
- **Evening clock and agents** (ngine/sim.js): GAME.clock={start,end,rate,travel,acts:[{t,n}]} and GAME.agents={key:{n,scene,x,y,plan:[steps]}} (see the file header for the step format). Shows a clock pill and act banners; the clock and agents are saved with the game. Scenes list doors:{target:[x,y]}. Games without GAME.clock are unaffected.
- **Murder case** (`engine/case.js`): `GAME.case={pick, seed, sus, vic, places, rooms, motives, means, st}` (see the file header). `caseGen(C, seed, story)` is pure and returns the case; `caseBegin(cb)` deals it (or opens the case menu) at game start. The result is in `S.case` (`v` victim, `k` killer, `s` room, `m` motive, `w` means, `al` alibis) and is saved with the game. `tr()` fills in `{victim}` etc. Games without `GAME.case` are unaffected.
- **Detective profile** (`engine/det.js`): `GAME.det={list:[{k,n,g,tr,pk:[{n,fx}]}],npc:{key:{m,f,like,dis}}}` and `GAME.onDet(k)` (swap the player character). `detBegin(cb)` shows the detective menu (skipped with one detective); the choice is in `S.det` (`k`, `rap` adjustments) and saved with the game. `detTalk(k)` handles refusals, tips and lies when questioning a suspect. Games without `GAME.det` are unaffected.
- **Relations** (`engine/rel.js`): `GAME.rel={e:[{a,b,t,w,l}],sec:[{k,n,c,t,f}]}` — cast relation edges (a→b, type t, optional trust override w, label l) and secrets (owner k, text n, exposed by case clue id c or detective trait/perk t, optional flag f). `relTrust` gives −3…+3 (friend/ally/lover +2, family/spouse +1, rival −2, enemy −3, owes −1; employer/owes/member-of are one-way). Questioned suspects vouch for those they trust (≥+2) and accuse those they distrust (≤−2); an innocent suspect with negative trust toward the victim gets a red-herring motive (`case.her[k]='rel:<text>'`, via `caseGen(C,seed,story,R)`); secrets come out when the clue has been found or the detective has the trait. State in `S.rel` (`adj`, `out`), saved with the game; conditions/actions `relIs`, `relBump`, `relExpose`. Games without `GAME.rel` are unaffected.
- **Art deco UI** (`engine/deco.js`): `GAME.deco={corner_tl_01…10, corner_tr_01…10, div_01…24, frame_01…07}` — white-on-alpha ornament PNGs (sliced from `art/ui/deco-sheet.png` by `tools/deco_slice.ps1` into `art/ui/deco/`), tinted gold at runtime and cached. When present, `decoOn()` makes `drawPanel`, `drawLangPills`, `drawInput`, `btn`, `panel` (all overlay panels), `drawMenuButton`, and the generated `drawTitle`/`drawEnd` use chamfered double-line plates, corner ornaments and dividers. **Four font roles** (`FONTS`/`fnt(size,role)` in `gfx.js`, optional 7th arg of `txt`): `ui` small text = Josefin Sans, `dlg` in-game dialogue = Libre Baskerville, `menu` buttons/menus = Cinzel, `title` = Limelight (all SIL OFL, in `art/ui/fonts/`, embedded as `GAME.deco.font_<role>` and loaded via `FontFace`; Swedish å/ä/ö supported). Imported as `ui` assets `deco_font_<role>.ttf`. Without `GAME.deco`, roles fall back to the classic bold `FONT`. Editor: Game settings → UI theme = Art deco; `loadEstateArt` imports the PNGs as `ui` assets named `deco_<piece>.png`, exported to `assets/img/`. Games without `GAME.deco` (Neon Rain) keep the neon look. Frames (`frame_*`) are sliced but not used yet; per-panel colour accents inside det/case/notebook panels are still neon.
- **More murders** (`engine/case.js`): `GAME.case.more={on,after,every,max,tg:[keys]}`. `caseTick()` (called from `simTick`) lets the murderer strike again: a target (an innocent suspect, from `tg` if set) who is alone in a scene the player is not watching — or alone with the murderer, which is preferred — is killed (`caseStrike(k)`, which an authored action can also call) `after` game minutes into the evening, then at most every `every` minutes, up to `max` extra times. The body is drawn and clickable like the first victim's, stored in `S.case.kills` (`{k,s,x,y,t,found}`, saved with the game), and found by the player on entering the room or by any NPC who walks in (a scream toast, a notebook entry, and the notebook marks them dead with an estimated time of death). Dead characters stop vouching or being accused, and survivors comment on the new body. Condition `caseKills().length>=n`, optional hook `GAME.onMurder(k,scene)`. Games without `more` are unaffected.
- **Chase and flee** (`engine/chase.js`): `GAME.chase={k,cause,text,spd,reach,hide,bash}` — hunter `k` (must be an agenda NPC), death cause, speed multiplier (player is slightly faster at 1.2), catch distance, seconds before giving up on a hidden player, seconds to bash a barricade. `chaseStart(k)` begins the chase; the hunter paths to the player (across scenes via `sceneRoute`), is blocked by barricades (`chaseBar(scene,sec)`; also blocks the player), cut ladders (`chaseCut()`), and traps (`chaseTrap()`, 6 s stun), loses you if you `hide()` long enough, and otherwise kills with `die(cause)`. Conditions/actions `chased`, `chase`, `chasestop`, `barricade`, `pullladder`, `settrap`. State `S.chase`, saved with the game. Games without `GAME.chase` are unaffected.
- **Interaction actions** (`engine/act.js`): `GAME.act={lock:[[from,to]],lamp}` plus `S.act={lock,off,boat}` (saved). `actLock(scene,on)`, `actLight(on[,scene])` (dark scenes show a lamp circle around the player), `actSmash(scene,x[,y])` (flag `smashed_<scene>`, then go), `actPush(id,on)` (flag `push_<id>`), `actBoat(on)` (rowing on water: no drowning, slower). Conditions via `actIs(kind,arg)`. Editor: Game settings → Interaction, door "starts locked", scene "lights off", lock/light/smash/push/boat actions. Neon Rain is unaffected.
- **Deduction** (`engine/ded.js`): `GAME.ded={tries,body,proof,win,wrong,escape}`. B opens the suspects board, J (or the Accuse action) the accusation screen where the player names killer, means and room. All three right = win (with `proof`, the weapon and the killer's motive clue must also have been found); otherwise one of `tries` accusations is spent, and when they run out the game ends (`wrong`: an innocent was blamed, `escape`: the killer was named without proof). End texts accept {killer} {victim} {room} {means} {motive} {accused}. State `S.ded` is saved; no effect without `GAME.ded`.
- **Cinematics** (`engine/cine.js`): `cinePlay({bars,skip},steps,cb)` runs a scripted cutscene with animated letterbox bars, locked controls and a paused sim clock. Steps: `{t:'say',w,x,cu}`, `{t:'wait',s}`, `{t:'walk',x,y}`, `{t:'go',s,x,y}`, `{t:'do',f}`. Click/Space advances speech, Esc skips (scene changes and `do` steps still run); the previous dialogue menu is restored afterwards. `GAME.cine={dlg,cu:{charKey:{i,v}}}` gives close-up portraits (image `i`, muted looping video `v`, `.webm`/`.mp4`) drawn beside the speech while a character talks (always for `cu` lines, for all dialogue when `dlg`). In the editor: a **Cutscene** node on the Dialogue board, a character Portrait + Close-up video, and Game settings → Cinematics. Transient state `S.cine` is not saved. Games without `GAME.cine`/cutscenes are unaffected.
- **Resolution / TV ports**: the canvas renders at a scale K over the 960×600 logical size (Menu → Resolution: Auto, 1080p, 1440p, 4K; saved in pce_res). Auto follows the window and device pixel ratio. Paint backgrounds at up to 4× the world size (e.g. 3840×1920 for a 960×480 scene) so they stay sharp on 4K; smaller art is upscaled. The game is 16:10, so it is pillarboxed on 16:9 TVs (the 4K setting renders 3456×2160).
- **Procedural city**: `cityModel(opts)` builds a seeded data model (tower layers, windows, neon signs, beacons); `drawCity(model)` renders it with depth blur, windows switching on/off, TV and fluorescent flicker, blinking beacons, rain and a wet-street reflection. (Neon Rain's ending now uses the street painting instead; see `drawEnd` in `screens.js`.)

## New game

1. Open `studio/index.html` and use **New project** to create a fresh game ID.
2. Save your editable project, then export into `games/`. Use the folder name Studio reports.
3. For custom code, list extra scripts in `game.json` after `content.js`. Reapply those entries after export.
4. Put art in `assets/` and reference it with `ASSET('...')` in game scripts.
5. Run `.\build.ps1 -Game <folder>`, then open `dist\<folder>.html`.

## Controls
- F11 or Alt+Enter: toggle fullscreen
- Ctrl+Q: quit
- Verbs (shown on each button, localized; a game can override them with `GAME.keys`, the editor in **Game → Keyboard shortcuts**):
  | Verb | English | Swedish |
  |---|---|---|
  | Walk / Gå | W | G |
  | Look / Titta | L | T |
  | Get / Hämta | G | H |
  | Use / Använd | U | A |
  | Talk / Prata | T | P |
- 1–9 (top row or numpad): pick a dialogue choice; outside dialogue, select inventory slot 1–7
- Space: skip the current line; Esc: cancel the selected item or conversation, otherwise open the menu
- N: notebook (witness log); D: dialogue log; F2: switch language; F3: text speed; F5/F9: quick-save/quick-load
- M: mute
- F4: animation debugger (see below)

### Animation debugger (`engine/adbg.js`)
Dev tool for checking sprite sheets and the animation state machine. Off by default; inert in games without sprite animation.
- **On/off:** F4, the F4/X buttons on the panel, or open the game with `?adbg` in the URL. Closing restores the real player sprite and clears all overrides.
- **Play as:** click any character chip to swap the player's sprite for that character (`(original)` restores).
- **Inspect:** chips for every figure on screen choose which one the panel and guides follow (Tab also cycles).
- **States:** one button per state of the inspected figure; click to force it, click again to restart. `AUTO` (Backspace) returns to the normal state machine.
- **Transport:** pause/play (`/`), step frames (`,` `.` or the step buttons), speed 1/8x to 2x (`[` `]`), guides (`\`). Click a thumbnail to freeze on that frame.
- **Guides:** red foot-anchor cross, yellow nominal-height line, dashed cyan cell box, and a `char state frame/n` label per figure.
- **Readouts:** auto-picked state vs forced, mover context (mode/dir/moving/cause), px/s and px per cycle (for tuning stride vs. walk fps), a state-change log, and `adbgCheck()` (also run on open) listing sheets whose size does not match `cols*cw`.
- Clicks inside the panel (rightmost 300px) never walk the player.

### Scene editor: areas, doors and filters
- **Collision** (formerly Obstacle) areas are solid: the player cannot walk into them and paths route around. **Mask** areas only draw scenery in front of characters and never block. For the Ashworth Estate, `tools/build_geo.js` adds a Collision footprint (bottom strip) under every solid furniture mask, skipping ones that would cover a hotspot walk point or cut the floor in two (`"solid":false` on a mask opts out).
- **Four-corner polygons:** every mask corner is always draggable (double-click removes one, min 3). Doors are polygons too (`p`, kept in sync with their bounding box `r`), so they can follow side-wall perspective; the game uses the polygon for clicks and hover.
- **Show filters:** the row above the picture toggles each area type and hotspot type on or off (with counts), plus *All*, *None*, *Masks only*, *Collision only* and *Doors only*. It only affects the editor view; the selected item always stays visible.

