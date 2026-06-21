// Halloworld — a Halloween-themed Arcade-Physics platformer built with Phaser 3.
// Gravity mode (NOT top-down): a floaty wavy ghost runs and jumps on platforms,
// eats the level's treat, and dodges that level's hazard. Eat every treat to
// clear the level; a swipe transition then loads the next of 5 maps, each with
// a different treat, a more dangerous enemy, and more of them. 3 lives, score,
// win/lose + restart. Responsive + mobile touch controls. All visuals are drawn
// procedurally and all sounds are synthesized via WebAudio — zero binary assets.

// ----- Virtual game resolution (Scale.FIT letterboxes this to any screen) -----
const WIDTH = 800;
const HEIGHT = 450;

const GHOST_COLOR = 0xf3e9ff;
const GHOST_EYE = 0x241733;

// Shared input state, written by both keyboard and on-screen touch buttons.
const input = { left: false, right: false, jump: false };

const config = {
  type: Phaser.AUTO,
  parent: "game",
  backgroundColor: "#140d1f",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: WIDTH,
    height: HEIGHT,
  },
  physics: {
    default: "arcade",
    arcade: { gravity: { y: 900 }, debug: false },
  },
  scene: { preload, create, update },
};

const game = new Phaser.Game(config);

// =====================================================================
// LEVELS — the whole game is data-driven from this table.
// Each level defines its look, its treat (collectible), its enemy, the
// platform layout, and difficulty (treat count + enemy cadence/behavior).
// `enemy.behavior`: "wave" | "dive" | "track" | "zigzag" — see updateEnemies().
// =====================================================================
const LEVELS = [
  {
    name: "Graveyard",
    bg: 0x140d1f,
    platTop: 0x6a4ca8, platBody: 0x3a2a52,
    treat: { name: "Chocolate", emoji: "🍫", color: 0x6b3f1d, count: 5 },
    enemy: {
      name: "Bat", color: 0x9b3b8f, eye: 0xffe34d, behavior: "wave",
      count: 2, spawnDelay: 2600, speed: 110, amp: 16,
    },
    // Fixed animated top hazard with physics — also damages the ghost.
    topHazard: { type: "drip", label: "Dripping Ooze", color: 0x8f3fd1, rate: 900, dropSpeed: 220, size: 8 },
    weather: { kind: "leaf", color: 0xc98a3a, count: 16 }, // falling leaves
    layout: [[150, 320], [330, 250], [520, 320], [650, 200], [400, 150]],
  },
  {
    name: "Candy Forest",
    bg: 0x102218,
    platTop: 0x49a06a, platBody: 0x244a35,
    treat: { name: "Cake", emoji: "🍰", color: 0xff6fae, count: 6 },
    enemy: {
      name: "Spider", color: 0x2b2b2b, eye: 0xff2d2d, behavior: "dive",
      count: 3, spawnDelay: 2200, speed: 140, amp: 0,
    },
    // Swinging vines on ropes — pendulums hanging from the ceiling.
    topHazard: { type: "swing", label: "Swinging Vines", color: 0x6fbf3f, anchors: [220, 480, 680], len: 150, bobR: 16, period: 2.2 },
    weather: { kind: "petal", color: 0xff9ec4, count: 20 }, // flower petals
    layout: [[120, 300], [280, 200], [430, 290], [560, 190], [680, 300], [400, 120]],
  },
  {
    name: "Haunted Mansion",
    bg: 0x1c1320,
    platTop: 0x8a5a2b, platBody: 0x4a3320,
    treat: { name: "Donut", emoji: "🍩", color: 0xf2a65a, count: 7 },
    enemy: {
      name: "Skull", color: 0xe8e2d0, eye: 0x222222, behavior: "track",
      count: 3, spawnDelay: 1900, speed: 130, amp: 0,
    },
    // A waterfall column — a steady curtain of falling water.
    topHazard: { type: "drip", label: "Waterfall", color: 0x4aa6ff, rate: 220, dropSpeed: 300, size: 7, columns: [400] },
    weather: { kind: "dust", color: 0xcdbfae, count: 22 }, // dust motes
    layout: [[110, 330], [250, 250], [400, 320], [550, 250], [690, 330], [330, 170], [520, 150]],
  },
  {
    name: "Toxic Crypt",
    bg: 0x0e1a14,
    platTop: 0x7bd14a, platBody: 0x2c4a1e,
    treat: { name: "Lollipop", emoji: "🍭", color: 0x37d6c0, count: 8 },
    enemy: {
      name: "Slime", color: 0x66e02a, eye: 0x0b2a06, behavior: "zigzag",
      count: 4, spawnDelay: 1600, speed: 170, amp: 90,
    },
    // Dangling octopus tentacles swaying from the ceiling.
    topHazard: { type: "swing", label: "Octopus Tentacles", color: 0xb13ad6, anchors: [160, 320, 480, 640], len: 170, bobR: 18, period: 1.6, octopus: true },
    weather: { kind: "bubble", color: 0x9ff5e0, count: 18 }, // rising toxic bubbles
    layout: [[100, 340], [220, 270], [350, 200], [470, 270], [590, 200], [700, 280], [300, 130], [520, 120]],
  },
  {
    name: "Inferno",
    bg: 0x220a08,
    platTop: 0xff6a2b, platBody: 0x5a1d10,
    treat: { name: "Birthday Cake", emoji: "🎂", color: 0xffd34d, count: 9 },
    enemy: {
      name: "Demon", color: 0xd11f1f, eye: 0xffe34d, behavior: "zigzag",
      count: 5, spawnDelay: 1200, speed: 210, amp: 120,
    },
    // Fire rain — fireballs raining down from multiple points.
    topHazard: { type: "drip", label: "Fire Rain", color: 0xff5a1f, rate: 360, dropSpeed: 340, size: 9 },
    weather: { kind: "ember", color: 0xffb347, count: 26 }, // floating embers
    layout: [[100, 340], [210, 250], [320, 330], [430, 240], [540, 330], [650, 240], [380, 150], [560, 140], [200, 150]],
  },
];

