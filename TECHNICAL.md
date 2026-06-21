# Halloworld — Technical Reference

A precise architecture map of `game.js` for developers and AI agents extending
the game. It reflects the actual code (Phaser 3.80.1, Arcade Physics). Keep this
file in sync when you change structure.

---

## 1. File layout

| File | Role |
| --- | --- |
| `index.php` | Entry HTML. Sets up the `#game` container + the three DOM touch buttons (`#btn-left`, `#btn-right`, `#btn-jump`), loads Phaser from CDN, then loads `game.js` with a cache-busting `?v=<filemtime>` query. |
| `game.js` | **All** game logic (≈1000 lines, single classic script — *not* an ES module). |
| `game.json` | Manifest read by the parent Game Hub (`../index.php`) for the games list: `{title, slug, description, emoji, tags}`. |
| `README.md` | Player-facing intro. |
| `TECHNICAL.md` | This file. |

`game.js` is a **classic script**, so all top-level `let`/`const`/`function`
declarations share one global lexical scope (intentional — the test harnesses
poke globals like `levelIndex` directly). There is **no bundler and no
`import`/`export`**.

## 2. Boot & scene lifecycle

```
new Phaser.Game(config)        // config.scene = { preload, create, update }
   │
   ├─ preload()                // build the level-INDEPENDENT "heart" texture; SFX.init()
   ├─ create()                 // ONE-TIME: persistent graphics, HUD text, input
   │     └─ startNewGame(scene)
   │           └─ loadLevel(scene)   // builds the current level (see §6)
   └─ update(time, delta)      // per-frame loop (see §7)
```

### Restart model — important

We **do not** use `scene.restart()` for "play again" (it proved unreliable at
re-running `create()` while physics was paused → frozen game). Instead:

