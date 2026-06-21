# 🎃 Halloworld

A spooky, single-file **Arcade-Physics platformer** built with [Phaser 3](https://phaser.io/).
Float a wavy ghost across **five haunted maps**, eat every treat to swipe to the
next map, dodge ever-nastier enemies and animated top hazards, ride the wind,
and survive on three lives.

🎮 **Play it:** https://games.peppasoft.com/halloworld/

![Halloworld — Graveyard level](docs/screenshot.png)

---

## How to play

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move left / right | `←` `→` or `A` `D` | on-screen ◀ ▶ buttons |
| Jump | `↑` / `W` / `Space` | on-screen ⤒ button |
| **Double-jump** | press jump **again** in mid-air | tap ⤒ again |
| Restart (after game over) | any key / tap | tap |

- **Eat every treat** on a map to clear it. Clearing all treats triggers a
  **swipe transition** to the next of the five maps.
- **Avoid** the roaming enemies *and* the fixed animated top hazard (each map
  has its own). A hit costs a life; you get a brief blinking invulnerability
  after each hit and **3 seconds of god-mode** at the start of every map.
- **Wind** blows in a random direction each map and gets stronger every level —
  it pushes the ghost (including mid-jump!), the treats, and the enemies.
- Clear **all 5 maps** to win.

## The five maps

| # | Map | Treat | Enemy | Top hazard | Weather |
| --- | --- | --- | --- | --- | --- |
| 1 | Graveyard | 🍫 Chocolate | Bat (wavy) | Dripping Ooze | falling leaves |
| 2 | Candy Forest | 🍰 Cake | Spider (dives) | Swinging Vines | flower petals |
| 3 | Haunted Mansion | 🍩 Donut | Skull (tracks you) | Waterfall | dust motes |
| 4 | Toxic Crypt | 🍭 Lollipop | Slime (zig-zag) | Octopus Tentacles | rising bubbles |
| 5 | Inferno | 🎂 Birthday Cake | Demon (fast zig-zag) | Fire Rain | embers |

Each level adds more treats to collect, more enemies, faster/larger enemies,
and stronger wind.

---

## Tech at a glance

- **Engine:** Phaser 3.80.1 (loaded from CDN), Arcade Physics (gravity mode).
- **Zero binary assets** — every sprite is drawn procedurally with
  `Phaser.Graphics`, and every sound is synthesized with the Web Audio API.
- **Responsive** — `Scale.FIT` letterboxes a fixed 800×450 virtual canvas onto
  any screen; on-screen touch controls appear on touch devices.
- **Single gameplay file:** [`game.js`](game.js). Entry page: [`index.php`](index.php)
  (adds an automatic cache-busting `?v=` stamp to `game.js`).

## Run locally

It's static (plus one line of PHP for cache-busting). Any web server works:

```bash
# from the folder containing index.php and game.js
php -S localhost:8000
# then open http://localhost:8000/
```

Pure-static alternative: rename `index.php` to `index.html` and remove the
`<?php ... ?>` stamp; open it with any static server (Phaser needs `http(s)://`,
not `file://`, because of the CDN script).

## Extending the game

Adding a new level is usually a **single entry** in the `LEVELS` array in
`game.js` — no other code changes needed. See
[`TECHNICAL.md`](TECHNICAL.md) for the full architecture, the level schema, and
step-by-step extension recipes.

## License

MIT — see [`LICENSE`](LICENSE).