// =====================================================================
// Sound — tiny WebAudio synth (no asset files, no background music)
// =====================================================================
const SFX = {
  ctx: null,
  ready: false,
  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
  },
  resume() {
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    this.ready = true;
  },
  beep(freq, dur, type = "square", gain = 0.15) {
    if (!this.ctx || !this.ready) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  },
  sweep(f0, f1, dur, type = "sine", gain = 0.14) {
    if (!this.ctx || !this.ready) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.linearRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  },
  jump() { this.sweep(320, 720, 0.18, "sine", 0.12); },
  collect() { this.beep(880, 0.08, "square", 0.12); this.beep(1320, 0.10, "square", 0.10); },
  hurt() { this.sweep(420, 90, 0.35, "sawtooth", 0.18); },
  levelup() { this.beep(660, 0.10, "square", 0.12); this.beep(990, 0.12, "square", 0.12); this.beep(1320, 0.16, "square", 0.12); },
  win() { [523, 659, 784, 1047].forEach((f, i) => this.beep(f, 0.18, "triangle", 0.14)); },
  gameover() {
    this.beep(330, 0.18, "triangle", 0.16);
    this.beep(247, 0.18, "triangle", 0.16);
    this.beep(165, 0.34, "triangle", 0.16);
  },
};

// =====================================================================
// Scene-level state
// =====================================================================
let player;          // invisible physics body for the ghost
let ghostGfx;        // Graphics object drawn each frame (the wavy ghost)
let platforms;
let treats;          // current level's collectibles
let enemies;         // current level's roaming hazards (cross the screen)
let hazardDrops;     // top-hazard falling drops (waterfall/ooze/fire rain)
let hazardSwings;    // top-hazard pendulum sprites (vines/tentacles)
let hazardGfx;       // graphics layer for ropes/anchors/octopus body
let scoreText;
let levelText;
let treatText;       // shows treat name + remaining count
let livesGroup;
let centerText;
let hintText;

let score = 0;
let lives = 3;
let levelIndex = 0;  // 0-based index into LEVELS
let invulnUntil = 0;
let busy = false;    // true during level transitions (blocks input/spawns)
let finished = false; // true on game-over or win (blocks gameplay)
let restartAllowedAt = 0; // earliest time a tap/key may restart after finish
let facing = 1;
let waveT = 0;

const GHOST_W = 40;
const GHOST_H = 44;
const PLAYER_SPEED = 230;
const JUMP_VELOCITY = -480;
const DOUBLE_JUMP_VELOCITY = JUMP_VELOCITY * 1.25; // 25% higher second jump
const MAX_JUMPS = 2;

// Wind: a horizontal acceleration (px/s^2) applied to every dynamic body.
// Strength scales with level (gentle on L1, strong on L5); direction is random
// per map load. windX is signed (negative = blowing left).
let windX = 0;
let jumpsUsed = 0;        // jumps taken since last grounded (for double-jump)
let jumpHeldLast = false; // rising-edge detection for the jump control

// Decorative, non-colliding weather drawn as a screen-space overlay.
let weather = [];         // array of {x,y,vx,vy,size,rot,spin,kind}
let weatherGfx;           // graphics layer (high depth, scrollFactor 0)

const def = () => LEVELS[levelIndex]; // current level definition

// =====================================================================
function preload() {
  const g = this.add.graphics();

  // Heart for the lives HUD (level-independent).
  g.fillStyle(0xff4d6d, 1);
  g.fillCircle(6, 6, 5);
  g.fillCircle(15, 6, 5);
  g.fillTriangle(1, 8, 20, 8, 10.5, 20);
  g.generateTexture("heart", 22, 22);
  g.destroy();

  SFX.init();
}

