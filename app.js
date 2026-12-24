const CONFIG = {
  APP_NAME: "Pof-Pof",
  SLEEPING_IMAGE_DIR: "./assets/tidur/",
  SLEEPING_IMAGES: [
    "asa-tidur.png",
    "asa-tidur2.png"
  ],
  MOON_SECRET_TEXT: "proud of you, quietly.",
  MOON_SECRET_TEXT_THIRD: "the moon is beautiful, isn't it?",
  POLAROID_CAPTION: "pof-pof❄️",
  POLAROID_NOTE_MAX_LEN: 32,
  NORMAL_QUOTES: [
    "satu-satu aja, kelar kok.",
    "isokay ngeluh.",
    "kepalanya berasap ya?",
    "udah sejauh ini, lumayan banget.",
    "deadline masih nunggu, santai.",
    "aku juga males nugas.",
    "dingin ya? aku juga.",
    "jangan ditumpuk 4, serem.",
    "makasih udah ngebuat aku."
  ],
  RARE_INSIDE_JOKES: [
    "lu makan, gua kasih 100k. suapin",
    "laperrr",
    "mau makannn",
    "mau tidurrr"
  ],
  EXPLODE_LINES: [
    "pof!",
    "kebanyakan!",
    "yah ambruk."
  ],
  CAT_TAP_LINES: [
    "purr…",
    "dingin.",
    "makan?"
  ],
  FLING_LINES: [
    "wush—",
    "bikin wish."
  ]
};

