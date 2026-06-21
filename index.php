<?php
// Cache-busting version stamp: changes whenever game.js is modified, so
// browsers always fetch the latest build instead of a stale cached copy.
$gjv = @filemtime(__DIR__ . '/game.js') ?: time();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="mobile-web-app-capable" content="yes" />
  <title>Halloworld — Phaser Physics Game</title>
  <style>
    :root { color-scheme: dark; }
    html, body {
      margin: 0;
      padding: 0;
      background: #140d1f;
      color: #f3e9ff;
      font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
      height: 100%;
      width: 100%;
      overflow: hidden;
      overscroll-behavior: none;
      touch-action: none;
      -webkit-user-select: none;
      user-select: none;
    }
    #game {
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100%;
    }
    #game canvas { display: block; }

    /* The "back" link floats top-left, out of the play area on desktop. */
    a.back {
      position: fixed;
      top: max(8px, env(safe-area-inset-top));
      right: max(10px, env(safe-area-inset-right));
      z-index: 30;
      color: #b79bff;
      background: rgba(20, 13, 31, 0.55);
      padding: 5px 11px;
      border-radius: 999px;
      text-decoration: none;
      font-size: 0.78rem;
      backdrop-filter: blur(4px);
    }
    a.back:hover { background: rgba(20, 13, 31, 0.85); }

    /* On-screen touch controls — hidden on devices without touch. */
    #touch {
      position: fixed;
      inset: 0;
      z-index: 20;
      pointer-events: none;
      display: none;
    }
    body.has-touch #touch { display: block; }

    .btn {
      position: absolute;
      bottom: max(18px, env(safe-area-inset-bottom));
      width: 74px;
      height: 74px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.10);
      border: 2px solid rgba(255, 255, 255, 0.22);
      color: #f3e9ff;
      font-size: 30px;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: auto;
      touch-action: none;
      backdrop-filter: blur(3px);
      transition: background 0.08s ease, transform 0.08s ease;
    }
    .btn.active { background: rgba(255, 140, 50, 0.45); transform: scale(0.92); }
    #btn-left  { left: max(16px, env(safe-area-inset-left)); }
    #btn-right { left: calc(max(16px, env(safe-area-inset-left)) + 90px); }
    #btn-jump  { right: max(16px, env(safe-area-inset-right)); background: rgba(255, 140, 50, 0.18); }
  </style>
</head>
<body>
  <div id="game"></div>

  <div id="touch" aria-hidden="true">
    <div class="btn" id="btn-left">◀</div>
    <div class="btn" id="btn-right">▶</div>
    <div class="btn" id="btn-jump">⤒</div>
  </div>

  <a class="back" href="/">← Games</a>

  <script src="https://cdn.jsdelivr.net/npm/phaser@3.80.1/dist/phaser.min.js"></script>
  <script src="game.js?v=<?= $gjv ?>"></script>
</body>
</html>