// Build the per-level textures: a platform, the treat, and the enemy.
// Regenerated on every level load so each map looks distinct.
function buildLevelTextures(scene) {
  const d = def();
  const g = scene.add.graphics();

  if (scene.textures.exists("platform")) scene.textures.remove("platform");
  g.fillStyle(d.platBody, 1);
  g.fillRect(0, 0, 64, 28);
  g.fillStyle(d.platTop, 1);
  g.fillRect(0, 0, 64, 6);
  g.generateTexture("platform", 64, 28);
  g.clear();

  // Treat: a rounded body in the level's treat color with a light highlight.
  if (scene.textures.exists("treat")) scene.textures.remove("treat");
  g.fillStyle(d.treat.color, 1);
  g.fillRoundedRect(2, 4, 24, 18, 6);
  g.fillStyle(0xffffff, 0.35);
  g.fillCircle(9, 10, 3);
  g.generateTexture("treat", 28, 26);
  g.clear();

  // Enemy: a menacing body + wings/legs + glowing eyes. Shape scales a bit
  // with how dangerous the level is so later enemies read as nastier.
  if (scene.textures.exists("enemy")) scene.textures.remove("enemy");
  const r = 8 + levelIndex; // body radius grows slightly per level
  const cx = 18, cy = 14;
  g.fillStyle(d.enemy.color, 1);
  g.fillCircle(cx, cy, r);
  // Spiky/wing limbs around the body.
  const spikes = 4 + levelIndex;
  for (let i = 0; i < spikes; i++) {
    const a = (i / spikes) * Math.PI * 2;
    const x1 = cx + Math.cos(a) * r;
    const y1 = cy + Math.sin(a) * r;
    const x2 = cx + Math.cos(a) * (r + 8);
    const y2 = cy + Math.sin(a) * (r + 8);
    g.lineStyle(3, d.enemy.color, 1);
    g.lineBetween(x1, y1, x2, y2);
  }
  // Glowing eyes.
  g.fillStyle(d.enemy.eye, 1);
  g.fillCircle(cx - 3, cy - 1, 2);
  g.fillCircle(cx + 3, cy - 1, 2);
  g.generateTexture("enemy", 40, 32);
  g.clear();

  // Top-hazard textures, themed to this level's hazard color.
  const h = d.topHazard;
  if (h) {
    // Falling drop (teardrop-ish blob) for drip-type hazards.
    if (scene.textures.exists("drop")) scene.textures.remove("drop");
    const ds = (h.size || 8);
    g.fillStyle(h.color, 1);
    g.fillCircle(ds, ds + 2, ds);
    g.fillTriangle(0, ds + 2, ds * 2, ds + 2, ds, -2);
    g.fillStyle(0xffffff, 0.3);
    g.fillCircle(ds - 2, ds, ds * 0.35);
    g.generateTexture("drop", ds * 2, ds * 2 + 4);
    g.clear();

    // Pendulum bob (vine pod / tentacle tip) for swing-type hazards.
    if (scene.textures.exists("bob")) scene.textures.remove("bob");
    const br = (h.bobR || 14);
    g.fillStyle(h.color, 1);
    g.fillCircle(br, br, br);
    g.fillStyle(0x000000, 0.18);
    g.fillCircle(br, br, br * 0.6);
    g.generateTexture("bob", br * 2, br * 2);
    g.clear();
  }

  g.destroy();
}

// =====================================================================
function create() {
  const scene = this;

  // Persistent objects (created once; reused across soft restarts).
  ghostGfx = this.add.graphics().setDepth(5);
  // Weather overlay: drawn in screen space ABOVE everything as a non-colliding
  // "watermark" so it never interferes with gameplay objects.
  weatherGfx = this.add.graphics().setDepth(25).setScrollFactor(0);

  const hudStyle = { fontFamily: "system-ui, sans-serif", fontSize: "20px", color: "#ff8c32", fontStyle: "bold" };
  // HUD/overlay text is pinned to the camera (scrollFactor 0) so it stays put
  // during the level-swipe transition that scrolls the world.
  scoreText = this.add.text(14, 12, "Score 0", hudStyle).setDepth(20).setScrollFactor(0);
  levelText = this.add.text(WIDTH / 2, 12, "", { ...hudStyle, color: "#b79bff" })
    .setOrigin(0.5, 0).setDepth(20).setScrollFactor(0);
  treatText = this.add.text(14, 38, "", { ...hudStyle, fontSize: "15px", color: "#f3e9ff" }).setDepth(20).setScrollFactor(0);

  livesGroup = this.add.group();

  centerText = this.add.text(WIDTH / 2, HEIGHT / 2 - 10, "", {
    fontFamily: "system-ui, sans-serif", fontSize: "38px", color: "#f3e9ff",
    align: "center", fontStyle: "bold",
  }).setOrigin(0.5).setDepth(30).setScrollFactor(0);
  hintText = this.add.text(WIDTH / 2, HEIGHT / 2 + 34, "", {
    fontFamily: "system-ui, sans-serif", fontSize: "18px", color: "#b79bff", align: "center",
  }).setOrigin(0.5).setDepth(30).setScrollFactor(0);

  // --- Input: keyboard ---
  const kb = this.input.keyboard;
  this.cursors = kb.createCursorKeys();
  this.keyA = kb.addKey(Phaser.Input.Keyboard.KeyCodes.A);
  this.keyD = kb.addKey(Phaser.Input.Keyboard.KeyCodes.D);
  this.keyW = kb.addKey(Phaser.Input.Keyboard.KeyCodes.W);
  this.keySpace = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

  // Register restart/audio-wake listeners ONCE. scene.restart() re-runs
  // create() but the input plugin survives, so re-adding here would stack
  // duplicate handlers and fire restart multiple times.
  if (!this.input.__halloInit) {
    this.input.__halloInit = true;
    const tryRestart = () => {
      SFX.resume();
      // restartAllowedAt gates out the same keypress/tap that ended the game,
      // and gives a brief beat so the player sees the Game Over screen.
      if (finished && this.time.now >= restartAllowedAt) {
        startNewGame(this);
      }
    };
    this.input.on("pointerdown", tryRestart);
    kb.on("keydown", tryRestart);
  }

  bindTouchControls();

  startNewGame(this);
}

