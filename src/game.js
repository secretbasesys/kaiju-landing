/* KAIJU LANDING — world generation + simulation */
(function () {
  const K = (window.K = window.K || {});
  const G = (K.Game = {});
  K.G = null;

  /* ── helpers ─────────────────────────────────────────── */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  K.mulberry32 = mulberry32;
  K.clamp = clamp;

  K.META = {
    dna: 0, totalDna: 0, muts: {}, kaiju: ['rex'], zones: {}, ach: {}, codex: [],
    bestDaily: 0, bestEndless: 0, runs: 0, cars: 0,
  };

  K.loadMeta = function () {
    try {
      const raw = localStorage.getItem(K.KEY_META);
      if (raw) {
        const m = JSON.parse(raw);
        Object.assign(K.META, m);
        K.META.muts = m.muts || {};
        K.META.kaiju = m.kaiju && m.kaiju.length ? m.kaiju : ['rex'];
        K.META.zones = m.zones || {};
        K.META.ach = m.ach || {};
        K.META.codex = m.codex || [];
      }
    } catch (e) { /* fresh */ }
  };
  K.saveMeta = function () {
    try { localStorage.setItem(K.KEY_META, JSON.stringify(K.META)); } catch (e) { /* quota */ }
  };
  K.mutLv = function (id) { return (K.META.muts && K.META.muts[id]) || 0; };

  /* composite footprint parts for a building kind (local, centered on b.x/b.y) */
  K.shapeParts = function (shape, w, d) {
    if (shape === 'L') {
      return [
        { dx: -0.19 * w, dy: 0, w: 0.62 * w, d: d, hf: 1 },
        { dx: 0.31 * w, dy: 0.22 * d, w: 0.38 * w, d: 0.56 * d, hf: 0.76 },
      ];
    }
    if (shape === 'U') {
      return [
        { dx: -0.33 * w, dy: 0.02 * d, w: 0.34 * w, d: 0.96 * d, hf: 1 },
        { dx: 0.33 * w, dy: -0.04 * d, w: 0.34 * w, d: 0.82 * d, hf: 0.9 },
        { dx: 0, dy: 0.3 * d, w: 0.66 * w, d: 0.4 * d, hf: 0.78 },
      ];
    }
    return [{ dx: 0, dy: 0, w: w, d: d, hf: 1 }];
  };

  /* ── city generation ─────────────────────────────────── */
  K.genCity = function (zone, seed, mods) {
    const rng = mulberry32(seed);
    const cell = 56, road = 12, N = zone.cells;
    const size = N * cell;
    const world = {
      zone, seed, cell, road, size, N, blocks: [], buildings: [], props: [], decals: [],
      grid: new Map(), gcell: 24, totalW: 0, totalN: 0, destroyedW: 0, destroyedN: 0,
    };
    const pushGrid = (o) => {
      const gx0 = Math.floor((o.x - (o.w || o.r * 2 || 4)) / world.gcell), gx1 = Math.floor((o.x + (o.w || o.r * 2 || 4)) / world.gcell);
      const gy0 = Math.floor((o.y - (o.d || o.r * 2 || 4)) / world.gcell), gy1 = Math.floor((o.y + (o.d || o.r * 2 || 4)) / world.gcell);
      for (let gx = gx0; gx <= gx1; gx++) for (let gy = gy0; gy <= gy1; gy++) {
        const key = gx + ':' + gy;
        let arr = world.grid.get(key);
        if (!arr) { arr = []; world.grid.set(key, arr); }
        arr.push(o);
      }
    };
    const put = (o) => {
      o.id = world.buildings.length + world.props.length;
      if (o.kind && K.KINDS[o.kind]) {
        const kd = K.KINDS[o.kind];
        o.tier = kd.tier;
        o.maxHp = Math.round(kd.hp * (1 + (zone.diff || 0)) * (mods && mods.tough ? 1.35 : 1));
        o.hp = o.maxHp;
        o.dna = kd.dna; o.special = kd.special;
        o.shape = kd.shape || 'box';
        o.hf = 1;
        if (o.shape !== 'box') {
          o.parts = K.shapeParts(o.shape, o.w, o.d);
          o.hf = kd.shape === 'mall' ? 1 : (kd.shape === 'stadium' ? 1 : 1);
        }
        world.buildings.push(o); world.totalW += kd.weight; world.totalN++;
        pushGrid(o);
      } else {
        const pd = K.PROPS[o.pkind];
        o.tier = pd.tier; o.maxHp = o.hp = pd.hp; o.dna = pd.dna; o.r = pd.r;
        world.props.push(o); world.totalW += 0.35; world.totalN++;
        pushGrid(o);
      }
      o.i = o.id;
    };

    const landBlocks = new Map();
    const marks = zone.landmarks || (zone.landmark ? [zone.landmark] : []);
    if (marks.length) {
      for (let k = 0; k < marks.length; k++) {
        let idx = Math.floor(rng() * N * N), guard = 0;
        while (landBlocks.has(idx) && guard++ < 80) idx = Math.floor(rng() * N * N);
        landBlocks.set(idx, marks[k % marks.length]);
      }
    }
    const specialBlocks = new Map();
    (zone.specials || []).forEach((sp) => {
      let idx = Math.floor(rng() * N * N), guard = 0;
      while (specialBlocks.has(idx) && guard++ < 80) idx = Math.floor(rng() * N * N);
      specialBlocks.set(idx, sp);
    });

    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const idx = j * N + i;
        const x0 = i * cell + road / 2, y0 = j * cell + road / 2;
        const x1 = (i + 1) * cell - road / 2, y1 = (j + 1) * cell - road / 2;
        const park = rng() < 0.09;
        world.blocks.push({ x0, y0, x1, y1, park });
        if (landBlocks.has(idx)) {
          const kd = K.KINDS.landmark;
          const mark = landBlocks.get(idx);
          const mul = mark === 'ship' ? 1.9 : (mark === 'spire' ? 1.3 : mark === 'cooling' ? 1.15 : 1);
          const w = (kd.w[0] + (kd.w[1] - kd.w[0]) * rng()) * mul, d = (kd.d[0] + (kd.d[1] - kd.d[0]) * rng()) * (mark === 'ship' ? 1.15 : mul);
          put({ kind: 'landmark', x: (x0 + x1) / 2, y: (y0 + y1) / 2, w, d, h: kd.h[0] + (kd.h[1] - kd.h[0]) * rng(),
            face: zone.pal.fac[Math.floor(rng() * zone.pal.fac.length)], rot: 0, lit: 1, neonWin: zone.pal.neon, mark });
          for (let k2 = 0; k2 < 3; k2++) {
            const a = rng() * 6.28;
            put({ pkind: rng() < 0.5 ? 'car' : 'tree', x: (x0 + x1) / 2 + Math.cos(a) * (w / 2 + 7), y: (y0 + y1) / 2 + Math.sin(a) * (d / 2 + 7), rot: a, c1: pickCar(rng) });
          }
          continue;
        }
        if (specialBlocks.has(idx)) {
          const kind = specialBlocks.get(idx) || 'gas';
          const kd = K.KINDS[kind];
          const w = kd.w[0] + (kd.w[1] - kd.w[0]) * rng();
          const d = kd.d[0] + (kd.d[1] - kd.d[0]) * rng();
          const cx = (x0 + x1) / 2 + (rng() - 0.5) * 6, cy = (y0 + y1) / 2 + (rng() - 0.5) * 6;
          put({ kind, x: cx, y: cy, w, d, h: kd.h[0], face: '#dcd2b8', rot: 0, lit: zone.pal.neon ? 1 : 0, neonWin: zone.pal.neon });
          // a couple of props around it
          for (let k = 0; k < 2; k++) {
            const a = rng() * 6.28;
            put({ pkind: rng() < 0.5 ? 'car' : 'lamp', x: cx + Math.cos(a) * (w / 2 + 7), y: cy + Math.sin(a) * (d / 2 + 7), rot: a, c1: pickCar(rng) });
          }
          continue;
        }
        if (park) {
          for (let k = 0; k < 4; k++) {
            put({ pkind: 'tree', x: x0 + 8 + rng() * (x1 - x0 - 16), y: y0 + 8 + rng() * (y1 - y0 - 16), c2: rng() < 0.5 ? '#3f7a3a' : '#4f8a46' });
          }
          continue;
        }
        // block variety: one big landmark lot
        if (rng() < 0.22) {
          const kind = pickBig(zone, rng);
          const kd = K.KINDS[kind];
          const mul = (kind === 'mall' || kind === 'stadium') ? 1.12 : (kind === 'towerRound' || kind === 'towerOct') ? 1.16 : 1.35;
          const w = Math.min(x1 - x0 - 8, kd.w[1] * mul);
          const d = Math.min(y1 - y0 - 8, kd.d[1] * mul);
          put({ kind, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w, d, h: kd.h[1] * 0.85,
            face: zone.pal.fac[Math.floor(rng() * zone.pal.fac.length)], rot: 0, lit: zone.pal.neon ? 1 : 0, neonWin: zone.pal.neon });
          for (let k = 0; k < 4; k++) {
            const a = rng() * 6.28;
            put({ pkind: rng() < 0.55 ? 'car' : (rng() < 0.5 ? 'tree' : 'kiosk'), x: (x0 + x1) / 2 + Math.cos(a) * (w / 2 + 6), y: (y0 + y1) / 2 + Math.sin(a) * (d / 2 + 6), rot: a, c1: pickCar(rng) });
          }
          continue;
        }
        // 2x2 subcells
        const subW = (x1 - x0) / 2, subH = (y1 - y0) / 2;
        for (let a = 0; a < 2; a++) {
          for (let b = 0; b < 2; b++) {
            if (rng() < 0.14) continue;
            const kind = pickKind(zone, rng);
            const kd = K.KINDS[kind];
            const maxW = subW - 3.5, maxD = subH - 3.5;
            const w = clamp(kd.w[0] + (kd.w[1] - kd.w[0]) * rng(), 6, maxW);
            const d = clamp(kd.d[0] + (kd.d[1] - kd.d[0]) * rng(), 6, maxD);
            const cx = x0 + subW * (a + 0.5) + (rng() - 0.5) * 6;
            const cy = y0 + subH * (b + 0.5) + (rng() - 0.5) * 6;
            const h = kd.h[0] + (kd.h[1] - kd.h[0]) * rng();
            put({ kind, x: cx, y: cy, w, d, h, face: zone.pal.fac[Math.floor(rng() * zone.pal.fac.length)], rot: 0, lit: zone.pal.neon ? 1 : (rng() < 0.35 ? 1 : 0), neonWin: zone.pal.neon });
          }
        }
        // street props
        const np = 2 + Math.floor(rng() * 4);
        for (let k = 0; k < np; k++) {
          const side = Math.floor(rng() * 4);
          const t = rng();
          let px, py;
          if (side === 0) { px = lerp(x0, x1, t); py = y0 - 4; }
          else if (side === 1) { px = lerp(x0, x1, t); py = y1 + 4; }
          else if (side === 2) { px = x0 - 4; py = lerp(y0, y1, t); }
          else { px = x1 + 4; py = lerp(y0, y1, t); }
          const rr2 = rng();
          if (rr2 < 0.42) put({ pkind: 'tree', x: px, y: py, c2: rng() < 0.5 ? '#3f7a3a' : '#4f8a46' });
          else if (rr2 < 0.62) put({ pkind: 'lamp', x: px, y: py });
          else if (rr2 < 0.72) put({ pkind: 'kiosk', x: px, y: py, c1: ['#d86a3a', '#3a8ad8', '#d8b23a'][Math.floor(rng() * 3)] });
          else {
            const road2 = rng() < 0.5;
            put({ pkind: road2 && rng() < 0.18 ? 'bus' : 'car', x: px + (rng() - 0.5) * 4, y: py + (rng() - 0.5) * 4, rot: side < 2 ? 0 : Math.PI / 2, c1: pickCar(rng) });
          }
        }
        if (rng() < 0.55) put({ pkind: rng() < 0.4 ? 'tanker' : 'car', x: lerp(x0, x1, rng()), y: lerp(y0, y1, rng()), rot: rng() < 0.5 ? 0 : Math.PI / 2, c1: pickCar(rng) });
        if (rng() < 0.5) {
          const py2 = rng() < 0.5 ? y0 + 7 : y1 - 7;
          for (let k2 = 0; k2 < 3; k2++) put({ pkind: 'car', x: x0 + 8 + k2 * 5, y: py2, rot: Math.PI / 2, c1: pickCar(rng) });
        }
      }
    }
    // center spawn plaza cleanup
    const cxw = size / 2;
    for (const b of world.buildings) {
      if (Math.hypot(b.x - cxw, b.y - cxw) < 20) { b.remove = true; }
    }
    if (world.buildings.some((b) => b.remove)) {
      world.buildings = world.buildings.filter((b) => !b.remove);
      world.propList = world.props;
    }
    world.spawn = { x: cxw, y: cxw };
    world.buildings.forEach((b, i) => { b.i = i; });
    world.props.forEach((p, i) => { p.i = i; });
    return world;
  };

  function pickKind(z, rng) {
    const r = rng();
    if (r < z.towers) {
      const v = rng();
      return v < 0.66 ? 'tower' : v < 0.84 ? 'towerRound' : 'towerOct';
    }
    if (r < z.towers + z.shops) return rng() < 0.16 ? 'complexL' : 'shop';
    if (r < z.towers + z.shops + z.houseMix) return 'house';
    return 'apartment';
  }

  /* one big lot per block: ㄱ/ㄷ/쇼핑몰/경기장/타워 실루엣을 섞는다 */
  function pickBig(z, rng) {
    const r = rng();
    const tw = z.towers || 0;
    if (tw > 0.15 && r < 0.10) return 'stadium';
    if (r < 0.28) return 'mall';
    if (r < 0.46) return 'complexU';
    if (r < 0.62) return 'complexL';
    if (r < 0.74) return 'tower';
    if (r < 0.88) return 'towerRound';
    return 'towerOct';
  }
  const CARS = ['#e6e9ee', '#cf3b32', '#2f6bb8', '#e0b93a', '#4a4f58', '#3a9a6c', '#d8d2c4'];
  function pickCar(rng) { return CARS[Math.floor(rng() * CARS.length)]; }

  /* query objects near a point */
  G.query = function (x, y, r) {
    const w = K.G.world;
    if (!w) return [];
    const out = [], seen = new Set();
    const gx0 = Math.floor((x - r) / w.gcell), gx1 = Math.floor((x + r) / w.gcell);
    const gy0 = Math.floor((y - r) / w.gcell), gy1 = Math.floor((y + r) / w.gcell);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gy = gy0; gy <= gy1; gy++) {
        const arr = w.grid.get(gx + ':' + gy);
        if (!arr) continue;
        for (const o of arr) {
          if (seen.has(o) || o.dead) continue;
          seen.add(o);
          out.push(o);
        }
      }
    }
    return out;
  };

  /* ── start run ───────────────────────────────────────── */
  K.startRun = function (opts) {
    const mode = opts.mode || 'campaign';
    const zoneIdx = clamp(opts.zone || 0, 0, K.ZONES.length - 1);
    const zone = K.ZONES[zoneIdx];
    const kaiju = K.KAIJU.find((k) => k.id === opts.kaiju) || K.KAIJU[0];
    const mods = opts.mods || {};
    const seed = opts.seed || (zone.seed + zoneIdx * 17);
    const world = K.genCity(zone, seed, mods);
    world.zoneIdx = zoneIdx;
    const pl = {
      x: world.spawn.x, y: world.spawn.y, vx: 0, vy: 0, r: K.TIERS[0].radius,
      dir: 1, faceX: 1, faceY: 0, walk: 0, moving: false, tilt: 0,
      kaijuId: kaiju.id, tier: zone.startTier || 1, dna: 0, hp: 0, maxHp: 0, atk: 0, speed: 0,
      breath: 0, stompT: 0, invT: 0, hurtT: 0, stompR: 0, stompCd: 0,
      stepT: 0, stepSide: 1, roarT: 0, stompAnim: 0, atkAnim: 0,
    };
    const g = (K.G = {
      mode, zone, zoneIdx, world, seed, kaijuId: kaiju.id, mods,
      pl, t: 0, real: 0, paused: false, over: false, started: false,
      enemies: [], orbs: [], parts: [], tele: [], beams: [], projectiles: [],
      boss: null, bossDead: false, bossKilledCount: 0, targetPct: zone.target,
      spawnT: 9.0, escT: 0, flash: 0, hurtFx: 0, banner: null, time: 0,
      counters: { b: 0, cars: 0, breath: 0, stomp: 0, gas: 0, kills: 0, dmgTaken: 0 },
      result: null, lastSave: 0, messageT: 0, message: '', combo: 0, comboT: 0, bossWarned: false,
    });
    g.pl.hp = g.pl.maxHp = Math.round(kaiju.hp * (mods.weak ? 0.75 : 1));
    G.recalc(pl);
    pl.hp = pl.maxHp;
    Art.reset(pl.x, pl.y);
    Art.cam.ppm = Art.cam.tppm = tierPpm();
    if (mode === 'daily') { /* mods already set */ }
    G.see('kaiju', kaiju.id);
    G.see('zone', zone.id);
    G.saveRun();
    return g;
  };

  function tierPpm() {
    const t = K.TIERS[K.G.pl.tier - 1];
    const W = Art.cam.W, H = Art.cam.H;
    const s = clamp(H / 844, 0.62, 1.3);
    return t.ppm * s;
  }

  G.recalc = function (pl) {
    if (!pl) pl = K.G.pl;
    const def = K.KAIJU.find((k) => k.id === pl.kaijuId) || K.KAIJU[0];
    const tier = K.TIERS[pl.tier - 1];
    const m = K.META.muts;
    const scaleLv = pl.tier === 1 ? 0 : 0;
    pl.maxHp = Math.round(def.hp * tier.hpMul * (1 + (m.scale || 0) * 0.10) * (K.G.mods && K.G.mods.weak ? 0.75 : 1));
    pl.atk = def.atk * tier.atkMul * (1 + (m.claw || 0) * 0.08);
    pl.speed = def.speed * (1 + (m.tail || 0) * 0.04) * (1 + (pl.tier - 1) * 0.19) * (K.G.mods && K.G.mods.fast ? 1.25 : 1);
    pl.r = tier.radius;
    pl.stompCd = def.stompCd * (1 - (m.jump || 0) * 0.08);
    pl.stompR = tier.radius * 2.1 * (def.stompR / 3.3) * (1 + (m.jump || 0) * 0.06);
  };

  G.dnaStep = function (tier) {
    const base = K.DNA_STEPS[tier] || K.DNA_STEPS[3];
    const gLv = K.mutLv('giant');
    return Math.round(base * Math.pow(0.92, gLv));
  };

  /* ── codex / achievements ───────────────────────────── */
  G.see = function (cat, id) {
    const key = cat + ':' + id;
    if (K.META.codex.includes(key)) return;
    K.META.codex.push(key);
    K.saveMeta();
  };
  G.ach = function (id) {
    if (K.META.ach[id]) return;
    const a = K.ACH.find((x) => x.id === id);
    if (!a) return;
    K.META.ach[id] = Date.now();
    K.saveMeta();
    if (K.UI) K.UI.toast('업적 · ' + a.name);
    if (K.Audio) K.Audio.sfx('coin');
  };

  /* ── fx helpers ─────────────────────────────────────── */
  G.part = function (x, y, z, o) {
    if (K.G.parts.length > 460) return;
    K.G.parts.push(Object.assign({ x, y, z: z || 0, vx: 0, vy: 0, vz: 0, life: 0.6, max: 0.6, kind: 'debris', size: 1.6, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 9, color: null }, o));
  };
  G.burst = function (x, y, n, o) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, sp = 12 + Math.random() * 26;
      G.part(x, y, o.z || 2, {
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 20 + Math.random() * 40,
        life: 0.55 + Math.random() * 0.7, max: 1.2, kind: o.kind || 'debris',
        size: o.size || (1.2 + Math.random() * 2.2), color: o.color,
      });
    }
  };
  G.ring = function (x, y, size, color) {
    G.part(x, y, 0.4, { kind: 'ring', size, life: 0.6, max: 0.6, color: color || 'rgba(255,240,200,0.85)' });
  };
  G.dust = function (x, y, n, size) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, r = Math.random() * size;
      G.part(x + Math.cos(a) * r, y + Math.sin(a) * r, 1, {
        kind: 'dust', vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, vz: 5 + Math.random() * 10,
        life: 0.7 + Math.random() * 0.7, max: 1.4, size: 2 + Math.random() * 4,
        color: 'rgba(206,198,180,0.5)',
      });
    }
  };

  /* ── orbs / dna ─────────────────────────────────────── */
  G.dropDna = function (x, y, amount) {
    if (K.G.orbs.length > 110) { const o = K.G.orbs.shift(); K.G.pl.dna += o ? o.val : 0; }
    const n = clamp(Math.round(amount / 12), 1, 6);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, sp = 4 + Math.random() * 12;
      K.G.orbs.push({ x, y, z: 3 + Math.random() * 4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 12 + Math.random() * 16, r: 1.1, val: amount / n, seed: Math.random() * 6, life: 22 });
    }
  };

  /* ── destroy ────────────────────────────────────────── */
  G.damageBuilding = function (b, dmg, src) {
    if (!b || b.dead || b.dying) return;
    b.hp -= dmg;
    if (Math.random() < 0.16) G.burst(b.x + (Math.random() - 0.5) * b.w * 0.6, b.y + (Math.random() - 0.5) * b.d * 0.4, 2, { z: 2, size: 1.2, color: 'rgba(190,180,165,0.9)' });
    if (b.hp <= 0) G.destroyBuilding(b, src);
  };

  G.destroyBuilding = function (b, src, chain) {
    if (!b || b.dead || b.dying) return;
    b.dying = 1.1; b.hp = 0; b.colT = 0;
    const kd = K.KINDS[b.kind] || K.KINDS.house;
    const comboBoost = 1 + Math.min(0.30, K.G.combo * 0.02);
    const val = b.dna * (1 + K.mutLv('greed') * 0.10) * (K.G.mods && K.G.mods.dna2 ? 2 : 1) * comboBoost;
    K.G.world.destroyedW += kd.weight; K.G.world.destroyedN++;
    K.G.counters.b++;
    if (!chain) { K.G.combo++; K.G.comboT = 1.9; }
    if (src === 'breath') K.G.counters.breath++;
    if (src === 'stomp') K.G.counters.stomp++;
    G.dropDna(b.x, b.y, val);
    G.dust(b.x, b.y, 10, Math.max(4, b.w * 0.4));
    G.burst(b.x, b.y, 8, { z: Math.floor(b.h * 0.4), size: 2 });
    K.Audio.sfx('collapse');
    if (!chain) Art.addShake(clamp(b.h * 0.03, 0.4, 2.4));
    G.see('building', b.kind);
    if (!chain) K.META.cars = K.META.cars || 0;
    if (b.kind === 'gas' || b.kind === 'chem') {
      b.boomT = 0.12;
      K.G.counters.gas++;
    }
    if (b.kind === 'power') {
      K.G.blackoutT = 7; K.G.pl.breath = Math.min(100, K.G.pl.breath + 55);
      if (K.UI) K.UI.toast('발전소 붕괴 · 도시 정전');
      K.Audio.sfx('alarm');
    }
    if (b.kind === 'food') {
      const heal = 0.22 * K.G.pl.maxHp * (1 + K.mutLv('gut') * 0.14);
      K.G.pl.hp = Math.min(K.G.pl.maxHp, K.G.pl.hp + heal);
      if (K.UI) K.UI.toast('고기 트럭 · 체력 회복');
      G.ring(b.x, b.y, 8, 'rgba(255,220,120,0.8)');
    }
    if (K.G.counters.b === 1) G.ach('first');
    if (K.G.counters.b >= 50) G.ach('b50');
    if (K.G.counters.b >= 200) G.ach('b200');
    if (K.G.counters.gas >= 10) G.ach('gas10');
    if (K.G.counters.breath >= 50) G.ach('breath50');
    if (K.G.counters.stomp >= 50) G.ach('stomp50');
    G.checkBoss();
  };

  G.damageProp = function (p, src) {
    if (!p || p.dead) return;
    p.dead = true;
    const pd = K.PROPS[p.pkind];
    const val = pd.dna * (1 + K.mutLv('greed') * 0.10) * (K.G.mods && K.G.mods.dna2 ? 2 : 1);
    G.dropDna(p.x, p.y, val);
    K.G.world.destroyedW += 0.35; K.G.world.destroyedN++;
    if (p.pkind === 'car' || p.pkind === 'bus' || p.pkind === 'tanker') { K.G.counters.cars++; K.META.cars = (K.META.cars || 0) + 1; }
    G.burst(p.x, p.y, 4, { z: 2, size: 1.4, color: 'rgba(200,195,185,0.9)' });
    G.part(p.x, p.y, 1, { kind: 'dust', size: 3, life: 0.5, max: 0.5, color: 'rgba(210,200,190,0.45)' });
    K.Audio.sfx('smash');
    if (K.G.counters.cars >= 100) G.ach('cars100');
    G.checkBoss();
  };

  /* gas explosion */
  G.boom = function (x, y, radius, dmg) {
    K.Audio.sfx('boom');
    Art.addShake(3.2);
    G.flash = Math.max(G.flash, 0.32);
    G.ring(x, y, radius * 0.5, 'rgba(255,190,90,0.9)');
    G.ring(x, y, radius * 0.85, 'rgba(255,120,50,0.6)');
    G.burst(x, y, 22, { z: 4, size: 3, color: 'rgba(255,170,70,0.95)' });
    G.dust(x, y, 18, radius * 0.6);
    for (const b of K.G.world.buildings) {
      if (b.dead || b.dying) continue;
      const dd = Math.hypot(b.x - x, b.y - y);
      if (dd < radius && (b.tier <= 3 || dd < radius * 0.6) && b.kind !== 'power') G.destroyBuilding(b, 'chain', true);
    }
    for (const p of K.G.world.props) {
      if (p.dead) continue;
      if (Math.hypot(p.x - x, p.y - y) < radius) G.damageProp(p, 'chain');
    }
    for (const e of K.G.enemies) {
      if (Math.hypot(e.x - x, e.y - y) < radius * 1.2) G.damageEnemy(e, dmg, 'chain');
    }
    if (K.G.boss && Math.hypot(K.G.boss.x - x, K.G.boss.y - y) < radius + K.G.boss.r) G.hitBoss(dmg * 0.6);
  };

  /* ── player ─────────────────────────────────────────── */
  G.takeDamage = function (dmg) {
    const pl = K.G.pl;
    if (pl.invT > 0 || K.G.over) return;
    const def = K.KAIJU.find((k) => k.id === pl.kaijuId);
    const armor = def.armor * (1 - K.mutLv('scale') * 0.03);
    const real = dmg * armor;
    pl.hp -= real;
    pl.hurtT = 0.5; pl.invT = 0.42;
    K.G.hurtFx = 0.7; K.G.counters.dmgTaken += real;
    K.Audio.sfx('hurt');
    if (pl.hp <= 0) { pl.hp = 0; G.gameOver(false); }
  };

  G.tierUp = function () {
    const pl = K.G.pl;
    if (pl.tier >= 4) return;
    pl.tier++;
    G.recalc(pl);
    pl.hp = pl.maxHp;
    G.flash = 0.4;
    Art.addShake(4.6);
    K.Audio.sfx('roar'); K.Audio.sfx('tier');
    G.ring(pl.x, pl.y, 30 + pl.tier * 10, 'rgba(255,230,140,0.9)');
    G.dust(pl.x, pl.y, 26, 26);
    const radius = [0, 60, 110, 160][pl.tier - 1];
    for (const b of K.G.world.buildings) {
      if (b.dead || b.dying) continue;
      if (b.tier < pl.tier && Math.hypot(b.x - pl.x, b.y - pl.y) < radius) G.destroyBuilding(b, 'tier');
    }
    for (const p of K.G.world.props) if (!p.dead && Math.hypot(p.x - pl.x, p.y - pl.y) < radius) G.damageProp(p, 'tier');
    if (K.UI) K.UI.banner('TIER ' + pl.tier + ' · ' + K.TIERS[pl.tier - 1].name, '몸집이 커졌다 — 더 큰 것이 부서진다');
    G.see('kaiju', pl.kaijuId);
    if (pl.tier === 2) G.ach('t2');
    if (pl.tier === 3) G.ach('t3');
    if (pl.tier === 4) G.ach('t4');
    if (K.G.mode === 'daily') K.G.dailyTier = pl.tier;
  };

  G.useBreath = function () {
    const pl = K.G.pl;
    if (pl.breath < 100 || K.G.over || K.G.paused) return false;
    pl.breath = 0;
    pl.roarT = 0.62;
    pl.atkAnim = 0.3;
    const def = K.KAIJU.find((k) => k.id === pl.kaijuId);
    const br = def.breath;
    const tier = K.TIERS[pl.tier - 1];
    const lenMul = 1 + (pl.tier - 1) * 0.35;
    const len = br.len * lenMul;
    const ang = Math.atan2(pl.faceY, pl.faceX);
    pl.dir = Math.cos(ang) >= 0 ? 1 : -1;
    pl.tilt = Math.sin(ang) * 0.24 * pl.dir;
    pl.aimT = 0.7;
    const bx0 = pl.x + Math.cos(ang) * pl.r * 1.15, by0 = pl.y + Math.sin(ang) * pl.r * 1.15;
    K.G.beams.push({
      x: bx0, y: by0, x2: bx0 + Math.cos(ang) * len, y2: by0 + Math.sin(ang) * len,
      w: br.width * (1 + (pl.tier - 1) * 0.55), t: 1.0, max: 1.0, hpx: tier.m * Art.cam.ppm * 0.82,
      color: { atomic: 'rgba(90,210,255,0.55)', chain: 'rgba(255,225,80,0.55)', fire: 'rgba(255,130,40,0.55)', laser: 'rgba(255,70,120,0.55)' }[br.type],
    });
    K.Audio.sfx('breath');
    Art.addShake(1.6);
    const dmg = br.dmg * tier.atkMul * (1 + K.mutLv('reactor') * 0.08);
    // buildings in lane
    const hits = [];
    for (const b of K.G.world.buildings) {
      if (b.dead || b.dying) continue;
      const dx = b.x - pl.x, dy = b.y - pl.y;
      const proj = dx * Math.cos(ang) + dy * Math.sin(ang);
      if (proj < 0 || proj > len + b.w * 0.5) continue;
      const perp = Math.abs(-dx * Math.sin(ang) + dy * Math.cos(ang));
      if (perp > br.width * (1 + (pl.tier - 1) * 0.55) * 0.5 + Math.max(b.w, b.d) * 0.5) continue;
      if (b.tier <= pl.tier) { G.destroyBuilding(b, 'breath'); }
      else G.damageBuilding(b, dmg * 0.35, 'breath');
      hits.push(b);
    }
    for (const p of K.G.world.props) {
      if (p.dead) continue;
      const dx = p.x - pl.x, dy = p.y - pl.y;
      const proj = dx * Math.cos(ang) + dy * Math.sin(ang);
      const perp = Math.abs(-dx * Math.sin(ang) + dy * Math.cos(ang));
      if (proj > 0 && proj < len && perp < br.width * 0.5 + 2) G.damageProp(p, 'breath');
    }
    for (const e of K.G.enemies) G.hitInLane(e, ang, len, br.width, dmg * 0.9);
    if (K.G.boss) G.hitInLane(K.G.boss, ang, len, br.width, dmg * 0.35, true);
    if (br.type === 'chain') {
      // chain to nearest 4 buildings beyond the lane
      const near = K.G.world.buildings.filter((b) => !b.dead && !b.dying && b.tier <= pl.tier && Math.hypot(b.x - pl.x, b.y - pl.y) < len * 0.75);
      near.slice(0, 4).forEach((b) => { G.destroyBuilding(b, 'breath'); G.ring(b.x, b.y, b.w * 0.4, 'rgba(255,235,120,0.8)'); });
    }
    if (K.UI) K.UI.hud();
    return true;
  };

  G.hitInLane = function (e, ang, len, width, dmg, isBoss) {
    const pl = K.G.pl;
    const dx = e.x - pl.x, dy = e.y - pl.y;
    const proj = dx * Math.cos(ang) + dy * Math.sin(ang);
    const perp = Math.abs(-dx * Math.sin(ang) + dy * Math.cos(ang));
    if (proj > 0 && proj < len && perp < width * 0.6 + e.r) {
      if (isBoss) G.hitBoss(dmg); else G.damageEnemy(e, dmg, 'breath');
    }
  };

  G.useStomp = function () {
    const pl = K.G.pl;
    if (pl.stompT > 0 || K.G.over || K.G.paused) return false;
    pl.stompT = pl.stompCd;
    pl.stompAnim = 0.5;
    pl.invT = Math.max(pl.invT, 0.55);
    K.Audio.sfx('stomp');
    Art.addShake(2.6);
    G.ring(pl.x, pl.y, pl.stompR, 'rgba(255,240,200,0.9)');
    G.ring(pl.x, pl.y, pl.stompR * 0.6, 'rgba(255,255,255,0.7)');
    G.dust(pl.x, pl.y, 16, pl.stompR * 0.6);
    const R = pl.stompR;
    for (const b of K.G.world.buildings) {
      if (b.dead || b.dying) continue;
      if (Math.hypot(b.x - pl.x, b.y - pl.y) > R + Math.max(b.w, b.d) * 0.5) continue;
      if (b.tier <= pl.tier) G.destroyBuilding(b, 'stomp');
      else G.damageBuilding(b, pl.atk * 3, 'stomp');
    }
    for (const p of K.G.world.props) if (!p.dead && Math.hypot(p.x - pl.x, p.y - pl.y) < R + 3) G.damageProp(p, 'stomp');
    for (const e of K.G.enemies) if (Math.hypot(e.x - pl.x, e.y - pl.y) < R + e.r) G.damageEnemy(e, pl.atk * 6, 'stomp');
    if (K.G.boss && Math.hypot(K.G.boss.x - pl.x, K.G.boss.y - pl.y) < R + K.G.boss.r) G.hitBoss(pl.atk * 2.0);
        // shake off nearby shells
    for (const t of K.G.tele) if (t.kind === 'circle' && Math.hypot(t.x - pl.x, t.y - pl.y) < R) t.t = Math.max(t.t, 0.02);
    return true;
  };

  /* ── enemies ────────────────────────────────────────── */
  G.spawnEnemy = function (type, opts) {
    const pl = K.G.pl, w = K.G.world;
    const def = K.ENEMIES[type];
    let x, y, tries = 0;
    do {
      const a = Math.random() * 6.28;
      const dist = (opts && opts.dist) || (180 + Math.random() * 220);
      x = clamp(pl.x + Math.cos(a) * dist, 20, w.size - 20);
      y = clamp(pl.y + Math.sin(a) * dist, 20, w.size - 20);
      tries++;
    } while (tries < 12 && G.query(x, y, 6).some((o) => K.KINDS[o.kind]));
    const e = {
      type, x, y, r: def.r, hp: def.hp * (1 + (K.G.zoneIdx || 0) * 0.14) * (K.G.mode === 'endless' ? 1 + K.G.bossKilledCount * 0.3 : 1),
      maxHp: 0, cd: 0.8 + Math.random(), angle: 0, hitT: 0, spawnT: 0.35,
      hpMul: 1 + (K.G.zoneIdx || 0) * 0.14,
    };
    e.maxHp = e.hp;
    K.G.enemies.push(e);
    G.see('enemy', type);
    return e;
  };

  G.damageEnemy = function (e, dmg, src) {
    if (e.hp <= 0) return;
    e.hp -= dmg; e.hitT = 0.25;
    if (e.hp <= 0) {
      e.hp = 0; e.deadT = 0.35;
      K.G.counters.kills++;
      G.burst(e.x, e.y, 8, { z: 3, size: 2.2, color: 'rgba(255,180,80,0.9)' });
      G.ring(e.x, e.y, e.r * 1.4, 'rgba(255,210,120,0.8)');
      G.dropDna(e.x, e.y, 18);
      K.Audio.sfx('boom');
      Art.addShake(1.2);
      if (src === 'breath') K.G.counters.breath++;
      const idx = K.G.enemies.indexOf(e);
      if (idx >= 0) K.G.enemies.splice(idx, 1);
    }
  };

  /* ── boss ───────────────────────────────────────────── */
  G.checkBoss = function () {
    const g = K.G;
    if (g.boss || g.bossDead) return;
    const pct = G.pct();
    if (!g.bossWarned && pct >= g.targetPct - 6 && pct < g.targetPct) {
      g.bossWarned = true;
      K.Audio.sfx('alarm');
      if (K.UI) K.UI.banner('방위군 경보', '대응 부대가 접근하고 있다 — 파괴율 ' + Math.round(g.targetPct) + '%에서 보스 출격');
    }
    if (pct >= g.targetPct) G.spawnBoss();
  };

  G.pct = function () {
    const w = K.G.world;
    return w.totalW > 0 ? (w.destroyedW / w.totalW) * 100 : 0;
  };

  /* 진행 점수 — 무한 메가시티 기록용 */
  G.score = function () {
    const g = K.G;
    if (!g) return 0;
    const c = g.counters;
    return Math.round(
      g.world.destroyedW * 30 + c.b * 24 + c.kills * 18 + c.gas * 45 +
      g.bossKilledCount * 2200 + Math.max(0, g.pl.tier - 1) * 300
    );
  };

  G.spawnBoss = function () {
    const g = K.G;
    if (g.boss) return;
    const def = K.BOSSES[g.zone.boss];
    const pl = g.pl;
    let bx = pl.x, by = pl.y - 90;
    // find open road spot
    for (let i = 0; i < 20; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const d = 92 + Math.random() * 46;
      const cx = clamp(pl.x + Math.cos(a) * d, 40, g.world.size - 40);
      const cy = clamp(pl.y + Math.sin(a) * d, 40, g.world.size - 40);
      if (!G.query(cx, cy, 14).some((o) => K.KINDS[o.kind])) { bx = cx; by = cy; break; }
    }
    const hpMul = (1 + g.zoneIdx * 0.045) * (g.mode === 'endless' ? 1 + g.bossKilledCount * 0.55 : 1);
    g.boss = {
      boss: true, type: g.zone.boss, def, x: bx, y: by, r: K.TIERS[g.pl.tier - 1].radius * (1.45 + g.zoneIdx * 0.05),
      hp: def ? def.hp * hpMul : 900, maxHp: 0, state: 'intro', t: 2.2, cd: 3.0, phase: 1,
      angle: 0, hitT: 0, speed: def.speed * (1 + g.zoneIdx * 0.03), deadT: 0, telegraphT: 0,
    };
    g.boss.maxHp = g.boss.hp;
    g.boss.r = Math.max(6, g.boss.r);
    K.Audio.sfx('alarm');
    K.Audio.setMood('boss');
    if (K.UI) K.UI.banner(def.name + ' 출격', (def.pattern ? def.pattern + ' — ' : def.en + ' — ') + def.desc);
    G.see('boss', g.zone.boss);
    Art.addShake(3);
  };

  G.hitBoss = function (dmg) {
    const b = K.G.boss;
    if (!b || b.state === 'dead') return;
    let mul = 1;
    const pl = K.G.pl;
    if (b.type === 'aegis' && b.shield) {
      // shield faces player: half damage
      mul = b.shieldAng !== null && Math.abs(((Math.atan2(pl.y - b.y, pl.x - b.x) - b.shieldAng + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 1.1 ? 0.5 : 1;
    }
    if (b.type === 'omega' && b.coreOpen) mul = 1.6;
    b.hp -= dmg * mul;
    b.hitT = 0.2;
    if (b.hp <= b.maxHp * 0.5 && b.phase === 1) {
      b.phase = 2; b.cd = Math.min(b.cd, 1.0);
      if (K.UI) K.UI.banner('격노', b.def.name + ' 이(가) 미쳐 날뛴다');
      K.Audio.sfx('roar');
      Art.addShake(3.4);
    }
    if (b.hp <= 0) {
      b.hp = 0; b.state = 'dead'; b.deadT = 2.4;
      G.bossKilled = true;
      K.Audio.sfx('boom'); K.Audio.sfx('win');
      Art.addShake(5);
      G.flash = 0.5;
      G.ring(b.x, b.y, 60, 'rgba(255,240,180,0.95)');
      G.burst(b.x, b.y, 30, { z: 8, size: 4, color: 'rgba(255,190,90,0.95)' });
      K.G.bossKilledCount++;
      if (K.G.counters.dmgTaken === 0) G.ach('flawless');
      if (K.G.mode === 'endless') {
        K.G.enemies.length = 0;
        K.G.targetPct = Math.min(98, K.G.targetPct + 12);
        setTimeout(() => { if (K.G && !K.G.over) { K.G.boss = null; G.spawnBoss(); } }, 2600);
        K.META.bestEndless = Math.max(K.META.bestEndless || 0, Math.round(G.pct()));
        K.META.endlessBestPct = Math.max(K.META.endlessBestPct || 0, Math.round(G.pct()));
        K.META.endlessBestScore = Math.max(K.META.endlessBestScore || 0, G.score());
        if (K.G.bossKilledCount >= 3) G.ach('endless10');
        K.saveMeta();
      } else {
        setTimeout(() => { if (K.G && !K.G.over) G.gameOver(true); }, 1800);
      }
    }
  };

  /* ── 보스별 고유 패턴 ──────────────────────────────────
     ship  부채꼴 일제 포격 · 어뢰선
     dozer 직선 돌진 · 지면 충격파
     flame 전방 부채꼴 화염 · 소이탄
     jet   직선 폭격 대열 · 미사일 세례
     aegis 십자 레이저 · 회전 빔
     omega 십자 레이저 · 용암 유성 · 미사일 세례            */
  G.bossAttack = function () {
    const g = K.G, b = g.boss, pl = g.pl;
    if (!b || b.state === 'dead') return;
    const dist = Math.hypot(pl.x - b.x, pl.y - b.y);
    const ang = Math.atan2(pl.y - b.y, pl.x - b.x);
    const perp = ang + Math.PI / 2;
    const rage = b.phase === 2 ? 0.66 : 1;
    const phase2 = b.phase === 2;
    const kinds = b.def.atk;
    let kind = kinds[Math.floor(Math.random() * kinds.length)];
    if (kind === b.lastAtk && kinds.length > 1) kind = kinds[(kinds.indexOf(kind) + 1) % kinds.length];
    b.lastAtk = kind;
    b.pattern = kind;
    const add = (o) => g.tele.push(Object.assign({ max: o.t }, o));

    if (kind === 'fan') {
      // 보스 앞 넓은 부채꼴에 포탄이 순차로 떨어진다 — 부채꼴 밖이 안전
      const rad = clamp(dist + 70, 160, 330);
      add({ kind: 'arc', x: b.x, y: b.y, ang, r: rad, spread: phase2 ? 0.74 : 0.56, t: 1.5 * rage, end: 'shell', dmg: 22, n: phase2 ? 9 : 6 });
      b.cd = 3.7 * rage;
    } else if (kind === 'volley') {
      for (let i = 0; i < (phase2 ? 5 : 3); i++) {
        const a = Math.random() * 6.28, d = 10 + Math.random() * 40;
        add({ kind: 'circle', x: pl.x + Math.cos(a) * d, y: pl.y + Math.sin(a) * d, r: 13, t: 1.35 * rage, end: 'shell', dmg: 20, from: b });
      }
      b.cd = 3.4 * rage;
    } else if (kind === 'torpedo') {
      for (let i = -1; i <= 1; i += 2) {
        const ox = Math.cos(perp) * 13 * i, oy = Math.sin(perp) * 13 * i;
        add({ kind: 'line', x: b.x + ox, y: b.y + oy, x2: b.x + ox + Math.cos(ang) * (dist + 70), y2: b.y + oy + Math.sin(ang) * (dist + 70), w: 7, t: 1.25 * rage, end: 'beam', dmg: 24, chev: 1 });
      }
      b.cd = 3.1 * rage;
    } else if (kind === 'charge') {
      const len = dist + 120;
      add({ kind: 'line', x: b.x, y: b.y, x2: b.x + Math.cos(ang) * len, y2: b.y + Math.sin(ang) * len, w: 12, t: 1.15 * rage, end: 'charge', dmg: 30, ang, chev: 1 });
      b.cd = 3.3 * rage;
    } else if (kind === 'shock') {
      add({ kind: 'circle', x: b.x, y: b.y, r: b.r * 3.6, t: 1.05 * rage, end: 'burst', dmg: 24 });
      b.cd = 2.6 * rage;
    } else if (kind === 'cone') {
      // 전방 부채꼴 화염 — 좁고 길게, 바닥이 불탄다
      add({ kind: 'arc', x: b.x, y: b.y, ang, r: 178, spread: 0.42, t: 1.1 * rage, end: 'fire', dmg: 17, n: 7 });
      b.cd = 2.5 * rage;
    } else if (kind === 'napalm') {
      for (let i = 0; i < (phase2 ? 5 : 3); i++) {
        const a = ang + (Math.random() - 0.5) * 1.7, d = 34 + Math.random() * 58;
        add({ kind: 'circle', x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d, r: 16, t: 1.45 * rage, end: 'fire', dmg: 14 });
      }
      b.cd = 3.2 * rage;
    } else if (kind === 'strafe') {
      // 화면을 가로지르는 폭격 — 지나간 자리를 피해 다시 파고든다
      const sx = pl.x - Math.cos(perp) * 150, sy = pl.y - Math.sin(perp) * 150;
      add({ kind: 'line', x: sx, y: sy, x2: sx + Math.cos(perp) * 300, y2: sy + Math.sin(perp) * 300, w: 17, t: 1.5 * rage, end: 'strafe', dmg: 24, chev: 1 });
      b.cd = 3.4 * rage;
      b.landT = 2.4;
      b.x = sx - Math.cos(perp) * 60; b.y = sy - Math.sin(perp) * 60;
    } else if (kind === 'bombline') {
      // 세 줄 폭격 대열
      for (let i = -1; i <= 1; i++) {
        const off = i * 23;
        add({ kind: 'line', x: pl.x + Math.cos(perp) * off - Math.cos(ang) * 150, y: pl.y + Math.sin(perp) * off - Math.sin(ang) * 150,
          x2: pl.x + Math.cos(perp) * off + Math.cos(ang) * 150, y2: pl.y + Math.sin(perp) * off + Math.sin(ang) * 150,
          w: 11, t: (1.35 + Math.abs(i) * 0.12) * rage, end: 'strafe', dmg: 17, chev: 1 });
      }
      b.cd = 3.6 * rage;
    } else if (kind === 'missiles') {
      for (let i = 0; i < (phase2 ? 7 : 5); i++) {
        add({ kind: 'circle', x: pl.x + (Math.random() - 0.5) * 70, y: pl.y + (Math.random() - 0.5) * 70, r: 10, t: 1.15 * rage + i * 0.12, end: 'shell', dmg: 13 });
      }
      b.cd = 3.0 * rage;
    } else if (kind === 'sweep') {
      add({ kind: 'line', x: b.x, y: b.y, x2: b.x + Math.cos(b.angle) * 250, y2: b.y + Math.sin(b.angle) * 250, w: 9, t: 1.3 * rage, end: 'beam', dmg: 24, sweep: true });
      b.sweeping = 1.3 * rage;
      b.cd = 3.0 * rage;
      if (b.type === 'omega') b.coreOpen = true;
      setTimeout(() => { if (K.G && K.G.boss) K.G.boss.coreOpen = false; }, 1600);
    } else if (kind === 'cross') {
      // 보스를 중심으로 네 갈래 — 대각으로 비켜야 한다
      const len = 330;
      for (let i = 0; i < 4; i++) {
        const a = ang + i * Math.PI / 2;
        add({ kind: 'line', x: b.x, y: b.y, x2: b.x + Math.cos(a) * len, y2: b.y + Math.sin(a) * len, w: 9, t: 1.35 * rage, end: 'beam', dmg: 26, chev: 1 });
      }
      b.cd = 3.6 * rage;
      if (b.type === 'aegis') { b.coreOpen = true; setTimeout(() => { if (K.G && K.G.boss) K.G.boss.coreOpen = false; }, 1500); }
    } else if (kind === 'barrage') {
      for (let i = 0; i < (phase2 ? 6 : 4); i++) {
        const a = ang + (Math.random() - 0.5) * 1.2, d = 20 + Math.random() * 40;
        add({ kind: 'circle', x: pl.x + Math.cos(a) * d, y: pl.y + Math.sin(a) * d, r: 11, t: 1.3 * rage + i * 0.05, end: 'shell', dmg: 12 });
      }
      b.cd = 3.2 * rage;
    } else if (kind === 'meteor') {
      for (let i = 0; i < 6; i++) {
        add({ kind: 'circle', x: pl.x + (Math.random() - 0.5) * 130, y: pl.y + (Math.random() - 0.5) * 130, r: 14, t: 1.6 * rage + i * 0.14, end: 'shell', dmg: 22 });
      }
      b.cd = 4.2 * rage;
    }
    if (b.type === 'aegis') b.shieldAng = Math.atan2(pl.y - b.y, pl.x - b.x);
  };

  G.execTele = function (t) {
    const g = K.G, pl = g.pl;
    if (t.kind === 'circle') {
      const inside = Math.hypot(pl.x - t.x, pl.y - t.y) < t.r + pl.r * 0.35;
      G.ring(t.x, t.y, t.r, 'rgba(255,190,120,0.9)');
      G.burst(t.x, t.y, 8, { z: 2, size: 2, color: 'rgba(255,170,70,0.9)' });
      G.dust(t.x, t.y, 5, t.r * 0.6);
      Art.addShake(1.1);
      K.Audio.sfx(t.end === 'fire' ? 'breath' : 'boom');
      if (inside) G.takeDamage(t.dmg);
      if (t.end === 'fire') g.fireZones = (g.fireZones || []).concat([{ x: t.x, y: t.y, r: t.r, t: 3.5 }]);
    } else if (t.kind === 'arc') {
      // 부채꼴 포격·화염: 예고된 부채꼴 안쪽만 맞는다
      const n = t.n || 6;
      const a0 = t.ang - t.spread, a1 = t.ang + t.spread;
      for (let i = 0; i < n; i++) {
        const a = a0 + (a1 - a0) * (i / Math.max(1, n - 1));
        const rr2 = t.r * (0.5 + 0.5 * ((i % 3) / 2));
        const ex = t.x + Math.cos(a) * rr2, ey = t.y + Math.sin(a) * rr2;
        G.ring(ex, ey, 6, 'rgba(255,190,120,0.85)');
        G.burst(ex, ey, 5, { z: 2, size: 2, color: 'rgba(255,170,70,0.9)' });
        G.dust(ex, ey, 3, 8);
        if (t.end === 'fire') g.fireZones = (g.fireZones || []).concat([{ x: ex, y: ey, r: 11, t: 3.2 }]);
      }
      Art.addShake(2.4);
      G.flash = Math.max(G.flash, 0.12);
      K.Audio.sfx(t.end === 'fire' ? 'breath' : 'boom');
      const dx2 = pl.x - t.x, dy2 = pl.y - t.y;
      const d2 = Math.hypot(dx2, dy2);
      let da = Math.atan2(dy2, dx2) - t.ang;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      if (d2 < t.r + pl.r * 0.4 && Math.abs(da) < t.spread + 0.06) G.takeDamage(t.dmg);
    } else if (t.kind === 'line') {
      g.beams.push({ x: t.x, y: t.y, x2: t.x2, y2: t.y2, w: t.w * 0.6, t: 0.35, max: 0.35, hpx: 0, color: 'rgba(255,90,60,0.7)' });
      const ang = Math.atan2(t.y2 - t.y, t.x2 - t.x);
      const dx = pl.x - t.x, dy = pl.y - t.y;
      const proj = dx * Math.cos(ang) + dy * Math.sin(ang);
      const perp = Math.abs(-dx * Math.sin(ang) + dy * Math.cos(ang));
      const L = Math.hypot(t.x2 - t.x, t.y2 - t.y);
      if (proj > 0 && proj < L && perp < t.w * 0.5 + pl.r) G.takeDamage(t.dmg);
      if (t.end === 'charge' && g.boss) {
        const b = g.boss;
        for (let s = 0; s < 3; s++) {
          b.x = clamp(b.x + Math.cos(ang) * 32, 20, g.world.size - 20);
          b.y = clamp(b.y + Math.sin(ang) * 32, 20, g.world.size - 20);
          for (const o of g.world.buildings) {
            if (o.dead || o.dying || o.tier > 3) continue;
            if (Math.hypot(o.x - b.x, o.y - b.y) < b.r * 0.95 + Math.max(o.w, o.d) * 0.4) G.destroyBuilding(o, 'chain', true);
          }
          G.dust(b.x, b.y, 8, b.r);
        }
        Art.addShake(3.4);
        G.ring(b.x, b.y, b.r, 'rgba(255,220,150,0.8)');
        if (Math.hypot(pl.x - b.x, pl.y - b.y) < b.r + pl.r) G.takeDamage(t.dmg);
        b.landT = 1.5;
      }
      K.Audio.sfx('boom'); Art.addShake(1.4);
    }
  };

  /* ── update ─────────────────────────────────────────── */
  /* circle vs (composite) footprint: deepest penetration + normal */
  G.penetrate = function (o, x, y, r) {
    if (o.shape === 'round' || o.shape === 'stadium') {
      const R = o.shape === 'round' ? Math.min(o.w, o.d) / 2 : (o.w + o.d) / 4 * 0.94;
      const d = Math.hypot(x - o.x, y - o.y);
      if (d < R + r) {
        return { pen: R + r - d, nx: d > 0.001 ? (x - o.x) / d : 1, ny: d > 0.001 ? (y - o.y) / d : 0 };
      }
      return null;
    }
    const parts = o.parts || [{ dx: 0, dy: 0, w: o.w, d: o.d }];
    let best = null;
    for (const p of parts) {
      const cx = o.x + p.dx, cy = o.y + p.dy;
      const l = cx - p.w / 2, rr = cx + p.w / 2, tp = cy - p.d / 2, bt = cy + p.d / 2;
      const qx = clamp(x, l, rr), qy = clamp(y, tp, bt);
      let dx = x - qx, dy = y - qy;
      let dist = Math.hypot(dx, dy);
      if (dist >= r) continue;
      let pen;
      if (dist < 0.001) {
        const dl = x - l, dr = rr - x, dtp = y - tp, dbt = bt - y;
        const m = Math.min(dl, dr, dtp, dbt);
        if (m === dl) { dx = -1; dy = 0; } else if (m === dr) { dx = 1; dy = 0; }
        else if (m === dtp) { dx = 0; dy = -1; } else { dx = 0; dy = 1; }
        pen = r + m;
      } else { dx /= dist; dy /= dist; pen = r - dist; }
      if (!best || pen > best.pen) best = { pen, nx: dx, ny: dy };
    }
    return best;
  };

  /* one foot lands: dust, scuff, and at Tier 3+ a lasting print on the ground */
  G.footstep = function (side) {
    const pl = K.G.pl, g = K.G;
    K.Audio.sfx('step');
    const px = -pl.faceY, py = pl.faceX;
    const fx = pl.x + px * side * pl.r * 0.52 + pl.faceX * pl.r * 0.18;
    const fy = pl.y + py * side * pl.r * 0.52 + pl.faceY * pl.r * 0.18;
    if (pl.tier >= 2) {
      G.part(fx, fy, 0.6, {
        kind: 'dust', size: Math.max(1.2, pl.r * 0.22), life: 0.5, max: 0.5,
        vx: -pl.vx * 0.18, vy: -pl.vy * 0.18, color: 'rgba(222,214,198,0.45)',
      });
    }
    if (pl.tier >= 3) {
      const life = pl.tier >= 4 ? 11 : 6;
      g.world.decals.push({ kind: 'foot', x: fx, y: fy, r: pl.r * (pl.tier >= 4 ? 0.62 : 0.5), rot: Math.atan2(pl.faceY, pl.faceX), side, life, max: life });
      if (g.world.decals.length > 300) g.world.decals.splice(0, g.world.decals.length - 300);
    }
    if (pl.tier >= 4) {
      Art.addShake(0.9);
      G.burst(fx, fy, 4, { z: 1, size: 1.8, color: 'rgba(180,172,158,0.9)' });
      G.ring(fx, fy, pl.r * 0.55, 'rgba(255,236,190,0.35)');
      for (const p of g.world.props) {
        if (p.dead) continue;
        if (Math.hypot(p.x - fx, p.y - fy) < pl.r * 0.55) G.damageProp(p, 'ram');
      }
    }
  };

  G.update = function (dt, input) {
    const g = K.G;
    if (!g || g.paused || g.over) return;
    g.real += dt;
    g.t += dt;
    g.time = g.t;
    const pl = g.pl;

    // progress / timers
    pl.invT = Math.max(0, pl.invT - dt);
    if (pl.aimT > 0) pl.aimT = Math.max(0, pl.aimT - dt);
    if (pl.roarT > 0) pl.roarT = Math.max(0, pl.roarT - dt);
    if (pl.stompAnim > 0) pl.stompAnim = Math.max(0, pl.stompAnim - dt);
    if (pl.atkAnim > 0) pl.atkAnim = Math.max(0, pl.atkAnim - dt);
    pl.stompT = Math.max(0, pl.stompT - dt);
    pl.hurtT = Math.max(0, pl.hurtT - dt);
    g.flash = Math.max(0, g.flash - dt * 2.4);
    g.hurtFx = Math.max(0, g.hurtFx - dt * 1.4);
    if (g.blackoutT > 0) g.blackoutT -= dt;

    // movement
    let ix = input ? input.x : 0, iy = input ? input.y : 0;
    const mag = Math.hypot(ix, iy);
    if (mag > 1) { ix /= mag; iy /= mag; }
    const sp = pl.speed;
    const acc = 1 - Math.exp(-dt * 9);
    pl.vx += (ix * sp - pl.vx) * acc;
    pl.vy += (iy * sp - pl.vy) * acc;
    const moving = Math.hypot(pl.vx, pl.vy) > sp * 0.12;
    pl.moving = moving;
    if (moving) {
      pl.walk += dt * (0.6 + Math.hypot(pl.vx, pl.vy) / Math.max(1, sp));
      if (Math.abs(ix) > 0.15) pl.dir = ix > 0 ? 1 : -1;
      if (Math.hypot(ix, iy) > 0.2) {
        const a = Math.atan2(iy, ix);
        pl.faceX = Math.cos(a); pl.faceY = Math.sin(a);
      } else if (Math.abs(pl.vx) > 0.5) {
        pl.faceX = pl.dir; pl.faceY = 0;
      }
      if (!(pl.aimT > 0)) pl.tilt = clamp(pl.vy / sp, -1, 1) * 0.06;
      const spdK = Math.hypot(pl.vx, pl.vy) / Math.max(1, sp);
      pl.stepT = (pl.stepT || 0) + dt * (1.25 + spdK * 1.5) * (pl.tier >= 3 ? 0.86 : 1);
      while (pl.stepT >= 1) {
        pl.stepT -= 1;
        pl.stepSide = -(pl.stepSide || 1);
        G.footstep(pl.stepSide);
      }
    } else pl.tilt *= 0.9;

    pl.x += pl.vx * dt;
    pl.y += pl.vy * dt;

    // world bounds
    pl.x = clamp(pl.x, 6, g.world.size - 6);
    pl.y = clamp(pl.y, 6, g.world.size - 6);

    // collisions & destruction — walls slide, not stop, and get clawed through
    const near = G.query(pl.x, pl.y, pl.r + 46);
    for (const o of near) {
      if (o.dead || o.dying) continue;
      if (K.KINDS[o.kind]) {
        const hit = G.penetrate(o, pl.x, pl.y, pl.r);
        if (!hit) { if (o.chew) o.chew = Math.max(0, o.chew - dt * 2.5); continue; }
        if (o.tier <= pl.tier) {
          o.chew = 0;
          G.damageBuilding(o, pl.atk * dt, 'ram');
          pl.blockedT = 0;
          // barely nudge out, so the body keeps plowing through
          pl.x += hit.nx * hit.pen * 0.3; pl.y += hit.ny * hit.pen * 0.3;
        } else {
          // solid wall: slide along it instead of stopping, and claw through it
          const vn = pl.vx * hit.nx + pl.vy * hit.ny;
          if (vn < 0) { pl.vx -= vn * hit.nx; pl.vy -= vn * hit.ny; }
          pl.x += hit.nx * hit.pen * 0.42; pl.y += hit.ny * hit.pen * 0.42;
          o.chew = (o.chew || 0) + dt;
          const ramp = Math.min(2.6, 0.62 + o.chew * 2.4);
          G.damageBuilding(o, pl.atk * 0.62 * ramp * dt, 'ram');
          if (o.chew > 0.26 && (!G._clawT || G._clawT <= 0)) {
            G._clawT = 0.25;
            pl.atkAnim = Math.max(pl.atkAnim || 0, 0.22);
            const cx = pl.x - hit.nx * pl.r * 0.75, cy = pl.y - hit.ny * pl.r * 0.75;
            for (let i = 0; i < 3; i++) {
              G.part(cx + (Math.random() - 0.5) * pl.r, cy + (Math.random() - 0.5) * pl.r, 2 + Math.random() * 5, {
                kind: 'spark', vx: hit.nx * 6 + (Math.random() - 0.5) * 12, vy: hit.ny * 6 + (Math.random() - 0.5) * 12, vz: 10,
                life: 0.32, max: 0.32, color: 'rgba(255,222,150,0.95)',
              });
            }
            K.Audio.sfx('smash');
            Art.addShake(0.55);
          }
          if (!pl.blockHintT || pl.blockHintT <= 0) {
            pl.blockHintT = 10.0;
            if (K.UI) K.UI.hint('몸집보다 큰 건물 — 밀어붙이면 발톱으로 갉아 부순다');
          }
        }
      } else {
        const dist = Math.hypot(pl.x - o.x, pl.y - o.y);
        if (dist < pl.r + o.r * 0.8) G.damageProp(o, 'ram');
      }
    }
    if (pl.blockHintT > 0) pl.blockHintT -= dt;
    if (G._clawT > 0) G._clawT -= dt;

    // orbs
    for (let i = g.orbs.length - 1; i >= 0; i--) {
      const o = g.orbs[i];
      o.life -= dt;
      const d = Math.hypot(pl.x - o.x, pl.y - o.y);
      if (d < pl.r + 26) {
        const k = 1 - Math.exp(-dt * 8);
        o.x += (pl.x - o.x) * k; o.y += (pl.y - o.y) * k;
      } else {
        o.x += o.vx * dt; o.y += o.vy * dt;
        o.vx *= 0.94; o.vy *= 0.94;
        o.z += o.vz * dt; o.vz -= 90 * dt;
        if (o.z < 0.5) { o.z = 0.5; o.vz *= -0.35; }
      }
      if (d < pl.r + 2.2 || o.life <= 0) {
        if (d < pl.r + 2.2) {
          pl.dna += o.val;
          K.META.totalDna += o.val;
          if (K.META.totalDna >= 5000) G.ach('dna5000');
          K.Audio.sfx('pick');
        }
        g.orbs.splice(i, 1);
      }
    }
    // tier up
    const step = G.dnaStep(pl.tier);
    if (pl.tier < 4 && pl.dna >= step) { pl.dna -= step; G.tierUp(); }
    else if (pl.tier >= 4) pl.dna = Math.min(pl.dna, step);
    // combo decay
    if (g.comboT > 0) { g.comboT -= dt; if (g.comboT <= 0) g.combo = 0; }
    // breath charge
    pl.breath = Math.min(100, pl.breath + dt * (1.7 + K.mutLv('reactor') * 0.25));
    // slow regen out of combat
    if (pl.hurtT <= 0 && pl.hp < pl.maxHp) {
      pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.005 * dt);
    }

    // particles
    for (let i = g.parts.length - 1; i >= 0; i--) {
      const q = g.parts[i];
      q.life -= dt;
      if (q.life <= 0) { g.parts.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt;
      q.vz -= (q.kind === 'dust' ? 12 : 120) * dt;
      q.z = Math.max(0, q.z + q.vz * dt);
      if (q.kind === 'debris' && q.z <= 0) { q.vz *= -0.3; q.vx *= 0.7; q.vy *= 0.7; }
      q.rot += q.spin * dt;
    }
    // beams
    for (let i = g.beams.length - 1; i >= 0; i--) { g.beams[i].t -= dt; if (g.beams[i].t <= 0) g.beams.splice(i, 1); }
    // fire zones
    if (g.fireZones) {
      for (let i = g.fireZones.length - 1; i >= 0; i--) {
        const f = g.fireZones[i];
        f.t -= dt;
        if (Math.hypot(pl.x - f.x, pl.y - f.y) < f.r && Math.random() < dt * 2) G.takeDamage(4);
        if (f.t <= 0) g.fireZones.splice(i, 1);
      }
    }

    // buildings: dying animation + gas timers
    for (const b of g.world.buildings) {
      if (b.dying > 0) {
        b.colT += dt / 1.1;
        b.col = b.colT;
        if (b.dying > 0 && b.colT >= 1) {
          b.dying = 0; b.dead = true;
          g.world.decals.push({ x: b.x, y: b.y, r: Math.max(b.w, b.d) * 0.55, w: b.w, d: b.d, rot: 0, kind: 'rubble' });
          g.world.decals.push({ x: b.x, y: b.y, r: Math.max(b.w, b.d) * 0.72, rot: Math.random() * 3, kind: 'scorch' });
          if (g.world.decals.length > 260) g.world.decals.splice(0, g.world.decals.length - 260);
        }
      }
      if (b.boomT > 0) {
        b.boomT -= dt;
        if (b.boomT <= 0) {
          const R = b.kind === 'chem' ? 96 : 76;
          G.boom(b.x, b.y, R, 240);
          for (const o of g.world.buildings) {
            if (!o.dead && !o.dying && o.kind === 'gas' && Math.hypot(o.x - b.x, o.y - b.y) < R * 1.3) o.boomT = 0.18 + Math.random() * 0.2;
          }
        }
      }
    }
    // transient ground prints fade out
    for (let i = g.world.decals.length - 1; i >= 0; i--) {
      const d = g.world.decals[i];
      if (d.life === undefined) continue;
      d.life -= dt;
      if (d.life <= 0) g.world.decals.splice(i, 1);
    }

    // enemies
    const cam = Art.cam, view = Art.view();
    for (let i = g.enemies.length - 1; i >= 0; i--) {
      const e = g.enemies[i];
      const def = K.ENEMIES[e.type];
      e.hitT = Math.max(0, e.hitT - dt);
      const d = Math.hypot(pl.x - e.x, pl.y - e.y);
      const ang = Math.atan2(pl.y - e.y, pl.x - e.x);
      const onScreen = e.x > view.x0 && e.x < view.x1 && e.y > view.y0 && e.y < view.y1;
      if (def.speed > 0) {
        const stop = def.range * 0.72;
        const spd = def.speed * (onScreen ? 1 : 1.7);
        if (d > stop) { e.x += Math.cos(ang) * spd * dt; e.y += Math.sin(ang) * spd * dt; }
        else if (d < stop * 0.55) { e.x -= Math.cos(ang) * spd * 0.5 * dt; e.y -= Math.sin(ang) * spd * 0.5 * dt; }
      }
      e.angle = e.type === 'heli' ? 0 : ang;
      e.cd -= dt;
      if (e.cd <= 0 && onScreen && d < def.range * 1.35) {
        e.cd = def.cd;
        if (def.at === 'shot') {
          g.tele.push({ kind: 'line', x: e.x, y: e.y, x2: e.x + Math.cos(ang) * def.range, y2: e.y + Math.sin(ang) * def.range, w: 1.2, t: def.tele, max: def.tele, end: 'beam', dmg: def.dmg, small: true });
        } else if (def.at === 'shell' || def.at === 'missile') {
          g.tele.push({ kind: 'circle', x: pl.x, y: pl.y, r: def.at === 'missile' ? 9 : 11, t: def.tele, max: def.tele, end: 'shell', dmg: def.dmg });
        } else if (def.at === 'beam') {
          g.tele.push({ kind: 'line', x: e.x, y: e.y, x2: e.x + Math.cos(ang) * def.range, y2: e.y + Math.sin(ang) * def.range, w: 2.4, t: def.tele, max: def.tele, end: 'beam', dmg: def.dmg });
        }
      }
      // contact damage to enemy
      if (d < pl.r + e.r * 1.1) G.damageEnemy(e, pl.atk * dt * 2.2, 'ram');
      if (e.hp <= 0) continue;
    }

    // telegraphs
    for (let i = g.tele.length - 1; i >= 0; i--) {
      const t = g.tele[i];
      t.t -= dt;
      if (t.kind === 'line' && t.end === 'beam' && t.small) { /* keep */ }
      if (t.t <= 0) { G.execTele(t); g.tele.splice(i, 1); }
    }

    // boss
    if (g.boss) G.updateBoss(dt);

    // escalation
    G.updateEscalation(dt);
    G.botTick();

    // save
    g.lastSave += dt;
    if (g.lastSave > 6) { g.lastSave = 0; G.saveRun(); }

    // camera
    const ppm = tierPpm();
    Art.follow(pl.x, pl.y, ppm, dt);
    if (K.UI) K.UI.hud();
  };

  G.updateEscalation = function (dt) {
    const g = K.G;
    if (g.boss) { g.spawnT = 2.0; return; }
    g.spawnT -= dt * (g.mods.army ? 2 : 1);
    if (g.spawnT > 0) return;
    const pct = G.pct();
    const cap = 4 + g.pl.tier + Math.floor(g.zoneIdx / 2);
    if (g.enemies.length >= cap) { g.spawnT = 1.2; return; }
    let type = 'police';
    const r = Math.random();
    if (pct < 6) type = 'police';
    if (pct > 52 && g.zoneIdx >= 2 && r < 0.22) type = 'turret';
    else if (pct > 30 && r < 0.45) type = 'heli';
    else if (pct > 14 && r < 0.72) type = 'tank';
    G.spawnEnemy(type);
    g.spawnT = Math.max(1.4, 4.2 - pct * 0.03) * (g.mods.army ? 0.6 : 1);
  };

  G.updateBoss = function (dt) {
    const g = K.G, b = g.boss, pl = g.pl;
    b.hitT = Math.max(0, b.hitT - dt);
    if (b.state === 'dead') {
      b.deadT -= dt;
      if (b.deadT <= 0) { g.boss = null; g.bossDead = true; }
      return;
    }
    if (b.state === 'intro') {
      b.t -= dt;
      if (b.t <= 0) { b.state = 'fight'; b.cd = 1.2; }
      return;
    }
    if (b.landT > 0) b.landT -= dt;
    const d = Math.hypot(pl.x - b.x, pl.y - b.y);
    const ang = Math.atan2(pl.y - b.y, pl.x - b.x);
    b.angle = ang;
    if (b.sweeping > 0) {
      b.sweeping -= dt;
      b.angle += dt * 1.1;
      // update beam endpoint
      const t = g.tele.find((t2) => t2.kind === 'line' && t2.end === 'beam' && t2.sweep);
      if (t) { t.x2 = b.x + Math.cos(b.angle) * 240; t.y2 = b.y + Math.sin(b.angle) * 240; }
    } else if (b.type === 'jet') {
      // jet circles
      b.x += Math.cos(ang + 1.2) * b.speed * dt;
      b.y += Math.sin(ang + 1.2) * b.speed * dt;
    } else if (d > b.r + 30) {
      b.x += Math.cos(ang) * b.speed * dt;
      b.y += Math.sin(ang) * b.speed * dt;
    }
    b.x = clamp(b.x, 20, g.world.size - 20);
    b.y = clamp(b.y, 20, g.world.size - 20);
    b.cd -= dt;
    if (b.cd <= 0) {
      G.bossAttack();
      if (b.type === 'aegis') b.shield = true;
    }
    // damage aura (contact)
    if (d < b.r * 1.1 + pl.r) {
      G.hitBoss(pl.atk * dt * 1.2);
      if (Math.random() < dt * 2) G.takeDamage(9);
    }
    // book-keeping beam endpoint for sweep telegraphs
    for (const t of g.tele) {
      if (t.kind === 'line' && t.dmg && b.sweeping > 0 && t.end === 'beam' && !t.small) {
        t.x = b.x; t.y = b.y;
      }
    }
  };

  /* ── autopilot bot (QA/balance) ─────────────────────── */
  K.BOT = { on: false, x: 0, y: 0, mode: 'ram' };
  G.botTick = function () {
    const g = K.G, pl = g.pl;
    if (!K.BOT.on) return;
    if (K.BOT.mode === 'idle') { K.BOT.x = 0; K.BOT.y = 0; return; }
    const B = K.BOT;
    if (B.sideT > 0) B.sideT -= 1 / 60;
    let tx = null, ty = null, goal = null;
    if (g.boss && g.boss.state !== 'dead') { tx = g.boss.x; ty = g.boss.y; }
    else {
      let best = null, bd = 1e9, bestAny = null, bd2 = 1e9;
      for (const b of g.world.buildings) {
        if (b.dead || b.dying) continue;
        const d = Math.hypot(b.x - pl.x, b.y - pl.y);
        if (d < bd2) { bd2 = d; bestAny = b; }
        if (b.tier <= pl.tier && d < bd) { bd = d; best = b; }
      }
      // props are food: prefer them when close
      let bestP = null, bdp = 1e9;
      for (const p of g.world.props) {
        if (p.dead) continue;
        const d = Math.hypot(p.x - pl.x, p.y - pl.y);
        if (d < bdp) { bdp = d; bestP = p; }
      }
      if (bestP && bdp < 26 && (!best || bd > 18)) { goal = bestP; }
      else if (best) goal = best;
      else if (bestP) goal = bestP;
      else goal = bestAny;
      if (goal) { tx = goal.x; ty = goal.y; }
    }
    if (tx === null) { B.x = Math.random() * 2 - 1; B.y = Math.random() * 2 - 1; return; }
    let dx = tx - pl.x, dy = ty - pl.y;
    const d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    // stuck detection
    if (!B.lastX) { B.lastX = pl.x; B.lastY = pl.y; B.stuckT = 0; }
    B.stuckT += 1 / 60;
    if (B.stuckT > 0.6) {
      if (Math.hypot(pl.x - B.lastX, pl.y - B.lastY) < 1.2 && d > pl.r * 1.5) B.sideT = 0.7;
      B.lastX = pl.x; B.lastY = pl.y; B.stuckT = 0;
    }
    if (B.sideT > 0) {
      const sgn = B.sideSign || 1;
      const px = -dy * sgn, py = dx * sgn;
      B.x = px; B.y = py;
      if (B.sideT <= 0.02) B.sideSign = -sgn;
    } else if (d < pl.r * 0.7) { B.x = dx * 0.7; B.y = dy * 0.7; }
    else { B.x = dx; B.y = dy; }
    // actives
    if (pl.breath >= 100) {
      let n = 0;
      for (const b of g.world.buildings) {
        if (b.dead || b.tier > pl.tier) continue;
        const bx = b.x - pl.x, by = b.y - pl.y;
        if (bx * dx + by * dy > 0 && Math.hypot(bx, by) < 90) n++;
      }
      if (n >= 1) K.Game.useBreath();
      else if (pl.breath >= 100 && Math.random() < 0.02) K.Game.useBreath();
    }
    if (pl.stompT <= 0) {
      let n = 0;
      for (const b of g.world.buildings) {
        if (!b.dead && b.tier <= pl.tier && Math.hypot(b.x - pl.x, b.y - pl.y) < pl.stompR) n++;
      }
      for (const p of g.world.props) if (!p.dead && Math.hypot(p.x - pl.x, p.y - pl.y) < pl.stompR) n++;
      if (n >= 1) K.Game.useStomp();
    }
  };

  /* ── end / save ─────────────────────────────────────── */
  G.gameOver = function (win) {
    const g = K.G;
    if (g.over) return;
    g.over = true;
    const zone = g.zone;
    const clear = win;
    const bank = Math.round(g.pl.dna + g.world.destroyedW * 0.9 + (clear ? 120 + g.zoneIdx * 60 : 0));
    K.META.dna += bank;
    K.META.totalDna += bank;
    K.META.runs = (K.META.runs || 0) + 1;
    const prev = K.META.zones[zone.id] || { cleared: false, best: 0 };
    K.META.zones[zone.id] = { cleared: prev.cleared || clear, best: Math.max(prev.best || 0, Math.round(G.pct())) };
    if (clear && g.zoneIdx + 1 < K.ZONES.length) {
      K.META.zones[K.ZONES[g.zoneIdx + 1].id] = K.META.zones[K.ZONES[g.zoneIdx + 1].id] || { cleared: false, best: 0, unlocked: true };
    }
    if (clear) {
      if (g.zoneIdx === 0) G.ach('clear1');
      if (g.zoneIdx === 2) G.ach('clear3');
      if (g.zoneIdx === 5) { G.ach('clear6'); K.META.zones.__endless = { cleared: true, best: 0 }; }
      if (g.zoneIdx === 5) G.ach('boss6');
      if (g.zoneIdx === 0) G.ach('boss1');
      if (g.mode === 'daily') { G.ach('daily'); K.META.bestDaily = Math.max(K.META.bestDaily || 0, Math.round(G.pct())); }
      if (g.time < 120) G.ach('speed');
      K.Audio.sfx('win');
    } else K.Audio.sfx('lose');
    K.META.bestEndless = Math.max(K.META.bestEndless || 0, g.mode === 'endless' ? Math.round(G.pct()) : 0);
    const score = G.score();
    const pct = Math.round(G.pct());
    K.META.bestScore = Math.max(K.META.bestScore || 0, score);
    let best = null;
    if (g.mode === 'endless') {
      const prevPct = K.META.endlessBestPct || 0, prevScore = K.META.endlessBestScore || 0;
      best = { pct: Math.max(prevPct, pct), score: Math.max(prevScore, score), newPct: pct > prevPct, newScore: score > prevScore };
      K.META.endlessBestPct = best.pct;
      K.META.endlessBestScore = best.score;
      K.META.bestEndless = Math.max(K.META.bestEndless || 0, pct);
    }
    K.saveMeta();
    G.clearRun();
    g.result = {
      win: clear, zone: zone.name, zoneIdx: g.zoneIdx, pct, time: g.time,
      dna: bank, kills: g.counters.kills, buildings: g.counters.b, tier: g.pl.tier,
      gas: g.counters.gas, mode: g.mode, score, best, bossKills: g.bossKilledCount,
    };
    if (K.UI) setTimeout(() => K.UI.showResult(g.result), 300);
  };

  G.saveRun = function () {
    const g = K.G;
    if (!g || g.over || g.mode !== 'campaign' || g.paused) return;
    try {
      const data = {
        v: 1, zoneIdx: g.zoneIdx, seed: g.seed, kaiju: g.kaijuId, mode: g.mode,
        x: g.pl.x, y: g.pl.y, hp: g.pl.hp, dna: g.pl.dna, tier: g.pl.tier, breath: g.pl.breath,
        time: g.t, killed: g.world.buildings.filter((b) => b.dead || b.dying).map((b) => b.i),
        pkilled: g.world.props.filter((p) => p.dead).map((p) => p.i),
        gas: g.counters.gas, bossHp: g.boss ? g.boss.hp : null,
      };
      localStorage.setItem(K.KEY_RUN, JSON.stringify(data));
    } catch (e) { /* quota */ }
  };

  G.clearRun = function () { try { localStorage.removeItem(K.KEY_RUN); } catch (e) { /* noop */ } };

  G.loadRunInfo = function () {
    try {
      const raw = localStorage.getItem(K.KEY_RUN);
      if (!raw) return null;
      const d = JSON.parse(raw);
      if (!d || d.v !== 1) return null;
      return { zoneIdx: d.zoneIdx, zone: K.ZONES[d.zoneIdx], kaiju: d.kaiju, time: d.time };
    } catch (e) { return null; }
  };

  G.resumeRun = function () {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(K.KEY_RUN)); } catch (e) { return false; }
    if (!d) return false;
    K.startRun({ mode: 'campaign', zone: d.zoneIdx, seed: d.seed, kaiju: d.kaiju });
    const g = K.G;
    g.pl.x = d.x; g.pl.y = d.y; g.pl.tier = d.tier; g.pl.dna = d.dna; g.pl.breath = d.breath || 0;
    G.recalc(g.pl);
    g.pl.hp = Math.min(g.pl.maxHp, d.hp);
    g.t = d.time || 0;
    for (const i of d.killed || []) {
      const b = g.world.buildings[i];
      if (b) { b.dead = true; b.hp = 0; g.world.destroyedW += (K.KINDS[b.kind] || K.KINDS.house).weight; g.world.destroyedN++; g.world.decals.push({ x: b.x, y: b.y, r: Math.max(b.w, b.d) * 0.55, w: b.w, d: b.d, rot: 0, kind: 'rubble' }); }
    }
    for (const i of d.pkilled || []) {
      const p = g.world.props[i];
      if (p) { p.dead = true; g.world.destroyedW += 0.35; g.world.destroyedN++; }
    }
    Art.reset(g.pl.x, g.pl.y);
    Art.cam.ppm = Art.cam.tppm = tierPpm();
    if (d.bossHp !== null && d.bossHp > 0) { G.spawnBoss(); K.G.boss.hp = d.bossHp; }
    G.saveRun();
    return true;
  };

  /* ── debug api ──────────────────────────────────────── */
  K.debug = {
    start(mode, zone, kaiju, mods) { return K.startRun({ mode: mode || 'campaign', zone: zone || 0, kaiju: kaiju || 'rex', mods: mods || {} }); },
    give(n) { if (K.G) K.G.pl.dna += n; },
    tier(n) { if (K.G) { K.G.pl.tier = clamp(n, 1, 4); G.recalc(K.G.pl); K.G.pl.hp = K.G.pl.maxHp; } },
    breath() { if (K.G) K.G.pl.breath = 100; },
    boss() { if (K.G) { K.G.world.destroyedW = K.G.world.totalW * 0.8; G.spawnBoss(); } },
    nuke(r) { if (K.G) G.boom(K.G.pl.x, K.G.pl.y, r || 200, 500); },
    destroy(pct) {
      if (!K.G) return;
      const target = K.G.world.totalW * ((pct || 100) / 100);
      for (const b of K.G.world.buildings) {
        if (K.G.world.destroyedW >= target) break;
        if (!b.dead && !b.dying) G.destroyBuilding(b, 'debug');
      }
    },
    god(on) { K.debug._god = on; },
    bot(on, mode) { K.BOT.on = !!on; K.BOT.mode = mode || 'ram'; },
    tp(x, y) { if (K.G) { K.G.pl.x = x; K.G.pl.y = y; Art.reset(x, y); } },
    near() {
      if (!K.G) return null;
      const pl = K.G.pl;
      let best = null, bd = 1e9;
      for (const b of K.G.world.buildings) {
        if (b.dead) continue;
        const d = Math.hypot(b.x - pl.x, b.y - pl.y);
        if (d < bd) { bd = d; best = b; }
      }
      return best ? { x: best.x, y: best.y, kind: best.kind, tier: best.tier, d: bd } : null;
    },
    win() { if (K.G) { K.G.bossKilled = true; G.gameOver(true); } },
    die() { if (K.G) { K.G.pl.hp = 0; G.gameOver(false); } },
    addMeta(n) { K.META.dna += n; K.saveMeta(); },
    state() {
      if (!K.G) return null;
      return {
        tier: K.G.pl.tier, dna: Math.round(K.G.pl.dna), step: G.dnaStep(K.G.pl.tier),
        pct: +G.pct().toFixed(1), hp: Math.round(K.G.pl.hp), maxHp: K.G.pl.maxHp,
        enemies: K.G.enemies.length, boss: K.G.boss ? { type: K.G.boss.type, hp: Math.round(K.G.boss.hp), max: Math.round(K.G.boss.maxHp), state: K.G.boss.state } : null,
        time: +K.G.t.toFixed(1), x: Math.round(K.G.pl.x), y: Math.round(K.G.pl.y), over: K.G.over,
        buildings: K.G.world.buildings.length, props: K.G.world.props.length, dead: K.G.world.buildings.filter((b) => b.dead).length,
        counters: K.G.counters, cam: { x: +Art.cam.x.toFixed(1), y: +Art.cam.y.toFixed(1), ppm: +Art.cam.ppm.toFixed(2), shake: +Art.cam.shake.toFixed(2) },
        fps: K.fps || 0,
      };
    },
  };
  // undo god mode damage quickly
  const _takeDamage = G.takeDamage;
  G.takeDamage = function (dmg) { if (K.debug && K.debug._god) return; _takeDamage(dmg); };
})();