(() => {
  "use strict";

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const canvas = document.getElementById("scene");
  const ctx = canvas.getContext("2d", { alpha: false });
  const brandMark = document.getElementById("brandMark");
  const hintText = document.getElementById("hintText");
  const audioBtn = document.getElementById("audioBtn");
  const iconSoundOn = document.getElementById("iconSoundOn");
  const iconSoundOff = document.getElementById("iconSoundOff");
  const resetBtn = document.getElementById("resetBtn");
  const cameraBtn = document.getElementById("cameraBtn");
  const flashLayer = document.getElementById("flashLayer");
  const polaroidModal = document.getElementById("polaroidModal");
  const polaroidImg = document.getElementById("polaroidImg");
  const polaroidNoteInput = document.getElementById("polaroidNoteInput");
  const polaroidNoteCount = document.getElementById("polaroidNoteCount");
  const savePolaroidBtn = document.getElementById("savePolaroidBtn");
  const closePolaroidBtn = document.getElementById("closePolaroidBtn");
  const nightModal = document.getElementById("nightModal");
  const nightDismissBtn = document.getElementById("nightDismissBtn");
  const nightReopenBtn = document.getElementById("nightReopenBtn");
  const nightPhoto = document.getElementById("nightPhoto");
  const nightFallback = document.getElementById("nightFallback");
  const liveRegion = document.getElementById("liveRegion");

  document.title = CONFIG.APP_NAME;
  brandMark.textContent = CONFIG.APP_NAME;

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = reducedMotionQuery.matches;
  reducedMotionQuery.addEventListener?.("change", (e) => {
    reducedMotion = e.matches;
  });

  function announce(text) {
    liveRegion.textContent = "";
    requestAnimationFrame(() => {
      liveRegion.textContent = text;
    });
  }

  function detectNightMode() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("night") === "1") return true;
    const h = new Date().getHours();
    return h >= 22 || h < 5;
  }

  const isNightMode = detectNightMode();

  function buildGrainPattern() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const g = c.getContext("2d");
    const img = g.createImageData(128, 128);
    const rng = mulberry32(40917);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = rng() > 0.5 ? 255 : 18;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = Math.floor(rng() * 14);
    }
    g.putImageData(img, 0, 0);
    return ctx.createPattern(c, "repeat");
  }

  const grainPattern = buildGrainPattern();

  const sound = new window.PofAudioEngine({ isNightMode });
  const unlockOnGesture = (e) => {
    if (sound.unlocked) {
      window.removeEventListener("pointerdown", unlockOnGesture);
      return;
    }
    if (!sound.muted && !(e.target && e.target.closest && e.target.closest("#audioBtn"))) {
      sound.unlock();
      window.removeEventListener("pointerdown", unlockOnGesture);
    }
  };
  window.addEventListener("pointerdown", unlockOnGesture, { passive: true });

  let W = window.innerWidth;
  let H = window.innerHeight;
  let DPR = Math.min(window.devicePixelRatio || 1, 2);
  let baseUnit = 1;
  let time = 0;

  function computeBaseUnit() {
    return clamp(Math.min(W, H) / 430, 0.82, 1.24);
  }

  function getSnowTopY(x) {
    const nx = x / Math.max(W, 1);
    const base = H * (W < 620 ? 0.655 : 0.675);
    return base + Math.sin(nx * Math.PI * 1.85 + 0.45) * H * 0.022 + Math.cos(nx * Math.PI * 3.1) * H * 0.008;
  }

  function getMidHillY(x) {
    const nx = x / Math.max(W, 1);
    return H * 0.615 - Math.sin(nx * Math.PI * 1.35 + 0.15) * H * 0.042 + Math.cos(nx * Math.PI * 2.4) * H * 0.012;
  }

  function getBackRidgeY(x) {
    const nx = x / Math.max(W, 1);
    return H * 0.565 - Math.sin(nx * Math.PI * 1.1 + 1.1) * H * 0.052 - Math.cos(nx * Math.PI * 2.2) * H * 0.016;
  }

  function getMoonPos() {
    return {
      x: clamp(W * 0.19, 64, 195),
      y: clamp(H * 0.165, 76, 155),
      r: clamp(Math.min(W, H) * 0.068, 24, 40)
    };
  }

  function getLanterns() {
    const list = [
      { nx: 0.125, scale: 1.0 },
      { nx: 0.875, scale: 0.96 }
    ];
    if (W >= 840) {
      list.push({ nx: 0.51, scale: 0.78 });
    }
    return list.map((l, idx) => {
      const x = l.nx * W;
      const y = Math.min(getMidHillY(x) + 4, getSnowTopY(x) - 10);
      return { x, y, scale: l.scale * baseUnit, phase: idx * 1.9 + 0.6 };
    });
  }

  const world = {
    hasInteracted: false,
    lanternGlow: 0,
    starPower: 0,
    auroraPower: 0,
    stars: [],
    ambientSnow: [],
    particles: [],
    tracks: [],
    mounds: [],
    balls: [],
    snowmen: [],
    accessories: [],
    shootingStars: [],
    floatingTexts: [],
    bubbles: [],
    moonTaps: 0,
    moonTapWindow: 0,
    moonPulse: 0,
    moonRevealCount: 0,
    activeMoonText: CONFIG.MOON_SECRET_TEXT,
    constellationTimer: 0,
    constellationDuration: 7.4,
    swirlTimer: 0,
    windResetTimer: 0,
    windResetCleared: false,
    ambientMeteorTimer: 6.5,
    idleChatterTimer: 15,
    greetedFirstSnowman: false,
    normalTapsSinceRare: 0,
    lastQuoteWasRare: false,
    lastNormalIdx: -1,
    lastRareIdx: -1,
    lastExplodeIdx: -1,
    lastCatIdx: -1,
    lastFlingIdx: -1,
    pointer: { x: W * 0.5, y: H * 0.5, active: false },
    lastSkyTap: { x: 0, y: 0, t: 0 },
    snowCat: {
      state: "hidden",
      x: 0,
      y: 0,
      nx: 0.78,
      ny: 0,
      targetX: 0,
      targetY: 0,
      peekProgress: 0,
      walkT: 0,
      blinkTimer: 2.5,
      blink: 0,
      purrTimer: 0,
      hopPhase: 0,
      earTwitch: 0,
      facing: -1
    },
    nightPolaroid: {
      state: "hidden",
      x: 0,
      y: -60,
      anchorX: 0,
      targetY: 0,
      nx: 0.72,
      nyDepth: 0.24,
      rot: -0.14,
      phase: 0.7,
      scale: 1,
      vScale: 0,
      sparkTimer: 0,
      zzzTimer: 1.5
    }
  };

  function pickVariedLine(list, lastIdxKey) {
    if (!list || list.length === 0) return "";
    let idx = Math.floor(Math.random() * list.length);
    if (list.length > 1 && idx === world[lastIdxKey]) {
      idx = (idx + 1) % list.length;
    }
    world[lastIdxKey] = idx;
    return list[idx];
  }

  function showBubble(targetId, text, opts = {}) {
    const isCat = Boolean(opts.isCat);
    const isRare = Boolean(opts.isRare);
    world.bubbles = world.bubbles.filter((b) => !(b.isCat === isCat && b.snowmanId === targetId));
    world.bubbles.push({
      snowmanId: targetId,
      isCat,
      text,
      isRare,
      life: 0,
      maxLife: opts.duration || (isRare ? 3.5 : 3.05),
      seed: Math.random() * 10
    });
  }

  const ACCESSORY_TYPES = ["scarf", "beanie", "glasses", "twigs", "catEars", "cocoa", "lantern"];
  const KNIT_COLORS = [
    { main: "#efe5d3", stripe: "#c49a6c" },
    { main: "#6d8fb3", stripe: "#dce7f3" },
    { main: "#e2b45a", stripe: "#f7ebd0" },
    { main: "#7aa69b", stripe: "#dcebe7" },
    { main: "#d48c84", stripe: "#f6ece6" }
  ];

  function makeOrganicHarmonics(seed) {
    const rng = mulberry32(seed);
    const h = [];
    for (let k = 2; k <= 6; k++) {
      h.push({
        k,
        amp: (0.012 + rng() * 0.015) * (k <= 3 ? 1 : 0.65),
        phase: rng() * Math.PI * 2
      });
    }
    return h;
  }

  let idCounter = 1;

  function createSnowball(x, y, r) {
    const seed = (idCounter++ * 2654435761) >>> 0;
    return {
      id: idCounter,
      x,
      y,
      nx: x / Math.max(W, 1),
      nyDepth: clamp((y - getSnowTopY(x)) / Math.max(H - getSnowTopY(x), 1), 0.12, 0.86),
      r,
      vx: 0,
      vy: 0,
      rollAngle: 0,
      sx: 1,
      sy: 1,
      vsx: 0,
      vsy: 0,
      harmonics: makeOrganicHarmonics(seed),
      state: "ground",
      targetY: y,
      seed
    };
  }

  function createAccessory(type, x, y) {
    const palette = KNIT_COLORS[Math.floor(Math.random() * KNIT_COLORS.length)];
    return {
      id: idCounter++,
      type,
      x,
      y,
      nx: x / Math.max(W, 1),
      nyDepth: clamp((y - getSnowTopY(x)) / Math.max(H - getSnowTopY(x), 1), 0.16, 0.84),
      vx: (Math.random() - 0.5) * 140,
      vy: -240 - Math.random() * 90,
      targetY: clamp(y + 18, getSnowTopY(x) + 28, H - 30),
      color: palette.main,
      accent: palette.stripe,
      attachedTo: null,
      scale: 0.4,
      vScale: 6.5,
      rot: (Math.random() - 0.5) * 0.4
    };
  }

  function initStars() {
    const rng = mulberry32(19301);
    world.stars = [];
    for (let i = 0; i < 115; i++) {
      world.stars.push({
        nx: rng(),
        ny: rng() * 0.56,
        r: 0.65 + rng() * 1.45,
        phase: rng() * Math.PI * 2,
        speed: 0.9 + rng() * 1.8,
        tier: i < 42 ? 0 : 1,
        warm: rng() < 0.35
      });
    }
  }

  function initAmbientSnow() {
    const rng = mulberry32(77123);
    world.ambientSnow = [];
    const count = 64;
    for (let i = 0; i < count; i++) {
      world.ambientSnow.push({
        x: rng() * W,
        y: rng() * H,
        r: 1.0 + rng() * 2.2,
        speed: 14 + rng() * 24,
        drift: (rng() - 0.5) * 14,
        phase: rng() * Math.PI * 2,
        alpha: 0.25 + rng() * 0.55
      });
    }
  }

  function spawnMounds(count = 4) {
    world.mounds = [];
    const slots = [0.18, 0.41, 0.64, 0.84];
    for (let i = 0; i < Math.min(count, slots.length); i++) {
      const nx = clamp(slots[i] + (Math.random() - 0.5) * 0.08, 0.1, 0.9);
      const x = nx * W;
      const topY = getSnowTopY(x);
      const nyDepth = 0.28 + Math.random() * 0.5;
      const y = topY + (H - topY) * nyDepth;
      world.mounds.push({
        id: idCounter++,
        nx,
        nyDepth,
        x,
        y,
        phase: Math.random() * Math.PI * 2,
        respawnAt: 0,
        found: false
      });
    }
  }

  function resizeCanvas() {
    W = window.innerWidth;
    H = window.innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    baseUnit = computeBaseUnit();

    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    world.balls.forEach((b) => {
      b.x = clamp(b.nx * W, b.r + 12, W - b.r - 12);
      const top = getSnowTopY(b.x);
      b.targetY = clamp(top + (H - top) * b.nyDepth, top + 20, H - b.r - 12);
      if (b.state === "ground") b.y = b.targetY;
    });

    world.snowmen.forEach((s) => {
      s.x = clamp(s.nx * W, 42, W - 42);
      const top = getSnowTopY(s.x);
      s.baseY = clamp(top + (H - top) * s.nyDepth, top + 26, H - 24);
    });

    world.accessories.forEach((a) => {
      if (!a.attachedTo) {
        a.x = clamp(a.nx * W, 24, W - 24);
        const top = getSnowTopY(a.x);
        a.targetY = clamp(top + (H - top) * a.nyDepth, top + 22, H - 22);
        a.y = a.targetY;
      }
    });

    world.mounds.forEach((m) => {
      m.x = clamp(m.nx * W, 34, W - 34);
      const top = getSnowTopY(m.x);
      m.y = clamp(top + (H - top) * m.nyDepth, top + 24, H - 28);
    });

    if (world.snowCat.state !== "hidden") {
      const lanterns = getLanterns();
      const anchor = lanterns[1] || lanterns[0];
      world.snowCat.targetX = clamp(anchor.x - 42 * baseUnit, 56, W - 56);
      world.snowCat.targetY = getSnowTopY(world.snowCat.targetX) + 18 * baseUnit;
      if (world.snowCat.state === "sitting") {
        world.snowCat.x = world.snowCat.targetX;
        world.snowCat.y = world.snowCat.targetY;
      }
    }

    const np = world.nightPolaroid;
    if (np.state !== "hidden") {
      np.anchorX = clamp(np.nx * W, 44, W - 44);
      const top = getSnowTopY(np.anchorX);
      np.targetY = clamp(top + (H - top) * np.nyDepth, top + 28, H - 46);
      if (np.state === "landed") {
        np.x = np.anchorX;
        np.y = np.targetY;
      }
    }
  }

  function spawnNightPolaroid() {
    const np = world.nightPolaroid;
    np.nx = W < 620 ? 0.68 : 0.64;
    np.nyDepth = 0.24;
    np.anchorX = clamp(np.nx * W, 48, W - 48);
    const top = getSnowTopY(np.anchorX);
    np.targetY = clamp(top + (H - top) * np.nyDepth, top + 28, H - 48);
    np.x = np.anchorX;
    np.y = -42 * baseUnit;
    np.rot = -0.18;
    np.phase = Math.random() * Math.PI * 2;
    np.scale = 1;
    np.vScale = 0;
    np.sparkTimer = 0.1;
    np.zzzTimer = 1.6;
    np.state = "falling";
    preloadNextNightPhoto();
  }

  function emitSnowPuff(x, y, count = 10, spread = 1, warm = false) {
    const n = reducedMotion ? Math.ceil(count * 0.45) : count;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (24 + Math.random() * 95) * spread;
      world.particles.push({
        kind: warm && Math.random() < 0.4 ? "spark" : "puff",
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35 * spread,
        r: (warm ? 2.5 : 3.2) + Math.random() * 5.2 * baseUnit,
        life: 0,
        maxLife: 0.48 + Math.random() * 0.52,
        gravity: warm ? 18 : 110,
        color: warm ? "#ffdf91" : "#f2f7fc"
      });
    }
  }

  function emitEmoteParticles(x, y, kind = "heart", count = 3) {
    for (let i = 0; i < count; i++) {
      world.particles.push({
        kind,
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 24,
        vy: -26 - Math.random() * 24,
        r: (kind === "zzz" ? 11 : 6.5) * baseUnit,
        life: 0,
        maxLife: 1.55 + Math.random() * 0.65,
        gravity: -6,
        phase: Math.random() * Math.PI * 2,
        color: kind === "heart" ? "#f39da0" : "#ffdf91"
      });
    }
  }

  function emitMoonFireflies() {
    const moon = getMoonPos();
    const count = reducedMotion ? 18 : 40;
    for (let i = 0; i < count; i++) {
      world.particles.push({
        kind: "firefly",
        x: clamp(moon.x + (Math.random() - 0.35) * W * 0.72, 18, W - 18),
        y: clamp(moon.y + (Math.random() - 0.25) * H * 0.25, 22, H * 0.48),
        vx: (Math.random() - 0.5) * 22,
        vy: 12 + Math.random() * 24,
        r: 1.5 + Math.random() * 1.8,
        life: 0,
        maxLife: 4.0 + Math.random() * 2.8,
        gravity: 0,
        phase: Math.random() * Math.PI * 2,
        color: "#ffdf91"
      });
    }
  }

  function spawnShootingStar(startX, startY, vx, vy, golden = false) {
    world.shootingStars.push({
      x: startX,
      y: startY,
      vx,
      vy,
      golden,
      life: 0,
      maxLife: golden ? 1.55 : 0.95,
      trail: []
    });
  }

  function getSnowmanLayout(s) {
    const tiers = [];
    let curY = s.baseY - s.hopY;
    const n = s.tiers.length;
    const baseTilt = s.wobbly ? Math.sin(time * 2.3 + s.phase) * 0.14 + s.wobbleBias : 0;
    const panicTilt = s.state === "panic"
      ? Math.sin(time * (22 + s.panicProgress * 20)) * (0.08 + s.panicProgress * 0.24)
      : 0;
    const swayBase = s.type === "tall"
      ? Math.sin(time * 1.45 + s.phase) * 0.042
      : Math.sin(time * 2.4 + s.phase) * 0.028;

    for (let i = 0; i < n; i++) {
      const t = s.tiers[i];
      const r = t.r;
      const tierDelay = i * 0.45;
      const sway = (swayBase + baseTilt + panicTilt) * (i === 0 ? 0.22 : i * 0.82)
        + (i > 0 ? Math.sin(time * 1.45 + s.phase - tierDelay) * 0.015 : 0)
        + (i === n - 1 ? (s.curiousTilt || 0) : 0);
      if (i === 0) {
        curY -= r * 0.88 * s.sy;
      } else {
        const prevR = s.tiers[i - 1].r;
        curY -= (prevR + r) * 0.82 * s.sy;
      }
      const offsetX = Math.sin(sway) * (i * r * 1.18);
      tiers.push({
        x: s.x + offsetX,
        y: curY,
        r,
        angle: sway,
        harmonics: t.harmonics,
        rollAngle: t.rollAngle
      });
    }
    return tiers;
  }

  function checkWobbly(tiers) {
    for (let i = 1; i < tiers.length; i++) {
      if (tiers[i].r > tiers[i - 1].r * 1.08) return true;
    }
    return false;
  }

  function createSnowmanFromBalls(bottomBall, topBall) {
    const tiers = [
      { r: bottomBall.r, harmonics: bottomBall.harmonics, rollAngle: bottomBall.rollAngle },
      { r: topBall.r, harmonics: topBall.harmonics, rollAngle: topBall.rollAngle }
    ];
    const s = {
      id: idCounter++,
      x: bottomBall.x,
      baseY: bottomBall.targetY + bottomBall.r * 0.88,
      nx: bottomBall.x / Math.max(W, 1),
      nyDepth: clamp((bottomBall.targetY + bottomBall.r * 0.88 - getSnowTopY(bottomBall.x)) / Math.max(H - getSnowTopY(bottomBall.x), 1), 0.16, 0.88),
      tiers,
      type: "chibi",
      state: "alive",
      wobbly: checkWobbly(tiers),
      wobbleBias: (Math.random() < 0.5 ? -1 : 1) * 0.075,
      phase: Math.random() * Math.PI * 2,
      sx: 1.24,
      sy: 0.78,
      vsx: 0,
      vsy: 0,
      hopY: 0,
      hopVy: 0,
      idleTimer: 2.2 + Math.random() * 3.0,
      blinkTimer: 1.4 + Math.random() * 3.2,
      blink: 0,
      waveTimer: 0,
      socialTimer: 4.5 + Math.random() * 4.0,
      socialTargetId: null,
      socialLookTimer: 0,
      yawnTimer: isNightMode ? 6 + Math.random() * 8 : 999,
      yawning: 0,
      expr: "normal",
      exprTimer: 0,
      panicTimer: 0,
      panicProgress: 0,
      panicTickCd: 0,
      gazeX: 0,
      gazeY: 0,
      curiousTilt: 0,
      breathTimer: 3.5 + Math.random() * 4.0,
      accessories: {}
    };
    world.snowmen.push(s);
    const layout = getSnowmanLayout(s);
    const head = layout[layout.length - 1];
    emitSnowPuff(head.x, head.y + head.r * 0.4, 14, 0.9, true);
    sound.playAwaken(2);
    checkSnowCatTrigger();
    if (!world.greetedFirstSnowman) {
      world.greetedFirstSnowman = true;
      setTimeout(() => {
        if (world.snowmen.some((item) => item.id === s.id && item.state === "alive")) {
          s.expr = "happy";
          s.exprTimer = 2.4;
          s.waveTimer = 1.2;
          showBubble(s.id, "makasih udah dibikin.", { duration: 3.0 });
        }
      }, 480);
    }
    return s;
  }

  function addBallToSnowman(snowman, ball) {
    if (snowman.state === "panic") return false;
    snowman.tiers.push({ r: ball.r, harmonics: ball.harmonics, rollAngle: ball.rollAngle });

    if (snowman.tiers.length === 3) {
      snowman.type = "tall";
      snowman.wobbly = checkWobbly(snowman.tiers);
      snowman.sx = 1.22;
      snowman.sy = 0.80;
      const layout = getSnowmanLayout(snowman);
      const head = layout[layout.length - 1];
      emitSnowPuff(head.x, head.y + head.r * 0.35, 16, 1.0, true);
      sound.playAwaken(3);
      checkSnowCatTrigger();
      return true;
    }

    if (snowman.tiers.length >= 4) {
      snowman.state = "panic";
      snowman.panicTimer = 1.05;
      snowman.panicProgress = 0;
      snowman.panicTickCd = 0.05;
      snowman.sx = 1.18;
      snowman.sy = 0.84;
      sound.playPof(0.8, 1.18);
      return true;
    }
    return false;
  }

  function explodeSnowman(s) {
    const layout = getSnowmanLayout(s);
    const center = layout[Math.floor(layout.length / 2)] || { x: s.x, y: s.baseY - 50 };

    Object.values(s.accessories).forEach((acc) => {
      if (!acc) return;
      acc.attachedTo = null;
      acc.x = center.x + (Math.random() - 0.5) * 20;
      acc.y = center.y;
      acc.vx = (Math.random() - 0.5) * 180;
      acc.vy = -210 - Math.random() * 110;
      acc.targetY = clamp(s.baseY + (Math.random() - 0.5) * 22, getSnowTopY(acc.x) + 24, H - 24);
    });

    layout.forEach((tier) => {
      emitSnowPuff(tier.x, tier.y, 11, 1.35, false);
    });
    emitSnowPuff(center.x, center.y - 12, 14, 1.5, true);

    const explodeText = pickVariedLine(CONFIG.EXPLODE_LINES, "lastExplodeIdx");
    world.floatingTexts.push({
      text: explodeText,
      x: center.x,
      y: center.y - 26 * baseUnit,
      life: 0,
      maxLife: 1.4,
      style: "comic"
    });

    world.bubbles = world.bubbles.filter((b) => b.snowmanId !== s.id);
    world.snowmen = world.snowmen.filter((item) => item.id !== s.id);
    sound.playBoingPof();

    const witnesses = world.snowmen.filter((other) => other.state === "alive");
    witnesses.forEach((other) => {
      other.hopVy = 115 * baseUnit;
      other.expr = "plead";
      other.exprTimer = 2.0;
    });
    if (witnesses.length > 0 && Math.random() < 0.6) {
      const nearest = witnesses.reduce((a, b) => (Math.abs(a.x - center.x) < Math.abs(b.x - center.x) ? a : b));
      setTimeout(() => {
        if (world.snowmen.some((item) => item.id === nearest.id && item.state === "alive")) {
          showBubble(nearest.id, "jangan ditumpuk 4, serem.", { duration: 3.0 });
        }
      }, 340);
    }
  }

  function checkSnowCatTrigger() {
    if (world.snowCat.state !== "hidden") return;
    const aliveCount = world.snowmen.filter((s) => s.state === "alive").length;
    const hasCatEars = world.snowmen.some((s) => s.accessories.catEars);
    if (aliveCount >= 3 || hasCatEars) {
      const lanterns = getLanterns();
      const anchor = lanterns[1] || lanterns[0];
      const tx = clamp(anchor.x - 44 * baseUnit, 56, W - 56);
      const ty = getSnowTopY(tx) + 22 * baseUnit;
      world.snowCat.state = "peeking";
      world.snowCat.peekProgress = 0;
      world.snowCat.walkT = 0;
      world.snowCat.x = clamp(anchor.x + 12 * baseUnit, 34, W - 34);
      world.snowCat.y = getSnowTopY(world.snowCat.x) + 12 * baseUnit;
      world.snowCat.targetX = tx;
      world.snowCat.targetY = ty;
      world.snowCat.facing = tx < world.snowCat.x ? -1 : 1;
    }
  }

  function triggerSnowmanTap(s) {
    if (s.state !== "alive") return;
    s.hopVy = 210 * baseUnit;
    s.sx = 0.86;
    s.sy = 1.18;

    const RARE_CHANCE = 0.14;
    const RARE_COOLDOWN = 4;
    const canRare = !world.lastQuoteWasRare && world.normalTapsSinceRare >= RARE_COOLDOWN;
    const isRare = canRare && Math.random() < RARE_CHANCE;

    let text = "";
    if (isRare) {
      let idx = Math.floor(Math.random() * CONFIG.RARE_INSIDE_JOKES.length);
      if (CONFIG.RARE_INSIDE_JOKES.length > 1 && idx === world.lastRareIdx) {
        idx = (idx + 1) % CONFIG.RARE_INSIDE_JOKES.length;
      }
      world.lastRareIdx = idx;
      world.lastQuoteWasRare = true;
      world.normalTapsSinceRare = 0;
      text = CONFIG.RARE_INSIDE_JOKES[idx];
      s.expr = Math.random() < 0.5 ? "squee" : "plead";
      s.exprTimer = 3.2;
      sound.playRareJokeBloop();
    } else {
      let idx = Math.floor(Math.random() * CONFIG.NORMAL_QUOTES.length);
      if (CONFIG.NORMAL_QUOTES.length > 1 && idx === world.lastNormalIdx) {
        idx = (idx + 1) % CONFIG.NORMAL_QUOTES.length;
      }
      world.lastNormalIdx = idx;
      world.lastQuoteWasRare = false;
      world.normalTapsSinceRare += 1;
      text = CONFIG.NORMAL_QUOTES[idx];
      s.expr = "happy";
      s.exprTimer = 1.9;
      sound.playSnowmanChime();
    }

    showBubble(s.id, text, { isRare, duration: isRare ? 3.5 : 3.05 });
  }

  function triggerMagicSwirl() {
    if (world.swirlTimer > 0.6) return;
    world.swirlTimer = 3.6;
    sound.playWindSwirl(2.0);
    world.snowmen.forEach((s) => {
      if (s.state === "alive") {
        s.expr = "starry";
        s.exprTimer = 3.5;
      }
    });
    const count = reducedMotion ? 16 : 44;
    for (let i = 0; i < count; i++) {
      world.particles.push({
        kind: "swirl",
        x: Math.random() * W,
        y: Math.random() * H * 0.78,
        vx: 70 + Math.random() * 120,
        vy: -12 + Math.random() * 24,
        r: 1.8 + Math.random() * 3.0,
        life: 0,
        maxLife: 2.2 + Math.random() * 1.4,
        gravity: 0,
        phase: Math.random() * Math.PI * 2,
        color: Math.random() < 0.35 ? "#ffdf91" : "#eef6ff"
      });
    }
  }

  function markFirstInteraction() {
    if (!sound.muted) sound.unlock();
    if (!world.hasInteracted) {
      world.hasInteracted = true;
      hintText.classList.add("is-dismissed");
    }
  }

  const drag = {
    mode: null,
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    startTime: 0,
    moved: 0,
    ball: null,
    accessory: null,
    snowman: null,
    snapTarget: null,
    trackStroke: null,
    history: []
  };

  function recordVelocitySample(x, y) {
    const now = performance.now();
    drag.history.push({ x, y, t: now });
    while (drag.history.length > 6 || (drag.history.length > 2 && now - drag.history[0].t > 90)) {
      drag.history.shift();
    }
  }

  function getReleaseVelocity() {
    if (drag.history.length < 2) return { vx: 0, vy: 0 };
    const a = drag.history[0];
    const b = drag.history[drag.history.length - 1];
    const dt = Math.max((b.t - a.t) / 1000, 0.016);
    return { vx: (b.x - a.x) / dt, vy: (b.y - a.y) / dt };
  }

  function getAccessoryWorldPos(acc, snowman) {
    const layout = getSnowmanLayout(snowman);
    const head = layout[layout.length - 1];
    const torso = layout.length >= 3 ? layout[1] : layout[0];
    switch (acc.type) {
      case "beanie":
      case "catEars":
        return { x: head.x, y: head.y - head.r * 0.85 };
      case "glasses":
        return { x: head.x, y: head.y - head.r * 0.06 };
      case "scarf":
        return { x: head.x, y: head.y + head.r * 0.86 };
      case "twigs":
        return { x: torso.x, y: torso.y };
      case "cocoa":
        return { x: torso.x + torso.r * 1.15, y: torso.y + torso.r * 0.1 };
      case "lantern":
        return { x: torso.x - torso.r * 1.18, y: torso.y + torso.r * 0.14 };
      default:
        return { x: head.x, y: head.y };
    }
  }

  function hitTestSnowman(x, y) {
    for (let i = world.snowmen.length - 1; i >= 0; i--) {
      const s = world.snowmen[i];
      const layout = getSnowmanLayout(s);
      for (let j = layout.length - 1; j >= 0; j--) {
        const tier = layout[j];
        if (dist(x, y, tier.x, tier.y) <= tier.r + 14) {
          return s;
        }
      }
    }
    return null;
  }

  function hitTestLooseAccessory(x, y) {
    for (let i = world.accessories.length - 1; i >= 0; i--) {
      const a = world.accessories[i];
      if (!a.attachedTo && dist(x, y, a.x, a.y) <= 30 * baseUnit) {
        return a;
      }
    }
    return null;
  }

  function hitTestBall(x, y) {
    for (let i = world.balls.length - 1; i >= 0; i--) {
      const b = world.balls[i];
      if (b.state !== "skyFling" && dist(x, y, b.x, b.y) <= Math.max(b.r + 12, 26)) {
        return b;
      }
    }
    return null;
  }

  function findStackTarget(ball, forRoll = false) {
    let best = null;
    let bestDist = Infinity;

    for (const s of world.snowmen) {
      if (s.state !== "alive") continue;
      const layout = getSnowmanLayout(s);
      const base = layout[0];
      const top = layout[layout.length - 1];
      const dx = Math.abs(ball.x - top.x);
      const nearTop = dx < (ball.r + top.r) * 1.38 && ball.y > top.y - (ball.r + top.r) * 2.85 && ball.y < s.baseY + ball.r * 0.55;
      const rollOverlap = dist(ball.x, ball.y, base.x, base.y) < (ball.r + base.r) * 0.95 || dist(ball.x, ball.y, top.x, top.y) < (ball.r + top.r) * 1.1;
      if (forRoll ? rollOverlap : nearTop) {
        const d = dist(ball.x, ball.y, top.x, top.y - top.r * 0.75);
        if (d < bestDist) {
          bestDist = d;
          best = { kind: "snowman", target: s, x: top.x, y: top.y - (top.r + ball.r) * 0.82, r: top.r };
        }
      }
    }

    for (const other of world.balls) {
      if (other.id === ball.id || other.state !== "ground") continue;
      const dx = Math.abs(ball.x - other.x);
      const overlap = dist(ball.x, ball.y, other.x, other.y) < (ball.r + other.r) * 0.96;
      const aboveOrNear = dx < (ball.r + other.r) * 1.28 && ball.y > other.y - (ball.r + other.r) * 2.45 && ball.y < other.y + (ball.r + other.r) * 0.9;
      if (forRoll ? overlap : (overlap || aboveOrNear)) {
        const d = dist(ball.x, ball.y, other.x, other.y - other.r * 0.75);
        if (d < bestDist) {
          bestDist = d;
          best = { kind: "ball", target: other, x: other.x, y: other.y - (other.r + ball.r) * 0.82, r: other.r };
        }
      }
    }
    return best;
  }

  function pickUnusedAccessoryType() {
    const existing = new Set(world.accessories.map((a) => a.type));
    const unused = ACCESSORY_TYPES.filter((t) => !existing.has(t));
    const pool = unused.length > 0 ? unused : ACCESSORY_TYPES;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function handlePointerDown(e) {
    if (polaroidModal.classList.contains("is-open") || nightModal.classList.contains("is-open")) return;
    markFirstInteraction();

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    world.pointer = { x, y, active: true };

    const moon = getMoonPos();
    if (dist(x, y, moon.x, moon.y) <= Math.max(moon.r + 22, 48)) {
      world.moonTaps = world.moonTapWindow > 0 ? world.moonTaps + 1 : 1;
      world.moonTapWindow = 2.6;
      world.moonPulse = 1;
      sound.playMoonChime(world.moonTaps);
      emitSnowPuff(moon.x, moon.y, 7, 0.75, true);
      if (world.moonTaps >= 3) {
        world.moonTaps = 0;
        world.moonRevealCount += 1;
        const isThird = world.moonRevealCount >= 3;
        world.activeMoonText = isThird ? CONFIG.MOON_SECRET_TEXT_THIRD : CONFIG.MOON_SECRET_TEXT;
        world.constellationTimer = isThird ? world.constellationDuration + 1.4 : world.constellationDuration;
        emitMoonFireflies();
        if (isThird) {
          emitSnowPuff(moon.x, moon.y, 14, 1.25, true);
          world.snowmen.forEach((s) => {
            if (s.state === "alive") {
              s.expr = "starry";
              s.exprTimer = 3.2;
            }
          });
        }
      }
      return;
    }

    const np = world.nightPolaroid;
    if (np.state !== "hidden" && dist(x, y, np.x, np.y) <= Math.max(36 * baseUnit, 42)) {
      np.scale = 1.18;
      np.vScale = 0;
      emitSnowPuff(np.x, np.y, 12, 0.9, true);
      sound.playMoonChime(2);
      openNightModal();
      return;
    }

    if (world.snowCat.state === "sitting" && dist(x, y, world.snowCat.x, world.snowCat.y - 14 * baseUnit) <= 36 * baseUnit) {
      world.snowCat.purrTimer = 2.4;
      world.snowCat.hopPhase = 1;
      sound.playCatPurr();
      emitEmoteParticles(world.snowCat.x, world.snowCat.y - 34 * baseUnit, "heart", 3);
      const catLine = pickVariedLine(CONFIG.CAT_TAP_LINES, "lastCatIdx");
      showBubble("snow-cat", catLine, { isCat: true, duration: 2.5 });
      return;
    }

    const looseAcc = hitTestLooseAccessory(x, y);
    if (looseAcc) {
      drag.mode = "accessory";
      drag.pointerId = e.pointerId;
      drag.accessory = looseAcc;
      drag.startX = x;
      drag.startY = y;
      drag.lastX = x;
      drag.lastY = y;
      drag.moved = 0;
      looseAcc.vx = 0;
      looseAcc.vy = 0;
      canvas.setPointerCapture(e.pointerId);
      document.body.classList.add("is-dragging");
      return;
    }

    const ball = hitTestBall(x, y);
    if (ball) {
      drag.mode = "ball";
      drag.pointerId = e.pointerId;
      drag.ball = ball;
      drag.startX = x;
      drag.startY = y;
      drag.lastX = x;
      drag.lastY = y;
      drag.moved = 0;
      drag.history = [];
      recordVelocitySample(x, y);
      ball.state = "dragging";
      ball.vx = 0;
      ball.vy = 0;
      ball.sx = 0.92;
      ball.sy = 1.1;
      canvas.setPointerCapture(e.pointerId);
      document.body.classList.add("is-dragging");
      return;
    }

    const snowman = hitTestSnowman(x, y);
    if (snowman) {
      drag.mode = "snowman";
      drag.pointerId = e.pointerId;
      drag.snowman = snowman;
      drag.startX = x;
      drag.startY = y;
      drag.lastX = x;
      drag.lastY = y;
      drag.startTime = performance.now();
      drag.moved = 0;
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    const snowTop = getSnowTopY(x);
    if (y >= snowTop - 16) {
      const startR = 11 * baseUnit;
      const b = createSnowball(x, clamp(y, snowTop + 14, H - 18), startR);
      b.state = "rolling";
      world.balls.push(b);
      drag.mode = "roll";
      drag.pointerId = e.pointerId;
      drag.ball = b;
      drag.trackStroke = { pts: [{ x: b.x, y: b.y + b.r * 0.65, w: b.r * 1.25 }], alpha: 0.78 };
      world.tracks.push(drag.trackStroke);
      if (world.tracks.length > 26) world.tracks.shift();
      drag.startX = x;
      drag.startY = y;
      drag.lastX = x;
      drag.lastY = y;
      drag.moved = 0;
      drag.history = [];
      recordVelocitySample(x, y);
      canvas.setPointerCapture(e.pointerId);
      document.body.classList.add("is-dragging");
      return;
    }

    const now = performance.now();
    if (now - world.lastSkyTap.t < 360 && dist(x, y, world.lastSkyTap.x, world.lastSkyTap.y) < 58) {
      world.lastSkyTap.t = 0;
      triggerMagicSwirl();
    } else {
      world.lastSkyTap = { x, y, t: now };
      emitSnowPuff(x, y, 4, 0.45, true);
    }
  }

  function handlePointerMove(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    world.pointer = { x, y, active: true };

    if (drag.pointerId !== e.pointerId || !drag.mode) {
      const np = world.nightPolaroid;
      const overPolaroid = np.state !== "hidden" && dist(x, y, np.x, np.y) <= Math.max(36 * baseUnit, 42);
      canvas.style.cursor = overPolaroid ? "pointer" : "";
      return;
    }

    const dx = x - drag.lastX;
    const dy = y - drag.lastY;
    const step = Math.hypot(dx, dy);
    drag.moved += step;
    drag.lastX = x;
    drag.lastY = y;
    recordVelocitySample(x, y);

    if (drag.mode === "roll" && drag.ball) {
      const b = drag.ball;
      const snowTop = getSnowTopY(x);
      const clampedX = clamp(x, 18, W - 18);
      const clampedY = clamp(y, snowTop + 12, H - 16);
      const prevX = b.x;
      const prevY = b.y;
      b.x = clampedX;
      b.y = clampedY;
      b.targetY = clampedY;
      b.nx = b.x / Math.max(W, 1);
      b.nyDepth = clamp((b.y - snowTop) / Math.max(H - snowTop, 1), 0.12, 0.88);

      const rolled = dist(prevX, prevY, b.x, b.y);
      const maxR = 44 * baseUnit;
      if (rolled > 0.2) {
        const growth = rolled * 0.14 * (1 - 0.52 * (b.r / maxR));
        b.r = Math.min(maxR, b.r + growth);
        b.rollAngle += (b.x - prevX) / Math.max(b.r, 8);
        const speed = rolled / 0.016;
        sound.setRollSpeed(speed);

        if (drag.trackStroke) {
          const pts = drag.trackStroke.pts;
          const lastPt = pts[pts.length - 1];
          const ty = b.y + b.r * 0.68;
          if (!lastPt || dist(lastPt.x, lastPt.y, b.x, ty) > 6) {
            pts.push({ x: b.x, y: ty, w: b.r * 1.25 });
            if (pts.length > 60) pts.shift();
          }
        }

        if (Math.random() < clamp(rolled / 14, 0.15, 0.75)) {
          world.particles.push({
            kind: "puff",
            x: b.x - Math.sign(dx || 1) * b.r * 0.45 + (Math.random() - 0.5) * 8,
            y: b.y + b.r * 0.68,
            vx: -dx * 1.4 + (Math.random() - 0.5) * 28,
            vy: -24 - Math.random() * 44,
            r: 2.2 + Math.random() * 3.4,
            life: 0,
            maxLife: 0.42 + Math.random() * 0.34,
            gravity: 135,
            color: "#f2f7fc"
          });
        }

        for (const m of world.mounds) {
          if (!m.found && dist(b.x, b.y + b.r * 0.35, m.x, m.y) < b.r + 22 * baseUnit) {
            m.found = true;
            m.respawnAt = time + 14;
            const accType = pickUnusedAccessoryType();
            const acc = createAccessory(accType, m.x, m.y - 10);
            world.accessories.push(acc);
            emitSnowPuff(m.x, m.y, 14, 1.05, true);
            sound.playAccessoryPop();
          }
        }
      }
      drag.snapTarget = drag.moved >= 12 ? findStackTarget(b, true) : null;
      return;
    }

    if (drag.mode === "ball" && drag.ball) {
      drag.ball.x = clamp(x, drag.ball.r, W - drag.ball.r);
      drag.ball.y = clamp(y, drag.ball.r, H - drag.ball.r);
      drag.snapTarget = findStackTarget(drag.ball);
      return;
    }

    if (drag.mode === "accessory" && drag.accessory) {
      drag.accessory.x = clamp(x, 18, W - 18);
      drag.accessory.y = clamp(y, 18, H - 18);
      let nearest = null;
      let nearestD = 78 * baseUnit;
      for (const s of world.snowmen) {
        if (s.state !== "alive") continue;
        const slotPos = getAccessoryWorldPos(drag.accessory, s);
        const d = dist(x, y, slotPos.x, slotPos.y);
        if (d < nearestD) {
          nearestD = d;
          nearest = s;
        }
      }
      drag.snapTarget = nearest ? { kind: "accSnap", target: nearest } : null;
      return;
    }

    if (drag.mode === "snowman" && drag.snowman && drag.moved > 14 && drag.snowman.state === "alive") {
      const s = drag.snowman;
      s.x = clamp(x, 42, W - 42);
      s.nx = s.x / Math.max(W, 1);
      const top = getSnowTopY(s.x);
      s.baseY = clamp(y + 42 * baseUnit, top + 28, H - 20);
      s.nyDepth = clamp((s.baseY - top) / Math.max(H - top, 1), 0.16, 0.88);
    }
  }

  function handlePointerUp(e) {
    if (drag.pointerId !== e.pointerId) return;
    document.body.classList.remove("is-dragging");
    sound.setRollSpeed(0);

    if (drag.mode === "roll" && drag.ball) {
      const b = drag.ball;
      if (drag.moved < 10) {
        world.balls = world.balls.filter((item) => item.id !== b.id);
        emitSnowPuff(b.x, b.y, 6, 0.5, false);
        sound.playPof(0.32, 1.35);
      } else {
        const stack = findStackTarget(b, true);
        if (stack) {
          completeStack(b, stack);
        } else {
          b.state = "falling";
          b.vy = -65;
          b.vx = clamp(getReleaseVelocity().vx * 0.12, -80, 80);
          const snowTop = getSnowTopY(b.x);
          b.targetY = clamp(b.y + 8, snowTop + 18, H - b.r - 14);
          b.nyDepth = clamp((b.targetY - snowTop) / Math.max(H - snowTop, 1), 0.12, 0.88);
        }
      }
    } else if (drag.mode === "ball" && drag.ball) {
      const b = drag.ball;
      const vel = getReleaseVelocity();
      const stack = findStackTarget(b);
      const isUpwardFling = vel.vy < -440 && b.r <= 38 * baseUnit && !stack;

      if (isUpwardFling) {
        b.state = "skyFling";
        b.vx = clamp(vel.vx * 0.48, -420, 420);
        b.vy = clamp(vel.vy * 0.72, -1100, -580);
        sound.playPof(0.45, 1.45);
      } else if (stack) {
        completeStack(b, stack);
      } else {
        b.state = "falling";
        b.vx = clamp(vel.vx * 0.22, -220, 220);
        b.vy = clamp(vel.vy * 0.22, -260, 260);
        const snowTop = getSnowTopY(b.x);
        b.targetY = clamp(Math.max(b.y, snowTop + 26), snowTop + 24, H - b.r - 14);
        b.nyDepth = clamp((b.targetY - snowTop) / Math.max(H - snowTop, 1), 0.14, 0.86);
      }
    } else if (drag.mode === "accessory" && drag.accessory) {
      const acc = drag.accessory;
      if (drag.snapTarget && drag.snapTarget.kind === "accSnap") {
        const target = drag.snapTarget.target;
        const prev = target.accessories[acc.type];
        if (prev && prev.id !== acc.id) {
          prev.attachedTo = null;
          prev.vx = (Math.random() < 0.5 ? -1 : 1) * 90;
          prev.vy = -170;
          prev.targetY = clamp(target.baseY + 8, getSnowTopY(target.x) + 24, H - 24);
        }
        acc.attachedTo = target.id;
        target.accessories[acc.type] = acc;
        target.sx = 1.16;
        target.sy = 0.86;
        target.hopVy = 140 * baseUnit;
        target.expr = "happy";
        target.exprTimer = 2.0;
        const pos = getAccessoryWorldPos(acc, target);
        emitSnowPuff(pos.x, pos.y, 12, 0.85, true);
        sound.playAccessoryPop();
        if (acc.type === "catEars") checkSnowCatTrigger();
      } else {
        const snowTop = getSnowTopY(acc.x);
        acc.targetY = clamp(Math.max(acc.y, snowTop + 24), snowTop + 24, H - 24);
        acc.nx = acc.x / Math.max(W, 1);
        acc.nyDepth = clamp((acc.targetY - snowTop) / Math.max(H - snowTop, 1), 0.16, 0.86);
        acc.vy = 20;
        sound.playPof(0.35, 1.35);
      }
    } else if (drag.mode === "snowman" && drag.snowman) {
      if (drag.moved < 14 && performance.now() - drag.startTime < 340) {
        triggerSnowmanTap(drag.snowman);
      }
    }

    drag.mode = null;
    drag.pointerId = null;
    drag.ball = null;
    drag.accessory = null;
    drag.snowman = null;
    drag.snapTarget = null;
    drag.trackStroke = null;
  }

  function completeStack(ball, stack) {
    world.balls = world.balls.filter((item) => item.id !== ball.id);
    if (stack.kind === "ball") {
      const base = stack.target;
      world.balls = world.balls.filter((item) => item.id !== base.id);
      createSnowmanFromBalls(base, ball);
    } else if (stack.kind === "snowman") {
      addBallToSnowman(stack.target, ball);
    }
  }

  canvas.addEventListener("pointerdown", handlePointerDown);
  canvas.addEventListener("pointermove", handlePointerMove);
  canvas.addEventListener("pointerup", handlePointerUp);
  canvas.addEventListener("pointercancel", handlePointerUp);

  let lastShakeTime = 0;
  window.addEventListener("devicemotion", (e) => {
    const acc = e.accelerationIncludingGravity;
    if (!acc) return;
    const mag = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
    const now = performance.now();
    if (mag > 23.5 && now - lastShakeTime > 2600) {
      lastShakeTime = now;
      markFirstInteraction();
      triggerMagicSwirl();
    }
  });

  function update(dt) {
    time += dt;
    const aliveCount = world.snowmen.filter((s) => s.state === "alive").length;

    world.lanternGlow = lerp(world.lanternGlow, aliveCount >= 1 ? 1 : 0, 1 - Math.exp(-dt * 1.4));
    world.starPower = lerp(world.starPower, aliveCount >= 2 ? 1 : 0, 1 - Math.exp(-dt * 0.9));
    world.auroraPower = lerp(world.auroraPower, aliveCount >= 3 ? 1 : 0, 1 - Math.exp(-dt * 0.65));

    sound.setWorldState(aliveCount, isNightMode);

    if (world.moonTapWindow > 0) {
      world.moonTapWindow = Math.max(0, world.moonTapWindow - dt);
      if (world.moonTapWindow === 0) world.moonTaps = 0;
    }
    world.moonPulse = Math.max(0, world.moonPulse - dt * 1.4);
    if (world.constellationTimer > 0) {
      world.constellationTimer = Math.max(0, world.constellationTimer - dt);
    }
    if (world.swirlTimer > 0) {
      world.swirlTimer = Math.max(0, world.swirlTimer - dt);
    }

    if (world.windResetTimer > 0) {
      world.windResetTimer = Math.max(0, world.windResetTimer - dt);
      if (!world.windResetCleared && world.windResetTimer < 0.82) {
        world.windResetCleared = true;
        world.balls = [];
        world.snowmen = [];
        world.accessories = [];
        world.tracks = [];
        world.bubbles = [];
        world.snowCat.state = "hidden";
        world.nightPolaroid.state = "hidden";
        spawnMounds(4);
        if (isNightMode) {
          setTimeout(() => {
            if (world.nightPolaroid.state === "hidden") spawnNightPolaroid();
          }, 1500);
        }
      }
    }

    if (aliveCount >= 2 && !reducedMotion) {
      world.ambientMeteorTimer -= dt;
      if (world.ambientMeteorTimer <= 0) {
        const sx = W * (0.2 + Math.random() * 0.65);
        const sy = H * (0.06 + Math.random() * 0.22);
        const dir = Math.random() < 0.5 ? 1 : -1;
        spawnShootingStar(sx, sy, dir * (280 + Math.random() * 140), 90 + Math.random() * 80, false);
        world.ambientMeteorTimer = 6.5 + Math.random() * 6.5;
      }
    }

    const snowSpeedMul = reducedMotion ? 0.22 : (world.swirlTimer > 0 ? 2.1 : 1) + (world.windResetTimer > 0 ? 5.2 : 0);
    for (const f of world.ambientSnow) {
      const swirlX = world.swirlTimer > 0 ? Math.sin(time * 3.1 + f.phase) * 95 + 65 : 0;
      const resetX = world.windResetTimer > 0 ? 480 : 0;
      f.x += (f.drift + Math.sin(time * 0.9 + f.phase) * 10 + swirlX + resetX) * dt * (reducedMotion ? 0.25 : 1);
      f.y += f.speed * snowSpeedMul * dt;
      if (f.y > H + 8) {
        f.y = -8;
        f.x = Math.random() * W;
      }
      if (f.x > W + 12) f.x = -10;
      if (f.x < -12) f.x = W + 10;
    }

    for (let i = world.tracks.length - 1; i >= 0; i--) {
      world.tracks[i].alpha -= dt * 0.042;
      if (world.tracks[i].alpha <= 0.02) world.tracks.splice(i, 1);
    }

    for (const m of world.mounds) {
      if (m.found && time >= m.respawnAt) {
        const unfoundCount = world.mounds.filter((item) => !item.found).length;
        if (unfoundCount < 2) {
          m.found = false;
          m.nx = clamp(0.12 + Math.random() * 0.76, 0.12, 0.88);
          m.x = m.nx * W;
          const top = getSnowTopY(m.x);
          m.nyDepth = 0.24 + Math.random() * 0.56;
          m.y = top + (H - top) * m.nyDepth;
        }
      }
    }

    for (let i = world.balls.length - 1; i >= 0; i--) {
      const b = world.balls[i];
      // Spring recovery for squash & stretch
      b.vsx += (1 - b.sx) * 210 * dt;
      b.vsy += (1 - b.sy) * 210 * dt;
      b.vsx *= Math.exp(-12 * dt);
      b.vsy *= Math.exp(-12 * dt);
      b.sx += b.vsx * dt;
      b.sy += b.vsy * dt;

      if (b.state === "falling") {
        b.vy += 1180 * dt;
        b.x = clamp(b.x + b.vx * dt, b.r + 10, W - b.r - 10);
        b.y += b.vy * dt;
        b.vx *= Math.exp(-2.8 * dt);

        const stack = b.vy > 40 ? findStackTarget(b) : null;
        if (stack && Math.abs(b.y - stack.y) < Math.max(b.r, 24) * 1.35) {
          completeStack(b, stack);
          continue;
        }

        if (b.y >= b.targetY) {
          const impact = clamp(b.vy / 540, 0.12, 0.36);
          b.y = b.targetY;
          b.state = "ground";
          b.vx = 0;
          b.vy = 0;
          b.sx = 1 + impact * 0.75;
          b.sy = 1 - impact * 0.62;
          b.nx = b.x / Math.max(W, 1);
          emitSnowPuff(b.x, b.y + b.r * 0.78, Math.round(6 + impact * 16), 0.75 + impact * 0.5);
          sound.playPof(clamp(0.45 + impact, 0.4, 0.95), clamp(1.22 - b.r / 70, 0.8, 1.25));
        }
      } else if (b.state === "skyFling") {
        b.vy += 320 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.r = Math.max(4, b.r - dt * 24);
        world.particles.push({
          kind: "spark",
          x: b.x,
          y: b.y,
          vx: (Math.random() - 0.5) * 35,
          vy: 25 + Math.random() * 25,
          r: 2.5 + Math.random() * 2.5,
          life: 0,
          maxLife: 0.45,
          gravity: 10,
          color: "#ffdf91"
        });
        if (b.y < H * 0.38 || b.vy > -60) {
          const dir = b.vx >= 0 ? 1 : -1;
          const sy = clamp(b.y, 46, H * 0.4);
          spawnShootingStar(b.x, sy, dir * (340 + Math.abs(b.vx) * 0.45), -45 + Math.random() * 110, true);
          emitSnowPuff(b.x, sy, 14, 1.1, true);
          sound.playShootingStarHarp();
          const flingText = pickVariedLine(CONFIG.FLING_LINES, "lastFlingIdx");
          world.floatingTexts.push({
            text: flingText,
            x: clamp(b.x, 68, W - 68),
            y: sy - 16,
            life: 0,
            maxLife: 1.85,
            style: "wish"
          });
          world.snowmen.forEach((s) => {
            if (s.state === "alive") {
              s.expr = "starry";
              s.exprTimer = 2.4;
            }
          });
          world.balls.splice(i, 1);
        }
      }
    }

    for (let i = world.snowmen.length - 1; i >= 0; i--) {
      const s = world.snowmen[i];
      s.vsx += (1 - s.sx) * 195 * dt;
      s.vsy += (1 - s.sy) * 195 * dt;
      s.vsx *= Math.exp(-11 * dt);
      s.vsy *= Math.exp(-11 * dt);
      s.sx += s.vsx * dt;
      s.sy += s.vsy * dt;

      if (s.hopY > 0 || s.hopVy > 0) {
        s.hopVy -= 980 * dt;
        s.hopY += s.hopVy * dt;
        if (s.hopY <= 0) {
          s.hopY = 0;
          s.hopVy = 0;
          s.sx = 1.15;
          s.sy = 0.87;
          emitSnowPuff(s.x, s.baseY - 2, 5, 0.55);
        }
      }

      if (s.state === "panic") {
        s.panicTimer -= dt;
        s.panicProgress = clamp(1 - s.panicTimer / 1.05, 0, 1);
        s.panicTickCd -= dt;
        if (s.panicTickCd <= 0) {
          sound.playPanicTick(s.panicProgress);
          s.panicTickCd = Math.max(0.08, 0.2 - s.panicProgress * 0.12);
          const layout = getSnowmanLayout(s);
          const head = layout[Math.min(layout.length - 1, 2)];
          world.particles.push({
            kind: "sweat",
            x: head.x + (Math.random() < 0.5 ? -1 : 1) * (head.r + 4),
            y: head.y - head.r * 0.35,
            vx: (Math.random() < 0.5 ? -1 : 1) * (45 + Math.random() * 45),
            vy: -85 - Math.random() * 45,
            r: 4 * baseUnit,
            life: 0,
            maxLife: 0.48,
            gravity: 340,
            color: "#b7daf7"
          });
        }
        if (s.panicTimer <= 0) {
          explodeSnowman(s);
        }
        continue;
      }

      s.blinkTimer -= dt;
      if (s.blinkTimer <= 0) {
        s.blink = 1;
        s.blinkTimer = 2.6 + Math.random() * 3.8;
      }
      if (s.blink > 0) s.blink = Math.max(0, s.blink - dt * 6.5);

      if (s.exprTimer > 0) {
        s.exprTimer -= dt;
        if (s.exprTimer <= 0) s.expr = "normal";
      }

      if (s.waveTimer > 0) s.waveTimer = Math.max(0, s.waveTimer - dt);

      s.idleTimer -= dt;
      if (s.idleTimer <= 0 && !reducedMotion) {
        if (s.type === "chibi") {
          s.hopVy = 145 * baseUnit;
          s.sx = 0.92;
          s.sy = 1.1;
          s.idleTimer = 3.2 + Math.random() * 3.8;
        } else {
          s.waveTimer = 1.45;
          s.idleTimer = 4.2 + Math.random() * 4.5;
        }
      }

      if (isNightMode) {
        s.yawnTimer -= dt;
        if (s.yawnTimer <= 0) {
          s.yawning = 1.4;
          s.yawnTimer = 9 + Math.random() * 11;
          const layout = getSnowmanLayout(s);
          const head = layout[Math.min(layout.length - 1, 2)];
          emitEmoteParticles(head.x + head.r * 0.45, head.y - head.r * 0.7, "zzz", 1);
        }
        if (s.yawning > 0) s.yawning = Math.max(0, s.yawning - dt);
      }

      s.breathTimer -= dt;
      if (s.breathTimer <= 0 && !reducedMotion) {
        s.breathTimer = 4.2 + Math.random() * 4.5;
        const layout = getSnowmanLayout(s);
        const head = layout[Math.min(layout.length - 1, 2)];
        world.particles.push({
          kind: "steam",
          x: head.x + s.gazeX * 1.4,
          y: head.y + head.r * 0.24,
          vx: (s.gazeX >= 0 ? 1 : -1) * (10 + Math.random() * 8),
          vy: -11 - Math.random() * 8,
          r: 2.8 * baseUnit,
          life: 0,
          maxLife: 1.05,
          gravity: -3,
          phase: Math.random() * Math.PI * 2,
          color: "#eef6ff"
        });
      }

      s.socialTimer -= dt;
      if (s.socialLookTimer > 0) s.socialLookTimer = Math.max(0, s.socialLookTimer - dt);
      if (s.socialTimer <= 0) {
        s.socialTimer = 5.5 + Math.random() * 5.0;
        const neighbor = world.snowmen.find((o) => o.id !== s.id && o.state === "alive" && Math.abs(o.x - s.x) < 175 * baseUnit);
        if (neighbor) {
          s.socialTargetId = neighbor.id;
          s.socialLookTimer = 2.2;
          neighbor.socialTargetId = s.id;
          neighbor.socialLookTimer = 2.2;
          const midX = (s.x + neighbor.x) * 0.5;
          const midY = Math.min(s.baseY, neighbor.baseY) - 66 * baseUnit;
          emitEmoteParticles(midX, midY, Math.random() < 0.55 ? "heart" : "star", 2);
        }
      }

      const layout = getSnowmanLayout(s);
      const head = layout[layout.length - 1];
      let lookX = world.pointer.x;
      let lookY = world.pointer.y;
      if (world.swirlTimer > 0) {
        lookX = head.x;
        lookY = H * 0.14;
      } else if (world.shootingStars.length > 0) {
        lookX = world.shootingStars[0].x;
        lookY = world.shootingStars[0].y;
      } else if (s.socialLookTimer > 0) {
        const nb = world.snowmen.find((o) => o.id === s.socialTargetId);
        if (nb) {
          lookX = nb.x;
          lookY = head.y;
        }
      }
      const ang = Math.atan2(lookY - head.y, lookX - head.x);
      const maxShift = head.r * 0.14;
      const targetGx = Math.cos(ang) * maxShift;
      const targetGy = Math.sin(ang) * maxShift * 0.72;
      s.gazeX = lerp(s.gazeX, targetGx, 1 - Math.exp(-10 * dt));
      s.gazeY = lerp(s.gazeY, targetGy, 1 - Math.exp(-10 * dt));

      const ptrDist = dist(world.pointer.x, world.pointer.y, head.x, head.y);
      const targetCurious = world.pointer.active && ptrDist < 130 * baseUnit
        ? clamp((world.pointer.x - head.x) / (130 * baseUnit), -1, 1) * 0.085
        : 0;
      s.curiousTilt = lerp(s.curiousTilt || 0, targetCurious, 1 - Math.exp(-6 * dt));

      if (s.accessories.cocoa && Math.random() < dt * 2.8) {
        const p = getAccessoryWorldPos(s.accessories.cocoa, s);
        world.particles.push({
          kind: "steam",
          x: p.x + (Math.random() - 0.5) * 5,
          y: p.y - 8 * baseUnit,
          vx: (Math.random() - 0.5) * 10,
          vy: -18 - Math.random() * 14,
          r: 3.5 * baseUnit,
          life: 0,
          maxLife: 1.25,
          gravity: -4,
          phase: Math.random() * Math.PI * 2,
          color: "#eef4fa"
        });
      }
    }

    for (const a of world.accessories) {
      a.vScale += (1 - a.scale) * 200 * dt;
      a.vScale *= Math.exp(-10 * dt);
      a.scale += a.vScale * dt;

      if (!a.attachedTo && drag.accessory !== a) {
        if (a.y < a.targetY || Math.abs(a.vy) > 1) {
          a.vy += 860 * dt;
          a.x = clamp(a.x + a.vx * dt, 22, W - 22);
          a.y += a.vy * dt;
          a.vx *= Math.exp(-2.4 * dt);
          if (a.y >= a.targetY) {
            a.y = a.targetY;
            a.vx = 0;
            a.vy = 0;
            a.nx = a.x / Math.max(W, 1);
            const top = getSnowTopY(a.x);
            a.nyDepth = clamp((a.y - top) / Math.max(H - top, 1), 0.16, 0.86);
          }
        }
      }
    }

    if (aliveCount > 0 && world.bubbles.length === 0) {
      world.idleChatterTimer -= dt;
      if (world.idleChatterTimer <= 0) {
        world.idleChatterTimer = 15 + Math.random() * 10;
        const aliveList = world.snowmen.filter((s) => s.state === "alive");
        const speaker = aliveList[Math.floor(Math.random() * aliveList.length)];
        if (speaker) {
          const line = pickVariedLine(CONFIG.NORMAL_QUOTES, "lastNormalIdx");
          speaker.expr = "happy";
          speaker.exprTimer = 2.0;
          showBubble(speaker.id, line, { duration: 3.1 });
        }
      }
    }

    const cat = world.snowCat;
    if (cat.state === "peeking") {
      cat.peekProgress = Math.min(1, cat.peekProgress + dt * 0.72);
      if (cat.peekProgress >= 1) {
        cat.state = "walking";
        cat.walkT = 0;
        cat.startX = cat.x;
        cat.startY = cat.y;
      }
    } else if (cat.state === "walking") {
      cat.walkT = Math.min(1, cat.walkT + dt * 0.52);
      const ease = 1 - Math.pow(1 - cat.walkT, 3);
      cat.x = lerp(cat.startX, cat.targetX, ease);
      cat.y = lerp(cat.startY, cat.targetY, ease) - Math.abs(Math.sin(cat.walkT * Math.PI * 5)) * 7 * baseUnit;
      if (cat.walkT >= 1) {
        cat.state = "sitting";
        cat.x = cat.targetX;
        cat.y = cat.targetY;
      }
    } else if (cat.state === "sitting") {
      cat.blinkTimer -= dt;
      if (cat.blinkTimer <= 0) {
        cat.blink = 1;
        cat.blinkTimer = 3.2 + Math.random() * 4.0;
      }
      if (cat.blink > 0) cat.blink = Math.max(0, cat.blink - dt * 5.5);
      if (cat.purrTimer > 0) cat.purrTimer = Math.max(0, cat.purrTimer - dt);
      if (cat.hopPhase > 0) cat.hopPhase = Math.max(0, cat.hopPhase - dt * 3.8);
      cat.earTwitch = Math.max(0, cat.earTwitch - dt * 4);
      if (Math.random() < dt * 0.25) cat.earTwitch = 1;
    }

    for (let i = world.shootingStars.length - 1; i >= 0; i--) {
      const st = world.shootingStars[i];
      st.life += dt;
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      st.trail.push({ x: st.x, y: st.y });
      if (st.trail.length > (st.golden ? 22 : 14)) st.trail.shift();
      if (st.life >= st.maxLife) world.shootingStars.splice(i, 1);
    }

    for (let i = world.particles.length - 1; i >= 0; i--) {
      const p = world.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        world.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      if (p.kind === "firefly" || p.kind === "swirl" || p.kind === "steam") {
        p.x += (p.vx + Math.sin(time * 2.8 + (p.phase || 0)) * (p.kind === "swirl" ? 48 : 16)) * dt;
        p.y += (p.vy + Math.cos(time * 2.1 + (p.phase || 0)) * (p.kind === "swirl" ? 28 : 6)) * dt;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }

    for (let i = world.floatingTexts.length - 1; i >= 0; i--) {
      const ft = world.floatingTexts[i];
      ft.life += dt;
      ft.y -= 26 * dt;
      if (ft.life >= ft.maxLife) world.floatingTexts.splice(i, 1);
    }

    for (let i = world.bubbles.length - 1; i >= 0; i--) {
      const b = world.bubbles[i];
      b.life += dt;
      if (b.life >= b.maxLife) world.bubbles.splice(i, 1);
    }

    const np = world.nightPolaroid;
    if (np.state !== "hidden") {
      np.vScale += (1 - np.scale) * 180 * dt;
      np.vScale *= Math.exp(-10 * dt);
      np.scale += np.vScale * dt;

      if (np.state === "falling") {
        const fallSpeed = reducedMotion ? 190 : 58 + 14 * Math.cos(time * 1.9 + np.phase);
        np.y += fallSpeed * dt;
        const flutter = reducedMotion ? 0 : Math.sin(time * 1.75 + np.phase) * 28 * baseUnit;
        np.x = clamp(np.anchorX + flutter, 36, W - 36);
        np.rot = reducedMotion ? -0.12 : Math.cos(time * 1.75 + np.phase) * 0.28;

        np.sparkTimer -= dt;
        if (np.sparkTimer <= 0 && !reducedMotion) {
          np.sparkTimer = 0.24;
          world.particles.push({
            kind: "spark",
            x: np.x + (Math.random() - 0.5) * 16,
            y: np.y - 12 * baseUnit,
            vx: (Math.random() - 0.5) * 18,
            vy: -14 - Math.random() * 14,
            r: 2.2 + Math.random() * 2.0,
            life: 0,
            maxLife: 0.75,
            gravity: 6,
            color: "#ffdf91"
          });
        }

        if (np.y >= np.targetY) {
          np.y = np.targetY;
          np.anchorX = np.x;
          np.nx = np.x / Math.max(W, 1);
          np.rot = -0.14;
          np.scale = 0.86;
          np.vScale = 4.5;
          np.state = "landed";
          emitSnowPuff(np.x, np.y + 14 * baseUnit, 8, 0.75, true);
          sound.playPof(0.35, 1.3);
        }
      } else if (np.state === "landed") {
        np.zzzTimer -= dt;
        if (np.zzzTimer <= 0 && !reducedMotion) {
          np.zzzTimer = 3.2 + Math.random() * 2.4;
          emitEmoteParticles(np.x + 12 * baseUnit, np.y - 16 * baseUnit, "zzz", 1);
        }
      }
    }
  }

  const moonOff = document.createElement("canvas");
  const moonOffCtx = moonOff.getContext("2d");

  function drawSky() {
    const grad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
    grad.addColorStop(0, "#080f24");
    grad.addColorStop(0.54, "#131d3b");
    grad.addColorStop(1, "#223257");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    for (const s of world.stars) {
      const visibility = s.tier === 0 ? 1 : world.starPower;
      if (visibility <= 0.01) continue;
      const twinkle = reducedMotion ? 0.78 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * s.speed + s.phase));
      ctx.fillStyle = s.warm ? "#fff1cb" : "#dce9fb";
      ctx.globalAlpha = visibility * twinkle * (s.tier === 0 ? 0.78 : 0.9);
      ctx.beginPath();
      ctx.arc(s.nx * W, s.ny * H, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawAurora() {
    if (world.auroraPower <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const t = reducedMotion ? 1.2 : time;
    const ribbons = [
      { yBase: H * 0.23, amp: H * 0.044, freq: 1.45, speed: 0.26, h: H * 0.17, top: "rgba(88, 213, 168, 0)", mid: "rgba(88, 213, 168, 0.25)", low: "rgba(108, 198, 219, 0.10)" },
      { yBase: H * 0.17, amp: H * 0.036, freq: 1.95, speed: -0.21, h: H * 0.16, top: "rgba(108, 198, 219, 0)", mid: "rgba(108, 198, 219, 0.21)", low: "rgba(165, 147, 217, 0.11)" },
      { yBase: H * 0.27, amp: H * 0.030, freq: 1.15, speed: 0.16, h: H * 0.14, top: "rgba(165, 147, 217, 0)", mid: "rgba(165, 147, 217, 0.16)", low: "rgba(88, 213, 168, 0.08)" }
    ];
    const segs = 32;

    for (const r of ribbons) {
      const upper = [];
      const lower = [];
      for (let i = 0; i <= segs; i++) {
        const nx = i / segs;
        const x = nx * W;
        const wave = Math.sin(nx * Math.PI * r.freq + t * r.speed) * r.amp
          + Math.cos(nx * Math.PI * (r.freq * 1.65) - t * r.speed * 0.65) * r.amp * 0.42;
        const thickness = r.h * (0.72 + 0.28 * Math.sin(nx * Math.PI * 2.3 + t * 0.45));
        upper.push({ x, y: r.yBase + wave - thickness * 0.62 });
        lower.push({ x, y: r.yBase + wave + thickness * 0.48 });
      }

      ctx.beginPath();
      ctx.moveTo(upper[0].x, upper[0].y);
      for (let i = 1; i < upper.length; i++) {
        const prev = upper[i - 1];
        const cur = upper[i];
        ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + cur.x) * 0.5, (prev.y + cur.y) * 0.5);
      }
      ctx.lineTo(upper[upper.length - 1].x, upper[upper.length - 1].y);
      ctx.lineTo(lower[lower.length - 1].x, lower[lower.length - 1].y);
      for (let i = lower.length - 2; i >= 0; i--) {
        const prev = lower[i + 1];
        const cur = lower[i];
        ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + cur.x) * 0.5, (prev.y + cur.y) * 0.5);
      }
      ctx.closePath();

      const g = ctx.createLinearGradient(0, r.yBase - r.h, 0, r.yBase + r.h * 0.85);
      g.addColorStop(0, r.top);
      g.addColorStop(0.36, r.low);
      g.addColorStop(0.68, r.mid);
      g.addColorStop(1, "rgba(165, 147, 217, 0)");

      ctx.globalAlpha = world.auroraPower * 0.9;
      ctx.fillStyle = g;
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMoon() {
    const m = getMoonPos();
    const extraGlow = world.moonPulse * 0.4 + (world.constellationTimer > 0 ? 0.35 : 0);

    const halo = ctx.createRadialGradient(m.x, m.y, m.r * 0.35, m.x, m.y, m.r * (3.4 + extraGlow * 1.6));
    halo.addColorStop(0, `rgba(255, 240, 198, ${0.28 + extraGlow * 0.24})`);
    halo.addColorStop(0.42, `rgba(255, 210, 134, ${0.1 + extraGlow * 0.14})`);
    halo.addColorStop(1, "rgba(255, 200, 120, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r * (3.4 + extraGlow * 1.6), 0, Math.PI * 2);
    ctx.fill();

    const sz = Math.ceil(m.r * 2.6);
    if (moonOff.width !== sz || moonOff.height !== sz) {
      moonOff.width = sz;
      moonOff.height = sz;
    }
    moonOffCtx.clearRect(0, 0, sz, sz);
    const cx = sz / 2;
    const cy = sz / 2;

    const bodyGrad = moonOffCtx.createRadialGradient(cx - m.r * 0.25, cy - m.r * 0.2, m.r * 0.1, cx, cy, m.r);
    bodyGrad.addColorStop(0, "#fffdf4");
    bodyGrad.addColorStop(0.75, "#fff1c7");
    bodyGrad.addColorStop(1, "#f2cf8b");
    moonOffCtx.fillStyle = bodyGrad;
    moonOffCtx.beginPath();
    moonOffCtx.arc(cx, cy, m.r, 0, Math.PI * 2);
    moonOffCtx.fill();

    moonOffCtx.globalCompositeOperation = "destination-out";
    moonOffCtx.beginPath();
    moonOffCtx.arc(cx + m.r * 0.42, cy - m.r * 0.18, m.r * 0.86, 0, Math.PI * 2);
    moonOffCtx.fill();
    moonOffCtx.globalCompositeOperation = "source-over";

    ctx.drawImage(moonOff, m.x - cx, m.y - cy);
  }

  function drawConstellationSecret() {
    if (world.constellationTimer <= 0) return;
    const totalDur = world.moonRevealCount >= 3 ? world.constellationDuration + 1.4 : world.constellationDuration;
    const p = clamp(1 - world.constellationTimer / totalDur, 0, 1);
    const alpha = p < 0.16 ? p / 0.16 : p > 0.78 ? (1 - p) / 0.22 : 1;
    const text = world.activeMoonText || CONFIG.MOON_SECRET_TEXT;
    if (!text) return;

    ctx.save();
    const cx = W * 0.54;
    const cy = clamp(H * 0.24, 108, 220);
    const maxW = W * 0.78;
    let fontSize = clamp(W * 0.052, 18, 30);
    ctx.font = `500 ${fontSize}px 'Caveat', cursive`;
    while (ctx.measureText(text).width > maxW && fontSize > 14) {
      fontSize -= 1;
      ctx.font = `500 ${fontSize}px 'Caveat', cursive`;
    }
    const tw = ctx.measureText(text).width;
    const nodes = 6;
    const pts = [];
    for (let i = 0; i < nodes; i++) {
      const f = i / (nodes - 1);
      pts.push({
        x: cx - tw * 0.54 + f * tw * 1.08,
        y: cy - 22 - Math.sin(f * Math.PI) * 16 + (i % 2 === 0 ? -4 : 5)
      });
    }

    ctx.strokeStyle = `rgba(255, 224, 152, ${alpha * 0.28})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();

    pts.forEach((pt, idx) => {
      const twk = 0.65 + 0.35 * Math.sin(time * 3.4 + idx * 1.7);
      drawFourPointStar(pt.x, pt.y, 4.5 * twk, `rgba(255, 236, 178, ${alpha * 0.92})`);
    });

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = `rgba(255, 212, 128, ${alpha * 0.75})`;
    ctx.shadowBlur = 14;
    ctx.fillStyle = `rgba(255, 244, 212, ${alpha * 0.95})`;
    ctx.fillText(text, cx, cy + 6);
    ctx.restore();
  }

  function drawFourPointStar(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fill();
  }

  function drawShootingStars() {
    for (const st of world.shootingStars) {
      const fade = Math.sin((st.life / st.maxLife) * Math.PI);
      if (st.trail.length < 2) continue;
      ctx.save();
      ctx.lineCap = "round";
      for (let i = 1; i < st.trail.length; i++) {
        const frac = i / st.trail.length;
        ctx.strokeStyle = st.golden
          ? `rgba(255, 222, 134, ${frac * fade * 0.85})`
          : `rgba(225, 240, 255, ${frac * fade * 0.58})`;
        ctx.lineWidth = frac * (st.golden ? 4.4 : 2.2);
        ctx.beginPath();
        ctx.moveTo(st.trail[i - 1].x, st.trail[i - 1].y);
        ctx.lineTo(st.trail[i].x, st.trail[i].y);
        ctx.stroke();
      }
      drawFourPointStar(st.x, st.y, st.golden ? 9 * fade : 4.5 * fade, st.golden ? "#fff4cc" : "#eef6ff");
      ctx.restore();
    }
  }

  function drawHillsAndLanterns() {
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 24; x += 24) {
      ctx.lineTo(x, getBackRidgeY(x));
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    const backGrad = ctx.createLinearGradient(0, H * 0.5, 0, H * 0.72);
    backGrad.addColorStop(0, "#31446b");
    backGrad.addColorStop(1, "#1e2d4f");
    ctx.fillStyle = backGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 20; x += 20) {
      ctx.lineTo(x, getMidHillY(x));
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    const midGrad = ctx.createLinearGradient(0, H * 0.56, 0, H * 0.74);
    midGrad.addColorStop(0, "#b9cfe7");
    midGrad.addColorStop(0.55, "#8da8c9");
    midGrad.addColorStop(1, "#6c89b0");
    ctx.fillStyle = midGrad;
    ctx.fill();

    const postPositions = [0.27, 0.31, 0.35, 0.72, 0.76];
    ctx.save();
    for (const nx of postPositions) {
      const px = nx * W;
      const py = getMidHillY(px) + 3;
      const ph = 15 * baseUnit;
      ctx.fillStyle = "#536582";
      ctx.fillRect(px - 2.2 * baseUnit, py - ph, 4.4 * baseUnit, ph + 3);
      ctx.fillStyle = "#eaf2fa";
      ctx.beginPath();
      ctx.ellipse(px, py - ph, 3.6 * baseUnit, 2.2 * baseUnit, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const lanterns = getLanterns();
    for (const l of lanterns) {
      drawGroundLantern(l);
    }

    if (world.snowCat.state === "peeking") {
      drawSnowCat();
    }

    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 16; x += 16) {
      ctx.lineTo(x, getSnowTopY(x));
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    const fgGrad = ctx.createLinearGradient(0, H * 0.65, 0, H);
    fgGrad.addColorStop(0, "#f2f7fc");
    fgGrad.addColorStop(0.45, "#e5eff9");
    fgGrad.addColorStop(1, "#cedff0");
    ctx.fillStyle = fgGrad;
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 253, 245, 0.62)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W + 16; x += 16) {
      const y = getSnowTopY(x);
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();

    if (world.lanternGlow > 0.01) {
      for (const l of lanterns) {
        const flicker = reducedMotion ? 1 : 0.94 + 0.06 * Math.sin(time * 4.2 + l.phase) + 0.03 * Math.cos(time * 7.1 + l.phase);
        const gAlpha = world.lanternGlow * flicker;
        const poolY = getSnowTopY(l.x) + 18 * l.scale;
        const poolR = 96 * l.scale;
        ctx.save();
        ctx.translate(l.x, poolY);
        ctx.scale(1.4, 0.42);
        const pool = ctx.createRadialGradient(0, 0, 2, 0, 0, poolR);
        pool.addColorStop(0, `rgba(255, 204, 110, ${0.32 * gAlpha})`);
        pool.addColorStop(0.55, `rgba(255, 173, 76, ${0.11 * gAlpha})`);
        pool.addColorStop(1, "rgba(255, 173, 76, 0)");
        ctx.fillStyle = pool;
        ctx.beginPath();
        ctx.arc(0, 0, poolR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawGroundLantern(l) {
    const s = l.scale;
    const postTopY = l.y - 46 * s;
    const hookDir = l.x < W * 0.5 ? 1 : -1;
    const lampX = l.x + hookDir * 13 * s;
    const lampY = postTopY + 12 * s;
    const flicker = reducedMotion ? 1 : 0.93 + 0.07 * Math.sin(time * 4.5 + l.phase);
    const glow = world.lanternGlow * flicker;

    if (glow > 0.01) {
      const halo = ctx.createRadialGradient(lampX, lampY + 5 * s, 2, lampX, lampY + 5 * s, 68 * s);
      halo.addColorStop(0, `rgba(255, 226, 148, ${0.58 * glow})`);
      halo.addColorStop(0.4, `rgba(255, 174, 78, ${0.22 * glow})`);
      halo.addColorStop(1, "rgba(255, 160, 68, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(lampX, lampY + 5 * s, 68 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.strokeStyle = "#3f3842";
    ctx.lineWidth = 2.6 * s;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(l.x, l.y + 4 * s);
    ctx.lineTo(l.x, postTopY);
    ctx.quadraticCurveTo(l.x, postTopY - 8 * s, l.x + hookDir * 13 * s, postTopY - 3 * s);
    ctx.lineTo(lampX, lampY - 4 * s);
    ctx.stroke();

    ctx.fillStyle = glow > 0.05
      ? `rgba(255, 223, 145, ${0.35 + glow * 0.65})`
      : "rgba(182, 206, 232, 0.25)";
    ctx.strokeStyle = "#483f44";
    ctx.lineWidth = 1.7 * s;
    ctx.beginPath();
    ctx.roundRect(lampX - 5.5 * s, lampY - 2 * s, 11 * s, 14 * s, 3 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#3f3842";
    ctx.beginPath();
    ctx.moveTo(lampX - 7.5 * s, lampY - 2 * s);
    ctx.lineTo(lampX, lampY - 7.5 * s);
    ctx.lineTo(lampX + 7.5 * s, lampY - 2 * s);
    ctx.closePath();
    ctx.fill();

    if (glow > 0.1) {
      ctx.fillStyle = `rgba(255, 250, 226, ${glow})`;
      ctx.beginPath();
      ctx.arc(lampX, lampY + 5 * s, 2.5 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTracks() {
    for (const stroke of world.tracks) {
      if (!stroke.pts || stroke.pts.length < 2) continue;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const avgW = stroke.pts[stroke.pts.length - 1].w * 0.42;

      ctx.globalAlpha = stroke.alpha * 0.34;
      ctx.strokeStyle = "#96b2d4";
      ctx.lineWidth = Math.max(8, avgW);
      ctx.beginPath();
      ctx.moveTo(stroke.pts[0].x, stroke.pts[0].y);
      for (let i = 1; i < stroke.pts.length; i++) {
        const prev = stroke.pts[i - 1];
        const cur = stroke.pts[i];
        ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + cur.x) * 0.5, (prev.y + cur.y) * 0.5);
      }
      ctx.stroke();

      ctx.globalAlpha = stroke.alpha * 0.42;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(stroke.pts[0].x, stroke.pts[0].y + avgW * 0.48);
      for (let i = 1; i < stroke.pts.length; i++) {
        const prev = stroke.pts[i - 1];
        const cur = stroke.pts[i];
        ctx.quadraticCurveTo(prev.x, prev.y + avgW * 0.48, (prev.x + cur.x) * 0.5, (prev.y + cur.y) * 0.5 + avgW * 0.48);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawMounds() {
    for (const m of world.mounds) {
      if (m.found) continue;
      const r = 18 * baseUnit;
      ctx.save();
      drawContactShadow(m.x + 1, m.y + 4, r * 1.18, 0.28);

      const g = ctx.createRadialGradient(m.x - r * 0.22, m.y - r * 0.35, 2, m.x, m.y, r * 1.25);
      g.addColorStop(0, "#fafdff");
      g.addColorStop(0.6, "#e8f2fb");
      g.addColorStop(1, "rgba(218, 232, 246, 0.15)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(m.x - r * 1.15, m.y + 3);
      ctx.quadraticCurveTo(m.x - r * 0.15, m.y - r * 0.9, m.x + r * 1.15, m.y + 3);
      ctx.quadraticCurveTo(m.x, m.y + r * 0.26, m.x - r * 1.15, m.y + 3);
      ctx.fill();

      const glint = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(time * 2.4 + m.phase), 3);
      drawFourPointStar(m.x + r * 0.12, m.y - r * 0.44, (3.0 + glint * 3.6) * baseUnit, `rgba(255, 232, 165, ${0.42 + glint * 0.55})`);
      ctx.restore();
    }
  }

  function traceOrganicSnowPath(cx, cy, r, harmonics, rollAngle) {
    const steps = 32;
    const pts = [];
    for (let i = 0; i < steps; i++) {
      const theta = (i / steps) * Math.PI * 2;
      let rad = r;
      for (const h of harmonics) {
        rad += r * h.amp * Math.sin(h.k * (theta - rollAngle) + h.phase);
      }
      pts.push({ x: cx + Math.cos(theta) * rad, y: cy + Math.sin(theta) * rad });
    }
    ctx.beginPath();
    for (let i = 0; i < steps; i++) {
      const p0 = pts[i];
      const p1 = pts[(i + 1) % steps];
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      if (i === 0) {
        const pPrev = pts[steps - 1];
        ctx.moveTo((pPrev.x + p0.x) * 0.5, (pPrev.y + p0.y) * 0.5);
      }
      ctx.quadraticCurveTo(p0.x, p0.y, mx, my);
    }
    ctx.closePath();
  }

  function computeWarmRimForPoint(x, y, localLantern = false) {
    if (localLantern) return { strength: 0.78, dirX: -1 };
    if (world.lanternGlow <= 0.02) return { strength: 0, dirX: 1 };
    const lanterns = getLanterns();
    let best = 0;
    let dirX = 1;
    for (const l of lanterns) {
      const d = dist(x, y, l.x, l.y);
      const falloff = clamp(1 - d / (Math.max(W * 0.52, 260)), 0, 1);
      const s = falloff * falloff * world.lanternGlow;
      if (s > best) {
        best = s;
        dirX = l.x >= x ? 1 : -1;
      }
    }
    return { strength: best, dirX };
  }

  function drawOrganicSnowSphere(cx, cy, r, harmonics, rollAngle, sx = 1, sy = 1, localLantern = false) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);

    traceOrganicSnowPath(0, 0, r, harmonics, rollAngle);
    const grad = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.08, r * 0.08, r * 0.14, r * 1.18);
    grad.addColorStop(0, "#fbfdff");
    grad.addColorStop(0.58, "#eaf2fa");
    grad.addColorStop(0.88, "#cadced");
    grad.addColorStop(1, "#a7c0dc");
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.save();
    ctx.clip();
    if (grainPattern) {
      ctx.fillStyle = grainPattern;
      ctx.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
    }

    ctx.strokeStyle = "rgba(255, 250, 232, 0.52)";
    ctx.lineWidth = Math.max(1.8, r * 0.08);
    ctx.beginPath();
    ctx.arc(r * 0.06, r * 0.08, r * 0.96, Math.PI * 0.98, Math.PI * 1.62);
    ctx.stroke();

    const rim = computeWarmRimForPoint(cx, cy, localLantern);
    if (rim.strength > 0.04) {
      const rimGrad = ctx.createRadialGradient(rim.dirX * r * 0.85, -r * 0.12, r * 0.08, rim.dirX * r * 0.72, 0, r * 1.05);
      rimGrad.addColorStop(0, `rgba(255, 212, 126, ${0.46 * rim.strength})`);
      rimGrad.addColorStop(0.55, `rgba(255, 174, 82, ${0.14 * rim.strength})`);
      rimGrad.addColorStop(1, "rgba(255, 174, 82, 0)");
      ctx.fillStyle = rimGrad;
      ctx.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
    }
    ctx.restore();

    ctx.strokeStyle = "rgba(134, 162, 196, 0.34)";
    ctx.lineWidth = 1.1;
    traceOrganicSnowPath(0, 0, r, harmonics, rollAngle);
    ctx.stroke();
    ctx.restore();
  }

  function drawContactShadow(x, y, rx, alpha = 0.45) {
    ctx.save();
    const g = ctx.createRadialGradient(x, y, rx * 0.1, x, y, rx);
    g.addColorStop(0, `rgba(128, 156, 191, ${alpha})`);
    g.addColorStop(0.65, `rgba(148, 176, 209, ${alpha * 0.45})`);
    g.addColorStop(1, "rgba(148, 176, 209, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSnowmanFace(s, head) {
    const r = head.r;
    const eyeSep = r * 0.34;
    const eyeY = -r * 0.08;
    const eyeR = clamp(r * 0.105, 2.3, 4.8);
    const gx = s.gazeX;
    const gy = s.gazeY;

    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(head.angle);

    ctx.fillStyle = "rgba(238, 148, 144, 0.42)";
    ctx.beginPath();
    ctx.ellipse(-eyeSep * 1.28, eyeY + r * 0.24, r * 0.16, r * 0.095, 0, 0, Math.PI * 2);
    ctx.ellipse(eyeSep * 1.28, eyeY + r * 0.24, r * 0.16, r * 0.095, 0, 0, Math.PI * 2);
    ctx.fill();

    if (s.state === "panic") {
      [-1, 1].forEach((side) => {
        const ex = side * eyeSep;
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#2c3750";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ex, eyeY, eyeR * 1.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#252e42";
        ctx.beginPath();
        ctx.arc(ex + Math.sin(time * 42) * 1.4, eyeY + Math.cos(time * 36) * 1.1, eyeR * 0.65, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.strokeStyle = "#2c3750";
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.ellipse(0, eyeY + r * 0.32, r * 0.11, r * 0.14, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (s.expr === "starry") {
      ctx.strokeStyle = "#2c3750";
      ctx.lineWidth = 2.1;
      ctx.lineCap = "round";
      [-1, 1].forEach((side) => {
        const ex = side * eyeSep;
        ctx.beginPath();
        ctx.arc(ex, eyeY + 2, eyeR * 1.15, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        drawFourPointStar(ex + side * eyeR * 0.4, eyeY - eyeR * 1.25, 3.4, "#ffcf70");
      });
      ctx.beginPath();
      ctx.arc(0, eyeY + r * 0.24, r * 0.13, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (s.expr === "squee") {
      ctx.strokeStyle = "#2c3750";
      ctx.lineWidth = 2.1;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(-eyeSep - eyeR, eyeY - eyeR * 0.6);
      ctx.lineTo(-eyeSep + eyeR * 0.5, eyeY);
      ctx.lineTo(-eyeSep - eyeR, eyeY + eyeR * 0.6);
      ctx.moveTo(eyeSep + eyeR, eyeY - eyeR * 0.6);
      ctx.lineTo(eyeSep - eyeR * 0.5, eyeY);
      ctx.lineTo(eyeSep + eyeR, eyeY + eyeR * 0.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, eyeY + r * 0.28);
      ctx.quadraticCurveTo(0, eyeY + r * 0.2, r * 0.1, eyeY + r * 0.28);
      ctx.stroke();
    } else if (s.expr === "plead") {
      [-1, 1].forEach((side) => {
        const ex = side * eyeSep;
        ctx.fillStyle = "#252e42";
        ctx.beginPath();
        ctx.arc(ex, eyeY + 1, eyeR * 1.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(ex - eyeR * 0.35, eyeY - eyeR * 0.25, eyeR * 0.45, 0, Math.PI * 2);
        ctx.arc(ex + eyeR * 0.35, eyeY + eyeR * 0.35, eyeR * 0.25, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.strokeStyle = "#2c3750";
      ctx.lineWidth = 1.7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-r * 0.12, eyeY + r * 0.31);
      ctx.quadraticCurveTo(0, eyeY + r * 0.2, r * 0.12, eyeY + r * 0.31);
      ctx.stroke();
    } else if (s.yawning > 0) {
      ctx.strokeStyle = "#2c3750";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(side * eyeSep - eyeR, eyeY);
        ctx.quadraticCurveTo(side * eyeSep, eyeY + 3, side * eyeSep + eyeR, eyeY);
        ctx.stroke();
      });
      ctx.fillStyle = "#483d4f";
      ctx.beginPath();
      ctx.ellipse(0, eyeY + r * 0.29, r * 0.11, r * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.wobbly) {
      [-1, 1].forEach((side) => {
        const ex = side * eyeSep;
        const er = side === -1 ? eyeR * 1.25 : eyeR * 0.85;
        ctx.strokeStyle = "#2c3750";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 3.4; a += 0.35) {
          const sr = (a / (Math.PI * 3.4)) * er * 1.25;
          const px = ex + Math.cos(a + time * 4 * side) * sr;
          const py = eyeY + Math.sin(a + time * 4 * side) * sr;
          a === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.stroke();
      });
      ctx.strokeStyle = "#2c3750";
      ctx.lineWidth = 1.7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-r * 0.13, eyeY + r * 0.27);
      ctx.quadraticCurveTo(-r * 0.04, eyeY + r * 0.22, 0, eyeY + r * 0.27);
      ctx.quadraticCurveTo(r * 0.06, eyeY + r * 0.32, r * 0.13, eyeY + r * 0.26);
      ctx.stroke();
    } else {
      const blinkSquash = 1 - Math.sin(s.blink * Math.PI) * 0.86;
      [-1, 1].forEach((side) => {
        const ex = side * eyeSep + gx;
        const ey = eyeY + gy;
        ctx.save();
        ctx.translate(ex, ey);
        ctx.scale(1.06, blinkSquash);
        ctx.fillStyle = "#283247";
        ctx.beginPath();
        ctx.ellipse(0, 0, eyeR, eyeR * 0.94, side * 0.15, 0, Math.PI * 2);
        ctx.fill();
        if (blinkSquash > 0.35) {
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(-eyeR * 0.3, -eyeR * 0.32, eyeR * 0.34, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      ctx.strokeStyle = "#33415c";
      ctx.lineWidth = 1.7;
      ctx.lineCap = "round";
      ctx.beginPath();
      const smileDepth = s.expr === "happy" ? r * 0.14 : r * 0.08;
      ctx.moveTo(-r * 0.12 + gx * 0.4, eyeY + r * 0.3 + gy * 0.3);
      ctx.quadraticCurveTo(gx * 0.4, eyeY + r * 0.3 + smileDepth + gy * 0.3, r * 0.12 + gx * 0.4, eyeY + r * 0.3 + gy * 0.3);
      ctx.stroke();
    }

    const noseX = gx * 0.55;
    const noseY = eyeY + r * 0.13 + gy * 0.35;
    const noseLen = r * 0.36;
    const noseDir = gx < -r * 0.03 ? -1 : 1;
    ctx.fillStyle = "rgba(148, 176, 209, 0.42)";
    ctx.beginPath();
    ctx.ellipse(noseX + noseDir * noseLen * 0.32, noseY + r * 0.07, noseLen * 0.44, r * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();

    const carrotGrad = ctx.createLinearGradient(noseX, noseY - r * 0.07, noseX + noseDir * noseLen, noseY + r * 0.07);
    carrotGrad.addColorStop(0, "#f29b4b");
    carrotGrad.addColorStop(1, "#d96d27");
    ctx.fillStyle = carrotGrad;
    ctx.beginPath();
    ctx.moveTo(noseX, noseY - r * 0.085);
    ctx.quadraticCurveTo(noseX + noseDir * noseLen * 0.72, noseY - r * 0.045, noseX + noseDir * noseLen, noseY + r * 0.01);
    ctx.quadraticCurveTo(noseX + noseDir * noseLen * 0.68, noseY + r * 0.075, noseX, noseY + r * 0.085);
    ctx.arc(noseX, noseY, r * 0.085, Math.PI * 0.5, -Math.PI * 0.5, noseDir < 0);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawAccessoryGraphic(acc, x, y, scale, angle = 0, snowman = null, headR = 22) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    const s = headR / 22;

    switch (acc.type) {
      case "scarf": {
        const sway = Math.sin(time * 2.4 + acc.id) * 3 * s;
        ctx.fillStyle = acc.color;
        ctx.strokeStyle = "rgba(44, 55, 80, 0.22)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(-20 * s, -5 * s, 40 * s, 10.5 * s, 5 * s);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(7 * s, 3 * s);
        ctx.quadraticCurveTo(13 * s + sway * 0.6, 15 * s, 11 * s + sway, 25 * s);
        ctx.lineTo(19 * s + sway, 24 * s);
        ctx.quadraticCurveTo(20 * s + sway * 0.5, 13 * s, 15 * s, 2 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = acc.accent;
        ctx.lineWidth = 2.2 * s;
        ctx.beginPath();
        ctx.moveTo(-12 * s, -4.5 * s);
        ctx.lineTo(-12 * s, 5 * s);
        ctx.moveTo(-2 * s, -4.5 * s);
        ctx.lineTo(-2 * s, 5 * s);
        ctx.moveTo(11 * s + sway * 0.7, 17 * s);
        ctx.lineTo(18 * s + sway * 0.7, 16.5 * s);
        ctx.stroke();
        break;
      }
      case "beanie": {
        ctx.fillStyle = acc.color;
        ctx.strokeStyle = "rgba(44, 55, 80, 0.25)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 2 * s, 18.5 * s, Math.PI * 1.04, -Math.PI * 0.04);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = acc.accent;
        ctx.beginPath();
        ctx.roundRect(-20 * s, -2 * s, 40 * s, 8.5 * s, 4.2 * s);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = acc.accent;
        ctx.beginPath();
        ctx.arc(0, -18.5 * s, 5.8 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case "glasses": {
        ctx.strokeStyle = "#483e3b";
        ctx.lineWidth = 1.75 * s;
        ctx.fillStyle = "rgba(225, 242, 255, 0.22)";
        [-8.5 * s, 8.5 * s].forEach((gx) => {
          ctx.beginPath();
          ctx.arc(gx, 0, 6.8 * s, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        ctx.beginPath();
        ctx.moveTo(-1.7 * s, 0);
        ctx.lineTo(1.7 * s, 0);
        ctx.stroke();
        break;
      }
      case "twigs": {
        const wave = snowman && snowman.waveTimer > 0 ? Math.sin(time * 12) * 0.32 : Math.sin(time * 1.6 + acc.id) * 0.05;
        ctx.strokeStyle = "#6c5343";
        ctx.lineWidth = 2.6 * s;
        ctx.lineCap = "round";
        const spread = snowman ? headR * 0.88 : 5 * s;

        ctx.save();
        ctx.translate(-spread, -2 * s);
        ctx.rotate(-0.22 - wave * 0.3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-22 * s, -10 * s);
        ctx.moveTo(-14 * s, -6.5 * s);
        ctx.lineTo(-18 * s, -15 * s);
        ctx.stroke();
        ctx.fillStyle = acc.color;
        ctx.strokeStyle = "rgba(44, 55, 80, 0.25)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(-22 * s, -10 * s, 5.2 * s, 4.2 * s, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.translate(spread, -2 * s);
        ctx.rotate(0.18 - wave);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(22 * s, -13 * s);
        ctx.moveTo(14 * s, -8 * s);
        ctx.lineTo(17 * s, -17 * s);
        ctx.stroke();
        ctx.fillStyle = acc.color;
        ctx.strokeStyle = "rgba(44, 55, 80, 0.25)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(22 * s, -13 * s, 5.2 * s, 4.2 * s, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        break;
      }
      case "catEars": {
        [-1, 1].forEach((side) => {
          ctx.save();
          ctx.translate(side * 12.5 * s, 2 * s);
          ctx.rotate(side * 0.28);
          ctx.fillStyle = "#eef4fa";
          ctx.strokeStyle = "rgba(134, 162, 196, 0.5)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-7.5 * s, 4 * s);
          ctx.quadraticCurveTo(0, -14 * s, 7.5 * s, 4 * s);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "rgba(236, 162, 158, 0.55)";
          ctx.beginPath();
          ctx.moveTo(-4 * s, 2.5 * s);
          ctx.quadraticCurveTo(0, -7.5 * s, 4 * s, 2.5 * s);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        });
        break;
      }
      case "cocoa": {
        ctx.fillStyle = "#d9c7b2";
        ctx.strokeStyle = "#5c4a3f";
        ctx.lineWidth = 1.5 * s;
        ctx.beginPath();
        ctx.roundRect(-7.5 * s, -6 * s, 14 * s, 14 * s, 3 * s);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(7 * s, 1 * s, 4.2 * s, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.stroke();

        ctx.fillStyle = "#6c4836";
        ctx.beginPath();
        ctx.ellipse(-0.5 * s, -5.2 * s, 6.2 * s, 2.4 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "lantern": {
        const flicker = reducedMotion ? 1 : 0.92 + 0.08 * Math.sin(time * 5.2 + acc.id);
        const g = ctx.createRadialGradient(0, 2 * s, 1, 0, 2 * s, 32 * s);
        g.addColorStop(0, `rgba(255, 224, 145, ${0.58 * flicker})`);
        g.addColorStop(0.55, `rgba(255, 174, 82, ${0.18 * flicker})`);
        g.addColorStop(1, "rgba(255, 174, 82, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 2 * s, 32 * s, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#4c4144";
        ctx.lineWidth = 1.5 * s;
        ctx.beginPath();
        ctx.arc(0, -8 * s, 4.5 * s, Math.PI, 0);
        ctx.stroke();

        ctx.fillStyle = "#ffdf91";
        ctx.beginPath();
        ctx.roundRect(-5.5 * s, -6 * s, 11 * s, 14 * s, 3 * s);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fff9e0";
        ctx.beginPath();
        ctx.arc(0, 1 * s, 2.5 * s, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }
    ctx.restore();
  }

  function drawDefaultTwigArms(s, torso) {
    const sc = torso.r / 24;
    const panicWave = s.state === "panic" ? Math.sin(time * 32) * 0.45 : 0;
    const idleWave = s.waveTimer > 0
      ? Math.sin(time * 11) * 0.36
      : (reducedMotion ? 0 : Math.sin(time * 1.9 + s.phase) * 0.07);

    ctx.save();
    ctx.translate(torso.x, torso.y - torso.r * 0.08);
    ctx.rotate(torso.angle);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    [-1, 1].forEach((side) => {
      ctx.save();
      ctx.translate(side * torso.r * 0.82, 0);
      ctx.rotate(side * (-0.28 + (side === 1 ? -idleWave : idleWave * 0.35) + panicWave));

      ctx.strokeStyle = "#6c503e";
      ctx.lineWidth = clamp(2.8 * sc, 2.0, 4.2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * 12 * sc, -4 * sc, side * 24 * sc, -13 * sc);
      ctx.moveTo(side * 14 * sc, -7 * sc);
      ctx.lineTo(side * 19 * sc, -18 * sc);
      ctx.moveTo(side * 18 * sc, -10 * sc);
      ctx.lineTo(side * 27 * sc, -8 * sc);
      ctx.stroke();

      ctx.strokeStyle = "rgba(182, 149, 120, 0.42)";
      ctx.lineWidth = clamp(1.1 * sc, 0.8, 1.8);
      ctx.beginPath();
      ctx.moveTo(side * 2 * sc, -1 * sc);
      ctx.quadraticCurveTo(side * 12 * sc, -5 * sc, side * 22 * sc, -13 * sc);
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  }

  function drawTorsoButtons(torso) {
    const r = torso.r;
    const btnR = clamp(r * 0.095, 2.0, 3.8);
    ctx.save();
    ctx.translate(torso.x, torso.y);
    ctx.rotate(torso.angle);
    [-r * 0.24, r * 0.16].forEach((by, idx) => {
      ctx.fillStyle = "#2d374c";
      ctx.beginPath();
      ctx.ellipse((idx === 0 ? -0.5 : 0.6), by, btnR * 1.05, btnR * 0.92, idx * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.beginPath();
      ctx.arc(-btnR * 0.25, by - btnR * 0.25, btnR * 0.28, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawSnowman(s) {
    const layout = getSnowmanLayout(s);
    const base = layout[0];
    const headIdx = Math.min(layout.length - 1, 2);
    const head = layout[headIdx];
    const torso = layout.length >= 3 ? layout[1] : base;
    const hasLocalLantern = Boolean(s.accessories.lantern);
    const breath = reducedMotion ? 1 : 1 + Math.sin(time * 2.1 + s.phase) * 0.014;

    const shadowScale = clamp(1 - s.hopY / 110, 0.65, 1);
    drawContactShadow(s.x, s.baseY + 2, base.r * 1.18 * shadowScale, 0.44 * shadowScale);

    if (s.accessories.twigs) {
      drawAccessoryGraphic(s.accessories.twigs, torso.x, torso.y, 1, torso.angle, s, torso.r);
    } else {
      drawDefaultTwigArms(s, torso);
    }

    for (let i = 0; i < layout.length; i++) {
      const tier = layout[i];
      drawOrganicSnowSphere(tier.x, tier.y, tier.r, tier.harmonics, tier.rollAngle, s.sx * breath, s.sy / breath, hasLocalLantern);
    }

    drawTorsoButtons(torso);

    if (s.accessories.scarf) {
      drawAccessoryGraphic(s.accessories.scarf, head.x, head.y + head.r * 0.86, 1, head.angle * 0.7, s, head.r);
    }

    drawSnowmanFace(s, head);

    if (s.accessories.glasses) {
      drawAccessoryGraphic(s.accessories.glasses, head.x + s.gazeX * 0.35, head.y - head.r * 0.08 + s.gazeY * 0.25, 1, head.angle, s, head.r);
    }
    if (s.accessories.catEars) {
      drawAccessoryGraphic(s.accessories.catEars, head.x, head.y - head.r * 0.86, 1, head.angle, s, head.r);
    }
    if (s.accessories.beanie) {
      drawAccessoryGraphic(s.accessories.beanie, head.x, head.y - head.r * 0.82, 1, head.angle, s, head.r);
    }
    if (s.accessories.cocoa) {
      drawAccessoryGraphic(s.accessories.cocoa, torso.x + torso.r * 1.12, torso.y + torso.r * 0.08, 1, torso.angle, s, head.r);
    }
    if (s.accessories.lantern) {
      drawAccessoryGraphic(s.accessories.lantern, torso.x - torso.r * 1.16, torso.y + torso.r * 0.14, 1, Math.sin(time * 2.2) * 0.08, s, head.r);
    }
  }

  function drawSnowCat() {
    const cat = world.snowCat;
    if (cat.state === "hidden") return;
    const sc = baseUnit;
    const x = cat.x;
    const hopLift = cat.hopPhase > 0 ? Math.sin(cat.hopPhase * Math.PI) * 8 * sc : 0;
    const y = (cat.state === "peeking" ? cat.y + (1 - cat.peekProgress) * 26 * sc : cat.y) - hopLift;

    ctx.save();
    ctx.translate(x, y);

    if (cat.state !== "peeking") {
      drawContactShadow(0, 3 * sc, 21 * sc, 0.38);
    }

    ctx.scale(cat.facing, 1);

    const tailWag = reducedMotion ? 0.2 : Math.sin(time * 2.6) * 8 * sc;
    ctx.strokeStyle = "#e6eff9";
    ctx.lineWidth = 5.4 * sc;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-13 * sc, -4 * sc);
    ctx.bezierCurveTo(-24 * sc, -6 * sc, -27 * sc + tailWag * 0.4, -22 * sc, -19 * sc + tailWag, -27 * sc);
    ctx.stroke();

    const bodyGrad = ctx.createRadialGradient(4 * sc, -16 * sc, 2, 0, -10 * sc, 20 * sc);
    bodyGrad.addColorStop(0, "#fbfdff");
    bodyGrad.addColorStop(0.68, "#eaf2fa");
    bodyGrad.addColorStop(1, "#bdd2e8");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(-2 * sc, -11 * sc, 15.5 * sc, 12.5 * sc, -0.06, 0, Math.PI * 2);
    ctx.fill();

    const headGrad = ctx.createRadialGradient(6 * sc, -28 * sc, 2, 5 * sc, -24 * sc, 13 * sc);
    headGrad.addColorStop(0, "#ffffff");
    headGrad.addColorStop(0.75, "#edf4fb");
    headGrad.addColorStop(1, "#c5d7eb");
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.ellipse(5 * sc, -24.5 * sc, 11.5 * sc, 10 * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    const twitch = cat.earTwitch * 0.2;
    [
      { ex: -1.5 * sc, rot: -0.22 - twitch },
      { ex: 10.5 * sc, rot: 0.24 }
    ].forEach((e) => {
      ctx.save();
      ctx.translate(e.ex, -31.5 * sc);
      ctx.rotate(e.rot);
      ctx.fillStyle = "#f2f7fc";
      ctx.beginPath();
      ctx.moveTo(-4.5 * sc, 3 * sc);
      ctx.lineTo(0, -7 * sc);
      ctx.lineTo(4.5 * sc, 3 * sc);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(238, 162, 156, 0.55)";
      ctx.beginPath();
      ctx.moveTo(-2.2 * sc, 2 * sc);
      ctx.lineTo(0, -3.6 * sc);
      ctx.lineTo(2.2 * sc, 2 * sc);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    ctx.fillStyle = "#e2b45a";
    ctx.beginPath();
    ctx.roundRect(-4.5 * sc, -17.5 * sc, 18.5 * sc, 5.2 * sc, 2.6 * sc);
    ctx.fill();
    ctx.fillStyle = "#f5e3be";
    ctx.beginPath();
    ctx.roundRect(7 * sc, -15 * sc, 4.2 * sc, 9.5 * sc, 2 * sc);
    ctx.fill();

    if (cat.purrTimer > 0) {
      ctx.strokeStyle = "#333d54";
      ctx.lineWidth = 1.6 * sc;
      ctx.lineCap = "round";
      [1.8 * sc, 9.8 * sc].forEach((ex) => {
        ctx.beginPath();
        ctx.arc(ex, -24.5 * sc, 2.4 * sc, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      });
    } else {
      const squash = 1 - Math.sin(cat.blink * Math.PI) * 0.85;
      const lookDx = clamp((world.pointer.x - x) * cat.facing / 220, -1, 1) * 0.65 * sc;
      const lookDy = clamp((world.pointer.y - (y - 24 * sc)) / 220, -1, 1) * 0.55 * sc;
      [1.8 * sc, 9.8 * sc].forEach((ex) => {
        ctx.save();
        ctx.translate(ex, -24.8 * sc);
        ctx.scale(1, squash);
        ctx.fillStyle = "#e6a844";
        ctx.beginPath();
        ctx.arc(0, 0, 2.3 * sc, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#262d3d";
        ctx.beginPath();
        ctx.ellipse(0.2 * sc + lookDx, lookDy, 1.0 * sc, 1.55 * sc, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    ctx.fillStyle = "#df8f92";
    ctx.beginPath();
    ctx.arc(6 * sc, -21.8 * sc, 1.25 * sc, 0, Math.PI * 2);
    ctx.fill();

    if (world.lanternGlow > 0.05) {
      const rim = ctx.createRadialGradient(10 * sc, -24 * sc, 1, 8 * sc, -20 * sc, 16 * sc);
      rim.addColorStop(0, `rgba(255, 214, 128, ${0.36 * world.lanternGlow})`);
      rim.addColorStop(1, "rgba(255, 190, 96, 0)");
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(6 * sc, -20 * sc, 16 * sc, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawThoughtBubbles() {
    for (const b of world.bubbles) {
      let headX = 0;
      let headY = 0;
      let headR = 18 * baseUnit;

      if (b.isCat) {
        if (world.snowCat.state === "hidden") continue;
        headX = world.snowCat.x;
        headY = world.snowCat.y - 28 * baseUnit;
        headR = 12 * baseUnit;
      } else {
        const s = world.snowmen.find((item) => item.id === b.snowmanId);
        if (!s) continue;
        const layout = getSnowmanLayout(s);
        const head = layout[Math.min(layout.length - 1, 2)];
        headX = head.x;
        headY = head.y;
        headR = head.r;
      }

      const enter = clamp(b.life / 0.24, 0, 1);
      const exit = clamp((b.maxLife - b.life) / 0.35, 0, 1);
      const springScale = enter < 1 ? 0.65 + 0.35 * (1 + Math.sin(enter * Math.PI) * 0.22) : 1;
      const alpha = Math.min(enter, exit);
      const wobble = b.isRare && !reducedMotion ? Math.sin(time * 13 + b.seed) * 0.045 : 0;

      ctx.save();
      ctx.globalAlpha = alpha;
      const fSize = Math.round((b.isCat ? 13.5 : 14.5) * clamp(baseUnit, 0.92, 1.12));
      ctx.font = `500 ${fSize}px 'Fredoka', system-ui, sans-serif`;
      const padX = b.isCat ? 12 : 14;
      const maxW = Math.min(W - 32, 236);
      const lines = wrapText(ctx, b.text, maxW - padX * 2);
      const lineH = 19;
      const textW = Math.max(...lines.map((l) => ctx.measureText(l).width));
      const boxW = Math.max(58, textW + padX * 2);
      const boxH = lines.length * lineH + 15;

      const anchorX = clamp(headX, boxW * 0.5 + 14, W - boxW * 0.5 - 14);
      const anchorY = Math.max(boxH * 0.5 + 56, headY - headR - 32 * baseUnit - boxH * 0.5);

      const dotColor = b.isRare ? "#fff1c4" : "#fcfaf5";
      ctx.fillStyle = dotColor;
      ctx.beginPath();
      ctx.arc(lerp(headX, anchorX, 0.3), headY - headR - 10 * baseUnit, 3.0, 0, Math.PI * 2);
      ctx.arc(lerp(headX, anchorX, 0.65), headY - headR - 20 * baseUnit, 4.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(anchorX, anchorY);
      ctx.rotate(wobble);
      ctx.scale(springScale, springScale);

      ctx.fillStyle = b.isRare ? "#fff1c4" : "#fcfaf5";
      ctx.strokeStyle = b.isRare ? "#d99b38" : "rgba(148, 176, 209, 0.55)";
      ctx.lineWidth = b.isRare ? 1.8 : 1.2;
      ctx.beginPath();
      ctx.roundRect(-boxW * 0.5, -boxH * 0.5, boxW, boxH, 16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = b.isRare ? "#3b2c1a" : "#2c3750";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const startY = -((lines.length - 1) * lineH) * 0.5;
      lines.forEach((line, idx) => {
        ctx.fillText(line, 0, startY + idx * lineH);
      });
      ctx.restore();
    }
  }

  function wrapText(context, text, maxWidth) {
    const words = text.split(" ");
    const lines = [];
    let cur = "";
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (context.measureText(test).width > maxWidth && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function drawParticles() {
    for (const p of world.particles) {
      const frac = p.life / p.maxLife;
      const alpha = frac < 0.18 ? frac / 0.18 : 1 - (frac - 0.18) / 0.82;
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);

      if (p.kind === "puff" || p.kind === "steam") {
        ctx.fillStyle = p.color;
        ctx.globalAlpha *= p.kind === "steam" ? 0.35 : 0.82;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (p.kind === "steam" ? 1 + frac * 0.9 : 1 - frac * 0.35), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "spark" || p.kind === "star") {
        drawFourPointStar(p.x, p.y, p.r * (1.2 - frac * 0.5), p.color);
      } else if (p.kind === "firefly") {
        const g = ctx.createRadialGradient(p.x, p.y, 0.4, p.x, p.y, p.r * 2.4);
        g.addColorStop(0, "#fffbe6");
        g.addColorStop(0.42, "rgba(255, 214, 128, 0.72)");
        g.addColorStop(1, "rgba(255, 195, 92, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 2.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "swirl") {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "sweat") {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - p.r);
        ctx.quadraticCurveTo(p.x + p.r * 0.85, p.y + p.r * 0.5, p.x, p.y + p.r);
        ctx.quadraticCurveTo(p.x - p.r * 0.85, p.y + p.r * 0.5, p.x, p.y - p.r);
        ctx.fill();
      } else if (p.kind === "heart") {
        const r = p.r * (0.85 + Math.sin(frac * Math.PI) * 0.25);
        ctx.translate(p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, r * 0.6);
        ctx.bezierCurveTo(-r * 1.1, -r * 0.1, -r * 0.9, -r * 1.0, 0, -r * 0.35);
        ctx.bezierCurveTo(r * 0.9, -r * 1.0, r * 1.1, -r * 0.1, 0, r * 0.6);
        ctx.fill();
      } else if (p.kind === "zzz") {
        ctx.font = `600 ${Math.round(p.r)}px 'Fredoka', sans-serif`;
        ctx.fillStyle = "#ffdf91";
        ctx.fillText("zZz", p.x, p.y);
      }

      ctx.restore();
    }
  }

  function drawFloatingTexts() {
    for (const ft of world.floatingTexts) {
      const frac = ft.life / ft.maxLife;
      const pop = frac < 0.2 ? 0.55 + (frac / 0.2) * 0.6 : 1.15 - (frac - 0.2) * 0.15;
      const alpha = frac > 0.55 ? 1 - (frac - 0.55) / 0.45 : 1;
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.translate(ft.x, ft.y);
      ctx.scale(pop, pop);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (ft.style === "wish") {
        ctx.font = `600 ${Math.round(23 * baseUnit)}px 'Caveat', cursive`;
        ctx.shadowColor = "rgba(255, 212, 128, 0.78)";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "#fff3cc";
        ctx.fillText(ft.text, 0, 0);
      } else {
        ctx.rotate(-0.07);
        ctx.font = `600 ${Math.round(23 * baseUnit)}px 'Fredoka', sans-serif`;
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(38, 52, 82, 0.72)";
        ctx.strokeText(ft.text, 0, 0);
        ctx.fillStyle = "#fff8ea";
        ctx.fillText(ft.text, 0, 0);
      }
      ctx.restore();
    }
  }

  function drawAmbientSnow() {
    ctx.save();
    for (const f of world.ambientSnow) {
      ctx.globalAlpha = f.alpha;
      ctx.fillStyle = "#eef6ff";
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSnapGuides() {
    if (!drag.snapTarget) return;
    ctx.save();
    if (drag.snapTarget.kind === "ball" || drag.snapTarget.kind === "snowman") {
      const t = drag.snapTarget;
      ctx.strokeStyle = "rgba(255, 226, 152, 0.65)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(t.x, t.y, Math.max(drag.ball ? drag.ball.r : 18, 16), 0, Math.PI * 2);
      ctx.stroke();
    } else if (drag.snapTarget.kind === "accSnap" && drag.accessory) {
      const pos = getAccessoryWorldPos(drag.accessory, drag.snapTarget.target);
      const g = ctx.createRadialGradient(pos.x, pos.y, 4, pos.x, pos.y, 28 * baseUnit);
      g.addColorStop(0, "rgba(255, 224, 145, 0.45)");
      g.addColorStop(1, "rgba(255, 224, 145, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 28 * baseUnit, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawNightPolaroid() {
    const np = world.nightPolaroid;
    if (np.state === "hidden") return;
    const sc = baseUnit * np.scale;
    const w = 32 * sc;
    const h = 38 * sc;
    const pulse = reducedMotion ? 0.85 : 0.72 + 0.28 * Math.sin(time * 2.6);

    if (np.state === "landed") {
      drawContactShadow(np.x, np.y + h * 0.48, w * 0.72, 0.36);
    } else if (np.y > H * 0.3) {
      const prox = clamp((np.y - H * 0.3) / Math.max(np.targetY - H * 0.3, 1), 0, 1);
      drawContactShadow(np.x, np.targetY + h * 0.46, w * (0.35 + prox * 0.37), 0.28 * prox);
    }

    ctx.save();
    ctx.translate(np.x, np.y);
    ctx.rotate(np.rot);

    const glow = ctx.createRadialGradient(0, 0, w * 0.2, 0, 0, w * 1.45);
    glow.addColorStop(0, `rgba(255, 223, 145, ${0.38 * pulse})`);
    glow.addColorStop(0.55, `rgba(255, 186, 92, ${0.14 * pulse})`);
    glow.addColorStop(1, "rgba(255, 186, 92, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, w * 1.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#faf6ee";
    ctx.strokeStyle = "rgba(148, 164, 188, 0.45)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 3 * sc);
    ctx.fill();
    ctx.stroke();

    const pad = 3.2 * sc;
    const imgW = w - pad * 2;
    const imgH = imgW * 0.92;
    ctx.fillStyle = "#162347";
    ctx.beginPath();
    ctx.roundRect(-w * 0.5 + pad, -h * 0.5 + pad, imgW, imgH, 1.5 * sc);
    ctx.fill();

    ctx.fillStyle = "#fff1c2";
    ctx.beginPath();
    ctx.arc(-imgW * 0.18, -h * 0.5 + pad + imgH * 0.36, 3.3 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#162347";
    ctx.beginPath();
    ctx.arc(-imgW * 0.11, -h * 0.5 + pad + imgH * 0.31, 2.7 * sc, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffe8a6";
    ctx.beginPath();
    ctx.arc(imgW * 0.2, -h * 0.5 + pad + imgH * 0.28, 1.1 * sc, 0, Math.PI * 2);
    ctx.arc(imgW * 0.08, -h * 0.5 + pad + imgH * 0.58, 0.9 * sc, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(74, 86, 112, 0.48)";
    ctx.lineWidth = 1.2 * sc;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-w * 0.22, h * 0.34);
    ctx.lineTo(w * 0.22, h * 0.34);
    ctx.stroke();

    ctx.restore();
  }

  function drawWindResetVeil() {
    if (world.windResetTimer <= 0) return;
    const p = 1 - world.windResetTimer / 1.4;
    const veil = Math.sin(p * Math.PI);
    ctx.save();
    ctx.fillStyle = `rgba(232, 242, 252, ${veil * 0.62})`;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = `rgba(255, 255, 255, ${veil * 0.52})`;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 8; i++) {
      const y = H * (0.14 + i * 0.11);
      const shift = (p * W * 1.6 + i * 90) % (W + 240) - 120;
      ctx.beginPath();
      ctx.moveTo(shift - 120, y);
      ctx.quadraticCurveTo(shift, y - 18, shift + 130, y + 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  function render() {
    drawSky();
    drawAurora();
    drawMoon();
    drawConstellationSecret();
    drawShootingStars();
    drawHillsAndLanterns();
    drawTracks();
    drawMounds();

    if (world.snowCat.state === "walking" || world.snowCat.state === "sitting") {
      drawSnowCat();
    }

    const drawables = [];
    for (const s of world.snowmen) {
      drawables.push({ y: s.baseY, draw: () => drawSnowman(s) });
    }
    for (const b of world.balls) {
      drawables.push({
        y: b.state === "dragging" || b.state === "skyFling" ? H + 500 : b.y + b.r * 0.85,
        draw: () => {
          if (b.state !== "skyFling") {
            const lift = b.state === "dragging" ? clamp((b.targetY - b.y) / 220, 0, 0.75) : 0;
            drawContactShadow(b.x, b.state === "dragging" ? b.targetY + b.r * 0.75 : b.y + b.r * 0.82, b.r * (1.06 - lift * 0.3), 0.42 * (1 - lift * 0.55));
          }
          drawOrganicSnowSphere(b.x, b.y, b.r, b.harmonics, b.rollAngle, b.sx, b.sy, false);
        }
      });
    }
    for (const a of world.accessories) {
      if (a.attachedTo) continue;
      drawables.push({
        y: drag.accessory === a ? H + 600 : a.y,
        draw: () => {
          drawContactShadow(a.x, a.targetY + 8, 16 * baseUnit, 0.28);
          drawAccessoryGraphic(a, a.x, a.y, a.scale * baseUnit, a.rot, null, 20 * baseUnit);
        }
      });
    }
    if (world.nightPolaroid.state === "landed") {
      drawables.push({ y: world.nightPolaroid.y + 18 * baseUnit, draw: () => drawNightPolaroid() });
    }
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    if (world.nightPolaroid.state === "falling") {
      drawNightPolaroid();
    }

    drawSnapGuides();
    drawParticles();
    drawFloatingTexts();
    drawThoughtBubbles();
    drawAmbientSnow();
    drawWindResetVeil();

    if (grainPattern) {
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = grainPattern;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  let lastTs = performance.now();
  function frame(ts) {
    const dt = clamp((ts - lastTs) / 1000, 0, 0.05);
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  function toggleAudio() {
    const nextMuted = !sound.muted;
    sound.setMuted(nextMuted);
    if (!nextMuted) sound.unlock();
    audioBtn.setAttribute("aria-pressed", String(nextMuted));
    audioBtn.setAttribute("aria-label", nextMuted ? "Nyalakan suara" : "Matikan suara");
    iconSoundOn.classList.toggle("is-hidden", nextMuted);
    iconSoundOff.classList.toggle("is-hidden", !nextMuted);
    announce(nextMuted ? "Suara dimatikan" : "Suara dinyalakan");
  }

  function triggerWindReset() {
    markFirstInteraction();
    if (world.windResetTimer > 0) return;
    world.windResetTimer = 1.4;
    world.windResetCleared = false;
    sound.playWindSwirl(1.45);
    announce("Salju direset dengan embusan angin");
  }

  const polaroidOutCanvas = document.createElement("canvas");
  polaroidOutCanvas.width = 960;
  polaroidOutCanvas.height = 1140;
  const polaroidOutCtx = polaroidOutCanvas.getContext("2d");

  const polaroidPhotoCanvas = document.createElement("canvas");
  polaroidPhotoCanvas.width = 840;
  polaroidPhotoCanvas.height = 840;
  const polaroidPhotoCtx = polaroidPhotoCanvas.getContext("2d");

  let latestPolaroidUrl = "";
  let latestPolaroidDate = "";

  function updatePolaroidCounter(len) {
    polaroidNoteCount.textContent = `${len}/${CONFIG.POLAROID_NOTE_MAX_LEN}`;
  }

  function renderPolaroidWithNote(rawNote = "") {
    const octx = polaroidOutCtx;
    const out = polaroidOutCanvas;
    const pad = 60;
    const photoSize = 840;

    octx.fillStyle = "#faf6ee";
    octx.fillRect(0, 0, out.width, out.height);

    const paperGrad = octx.createLinearGradient(0, 0, out.width, out.height);
    paperGrad.addColorStop(0, "rgba(255, 255, 255, 0.45)");
    paperGrad.addColorStop(1, "rgba(216, 204, 184, 0.28)");
    octx.fillStyle = paperGrad;
    octx.fillRect(0, 0, out.width, out.height);

    octx.save();
    octx.beginPath();
    octx.roundRect(pad, pad, photoSize, photoSize, 4);
    octx.clip();
    octx.drawImage(polaroidPhotoCanvas, pad, pad, photoSize, photoSize);
    octx.restore();

    octx.strokeStyle = "rgba(110, 100, 86, 0.22)";
    octx.lineWidth = 2;
    octx.strokeRect(pad, pad, photoSize, photoSize);

    const note = rawNote.trim().slice(0, CONFIG.POLAROID_NOTE_MAX_LEN);
    octx.textAlign = "center";
    octx.textBaseline = "middle";

    if (note) {
      let noteSize = 48;
      octx.font = `600 ${noteSize}px 'Caveat', cursive, serif`;
      while (octx.measureText(note).width > photoSize - 24 && noteSize > 28) {
        noteSize -= 2;
        octx.font = `600 ${noteSize}px 'Caveat', cursive, serif`;
      }
      octx.fillStyle = "#2c3549";
      octx.fillText(note, out.width * 0.5, pad + photoSize + 64);

      octx.fillStyle = "#4c566c";
      octx.font = "600 34px 'Caveat', cursive, serif";
      octx.fillText(CONFIG.POLAROID_CAPTION, out.width * 0.5, pad + photoSize + 122);

      octx.fillStyle = "#7e8799";
      octx.font = "500 26px 'Caveat', cursive, serif";
      octx.fillText(latestPolaroidDate, out.width * 0.5, pad + photoSize + 166);
    } else {
      octx.fillStyle = "#313a4e";
      octx.font = "600 50px 'Caveat', cursive, serif";
      octx.fillText(CONFIG.POLAROID_CAPTION, out.width * 0.5, pad + photoSize + 92);

      octx.fillStyle = "#7a8395";
      octx.font = "500 30px 'Caveat', cursive, serif";
      octx.fillText(latestPolaroidDate, out.width * 0.5, pad + photoSize + 150);
    }

    latestPolaroidUrl = out.toDataURL("image/png");
    polaroidImg.src = latestPolaroidUrl;
  }

  function capturePolaroid() {
    markFirstInteraction();
    sound.playCameraShutter();

    if (!reducedMotion) {
      flashLayer.classList.add("is-flashing");
      setTimeout(() => flashLayer.classList.remove("is-flashing"), 90);
    }

    const photoSize = 840;
    const sw = canvas.width;
    const sh = canvas.height;
    const side = Math.min(sw, sh);

    let focusX = sw * 0.5;
    let sy = clamp((sh > sw ? sh * 0.64 : sh * 0.52) - side * 0.5, 0, Math.max(0, sh - side));
    if (world.snowmen.length > 0) {
      const avgX = world.snowmen.reduce((sum, s) => sum + s.x, 0) / world.snowmen.length;
      focusX = avgX * DPR;
      const lowestBaseY = Math.max(...world.snowmen.map((s) => s.baseY)) * DPR + 44 * DPR;
      sy = clamp(lowestBaseY - side * 0.92, 0, Math.max(0, sh - side));
    }
    const sx = clamp(focusX - side * 0.5, 0, Math.max(0, sw - side));

    polaroidPhotoCtx.clearRect(0, 0, photoSize, photoSize);
    polaroidPhotoCtx.drawImage(canvas, sx, sy, side, side, 0, 0, photoSize, photoSize);

    const vignette = polaroidPhotoCtx.createRadialGradient(
      photoSize * 0.5,
      photoSize * 0.5,
      photoSize * 0.34,
      photoSize * 0.5,
      photoSize * 0.5,
      photoSize * 0.72
    );
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(10, 18, 38, 0.22)");
    polaroidPhotoCtx.fillStyle = vignette;
    polaroidPhotoCtx.fillRect(0, 0, photoSize, photoSize);

    latestPolaroidDate = new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric"
    }).format(new Date());

    polaroidNoteInput.maxLength = CONFIG.POLAROID_NOTE_MAX_LEN;
    polaroidNoteInput.value = "";
    updatePolaroidCounter(0);
    renderPolaroidWithNote("");

    polaroidModal.classList.add("is-open");
    savePolaroidBtn.focus();
    announce("Foto Polaroid siap disimpan");
  }

  function closePolaroidModal() {
    polaroidModal.classList.remove("is-open");
    cameraBtn.focus();
  }

  function savePolaroidFile() {
    if (!latestPolaroidUrl) return;
    const link = document.createElement("a");
    link.href = latestPolaroidUrl;
    link.download = "pof-pof-polaroid.png";
    document.body.appendChild(link);
    link.click();
    link.remove();
    announce("Foto Polaroid disimpan");
  }

  let lastNightImgIdx = -1;
  let preloadedNightSrc = "";
  let preloadedNightReady = false;
  let nightModalOpenedAt = 0;

  function pickRandomNightImage() {
    const list = Array.isArray(CONFIG.SLEEPING_IMAGES) ? CONFIG.SLEEPING_IMAGES.filter(Boolean) : [];
    if (list.length === 0) return "";
    let idx = Math.floor(Math.random() * list.length);
    if (list.length > 1 && idx === lastNightImgIdx) {
      idx = (idx + 1) % list.length;
    }
    lastNightImgIdx = idx;
    const entry = list[idx];
    if (/^(https?:|data:|\/|\.\.?\/)/.test(entry)) return entry;
    return `${CONFIG.SLEEPING_IMAGE_DIR || "./assets/tidur/"}${entry}`;
  }

  function applyNightPhoto(src) {
    nightPhoto.src = src;
    nightPhoto.classList.remove("is-hidden");
    nightFallback.classList.remove("is-visible");
  }

  function preloadNextNightPhoto() {
    const src = pickRandomNightImage();
    preloadedNightSrc = src;
    preloadedNightReady = false;
    if (!src) return;
    const probe = new Image();
    probe.onload = () => {
      if (preloadedNightSrc === src) {
        preloadedNightReady = true;
        if (nightModal.classList.contains("is-open") && nightPhoto.classList.contains("is-hidden")) {
          applyNightPhoto(src);
        }
      }
    };
    probe.onerror = () => {
      if (preloadedNightSrc === src) preloadedNightReady = false;
    };
    probe.src = src;
  }

  function openNightModal() {
    if (!preloadedNightSrc) preloadNextNightPhoto();
    if (preloadedNightReady && preloadedNightSrc) {
      applyNightPhoto(preloadedNightSrc);
    } else if (preloadedNightSrc) {
      const targetSrc = preloadedNightSrc;
      const probe = new Image();
      probe.onload = () => {
        if (nightModal.classList.contains("is-open")) applyNightPhoto(targetSrc);
      };
      probe.onerror = () => {
        nightPhoto.classList.add("is-hidden");
        nightFallback.classList.add("is-visible");
      };
      probe.src = targetSrc;
    } else {
      nightPhoto.classList.add("is-hidden");
      nightFallback.classList.add("is-visible");
    }
    nightModalOpenedAt = performance.now();
    nightModal.classList.add("is-open");
    nightDismissBtn.focus();
  }

  function closeNightModal() {
    if (performance.now() - nightModalOpenedAt < 320) return;
    nightModal.classList.remove("is-open");
    nightReopenBtn.classList.add("is-visible");
    nightReopenBtn.focus();
    preloadNextNightPhoto();
  }

  audioBtn.addEventListener("click", toggleAudio);
  resetBtn.addEventListener("click", triggerWindReset);
  cameraBtn.addEventListener("click", capturePolaroid);
  polaroidNoteInput.addEventListener("input", () => {
    if (polaroidNoteInput.value.length > CONFIG.POLAROID_NOTE_MAX_LEN) {
      polaroidNoteInput.value = polaroidNoteInput.value.slice(0, CONFIG.POLAROID_NOTE_MAX_LEN);
    }
    updatePolaroidCounter(polaroidNoteInput.value.length);
    renderPolaroidWithNote(polaroidNoteInput.value);
  });
  savePolaroidBtn.addEventListener("click", savePolaroidFile);
  closePolaroidBtn.addEventListener("click", closePolaroidModal);
  polaroidModal.addEventListener("click", (e) => {
    if (e.target === polaroidModal) closePolaroidModal();
  });

  nightDismissBtn.addEventListener("click", closeNightModal);
  nightModal.addEventListener("click", (e) => {
    if (e.target === nightModal) closeNightModal();
  });
  nightReopenBtn.addEventListener("click", () => {
    markFirstInteraction();
    openNightModal();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (polaroidModal.classList.contains("is-open")) closePolaroidModal();
      if (nightModal.classList.contains("is-open")) closeNightModal();
    }
  });

  window.addEventListener("resize", resizeCanvas);

  initStars();
  initAmbientSnow();
  resizeCanvas();
  spawnMounds(4);

  if (document.fonts && document.fonts.load) {
    document.fonts.load("600 50px Caveat").catch(() => {});
  }

  if (isNightMode) {
    setTimeout(() => {
      spawnNightPolaroid();
    }, 1200);
  }

  requestAnimationFrame(frame);
})();