// Soft restart — resets all game state and loads level 1. Used both for the
// initial start and for "play again", avoiding scene.restart() (which proved
// unreliable at re-running create() while physics was paused → frozen game).
function startNewGame(scene) {
  scene.physics.resume();
  scene.cameras.main.setScroll(0, 0);
  scene.tweens.killAll();

  score = 0;
  lives = 3;
  levelIndex = 0;
  invulnUntil = 0;
  busy = false;
  finished = false;
  facing = 1;
  waveT = 0;

  centerText.setText("");
  hintText.setText("");
  scoreText.setText("Score 0");

  loadLevel(scene);
}

// ---------------------------------------------------------------------
// Tear down the previous map and build the current one.
function loadLevel(scene) {
  busy = false;

  buildLevelTextures(scene);
  const d = def();

  scene.cameras.main.setBackgroundColor(d.bg);

  // Reset/rebuild platforms.
  if (platforms) platforms.clear(true, true);
  platforms = scene.physics.add.staticGroup();
  for (let x = 0; x < WIDTH; x += 64) {
    platforms.create(x + 32, HEIGHT - 14, "platform").refreshBody();
  }
  d.layout.forEach(([x, y]) => platforms.create(x, y, "platform").refreshBody());

  // Player (recreate so colliders bind to the fresh platform group).
  if (player) player.destroy();
  player = scene.physics.add.sprite(80, 200, "platform");
  player.setVisible(false);
  player.body.setSize(GHOST_W, GHOST_H);
  player.setBounce(0);
  player.setCollideWorldBounds(true);
  player.setDragX(800);
  scene.physics.add.collider(player, platforms);

  // Treats — exactly d.treat.count of them; clearing all advances the level.
  if (treats) treats.clear(true, true);
  treats = scene.physics.add.group();
  scene.physics.add.collider(treats, platforms);
  scene.physics.add.overlap(player, treats, collectTreat, null, scene);
  for (let i = 0; i < d.treat.count; i++) spawnTreat(scene);

  // Enemies.
  if (enemies) enemies.clear(true, true);
  enemies = scene.physics.add.group({ allowGravity: false });
  scene.physics.add.overlap(player, enemies, hitByEnemy, null, scene);
  if (scene.enemyTimer) scene.enemyTimer.remove();
  scene.enemyTimer = scene.time.addEvent({
    delay: d.enemy.spawnDelay, loop: true, callback: () => spawnEnemy(scene),
  });
  // Seed the initial wave so the map isn't empty.
  for (let i = 0; i < d.enemy.count; i++) spawnEnemy(scene);

  // --- Fixed animated top hazard (physics) ---
  setupTopHazard(scene);

  // --- Wind: random direction, strength grows with the level ---
  // L1 ≈ 40 px/s², L5 ≈ 200 px/s². Random sign each map load.
  const windMag = 40 + levelIndex * 40;
  windX = windMag * (Phaser.Math.Between(0, 1) === 0 ? -1 : 1);

  // --- Decorative weather drifting in the wind direction ---
  setupWeather(scene);

  // Double-jump counters reset for the new map.
  jumpsUsed = 0;
  jumpHeldLast = false;

  // God-mode for 3s on every map load so a freshly-spawned enemy sitting on
  // the ghost's start position can't instantly drain a life. The ghost blinks
  // while invulnerable (see drawGhost).
  invulnUntil = scene.time.now + 3000;

  // HUD.
  levelText.setText("Level " + (levelIndex + 1) + "/" + LEVELS.length + " · " + d.name);
  updateTreatHud();
  drawLives(scene);

  // Intro flash naming the map, its treat, top hazard, and the wind.
  const hz = d.topHazard ? "\n⚠ " + d.topHazard.label : "";
  const windArrow = windX < 0 ? "←" : "→";
  flashCenter.call(scene, d.name + "\n" + d.treat.emoji + " " + d.treat.name + hz +
    "\n🌬 Wind " + windArrow, "#ff8c32", 1300);
}

function updateTreatHud() {
  const d = def();
  const remaining = treats ? treats.countActive(true) : 0;
  treatText.setText("Eat " + d.treat.emoji + " " + d.treat.name + "  ×" + remaining);
}