- `create()` runs **once** and builds persistent objects (HUD text, the ghost
  graphics layer, the weather overlay) plus input listeners (guarded by
  `this.input.__halloInit` so they're attached only once).
- `startNewGame(scene)` is the **soft restart**: it resumes physics, resets
  camera scroll, kills tweens, zeroes all game-state globals, clears the
  overlay texts, and calls `loadLevel`. It is used both for the first start and
  for "play again".
- `loadLevel(scene)` tears down and rebuilds **per-level** objects (platforms,
  player, treats, enemies, top hazard, wind, weather).

## 3. Coordinate system & scale

- Virtual resolution is fixed at **`WIDTH=800 × HEIGHT=450`**.
- `config.scale.mode = Phaser.Scale.FIT` + `CENTER_BOTH` letterboxes this onto
  any screen. All gameplay code uses virtual coordinates; never read real pixels.
- The **level-swipe transition** scrolls the camera (`scrollX`), so any element
  that must stay fixed on screen uses `.setScrollFactor(0)` (all HUD text, the
  hearts, and the weather overlay).

## 4. Global state (top of `game.js`)

| Global | Meaning |
| --- | --- |
| `player` | Invisible Arcade sprite = the ghost's physics body (`GHOST_W×GHOST_H`). The visible ghost is drawn separately (see `drawGhost`). |
| `ghostGfx` | `Graphics` redrawn every frame as the wavy ghost. Depth 5. |
| `platforms` | Static physics group (floor + ledges). |
| `treats` | Dynamic physics group: the level's collectibles. |
| `enemies` | Dynamic physics group (gravity off): roaming hazards that cross the screen. |
| `hazardDrops` | Dynamic group: falling drops for `drip`-type top hazards. |
| `hazardSwings` | Array of pendulum bob sprites for `swing`-type top hazards. |
| `hazardGfx` | `Graphics` for non-physics hazard art (ropes, octopus head). Depth 4. |
| `weather` | Array of plain particle objects (NOT physics) — decorative overlay. |
| `weatherGfx` | `Graphics` overlay for weather. Depth 25, `scrollFactor 0`. |
| `score`, `lives`, `levelIndex` | Run state. `levelIndex` is 0-based into `LEVELS`. |
| `invulnUntil` | Timestamp; while `scene.time.now < invulnUntil` the player can't be hurt and the ghost blinks. |
| `busy` | True during the swipe transition — blocks input & spawns. |
| `finished` | True on game-over/win — `update()` early-returns. |
| `restartAllowedAt` | Gate so the death keypress/tap doesn't instantly restart. |
| `facing` | `1`/`-1`, drives ghost eye offset. |
| `waveT` | Accumulated seconds; drives all sine animations. |
| `windX` | Signed horizontal wind acceleration (px/s²) for the current map. |
| `jumpsUsed`, `jumpHeldLast` | Double-jump counter + rising-edge detector. |

Key constants: `GHOST_W=40`, `GHOST_H=44`, `PLAYER_SPEED=230`,
`JUMP_VELOCITY=-480`, `DOUBLE_JUMP_VELOCITY=JUMP_VELOCITY*1.25`, `MAX_JUMPS=2`.

Helper: `def()` → `LEVELS[levelIndex]` (the current level definition).

## 5. The `LEVELS` table (the heart of the game)

The whole game is **data-driven** from `const LEVELS = [ ... ]`. Each entry:

```js
{
  name: "Graveyard",
  bg: 0x140d1f,                 // camera background color
  platTop: 0x6a4ca8,            // platform top stripe color
  platBody: 0x3a2a52,           // platform body color
  treat: { name, emoji, color, count },   // collectible; `count` must all be eaten to advance
  enemy: {
    name, color, eye,           // colors for the procedurally drawn enemy sprite
    behavior,                   // "wave" | "dive" | "track" | "zigzag"  (see updateEnemies)
    count,                      // initial wave + ongoing target
    spawnDelay,                 // ms between timed spawns (lower = harder)
    speed,                      // horizontal crossing speed
    amp,                        // vertical oscillation amplitude (used by wave/zigzag)
  },
  topHazard: {                  // fixed animated hazard anchored to the top (optional)
    type,                       // "drip" | "swing"
    label, color,
    // drip:  rate (ms between drops), dropSpeed, size, columns? ([x,...] fixed columns)
    // swing: anchors ([x,...]), len, bobR, period (s), octopus? (draw an octopus head)
  },
  weather: { kind, color, count },  // decorative overlay; kind: "leaf"|"petal"|"dust"|"bubble"|"ember"
  layout: [[x,y], ...],         // floating platform positions (the full-width floor is automatic)
}
```

Difficulty is expressed purely through these numbers (more `count`, lower
`spawnDelay`, higher `speed`/`amp`). Wind strength is **not** in the table — it's
derived from `levelIndex` in `loadLevel` (`windMag = 40 + levelIndex*40`, random sign).

## 6. `loadLevel(scene)` — what a map is made of

In order:
1. `buildLevelTextures(scene)` — (re)generate `platform`, `treat`, `enemy`, and
   (if a top hazard exists) `drop` / `bob` textures from this level's colors.
   Old textures are removed first (`scene.textures.remove`). Enemy size grows
   slightly with `levelIndex` so later enemies read as nastier.
2. Camera background = `d.bg`.
3. Rebuild `platforms`: an automatic full-width floor at `y=HEIGHT-14` plus one
   platform per `d.layout` entry.
4. Recreate `player` (so colliders bind to the fresh platform group), set body
   size, world bounds, ground drag.
5. Build `treats` (exactly `d.treat.count`), with an overlap → `collectTreat`.
6. Build `enemies` group + overlap → `hitByEnemy`; start `enemyTimer`
   (`scene.time.addEvent`, loops `spawnEnemy`); seed `d.enemy.count` enemies.
7. `setupTopHazard(scene)` — see §8.
8. Compute `windX`; `setupWeather(scene)`.
9. Reset `jumpsUsed`/`jumpHeldLast`.
10. `invulnUntil = now + 3000` (3 s god-mode).
11. Update HUD; flash the intro banner (name / treat / hazard / wind arrow).

## 7. `update(time, delta)` — per-frame order

```
if (finished) { drawGhost(true); return; }   // frozen on game-over/win
waveT += dt
if (!busy) {                                  // gameplay input only when not transitioning
   horizontal move (sets velocity to ±PLAYER_SPEED on input)
   onGround? -> jumpsUsed = 0
   setDragX(onGround ? 800 : 30)              // low air drag so WIND carries the jump
   double-jump (edge-detected via jumpHeldLast; 2nd jump = DOUBLE_JUMP_VELOCITY)
   respawn if fell below the world
}
applyWind(dt)        // nudge player/treats/drops/enemies velocity.x; clamp player drift
updateEnemies(delta) // per-behavior vertical motion + off-screen cull
updateTopHazard(delta)
updateWeather(dt)
drawGhost(false)
```

### Wind (`applyWind`)
Adds `windX*dt` to the `velocity.x` of the player, all treats, all hazard drops,
and all enemies, every frame. The player's wind drift is clamped to
`±(PLAYER_SPEED+120)`. Because air drag is set low (`30`) and ground drag high
(`800`), wind visibly carries the ghost while airborne but is mostly damped on
the ground. Enemies set their `velocity.x` only once (at spawn) and otherwise
only mutate `y`, so the wind nudge accumulates on them correctly.

### Double-jump
`jump` is the OR of all jump inputs. `jumpHeldLast` gives rising-edge detection.
On a fresh press with `jumpsUsed < MAX_JUMPS`: first jump = `JUMP_VELOCITY`,
second = `DOUBLE_JUMP_VELOCITY` (25% higher) + an extra audio blip. Landing
(`onGround`) resets `jumpsUsed` to 0.

## 8. Top hazards (`setupTopHazard`, `updateTopHazard`)

Two mechanics cover all five levels:
- **`drip`** — `hazardDrops` physics group; `dripTimer` calls `emitDrop` every
  `rate` ms. Drops fall at `dropSpeed`, optionally from fixed `columns`. Culled
  below the screen in `updateTopHazard`. Overlap → `hitByDrop`.
- **`swing`** — one immovable physics bob per `anchors[i]`, repositioned each
  frame along a pendulum arc (`Math.sin(waveT/period...)`). Ropes/anchors (and
  an optional octopus head) are drawn on `hazardGfx`. Overlap → `hitBySwing`
  (the bob is **not** destroyed; it keeps swinging).

All three hit handlers funnel into `damagePlayer()` (shared: lose a life,
knockback, 1.4 s blink invuln, screen shake, `endGame` if `lives<=0`).

## 9. Weather (decorative, non-colliding)

`weather` is an array of plain objects (`{x,y,vx,vy,drift,size,rot,spin,sway,
kind,color}`) — **not** physics bodies. `updateWeather(dt)` advances them
(wind via `windX*drift`, a little sine sway, gravity/buoyancy via `vy`), wraps
them when off-screen (`makeWeatherParticle(false)`), and `drawWeatherParticle`
renders each on the `weatherGfx` overlay (depth 25, `scrollFactor 0`, semi-
transparent). This is the "watermark" layer: it visually overlaps everything but
can never affect gameplay. `kind` ∈ `leaf|petal|dust|bubble|ember` (bubbles rise).

## 10. The ghost (`drawGhost`)

The ghost is **not** a sprite texture — it's redrawn each frame on `ghostGfx` at
the player body's position: a rounded dome + a **sinusoidal wavy bottom skirt**
(`Math.sin(... + waveT*6)`), plus two eyes offset by `facing`. While
invulnerable it blinks (skips drawing on alternating ~90 ms windows). Pass
`frozen=true` to freeze the wave (used on game-over).

## 11. Audio (`SFX`)

A tiny Web Audio synth — **no asset files, no music**. `SFX.init()` creates the
context in `preload`; `SFX.resume()` is called on the first user gesture
(browser autoplay policy). Primitives: `beep(freq,dur,type,gain)` and
`sweep(f0,f1,dur,type,gain)`. Named cues: `jump`, `collect`, `hurt`, `levelup`,
`win`, `gameover`.

## 12. Input

- Keyboard: arrows + `WASD` + `Space`, created in `create()`.
- Touch: DOM buttons wired by `bindTouchControls()` into the shared `input`
  object (`{left,right,jump}`); `body.has-touch` reveals them on touch devices.
- Restart: a single `pointerdown`/`keydown` handler (attached once) calls
  `startNewGame` when `finished && now >= restartAllowedAt`.

---

## 13. Extension recipes

### Add a 6th level
Append one object to `LEVELS` following the §5 schema. Nothing else needs to
change — `loadLevel`, the HUD ("Level X/5" uses `LEVELS.length`), the win check
(`levelIndex >= LEVELS.length-1`), and difficulty all derive from the table.
Pick an existing `enemy.behavior`, `topHazard.type`, and `weather.kind`, or add
new ones (see below).

### Add a new enemy behavior
Add a `case "yourBehavior":` in `updateEnemies` that mutates the enemy's
`e.y` (and/or velocity). Reference it from a level's `enemy.behavior`. Enemies
cross horizontally automatically (velocity set at spawn) and are culled off-screen.

### Add a new top-hazard type
Add a branch in both `setupTopHazard` (create the group/sprites + overlap →
`hitByDrop`/`hitBySwing` or a new handler routing to `damagePlayer`) and
`updateTopHazard` (animate/cull/draw). Add the matching `topHazard.type` to a level.

### Add a new weather kind
Add a `case` in `drawWeatherParticle`. Set buoyancy in `makeWeatherParticle`
(negative `vy` rises, positive falls). Reference it from a level's `weather.kind`.

### Tune difficulty / wind
- Per-enemy: `count`, `spawnDelay`, `speed`, `amp` in the level's `enemy`.
- Treats to clear: `treat.count`.
- Wind curve: the `windMag = 40 + levelIndex*40` line in `loadLevel`.
- Jump feel: `JUMP_VELOCITY`, `DOUBLE_JUMP_VELOCITY`, air/ground drag in `update`.

### Add a new sound
Add a method on `SFX` using `beep`/`sweep`, call it from the relevant handler.
Remember audio only plays after the first user gesture (`SFX.resume`).

## 14. Gotchas

- **Don't** reintroduce `scene.restart()` for "play again" — use `startNewGame`.
- Anything that must stay fixed during the swipe needs `.setScrollFactor(0)`.
- Textures are removed/regenerated per level; if you add a new per-level
  texture, guard with `if (scene.textures.exists(key)) scene.textures.remove(key)`
  before `generateTexture`, exactly like the existing ones.
- `game.js` is a classic script — do **not** add `import`/`export`.
- After editing `game.js`, the `?v=` stamp in `index.php` (from `filemtime`)
  busts the browser cache automatically; if you serve it some other way, bump
  the version yourself.
- Headless testing caveat: Phaser's timer/tween clock does not advance under
  Chrome `--virtual-time-budget`, so time-delayed behavior (swipe, drip timers,
  god-mode expiry) can't be observed headlessly — test those in a real browser.