function spawnTreat(scene) {
  const x = Phaser.Math.Between(40, WIDTH - 40);
  const t = treats.create(x, Phaser.Math.Between(20, 130), "treat");
  t.setBounce(0.4);
  t.setCollideWorldBounds(true);
  t.setVelocity(Phaser.Math.Between(-50, 50), 30);
}

function spawnEnemy(scene) {
  if (busy || finished) return;
  const d = def();
  const fromLeft = Phaser.Math.Between(0, 1) === 0;
  const y = Phaser.Math.Between(60, HEIGHT - 130);
  const speed = d.enemy.speed + Phaser.Math.Between(0, 40);
  const e = enemies.create(fromLeft ? -24 : WIDTH + 24, y, "enemy");
  e.body.setAllowGravity(false);
  e.setVelocityX(fromLeft ? speed : -speed);
  e.setFlipX(!fromLeft);
  e.baseY = y;
  e.phase = Phaser.Math.FloatBetween(0, Math.PI * 2);
  e.speed = speed;
  e.dir = fromLeft ? 1 : -1;
}

// ---------------------------------------------------------------------
// Top hazard: a fixed, animated, physics-bearing danger anchored to the top.
// Two flavors: "drip" (falling drops) and "swing" (pendulums on ropes).
function setupTopHazard(scene) {
  const h = def().topHazard;

  // Reset previous hazard objects.
  if (hazardDrops) hazardDrops.clear(true, true);
  if (hazardSwings) hazardSwings.forEach((s) => s.destroy());
  hazardSwings = [];
  if (hazardGfx) hazardGfx.clear(); else hazardGfx = scene.add.graphics().setDepth(4);
  if (scene.dripTimer) { scene.dripTimer.remove(); scene.dripTimer = null; }

  if (!h) return;

  if (h.type === "drip") {
    hazardDrops = scene.physics.add.group();
    scene.physics.add.overlap(player, hazardDrops, hitByDrop, null, scene);
    // Emit drops on a timer. Either from fixed columns or random x positions.
    scene.dripTimer = scene.time.addEvent({
      delay: h.rate, loop: true, callback: () => emitDrop(scene),
    });
  } else if (h.type === "swing") {
    // One physics-bearing bob per anchor; the rope is drawn each frame.
    hazardSwings = h.anchors.map((ax, i) => {
      const bob = scene.physics.add.sprite(ax, 40, "bob");
      bob.body.setAllowGravity(false);
      bob.body.setImmovable(true);
      bob.anchorX = ax;
      bob.len = h.len;
      bob.bobR = h.bobR;
      bob.period = h.period;
      bob.tphase = (i / h.anchors.length) * Math.PI; // stagger the swings
      scene.physics.add.overlap(player, bob, hitBySwing, null, scene);
      return bob;
    });
  }
}

function emitDrop(scene) {
  if (busy || finished || !hazardDrops) return;
  const h = def().topHazard;
  const x = h.columns
    ? Phaser.Math.RND.pick(h.columns) + Phaser.Math.Between(-10, 10)
    : Phaser.Math.Between(30, WIDTH - 30);
  const drop = hazardDrops.create(x, -10, "drop");
  drop.body.setAllowGravity(false);
  drop.setVelocityY(h.dropSpeed);
}

// ---------------------------------------------------------------------
// Decorative weather. These are NOT physics objects — they are plain data
// drawn on a screen-space overlay each frame, so they never collide with or
// affect any gameplay object. They drift with the wind and wrap around.
function setupWeather(scene) {
  const w = def().weather;
  weather = [];
  if (!w) return;
  for (let i = 0; i < w.count; i++) weather.push(makeWeatherParticle(true));
}

function makeWeatherParticle(initial) {
  const w = def().weather;
  // Spawn across the screen initially; afterwards just off the upwind edge.
  const x = initial ? Phaser.Math.Between(0, WIDTH) : (windX >= 0 ? -10 : WIDTH + 10);
  const y = Phaser.Math.Between(-10, HEIGHT);
  const baseFall = w.kind === "bubble" ? -Phaser.Math.Between(20, 50) // bubbles rise
    : Phaser.Math.Between(20, 60);
  return {
    x, y,
    vx: 0,                                  // wind is added each frame
    vy: baseFall,
    drift: Phaser.Math.FloatBetween(0.5, 1.4), // how much wind pushes it
    size: Phaser.Math.Between(3, 7),
    rot: Phaser.Math.FloatBetween(0, Math.PI * 2),
    spin: Phaser.Math.FloatBetween(-2, 2),
    sway: Phaser.Math.FloatBetween(0, Math.PI * 2),
    kind: w.kind,
    color: w.color,
  };
}

function collectTreat(playerSprite, treat) {
  treat.disableBody(true, true);
  score += 10;
  scoreText.setText("Score " + score);
  SFX.collect();
  updateTreatHud();

  // Level cleared when every treat is eaten.
  if (treats.countActive(true) === 0) {
    advanceLevel.call(this);
  }
}

// ---------------------------------------------------------------------
// Level cleared → swipe transition → next map (or win after level 5).
function advanceLevel() {
  if (busy) return;
  busy = true;
  if (this.enemyTimer) this.enemyTimer.remove();

  const last = levelIndex >= LEVELS.length - 1;
  if (last) {
    winGame.call(this);
    return;
  }

  SFX.levelup();
  flashCenter.call(this, "Level Complete!", "#7bff9b", 900);

  // Swipe: slide everything left off-screen, load next map, slide it in.
  const cam = this.cameras.main;
  this.time.delayedCall(700, () => {
    this.tweens.add({
      targets: cam, scrollX: WIDTH, duration: 450, ease: "Cubic.easeIn",
      onComplete: () => {
        levelIndex += 1;
        cam.setScroll(-WIDTH, 0);   // place new map off to the right
        loadLevel(this);
        this.tweens.add({
          targets: cam, scrollX: 0, duration: 450, ease: "Cubic.easeOut",
        });
      },
    });
  });
}

function hitByEnemy(playerSprite, enemy) {
  if (finished || busy || this.time.now < invulnUntil) return;
  enemy.destroy();
  damagePlayer.call(this);
}

// Top-hazard drop hit the ghost.
function hitByDrop(playerSprite, drop) {
  if (finished || busy || this.time.now < invulnUntil) return;
  drop.destroy();
  damagePlayer.call(this);
}

// Swinging pendulum bob hit the ghost (it isn't destroyed — it keeps swinging).
function hitBySwing(playerSprite, bob) {
  if (finished || busy || this.time.now < invulnUntil) return;
  damagePlayer.call(this);
}

// Shared "lose a life" reaction: knockback, brief god-mode blink, shake.
function damagePlayer() {
  lives -= 1;
  drawLives(this);
  SFX.hurt();
  player.setVelocity(facing * -160, -220);
  invulnUntil = this.time.now + 1400;
  this.cameras.main.shake(180, 0.012);
  if (lives <= 0) endGame.call(this);
}

function endGame() {
  finished = true;
  restartAllowedAt = this.time.now + 600; // ignore the death-input, allow after
  if (this.enemyTimer) this.enemyTimer.remove();
  if (this.dripTimer) { this.dripTimer.remove(); this.dripTimer = null; }
  this.physics.pause();
  SFX.gameover();
  centerText.setColor("#ff6b6b");
  centerText.setText("Game Over\nLevel " + (levelIndex + 1) + " · Score " + score);
  hintText.setText(isTouch() ? "Tap to play again" : "Press any key / tap to play again");
}

function winGame() {
  finished = true;
  restartAllowedAt = this.time.now + 600;
  if (this.enemyTimer) this.enemyTimer.remove();
  if (this.dripTimer) { this.dripTimer.remove(); this.dripTimer = null; }
  if (enemies) enemies.clear(true, true);
  this.physics.pause();
  SFX.win();
  centerText.setColor("#ffd34d");
  centerText.setText("🎉 You Win! 🎉\nAll 5 maps cleared · Score " + score);
  hintText.setText(isTouch() ? "Tap to play again" : "Press any key / tap to play again");
}

function flashCenter(msg, color, ms) {
  centerText.setColor(color || "#f3e9ff");
  centerText.setText(msg);
  this.time.delayedCall(ms || 600, () => {
    if (!finished) centerText.setText("");
  });
}

function drawLives(scene) {
  livesGroup.clear(true, true);
  for (let i = 0; i < lives; i++) {
    const h = scene.add.image(WIDTH - 22 - i * 26, 22, "heart").setDepth(20).setScrollFactor(0);
    livesGroup.add(h);
  }
}

// =====================================================================
function update(time, delta) {
  if (finished) { drawGhost(true); return; }
  waveT += delta / 1000;

  const dt = delta / 1000;

  if (!busy) {
    const left = input.left || this.cursors.left.isDown || this.keyA.isDown;
    const right = input.right || this.cursors.right.isDown || this.keyD.isDown;
    const jump = input.jump || this.cursors.up.isDown || this.keyW.isDown || this.keySpace.isDown;

    if (left && !right) { player.setVelocityX(-PLAYER_SPEED); facing = -1; }
    else if (right && !left) { player.setVelocityX(PLAYER_SPEED); facing = 1; }

    const onGround = player.body.blocked.down || player.body.touching.down;
    if (onGround) jumpsUsed = 0; // touching ground refreshes the jump budget

    // Drag is strong on the ground (snappy stop) but near-zero in the air, so
    // wind can carry the ghost sideways mid-jump instead of being damped out.
    player.setDragX(onGround ? 800 : 30);

    // Double-jump: edge-detect the press. First press from the ground does a
    // normal jump; a second press while airborne does a 25%-higher jump.
    const jumpPressed = jump && !jumpHeldLast;
    if (jumpPressed && jumpsUsed < MAX_JUMPS) {
      if (jumpsUsed === 0) {
        player.setVelocityY(JUMP_VELOCITY);
        SFX.jump();
      } else {
        player.setVelocityY(DOUBLE_JUMP_VELOCITY);
        SFX.jump();
        SFX.beep(1040, 0.07, "square", 0.10); // extra blip for the double jump
      }
      jumpsUsed += 1;
    }
    jumpHeldLast = jump;

    if (player.y > HEIGHT + 40) player.setPosition(80, 100);
  }

  // --- Wind affects every dynamic gameplay body (player, treats, enemies,
  //     hazard drops). Applied as a horizontal velocity nudge each frame. ---
  applyWind(dt);

  updateEnemies(delta);
  updateTopHazard(delta);
  updateWeather(dt);
  drawGhost(false);
}

// ---------------------------------------------------------------------
// Push all dynamic bodies sideways by the current wind. Enemies set their own
// X velocity each frame in updateEnemies, so for them we shift baseY-less and
// instead nudge their velocity before that runs (order: applyWind is called
// first). For treats/drops/player we add to velocity directly.
function applyWind(dt) {
  if (!windX) return;
  const nudge = windX * dt;

  if (player && player.body) {
    player.body.velocity.x += nudge;
    // Cap wind-driven drift so a long airborne stretch can't fling the ghost
    // across the screen; player input (±PLAYER_SPEED) is always allowed.
    const cap = PLAYER_SPEED + 120;
    player.body.velocity.x = Phaser.Math.Clamp(player.body.velocity.x, -cap, cap);
  }

  if (treats) treats.children.iterate((t) => {
    if (t && t.active && t.body) t.body.velocity.x += nudge;
  });
  if (hazardDrops) hazardDrops.children.iterate((dp) => {
    if (dp && dp.active && dp.body) dp.body.velocity.x += nudge;
  });
  if (enemies) enemies.children.iterate((e) => {
    if (e && e.active && e.body) e.body.velocity.x += nudge;
  });
}

// ---------------------------------------------------------------------
// Advance and draw the decorative weather overlay (screen-space, no physics).
function updateWeather(dt) {
  if (!weatherGfx) return;
  weatherGfx.clear();
  if (!weather.length) return;

  for (const p of weather) {
    p.sway += dt * 2;
    // Wind drives horizontal motion; a little sine sway makes it organic.
    p.x += (windX * p.drift * dt) + Math.sin(p.sway) * 18 * dt;
    p.y += p.vy * dt;
    p.rot += p.spin * dt;

    // Wrap when leaving the screen so the field stays populated.
    const off = 14;
    if (p.y > HEIGHT + off || p.y < -off - 5 ||
        p.x < -off - 40 || p.x > WIDTH + off + 40) {
      Object.assign(p, makeWeatherParticle(false));
      continue;
    }
    drawWeatherParticle(p);
  }
}

function drawWeatherParticle(p) {
  const g = weatherGfx;
  switch (p.kind) {
    case "leaf": { // small rotated oval
      g.fillStyle(p.color, 0.7);
      g.save(); g.translateCanvas(p.x, p.y); g.rotateCanvas(p.rot);
      g.fillEllipse(0, 0, p.size * 2.2, p.size); g.restore();
      break;
    }
    case "petal": {
      g.fillStyle(p.color, 0.7);
      g.save(); g.translateCanvas(p.x, p.y); g.rotateCanvas(p.rot);
      g.fillEllipse(0, 0, p.size * 1.6, p.size * 0.9); g.restore();
      break;
    }
    case "ember": {
      g.fillStyle(p.color, 0.55 + 0.3 * Math.abs(Math.sin(p.sway)));
      g.fillCircle(p.x, p.y, p.size * 0.6);
      break;
    }
    case "bubble": {
      g.lineStyle(1.5, p.color, 0.6);
      g.strokeCircle(p.x, p.y, p.size);
      g.fillStyle(p.color, 0.12);
      g.fillCircle(p.x, p.y, p.size);
      break;
    }
    case "dust":
    default: {
      g.fillStyle(p.color, 0.4);
      g.fillCircle(p.x, p.y, p.size * 0.5);
      break;
    }
  }
}

// ---------------------------------------------------------------------
// Animate the fixed top hazard and draw its non-physics parts (ropes,
// octopus body). Swing bobs are physics sprites we reposition each frame;
// drops are physics sprites we just cull when off-screen.
function updateTopHazard(delta) {
  const h = def().topHazard;
  if (!h) return;

  if (hazardGfx) hazardGfx.clear();

  if (h.type === "drip" && hazardDrops) {
    hazardDrops.children.iterate((dp) => {
      if (dp && dp.active && dp.y > HEIGHT + 20) dp.destroy();
    });
  }

  if (h.type === "swing" && hazardSwings && hazardSwings.length) {
    // Draw an octopus "head" spanning the anchors, if requested.
    if (h.octopus && hazardGfx) {
      hazardGfx.fillStyle(h.color, 1);
      hazardGfx.fillEllipse(WIDTH / 2, 6, WIDTH * 0.9, 54);
      hazardGfx.fillStyle(0xffe34d, 1);
      hazardGfx.fillCircle(WIDTH / 2 - 40, 10, 5);
      hazardGfx.fillCircle(WIDTH / 2 + 40, 10, 5);
    }
    hazardSwings.forEach((bob) => {
      if (!bob || !bob.active) return;
      // Pendulum: angle swings as a sine over the configured period.
      const ang = Math.sin((waveT / bob.period) * Math.PI * 2) * 0.9; // ±~51°
      const bx = bob.anchorX + Math.sin(ang) * bob.len;
      const by = 12 + Math.cos(ang) * bob.len;
      bob.setPosition(bx, by);
      // Rope from the ceiling anchor to the bob.
      if (hazardGfx) {
        hazardGfx.lineStyle(3, h.color, 0.9);
        hazardGfx.lineBetween(bob.anchorX, 8, bx, by);
        hazardGfx.fillStyle(0x222222, 0.5);
        hazardGfx.fillCircle(bob.anchorX, 8, 4); // anchor knob
      }
    });
  }
}

// ---------------------------------------------------------------------
// Per-level enemy movement. All cross the screen horizontally; the vertical
// motion differs by behavior to make later enemies harder to dodge.
function updateEnemies(delta) {
  if (!enemies) return;
  const d = def();
  enemies.children.iterate((e) => {
    if (!e || !e.active) return;
    switch (d.enemy.behavior) {
      case "wave": // gentle sine bob (bats)
        e.y = e.baseY + Math.sin(waveT * 4 + e.phase) * d.enemy.amp;
        break;
      case "dive": // sink downward then level off (spiders on threads)
        e.baseY = Math.min(HEIGHT - 80, e.baseY + delta * 0.03);
        e.y = e.baseY + Math.sin(waveT * 8 + e.phase) * 4;
        break;
      case "track": // drift toward the ghost's height (skulls)
        if (player) {
          e.baseY += Math.sign(player.y - e.baseY) * delta * 0.05;
          e.y = e.baseY + Math.sin(waveT * 6 + e.phase) * 6;
        }
        break;
      case "zigzag": // sharp sine zig-zag (slimes, demons)
        e.y = e.baseY + Math.sin(waveT * 7 + e.phase) * d.enemy.amp;
        break;
      default:
        e.y = e.baseY;
    }
    if (e.x < -70 || e.x > WIDTH + 70) e.destroy();
  });
}

// ---------------------------------------------------------------------
// Draw the ghost with an animated sinusoidal bottom edge.
function drawGhost(frozen) {
  if (!ghostGfx || !player) return;
  const cx = player.x;
  const cy = player.y;
  const w = GHOST_W;
  const h = GHOST_H;
  const left = cx - w / 2;
  const top = cy - h / 2;

  const now = player.scene.time.now;
  const blink = !frozen && now < invulnUntil && Math.floor(now / 90) % 2 === 0;

  ghostGfx.clear();
  if (blink) return;

  const bodyTop = top + w / 2;
  const skirtTop = top + h - 12;
  ghostGfx.fillStyle(GHOST_COLOR, 1);

  ghostGfx.beginPath();
  ghostGfx.arc(cx, bodyTop, w / 2, Math.PI, 0, false);
  ghostGfx.lineTo(left + w, skirtTop);

  const waves = 3, amp = 6, steps = 24;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = left + w - t * w;
    const phase = frozen ? 0 : waveT * 6;
    const y = skirtTop + Math.sin(t * Math.PI * waves + phase) * amp + amp;
    ghostGfx.lineTo(x, y);
  }
  ghostGfx.lineTo(left, bodyTop);
  ghostGfx.closePath();
  ghostGfx.fillPath();

  const eyeDir = facing * 4;
  ghostGfx.fillStyle(GHOST_EYE, 1);
  ghostGfx.fillCircle(cx - 8 + eyeDir, bodyTop - 2, 4);
  ghostGfx.fillCircle(cx + 8 + eyeDir, bodyTop - 2, 4);
}

// =====================================================================
// Touch controls — wire DOM buttons to the shared `input` object.
// =====================================================================
function isTouch() {
  return ("ontouchstart" in window) || navigator.maxTouchPoints > 0;
}

function bindTouchControls() {
  if (bindTouchControls.done) return;
  bindTouchControls.done = true;

  if (isTouch()) document.body.classList.add("has-touch");

  const hook = (id, prop) => {
    const el = document.getElementById(id);
    if (!el) return;
    const on = (e) => { e.preventDefault(); input[prop] = true; el.classList.add("active"); SFX.resume(); };
    const off = (e) => { e.preventDefault(); input[prop] = false; el.classList.remove("active"); };
    el.addEventListener("touchstart", on, { passive: false });
    el.addEventListener("touchend", off, { passive: false });
    el.addEventListener("touchcancel", off, { passive: false });
    el.addEventListener("mousedown", on);
    el.addEventListener("mouseup", off);
    el.addEventListener("mouseleave", off);
  };
  hook("btn-left", "left");
  hook("btn-right", "right");
  hook("btn-jump", "jump");
}
