/* KAIJU LANDING — art: asset load, camera, procedural city drawing */
(function () {
  const K = (window.K = window.K || {});
  const Art = (K.Art = { img: {}, ready: false, t: 0 });
  window.Art = Art;

  const NAMES = ['title', 'thumb', 'kaiju_rex', 'kaiju_crab', 'kaiju_kong', 'kaiju_mech',
    'enemy_police', 'enemy_tank', 'enemy_heli', 'enemy_turret',
    'boss_ship', 'boss_dozer', 'boss_flametank', 'boss_jet', 'boss_aegis', 'boss_omega',
    'prop_foodtruck', 'prop_gas', 'prop_chem', 'prop_power',
    'icon_breath', 'icon_stomp', 'icon_dna', 'icon_mut'];

  Art.load = function () {
    return new Promise((res) => {
      let left = NAMES.length;
      const done = () => { if (--left <= 0) { Art.ready = true; res(); } };
      NAMES.forEach((n) => {
        const im = new Image();
        im.onload = done;
        im.onerror = () => { console.warn('asset fail', n); done(); };
        im.src = (window.K.ASSET_SRC && K.ASSET_SRC[n]) || ('assets/' + n + '.webp');
        Art.img[n] = im;
      });
    });
  };

  /* camera */
  Art.cam = { x: 0, y: 0, ppm: 7, tx: 0, ty: 0, tppm: 7, shake: 0, shakeT: 0, W: 390, H: 844 };
  Art.reset = function (x, y) {
    const c = Art.cam;
    c.x = c.tx = x; c.y = c.ty = y; c.shake = 0;
  };
  Art.follow = function (x, y, ppm, dt) {
    const c = Art.cam;
    c.tx = x; c.ty = y - (c.H * 0.045) / ppm; c.tppm = ppm;
    const k = 1 - Math.exp(-dt * 4.5);
    const world = K.G && K.G.world;
    let tx = c.tx, ty = c.ty;
    if (world) {
      const hw = c.W / 2 / c.tppm, hh2 = c.H / 2 / c.tppm;
      const lo = Math.min(hw, world.size / 2), loy = Math.min(hh2, world.size / 2);
      tx = Math.min(world.size - lo, Math.max(lo, tx));
      ty = Math.min(world.size - loy, Math.max(loy, ty));
    }
    c.x += (tx - c.x) * k;
    c.y += (ty - c.y) * k;
    c.ppm += (c.tppm - c.ppm) * (1 - Math.exp(-dt * 5.0));
    if (c.shake > 0) {
      c.shake = Math.max(0, c.shake - dt * 22);
      if (c.shake < 0.02) c.shake = 0;
    }
  };
  Art.addShake = function (v) { Art.cam.shake = Math.min(5.2, Math.max(Art.cam.shake, v)); };

  Art.sx = function (wx) { return (wx - Art.cam.x) * Art.cam.ppm + Art.cam.W / 2; };
  Art.sy = function (wy) { return (wy - Art.cam.y) * Art.cam.ppm + Art.cam.H / 2; };
  Art.wx = function (sx) { return (sx - Art.cam.W / 2) / Art.cam.ppm + Art.cam.x; };
  Art.wy = function (sy) { return (sy - Art.cam.H / 2) / Art.cam.ppm + Art.cam.y; };

  Art.view = function () {
    const c = Art.cam, p = c.ppm;
    const hw = c.W / 2 / p, hh = c.H / 2 / p;
    return { x0: c.x - hw - 30, x1: c.x + hw + 30, y0: c.y - hh - 30, y1: c.y + hh + 90 };
  };

  function rr(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }
  Art.rr = rr;

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
    r = Math.max(0, Math.min(255, Math.round(r + amt)));
    gg = Math.max(0, Math.min(255, Math.round(gg + amt)));
    b = Math.max(0, Math.min(255, Math.round(b + amt)));
    return 'rgb(' + r + ',' + gg + ',' + b + ')';
  }
  Art.shade = shade;

  /* ── ground ─────────────────────────────────────────── */
  Art.drawGround = function (g, world, zone) {
    const c = Art.cam, p = c.ppm, W = c.W, H = c.H;
    const pal = zone.pal;
    g.save();
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    const sh = c.shake;
    const ox = sh ? (Math.random() * 2 - 1) * sh : 0;
    const oy = sh ? (Math.random() * 2 - 1) * sh : 0;
    g.translate(ox, oy);
    g.fillStyle = pal.road;
    g.fillRect(0, 0, W, H);

    const v = Art.view();
    // blocks
    for (const b of world.blocks) {
      if (b.x1 < v.x0 || b.x0 > v.x1 || b.y1 < v.y0 || b.y0 > v.y1) continue;
      const x = Art.sx(b.x0), y = Art.sy(b.y0), w = (b.x1 - b.x0) * p, h = (b.y1 - b.y0) * p;
      g.fillStyle = b.park ? '#4d6b3f' : pal.pave;
      g.fillRect(x, y, w, h);
      const sw = Math.max(2, 2.2 * p);
      g.fillStyle = b.park ? '#43603a' : pal.curb;
      g.fillRect(x, y, w, sw); g.fillRect(x, y + h - sw, w, sw);
      g.fillRect(x, y, sw, h); g.fillRect(x + w - sw, y, sw, h);
      g.fillStyle = b.park ? '#568248' : shade(pal.pave, 10);
      g.fillRect(x + sw, y + sw, w - sw * 2, h - sw * 2);
      if (b.park) {
        g.fillStyle = 'rgba(255,255,255,0.05)';
        g.fillRect(x + w * 0.2, y + h * 0.2, w * 0.6, h * 0.6);
        g.strokeStyle = 'rgba(220,210,170,0.35)'; g.lineWidth = Math.max(1, p * 0.5);
        g.beginPath(); g.moveTo(x + sw, y + h / 2); g.lineTo(x + w - sw, y + h / 2); g.stroke();
      } else if (p > 3.4) {
        g.strokeStyle = 'rgba(0,0,0,0.055)'; g.lineWidth = 1;
        const step = 4 * p;
        for (let xx = x + sw; xx < x + w - sw; xx += step) { g.beginPath(); g.moveTo(xx, y + sw); g.lineTo(xx, y + h - sw); g.stroke(); }
        for (let yy = y + sw; yy < y + h - sw; yy += step) { g.beginPath(); g.moveTo(x + sw, yy); g.lineTo(x + w - sw, yy); g.stroke(); }
      }
      g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = Math.max(1, p * 0.3);
      g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    }
    // lane dashes
    if (p > 2.6) {
      g.strokeStyle = 'rgba(255,255,255,0.30)';
      g.lineWidth = Math.max(1, p * 0.28);
      g.setLineDash([p * 4, p * 5]);
      const step = world.cell;
      const x0 = Math.floor(v.x0 / step) * step, y0 = Math.floor(v.y0 / step) * step;
      for (let x = x0; x < v.x1; x += step) {
        const sx = Art.sx(x + world.road / 2);
        g.beginPath(); g.moveTo(sx, Math.max(0, Art.sy(v.y0))); g.lineTo(sx, Math.min(H, Art.sy(v.y1))); g.stroke();
      }
      for (let y = y0; y < v.y1; y += step) {
        const sy = Art.sy(y + world.road / 2);
        g.beginPath(); g.moveTo(Math.max(0, Art.sx(v.x0)), sy); g.lineTo(Math.min(W, Art.sx(v.x1)), sy); g.stroke();
      }
      g.setLineDash([]);
    }
    // decals: rubble + scorch
    for (const d of world.decals) {
      if (d.x < v.x0 || d.x > v.x1 || d.y < v.y0 || d.y > v.y1) continue;
      const x = Art.sx(d.x), y = Art.sy(d.y), r = d.r * p;
      if (d.kind === 'rubble') {
        const wq = (d.w || d.r * 2) * p, dq = (d.d || d.r * 2) * p;
        // foundation slab
        g.fillStyle = shade(pal.pave, -26);
        g.globalAlpha = 0.55;
        g.fillRect(x - wq / 2, y - dq / 2, wq, dq);
        g.globalAlpha = 1;
        g.strokeStyle = 'rgba(60,54,46,0.22)';
        g.lineWidth = Math.max(1, p * 0.3);
        g.strokeRect(x - wq / 2, y - dq / 2, wq, dq);
        // low broken wall stubs on two edges
        g.fillStyle = 'rgba(90,84,74,0.6)';
        g.fillRect(x - wq / 2, y - dq / 2, wq * 0.42, Math.max(1.5, p * 0.7));
        g.fillRect(x - wq / 2, y - dq / 2, Math.max(1.5, p * 0.7), dq * 0.36);
        // rubble chunks
        g.fillStyle = 'rgba(104,96,84,0.75)';
        for (let i = 0; i < 6; i++) {
          const a = d.rot + i * 1.05, rr2 = d.r * (0.15 + (i % 3) * 0.2);
          const cw = Math.max(1.4, d.r * p * 0.12);
          g.fillRect(x + Math.cos(a) * d.r * p * 0.7 - cw / 2, y + Math.sin(a) * d.r * p * 0.35 - cw * 0.3, cw, cw * 0.55);
        }
        g.fillStyle = 'rgba(168,160,146,0.6)';
        for (let i = 0; i < 4; i++) {
          const a = d.rot + 0.6 + i * 1.5, rr2 = d.r * (0.2 + (i % 2) * 0.26);
          const cw = Math.max(1, d.r * p * 0.1);
          g.fillRect(x + Math.cos(a) * d.r * p * 0.6, y + Math.sin(a) * d.r * p * 0.32, cw, cw * 0.6);
        }
      } else if (d.kind === 'foot') {
        const fa = d.max ? Math.min(1, d.life / d.max) : 1;
        const vis = Math.min(1, fa * 2.4);
        g.save();
        g.translate(x, y);
        g.rotate(d.rot || 0);
        g.globalAlpha = 0.30 * vis;
        g.fillStyle = 'rgba(58,50,42,0.9)';
        g.beginPath(); g.ellipse(0, 0, r * 0.66, r * 0.4, 0, 0, 7); g.fill();
        g.globalAlpha = 0.48 * vis;
        g.fillStyle = 'rgba(24,20,18,0.95)';
        g.beginPath(); g.ellipse(0, 0, r * 0.46, r * 0.27, 0, 0, 7); g.fill();
        for (let i = -1; i <= 1; i++) {
          g.beginPath(); g.ellipse(r * 0.52, i * r * 0.17, r * 0.13, r * 0.075, 0, 0, 7); g.fill();
        }
        g.globalAlpha = 0.30 * vis;
        g.strokeStyle = 'rgba(20,16,14,0.9)';
        g.lineWidth = Math.max(1, p * 0.2);
        for (let i = 0; i < 5; i++) {
          const a2 = i * 1.25 + (d.side || 1) * 0.42;
          g.beginPath();
          g.moveTo(Math.cos(a2) * r * 0.4, Math.sin(a2) * r * 0.24);
          g.lineTo(Math.cos(a2) * r * (0.9 + (i % 2) * 0.18), Math.sin(a2) * r * (0.55 + (i % 2) * 0.12));
          g.stroke();
        }
        g.restore();
        g.globalAlpha = 1;
      } else {
        g.fillStyle = 'rgba(20,14,10,0.14)';
        g.beginPath(); g.ellipse(x, y, r, r * 0.7, d.rot, 0, 7); g.fill();
      }
    }
    g.restore();
  };

  /* ── building ───────────────────────────────────────── */
  const ROOFS = ['#6f6a63', '#7b7268', '#62676b', '#7d6b58', '#5f6a62', '#736d78'];
  /* kind-flavoured roof palettes: keeps the skyline from reading as one grey field */
  const ROOF_KIND = {
    house: ['#8f5c45', '#7c5040', '#9a6a4d', '#6f5a4e'],
    shop: ['#8f877a', '#9c9080', '#837f74', '#a89b84'],
    apartment: ['#8d867a', '#968d7e', '#827c72', '#9b9284'],
    complexL: ['#948b7c', '#877f72', '#a09484'],
    complexU: ['#968d7e', '#8a8274', '#a3988a'],
    tower: ['#5c6672', '#68707e', '#545c68', '#707887'],
    towerRound: ['#5c6672', '#68707e'],
    towerOct: ['#606a76', '#6c7482'],
    landmark: ['#6f6a63', '#7d6b58'],
  };
  const ROOF_NIGHT = ['#2f2a3e', '#3a3149', '#2a3340', '#413552', '#343043'];
  function roofFor(b) {
    if (b.roof) return b.roof;
    const z = K.G && K.G.zone;
    const night = z && z.pal && z.pal.neon;
    const list = night ? ROOF_NIGHT : (ROOF_KIND[b.kind] || ROOFS);
    return (b.roof = list[(b.id || 0) % list.length]);
  }
  const AWN = ['#e2593c', '#3c8ae2', '#e2b23c', '#3cc98e'];
  const TINTS = ['', '#e6ecff', '#fff2e2', '', '#efe4ff', '#e6fff0', '#ffffff'];

  /* ── building dispatch: box / ㄱ · ㄷ / 몰 / 경기장 / 원형 / 팔각 ── */
  Art.drawBuilding = function (g, b, zone, time) {
    if (b.dead) return;
    const shape = b.shape || 'box';
    if (shape === 'round') return drawRoundTower(g, b, zone, time);
    if (shape === 'oct') return drawOctTower(g, b, zone, time);
    if (shape === 'mall') return drawMall(g, b, zone, time);
    if (shape === 'stadium') return drawStadium(g, b, zone, time);
    const parts = b.parts && b.parts.length ? b.parts.slice() : [{ dx: 0, dy: 0, w: b.w, d: b.d, hf: 1 }];
    parts.sort((u, v) => (u.dy + u.d / 2) - (v.dy + v.d / 2));
    if (shape === 'U' || shape === 'L') drawCourtyard(g, b, shape);
    for (const pt of parts) drawBox(g, b, zone, time, pt);
  };

  /* 안마당/주차장: ㄱ·ㄷ자 건물이 한 덩어리로 읽히게 */
  function drawCourtyard(g, b, shape) {
    const c = Art.cam, p = c.ppm, col = b.col || 0;
    if (col > 0.5) return;
    const x0 = shape === 'U' ? b.x - b.w * 0.16 : b.x + b.w * 0.12;
    const x1 = shape === 'U' ? b.x + b.w * 0.16 : b.x + b.w * 0.5;
    const y0 = b.y - b.d * 0.44, y1 = shape === 'U' ? b.y + b.d * 0.1 : b.y + b.d * 0.04;
    const left = Art.sx(x0), right = Art.sx(x1), top = Art.sy(y0), bot = Art.sy(y1);
    const wpx = right - left, dpx = bot - top;
    if (wpx < 3 || dpx < 3) return;
    g.fillStyle = 'rgba(126,120,108,0.5)';
    g.fillRect(left, top, wpx, dpx);
    g.strokeStyle = 'rgba(60,54,46,0.25)';
    g.lineWidth = Math.max(1, p * 0.2);
    g.strokeRect(left, top, wpx, dpx);
    if (shape === 'U') {
      // plaza with a fountain and two trees
      g.fillStyle = 'rgba(120,190,215,0.55)';
      g.beginPath(); g.ellipse((left + right) / 2, (top + bot) / 2, wpx * 0.24, dpx * 0.2, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = Math.max(1, p * 0.2); g.stroke();
      for (let i = 0; i < 2; i++) {
        const tx = left + wpx * (0.16 + i * 0.66), ty = top + dpx * (0.24 + i * 0.42);
        g.fillStyle = 'rgba(0,0,0,0.18)';
        g.beginPath(); g.ellipse(tx + 1, ty + 2, wpx * 0.09, wpx * 0.05, 0, 0, 7); g.fill();
        g.fillStyle = i ? '#4f8a46' : '#3f7a3a';
        g.beginPath(); g.arc(tx, ty, Math.max(1.6, wpx * 0.075), 0, 7); g.fill();
      }
    } else {
      // parking rows
      g.strokeStyle = 'rgba(255,255,255,0.34)';
      g.lineWidth = Math.max(1, p * 0.16);
      for (let i = 1; i < 4; i++) {
        const yy = top + dpx * i / 4;
        g.beginPath(); g.moveTo(left + wpx * 0.08, yy); g.lineTo(right - wpx * 0.08, yy); g.stroke();
      }
      const cars = ['#e6e9ee', '#cf3b32', '#2f6bb8', '#e0b93a'];
      for (let i = 0; i < 4; i++) {
        g.fillStyle = cars[(i + (b.id || 0)) % 4];
        g.fillRect(left + wpx * (0.18 + (i % 2) * 0.46), top + dpx * (0.2 + Math.floor(i / 2) * 0.44), Math.max(2, wpx * 0.14), Math.max(1.6, dpx * 0.14));
      }
    }
  }

  /* 0 ribbon slab · 1 punched windows · 2 dark curtain wall */
  function facadeStyle(b) {
    const id = b.id || 0;
    if (b.kind === 'tower') return id % 3;
    if (b.kind === 'apartment') return id % 2;
    if (b.kind === 'shop') return id % 2 === 0 ? 0 : 1;
    if (b.kind === 'complexU' || b.kind === 'complexL') return id % 2;
    return id % 2 === 0 ? 0 : 1;
  }

  /* one extruded box of a footprint. pt = {dx,dy,w,d,hf} */
  function drawBox(g, b, zone, time, pt) {
    const c = Art.cam, p = c.ppm;
    const bx = b.x + (pt.dx || 0), by = b.y + (pt.dy || 0);
    const w = pt.w, d = pt.d, hf = pt.hf || 1;
    const left = Art.sx(bx - w / 2), right = Art.sx(bx + w / 2);
    const top = Art.sy(by - d / 2), bot = Art.sy(by + d / 2);
    const wpx = right - left, dpx = bot - top;
    if (wpx < 1.5 || dpx < 1.5) return;
    if (right < -90 || left > c.W + 90 || bot < -90 || top > c.H + 280) return;

    const col = b.col || 0;
    const hh = b.h * hf * p * (0.95 + Math.min(0.62, b.h / 115)) * (1 - col * 0.9);
    const face = b.face;
    const roof = roofFor(b);
    const shopish = b.kind === 'shop' || b.kind === 'apartment' || b.kind === 'complexL' || b.kind === 'complexU';

    // cast shadow
    g.fillStyle = 'rgba(12,10,18,0.26)';
    g.beginPath();
    g.moveTo(left + wpx * 0.1, bot + 2);
    g.lineTo(right + p * 1.6, bot + 2);
    g.lineTo(right + p * 1.6, bot - hh * 0.15);
    g.lineTo(left + wpx * 0.1, bot - hh * 0.15);
    g.closePath(); g.fill();

    g.fillStyle = face;
    g.fillRect(left, bot - hh, wpx, hh);
    // per-building tint so neighbouring blocks stop reading as one slab
    const tint = TINTS[(b.id || 0) % TINTS.length];
    if (tint) {
      g.save();
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = tint;
      g.fillRect(left, bot - hh, wpx, hh);
      g.restore();
    }
    const grd = g.createLinearGradient(left, 0, right, 0);
    grd.addColorStop(0, 'rgba(255,255,255,0.13)');
    grd.addColorStop(0.55, 'rgba(255,255,255,0)');
    grd.addColorStop(1, 'rgba(0,0,0,0.27)');
    g.fillStyle = grd;
    g.fillRect(left, bot - hh, wpx, hh);
    // ground contact line
    g.fillStyle = 'rgba(20,16,24,0.22)';
    g.fillRect(left, bot - Math.max(1, p * 0.5), wpx, Math.max(1, p * 0.5));

    // ground-floor band / storefront
    const bandH = Math.min(hh * 0.24, p * 2.6);
    if (hh > 8) {
      g.fillStyle = shade(face, -26);
      g.fillRect(left, bot - bandH, wpx, bandH);
      if (shopish) {
        g.fillStyle = b.awning || (b.awning = AWN[(b.id || 0) % 4]);
        g.fillRect(left + wpx * 0.06, bot - bandH - Math.max(1.5, p * 0.5), wpx * 0.88, Math.max(1.5, p * 0.5));
      }
      g.fillStyle = 'rgba(255,236,190,0.55)';
      const dw = wpx * 0.22;
      g.fillRect(left + wpx * 0.12, bot - bandH * 0.78, dw, bandH * 0.6);
      if (wpx > 40) g.fillRect(left + wpx * 0.55, bot - bandH * 0.78, dw, bandH * 0.6);
    }

    // windows — three facade treatments so the skyline stops repeating
    if (hh > 12 && p > 1.1) {
      const y0 = bot - hh + Math.max(2, hh * 0.04);
      const yEnd = bot - bandH - Math.max(2, hh * 0.03);
      const span = yEnd - y0;
      if (span > 6) {
        const style = facadeStyle(b);
        const bw = wpx * 0.84, bx = left + wpx * 0.08;
        const rows = Math.max(1, Math.min(15, Math.floor(span / Math.max(6, p * 2.2))));
        const rowH = Math.max(1.4, Math.min(span / rows * 0.5, p * 1.9));
        if (style === 1 && p > 1.6) {
          // punched window grid (older stock)
          const cols = Math.max(2, Math.min(7, Math.floor(bw / Math.max(3, p * 2.2))));
          const cw = bw / cols;
          for (let r = 0; r < rows; r++) {
            const yy = y0 + (span - rowH) * (r / Math.max(1, rows - 1 || 1));
            for (let ci = 0; ci < cols; ci++) {
              const litW = b.lit && ((r * 3 + ci + (b.id || 0)) % 5 === 0);
              g.fillStyle = litW ? 'rgba(255,226,150,0.62)' : 'rgba(28,32,44,0.62)';
              g.fillRect(bx + ci * cw + cw * 0.18, yy, cw * 0.6, rowH * 0.92);
            }
          }
          g.fillStyle = 'rgba(0,0,0,0.06)';
          g.fillRect(bx, y0, bw, span);
        } else if (style === 2) {
          // dark curtain wall with bright mullions
          g.fillStyle = 'rgba(22,30,46,0.58)';
          g.fillRect(bx, y0, bw, span);
          const bays = Math.max(3, Math.min(11, Math.round(bw / Math.max(2.4, p * 1.5))));
          for (let i = 0; i <= bays; i++) {
            const xx = bx + (bw / bays) * i;
            g.fillStyle = 'rgba(190,220,240,0.30)';
            g.fillRect(xx, y0, Math.max(0.9, p * 0.22), span);
          }
          g.fillStyle = 'rgba(255,255,255,0.055)';
          for (let r = 1; r < rows; r++) {
            g.fillRect(bx, y0 + span * r / rows, bw, Math.max(0.6, p * 0.1));
          }
          if (b.lit) {
            g.fillStyle = 'rgba(255,222,150,0.30)';
            for (let r = 0; r < rows; r += 2) {
              g.fillRect(bx + bw * (0.1 + ((r * 7 + (b.id || 0)) % 5) * 0.16), y0 + span * r / rows, bw * 0.14, rowH * 0.7);
            }
          }
        } else {
          // ribbon rows (glass slab)
          for (let r = 0; r < rows; r++) {
            const yy = y0 + (span - rowH) * (r / Math.max(1, rows - 1 || 1));
            const litRow = b.lit && (r + (b.id || 0)) % 3 === 0;
            g.fillStyle = litRow ? 'rgba(255,226,150,0.60)' : 'rgba(26,30,44,0.60)';
            g.fillRect(bx, yy, bw, rowH);
            g.fillStyle = 'rgba(0,0,0,0.10)';
            g.fillRect(bx, yy + rowH, bw, Math.max(0.7, rowH * 0.22));
            if (!litRow && rowH > 2.4) {
              g.fillStyle = 'rgba(150,190,220,0.22)';
              g.fillRect(bx, yy, bw, rowH * 0.30);
            }
          }
          const bays = Math.max(2, Math.round(w / 3.2));
          g.strokeStyle = 'rgba(0,0,0,0.13)';
          g.lineWidth = Math.max(1, p * 0.16);
          g.beginPath();
          for (let i = 1; i < bays; i++) {
            const xx = bx + (bw / bays) * i;
            g.moveTo(xx, y0); g.lineTo(xx, yEnd);
          }
          if (b.h > 20) {
            g.fillStyle = 'rgba(0,0,0,0.10)';
            g.fillRect(left + wpx * 0.42, y0, wpx * 0.16, yEnd - y0);
          }
          g.stroke();
        }
      }
    }

    // house: gable roof on top of the box
    const rTop = top - hh;
    if (b.kind === 'house' && hf === 1) {
      const ridge = Math.max(2, dpx * 0.34);
      g.fillStyle = shade(roof, 16);
      g.beginPath();
      g.moveTo(left, rTop + dpx * 0.55);
      g.lineTo(left + wpx / 2, rTop - ridge + dpx * 0.3);
      g.lineTo(right, rTop + dpx * 0.55);
      g.lineTo(right, rTop + dpx);
      g.lineTo(left, rTop + dpx);
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(38,28,22,0.45)';
      g.lineWidth = Math.max(1, p * 0.2);
      g.beginPath();
      g.moveTo(left, rTop + dpx * 0.55);
      g.lineTo(left + wpx / 2, rTop - ridge + dpx * 0.3);
      g.lineTo(right, rTop + dpx * 0.55);
      g.stroke();
      if (p > 1.8 && wpx > 18) {
        g.fillStyle = 'rgba(210,90,70,0.85)';
        g.fillRect(left + wpx * 0.66, rTop + dpx * 0.18, Math.max(1.5, wpx * 0.1), Math.max(1.5, dpx * 0.16));
      }
    } else {
      // roof slab + parapet
      g.fillStyle = roof;
      g.fillRect(left, rTop, wpx, dpx);
      g.strokeStyle = shade(roof, -34);
      g.lineWidth = Math.max(1, p * 0.22);
      g.strokeRect(left + Math.max(1, p * 0.35), rTop + Math.max(1, p * 0.35), wpx - Math.max(2, p * 0.7), dpx - Math.max(2, p * 0.7));
      g.fillStyle = 'rgba(255,255,255,0.10)';
      g.fillRect(left + wpx * 0.06, rTop + dpx * 0.08, wpx * 0.88, Math.max(1, dpx * 0.06));

      if (p > 1.6 && wpx > 60 && dpx > 40) {
        g.fillStyle = 'rgba(255,255,255,0.07)';
        const n = Math.min(40, Math.floor((wpx * dpx) / 2600));
        for (let i = 0; i < n; i++) {
          const rx = left + ((i * 37) % 100) / 100 * wpx;
          const ry = rTop + ((i * 61) % 100) / 100 * dpx;
          g.fillRect(rx, ry, Math.max(1, p * 0.5), Math.max(1, p * 0.35));
        }
        g.fillStyle = 'rgba(0,0,0,0.10)';
        g.fillRect(left, rTop, wpx, Math.max(1, dpx * 0.06));
      }
      if (p > 1.0 && wpx > 9) {
        const u = Math.max(1.6, p * 0.75);
        g.fillStyle = shade(roof, -18);
        const spots = b.h > 34 ? 3 : 2;
        for (let i = 0; i < spots; i++) {
          const ux = left + wpx * (0.16 + i * (0.66 / spots));
          const uy = rTop + dpx * (0.2 + (i % 2) * 0.4);
          g.fillRect(ux, uy, u * 1.5, u);
          g.fillStyle = 'rgba(255,255,255,0.18)';
          g.fillRect(ux, uy, u * 1.5, Math.max(0.8, u * 0.22));
          g.fillStyle = shade(roof, -18);
        }
        if (b.kind === 'apartment' && wpx > 26) {
          const tx = left + wpx * 0.24, ty = rTop + dpx * 0.52, tw = Math.max(3, p * 1.5);
          g.fillStyle = '#8a8578';
          g.beginPath(); g.ellipse(tx, ty, tw * 0.5, tw * 0.62, 0, 0, 7); g.fill();
          g.fillStyle = 'rgba(0,0,0,0.25)';
          g.beginPath(); g.ellipse(tx + tw * 0.2, ty + tw * 0.2, tw * 0.4, tw * 0.4, 0, 0, 7); g.fill();
        }
        if (b.kind === 'tower' && wpx > 24) {
          // helipad
          const hx = left + wpx * 0.74, hy = rTop + dpx * 0.6, hr2 = Math.max(2.2, Math.min(wpx, dpx) * 0.16);
          g.strokeStyle = 'rgba(240,238,228,0.7)';
          g.lineWidth = Math.max(1, p * 0.3);
          g.beginPath(); g.ellipse(hx, hy, hr2, hr2 * 0.62, 0, 0, 7); g.stroke();
          g.beginPath(); g.moveTo(hx - hr2 * 0.3, hy - hr2 * 0.3); g.lineTo(hx - hr2 * 0.3, hy + hr2 * 0.3);
          g.moveTo(hx + hr2 * 0.3, hy - hr2 * 0.3); g.lineTo(hx + hr2 * 0.3, hy + hr2 * 0.3);
          g.moveTo(hx - hr2 * 0.3, hy); g.lineTo(hx + hr2 * 0.3, hy); g.stroke();
        }
      }
    }

    // tall towers: stepped setback + antenna — breaks the single-slab silhouette
    if (hf >= 0.99 && (b.kind === 'tower' || b.kind === 'landmark') && b.h > 34 && b.shape === 'box') {
      const sw = wpx * 0.56, sd = dpx * 0.56, shh = hh * 0.17;
      const lx = left + (wpx - sw) / 2, ty = rTop + (dpx - sd) * 0.16;
      g.fillStyle = shade(face, -8);
      g.fillRect(lx, ty - shh, sw, shh);
      g.fillStyle = 'rgba(0,0,0,0.16)';
      g.fillRect(lx + sw * 0.62, ty - shh, sw * 0.38, shh);
      // windows on the setback
      if (p > 1.3 && sw > 10) {
        g.fillStyle = b.lit ? 'rgba(255,228,160,0.5)' : 'rgba(20,26,38,0.55)';
        for (let i = 0; i < 3; i++) g.fillRect(lx + sw * 0.1, ty - shh + shh * (0.16 + i * 0.26), sw * 0.8, Math.max(0.9, shh * 0.1));
      }
      g.fillStyle = roof;
      g.fillRect(lx, ty - shh - sd, sw, sd);
      g.strokeStyle = 'rgba(16,12,20,0.45)';
      g.lineWidth = Math.max(1, p * 0.24);
      g.strokeRect(lx + 0.5, ty - shh - sd + 0.5, sw - 1, (shh + sd) - 1);
      const antH = Math.min(p * 8, b.h * p * 0.1);
      g.strokeStyle = shade(roof, -55);
      g.lineWidth = Math.max(1, p * 0.16);
      g.beginPath();
      g.moveTo(lx + sw * 0.7, ty - shh - sd * 0.5);
      g.lineTo(lx + sw * 0.7, ty - shh - sd * 0.5 - antH);
      g.stroke();
      g.fillStyle = 'rgba(255,90,80,' + (0.5 + 0.5 * Math.sin(time * 3 + (b.id || 0))) + ')';
      g.beginPath(); g.arc(lx + sw * 0.7, ty - shh - sd * 0.5 - antH, Math.max(1.1, p * 0.3), 0, 7); g.fill();
    } else if (hf >= 0.99 && b.h > 40 && b.kind !== 'house') {
      const antH = Math.min(p * 7, b.h * p * 0.12);
      g.strokeStyle = shade(roof, -50);
      g.lineWidth = Math.max(1, p * 0.16);
      g.beginPath(); g.moveTo(left + wpx * 0.72, rTop + dpx * 0.5); g.lineTo(left + wpx * 0.72, rTop + dpx * 0.5 - antH); g.stroke();
      g.fillStyle = 'rgba(255,90,80,0.9)';
      g.beginPath(); g.arc(left + wpx * 0.72, rTop + dpx * 0.5 - antH, Math.max(1.1, p * 0.28), 0, 7); g.fill();
    }

    // shop sign board
    if (shopish && p > 1.5 && hh > 16 && wpx > 22) {
      const sy0 = bot - hh * 0.9;
      g.fillStyle = b.awning || AWN[(b.id || 0) % 4];
      g.fillRect(left + wpx * 0.62, sy0, wpx * 0.3, Math.max(2, hh * 0.06));
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.fillRect(left + wpx * 0.66, sy0 + Math.max(1, hh * 0.02), wpx * 0.22, Math.max(1, hh * 0.018));
    }

    // damage cracks
    if (b.hp < b.maxHp) {
      const dmg = 1 - b.hp / b.maxHp;
      g.strokeStyle = 'rgba(18,12,10,' + (0.32 + dmg * 0.45) + ')';
      g.lineWidth = Math.max(1, p * 0.26);
      g.beginPath();
      for (let i = 0; i < 3; i++) {
        const cx = left + wpx * (0.18 + 0.3 * i);
        g.moveTo(cx, bot - 2);
        g.lineTo(cx + wpx * 0.06, bot - hh * (0.32 + 0.16 * i));
        g.lineTo(cx - wpx * 0.05, bot - hh * (0.6 + 0.12 * i));
      }
      g.stroke();
    }

    // neon sign
    if ((zone.pal.neon || b.kind === 'shop') && p > 1.6 && hh > 14) {
      const pulse = 0.45 + 0.35 * Math.sin(time * 2 + (b.id || 0));
      g.fillStyle = 'rgba(255,120,190,' + (0.2 + pulse * 0.35) + ')';
      g.fillRect(left + wpx * 0.12, bot - hh * 0.86, wpx * 0.76, Math.max(1.5, hh * 0.03));
      g.fillStyle = 'rgba(120,240,255,' + (0.14 + pulse * 0.25) + ')';
      g.fillRect(left + wpx * 0.2, bot - hh * 0.78, wpx * 0.6, Math.max(1, hh * 0.02));
    }

    g.strokeStyle = 'rgba(16,12,20,0.55)';
    g.lineWidth = Math.max(1, Math.min(2.4, p * 0.3));
    g.strokeRect(left + 0.5, rTop + 0.5, wpx - 1, bot - rTop - 1);
  }

  /* ── 원형 타워 ───────────────────────────────────────── */
  function drawRoundTower(g, b, zone, time) {
    const c = Art.cam, p = c.ppm;
    const cx = Art.sx(b.x), cy = Art.sy(b.y);
    const rx = b.w * p / 2, ry = b.d * p / 2;
    if (cx + rx < -90 || cx - rx > c.W + 90 || cy + ry < -90 || cy - b.h * p > c.H + 200) return;
    const col = b.col || 0;
    const hh = b.h * p * (0.95 + Math.min(0.62, b.h / 115)) * (1 - col * 0.9);
    const topY = cy - hh + ry * 0.2;
    const face = b.face, roof = roofFor(b);
    const gl = (amt) => shade(face, amt);

    // shadow
    g.fillStyle = 'rgba(10,8,16,0.28)';
    g.beginPath(); g.ellipse(cx + rx * 0.18, cy + ry * 0.5, rx * 1.06, ry * 0.5, 0, 0, 7); g.fill();

    // base podium ring
    g.fillStyle = gl(-52);
    g.beginPath(); g.ellipse(cx, cy, rx * 1.08, ry * 1.0, 0, 0, Math.PI); g.fill();
    g.fillStyle = gl(-26);
    g.beginPath(); g.ellipse(cx, cy - Math.min(hh * 0.07, p * 3), rx * 1.04, ry * 0.98, 0, 0, Math.PI); g.fill();

    // glass drum: dark core with a bright reflective edge
    const grd = g.createLinearGradient(cx - rx, 0, cx + rx, 0);
    grd.addColorStop(0, gl(-136));
    grd.addColorStop(0.14, gl(-104));
    grd.addColorStop(0.3, gl(-74));
    grd.addColorStop(0.44, gl(-110));
    grd.addColorStop(1, gl(-142));
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(cx - rx, topY);
    g.lineTo(cx - rx, cy + ry * 0.1);
    g.ellipse(cx, cy + ry * 0.1, rx, ry, 0, Math.PI, 0, true);
    g.lineTo(cx + rx, topY);
    g.closePath(); g.fill();

    // specular stripe
    g.fillStyle = 'rgba(255,255,255,0.13)';
    g.fillRect(cx - rx * 0.62, topY + hh * 0.07, rx * 0.14, hh * 0.82);

    if (hh > 14) {
      // floor rings (front arcs)
      g.strokeStyle = 'rgba(10,14,22,0.30)';
      g.lineWidth = Math.max(1, p * 0.14);
      const rows = Math.max(3, Math.min(20, Math.floor(hh / Math.max(5, p * 2.1))));
      for (let r = 1; r < rows; r++) {
        const yy = topY + hh * 0.05 + (hh * 0.88) * (r / rows);
        g.beginPath(); g.ellipse(cx, yy, rx * (1 - Math.abs(r / rows - 0.5) * 0.03), ry * 0.24, 0, 0, Math.PI); g.stroke();
      }
      // vertical mullions with curvature falloff
      const n = Math.max(8, Math.min(18, Math.round(rx / 2.6)));
      for (let i = 1; i < n; i++) {
        const u = -1 + (i / n) * 2;
        const x = cx + u * rx;
        const al = 0.06 + 0.16 * (1 - Math.abs(u));
        g.strokeStyle = b.lit ? 'rgba(255,228,170,' + (al * 1.5) + ')' : 'rgba(200,226,244,' + al + ')';
        g.lineWidth = Math.max(1, p * 0.12);
        g.beginPath(); g.moveTo(x, topY + hh * 0.05); g.lineTo(x, topY + hh * 0.93); g.stroke();
      }
      // lit floors
      if (b.lit) {
        for (let r = 1; r < rows; r += 3) {
          const yy = topY + hh * 0.05 + (hh * 0.88) * (r / rows);
          g.fillStyle = 'rgba(255,224,155,0.16)';
          g.beginPath(); g.ellipse(cx, yy, rx * 0.9, ry * 0.16, 0, 0, Math.PI); g.fill();
        }
      }
    }

    // crown: dark band, roof disk, fins
    g.fillStyle = gl(-70);
    g.fillRect(cx - rx, topY + ry * 0.1, rx * 2, Math.max(1.5, hh * 0.045));
    g.fillStyle = roof;
    g.beginPath(); g.ellipse(cx, topY, rx * 0.98, ry * 0.5, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(14,10,18,0.55)';
    g.lineWidth = Math.max(1, p * 0.3);
    g.beginPath(); g.ellipse(cx, topY, rx * 0.98, ry * 0.5, 0, 0, 7); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.beginPath(); g.ellipse(cx - rx * 0.24, topY - ry * 0.1, rx * 0.34, ry * 0.16, 0.2, 0, 7); g.fill();
    // crown fins
    g.strokeStyle = gl(-80);
    g.lineWidth = Math.max(1, p * 0.2);
    for (let i = -1; i <= 1; i += 1) {
      if (i === 0) continue;
      const fx2 = cx + i * rx * 0.5;
      g.beginPath(); g.moveTo(fx2, topY - ry * 0.2); g.lineTo(fx2, topY - ry * 0.2 - Math.max(2, hh * 0.05)); g.stroke();
    }
    const blink = 0.4 + 0.6 * Math.abs(Math.sin(time * 2.2 + (b.id || 0)));
    g.fillStyle = 'rgba(255,120,90,' + blink + ')';
    g.beginPath(); g.arc(cx, topY - ry * 0.42, Math.max(1.2, p * 0.34), 0, 7); g.fill();
    g.strokeStyle = shade(roof, -50);
    g.lineWidth = Math.max(1, p * 0.16);
    g.beginPath(); g.moveTo(cx, topY - ry * 0.4); g.lineTo(cx, topY - ry * 0.4 - Math.min(p * 7, hh * 0.12)); g.stroke();

    if (b.hp < b.maxHp) {
      g.strokeStyle = 'rgba(18,12,10,' + (0.3 + (1 - b.hp / b.maxHp) * 0.45) + ')';
      g.lineWidth = Math.max(1, p * 0.28);
      g.beginPath();
      g.moveTo(cx - rx * 0.5, cy + ry * 0.2);
      g.lineTo(cx - rx * 0.1, topY + hh * 0.55);
      g.lineTo(cx + rx * 0.3, topY + hh * 0.86);
      g.stroke();
    }
  }

  /* ── 팔각 타워 ───────────────────────────────────────── */
  function drawOctTower(g, b, zone, time) {
    const c = Art.cam, p = c.ppm;
    const cx = Art.sx(b.x), cy = Art.sy(b.y);
    const rx = b.w * p / 2, ry = b.d * p / 2;
    if (cx + rx < -90 || cx - rx > c.W + 90 || cy + ry < -90 || cy - b.h * p > c.H + 200) return;
    const col = b.col || 0;
    const hh = b.h * p * (0.95 + Math.min(0.62, b.h / 115)) * (1 - col * 0.9);
    const topY = cy - hh + ry * 0.2;
    const face = b.face, roof = roofFor(b);
    const k = 0.34; // chamfer ratio

    g.fillStyle = 'rgba(10,8,16,0.28)';
    g.beginPath(); g.ellipse(cx + rx * 0.16, cy + ry * 0.5, rx * 1.04, ry * 0.5, 0, 0, 7); g.fill();

    // three visible faces: left chamfer, front, right chamfer
    const og = g.createLinearGradient(cx - rx, 0, cx + rx, 0);
    og.addColorStop(0, shade(face, -104));
    og.addColorStop(0.34, shade(face, -70));
    og.addColorStop(0.62, shade(face, -96));
    og.addColorStop(1, shade(face, -120));
    g.fillStyle = og;
    g.beginPath();
    g.moveTo(cx - rx, topY + ry * k);
    g.lineTo(cx - rx * 0.55, topY);
    g.lineTo(cx + rx * 0.55, topY);
    g.lineTo(cx + rx, topY + ry * k);
    g.lineTo(cx + rx, cy + ry * 0.1);
    g.lineTo(cx - rx, cy + ry * 0.1);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.20)';
    g.beginPath();
    g.moveTo(cx + rx * 0.55, topY); g.lineTo(cx + rx, topY + ry * k);
    g.lineTo(cx + rx, cy + ry * 0.1); g.lineTo(cx + rx * 0.55, cy + ry * 0.1);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.beginPath();
    g.moveTo(cx - rx, topY + ry * k); g.lineTo(cx - rx * 0.55, topY);
    g.lineTo(cx - rx * 0.55, cy + ry * 0.1); g.lineTo(cx - rx, cy + ry * 0.1);
    g.closePath(); g.fill();

    // vertical window strips on the flat front
    if (hh > 14) {
      const n = Math.max(6, Math.min(14, Math.round(rx / 3)));
      for (let i = 0; i < n; i++) {
        const u = -0.55 + (i + 0.5) / n * 1.1;
        const x = cx + u * rx;
        g.fillStyle = b.lit ? 'rgba(255,226,150,0.38)' : 'rgba(24,30,44,0.55)';
        g.fillRect(x - rx / n * 0.3, topY + hh * 0.06, rx / n * 0.58, hh * 0.84);
      }
      g.strokeStyle = 'rgba(12,16,26,0.2)';
      g.lineWidth = Math.max(1, p * 0.14);
      const rows = Math.min(15, Math.floor(hh / Math.max(6, p * 2.3)));
      for (let r = 1; r < rows; r++) {
        const yy = topY + hh * 0.06 + (hh * 0.84) * (r / Math.max(1, rows - 1));
        g.beginPath(); g.moveTo(cx - rx * 0.55, yy); g.lineTo(cx + rx * 0.55, yy); g.stroke();
      }
    }

    // octagon roof
    const r2 = rx * 0.98, r2y = ry * 0.52;
    const oct = (rad, rady, cy2) => {
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 4;
        const x = cx + Math.cos(a) * rad * (Math.abs(Math.cos(a)) > 0.7 ? 1 : 0.86);
        const y = cy2 + Math.sin(a) * rady * (Math.abs(Math.sin(a)) > 0.7 ? 1 : 0.86);
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
    };
    g.fillStyle = roof;
    oct(r2, r2y, topY);
    g.fill();
    g.strokeStyle = 'rgba(14,10,18,0.5)';
    g.lineWidth = Math.max(1, p * 0.3);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.10)';
    oct(r2 * 0.55, r2y * 0.55, topY - r2y * 0.12);
    g.fill();
    const blink = 0.35 + 0.65 * Math.abs(Math.sin(time * 2 + (b.id || 0) * 1.3));
    g.fillStyle = 'rgba(120,210,255,' + blink + ')';
    g.beginPath(); g.arc(cx, topY - r2y * 0.5, Math.max(1.2, p * 0.32), 0, 7); g.fill();

    if (b.hp < b.maxHp) {
      g.strokeStyle = 'rgba(18,12,10,' + (0.3 + (1 - b.hp / b.maxHp) * 0.45) + ')';
      g.lineWidth = Math.max(1, p * 0.28);
      g.beginPath();
      g.moveTo(cx + rx * 0.42, cy + ry * 0.1);
      g.lineTo(cx + rx * 0.12, topY + hh * 0.6);
      g.lineTo(cx - rx * 0.22, topY + hh * 0.85);
      g.stroke();
    }
  }

  /* ── 대형 쇼핑몰 ──────────────────────────────────────── */
  function drawMall(g, b, zone, time) {
    const c = Art.cam, p = c.ppm;
    const left = Art.sx(b.x - b.w / 2), right = Art.sx(b.x + b.w / 2);
    const top = Art.sy(b.y - b.d / 2), bot = Art.sy(b.y + b.d / 2);
    const wpx = right - left, dpx = bot - top;
    if (wpx < 2 || dpx < 2) return;
    if (right < -90 || left > c.W + 90 || bot < -90 || top > c.H + 260) return;
    const col = b.col || 0;
    const hh = b.h * p * (1 - col * 0.9) * 1.1;
    const face = b.face, roof = roofFor(b);

    g.fillStyle = 'rgba(12,10,18,0.24)';
    g.beginPath();
    g.moveTo(left + wpx * 0.06, bot + 3); g.lineTo(right + p * 2.2, bot + 3);
    g.lineTo(right + p * 2.2, bot - hh * 0.2); g.lineTo(left + wpx * 0.06, bot - hh * 0.2);
    g.closePath(); g.fill();

    // body
    g.fillStyle = face;
    g.fillRect(left, bot - hh, wpx, hh);
    const grd = g.createLinearGradient(left, 0, right, 0);
    grd.addColorStop(0, 'rgba(255,255,255,0.14)');
    grd.addColorStop(0.6, 'rgba(255,255,255,0)');
    grd.addColorStop(1, 'rgba(0,0,0,0.2)');
    g.fillStyle = grd; g.fillRect(left, bot - hh, wpx, hh);

    // glass atrium strip + entrance canopy
    g.fillStyle = 'rgba(120,205,235,0.55)';
    g.fillRect(left + wpx * 0.3, bot - hh * 0.92, wpx * 0.4, hh * 0.5);
    g.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 1; i < 5; i++) g.fillRect(left + wpx * (0.3 + 0.4 * i / 5), bot - hh * 0.92, Math.max(1, p * 0.3), hh * 0.5);
    g.fillStyle = 'rgba(30,40,56,0.5)';
    g.fillRect(left + wpx * 0.34, bot - hh * 0.4, wpx * 0.32, hh * 0.38);
    g.fillStyle = b.awning || AWN[(b.id || 0) % 4];
    g.fillRect(left + wpx * 0.26, bot - hh * 0.46, wpx * 0.48, Math.max(2, hh * 0.08));

    // roof deck: parking rows with a few cars
    const rTop = top - hh;
    g.fillStyle = shade(roof, 10);
    g.fillRect(left, rTop, wpx, dpx);
    g.strokeStyle = shade(roof, -30);
    g.lineWidth = Math.max(1, p * 0.24);
    g.strokeRect(left + 1, rTop + 1, wpx - 2, dpx - 2);
    if (p > 1.2) {
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = Math.max(1, p * 0.16);
      for (let i = 1; i < 6; i++) {
        const xx = left + wpx * i / 6;
        g.beginPath(); g.moveTo(xx, rTop + dpx * 0.14); g.lineTo(xx, rTop + dpx * 0.44); g.stroke();
      }
      const cars = ['#e6e9ee', '#cf3b32', '#2f6bb8', '#e0b93a'];
      for (let i = 0; i < 7; i++) {
        g.fillStyle = cars[(i + (b.id || 0)) % 4];
        const cw = Math.max(1.6, wpx / 17), ch = Math.max(1.2, dpx / 20);
        g.fillRect(left + wpx * (0.1 + ((i * 0.13) % 0.8)), rTop + dpx * (0.2 + (i % 2) * 0.16), cw, ch);
      }
    }
    // skylight domes on the roof
    g.fillStyle = 'rgba(150,220,250,0.5)';
    for (let i = 0; i < 3; i++) {
      const x = left + wpx * (0.24 + i * 0.26), y = rTop + dpx * 0.68;
      g.beginPath(); g.ellipse(x, y, Math.max(2, wpx * 0.06), Math.max(1.4, dpx * 0.07), 0, 0, 7); g.fill();
    }

    if (b.hp < b.maxHp) {
      g.strokeStyle = 'rgba(18,12,10,' + (0.3 + (1 - b.hp / b.maxHp) * 0.45) + ')';
      g.lineWidth = Math.max(1, p * 0.26);
      g.beginPath();
      g.moveTo(left + wpx * 0.2, bot - 2);
      g.lineTo(left + wpx * 0.34, bot - hh * 0.5);
      g.lineTo(left + wpx * 0.28, bot - hh * 0.8);
      g.stroke();
    }
    g.strokeStyle = 'rgba(16,12,20,0.5)';
    g.lineWidth = Math.max(1, Math.min(2.4, p * 0.3));
    g.strokeRect(left + 0.5, rTop + 0.5, wpx - 1, bot - rTop - 1);
  }

  /* ── 대형 경기장 ─────────────────────────────────────── */
  function drawStadium(g, b, zone, time) {
    const c = Art.cam, p = c.ppm;
    const cx = Art.sx(b.x), cy = Art.sy(b.y);
    const rx = b.w * p / 2, ry = b.d * p / 2;
    if (cx + rx < -120 || cx - rx > c.W + 120 || cy + ry < -120 || cy - ry > c.H + 200) return;
    const col = b.col || 0;
    const hh = b.h * p * (1 - col * 0.9) * 1.1;
    const face = b.face, roof = roofFor(b);

    g.fillStyle = 'rgba(10,8,16,0.26)';
    g.beginPath(); g.ellipse(cx + rx * 0.1, cy + ry * 0.45, rx * 1.06, ry * 0.55, 0, 0, 7); g.fill();

    // outer bowl wall (front half visible)
    const grd = g.createLinearGradient(cx - rx, 0, cx + rx, 0);
    grd.addColorStop(0, shade(face, -28));
    grd.addColorStop(0.3, shade(face, 16));
    grd.addColorStop(0.7, face);
    grd.addColorStop(1, shade(face, -34));
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
    g.lineTo(cx - rx, cy - hh * 0.9);
    g.ellipse(cx, cy - hh * 0.9, rx, ry, 0, Math.PI, 0, true);
    g.closePath(); g.fill();

    // facade ribs + signage
    if (p > 1) {
      g.strokeStyle = 'rgba(0,0,0,0.16)';
      g.lineWidth = Math.max(1, p * 0.2);
      for (let i = 1; i < 12; i++) {
        const a = Math.PI * i / 12;
        const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - hh * 0.86); g.stroke();
      }
      g.fillStyle = 'rgba(255,240,180,0.55)';
      g.fillRect(cx - rx * 0.26, cy + ry * 0.62 - hh * 0.55, rx * 0.52, Math.max(1.5, hh * 0.14));
    }

    // roof ring
    g.fillStyle = roof;
    g.beginPath();
    g.ellipse(cx, cy - hh * 0.9, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(14,10,18,0.45)';
    g.lineWidth = Math.max(1, p * 0.28);
    g.stroke();

    // field inside the ring
    const irx = rx * 0.66, iry = ry * 0.6;
    g.fillStyle = '#3f7a3a';
    g.beginPath(); g.ellipse(cx, cy - hh * 0.9, irx, iry, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = Math.max(1, p * 0.22);
    g.beginPath(); g.ellipse(cx, cy - hh * 0.9, irx * 0.92, iry * 0.88, 0, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(cx - irx * 0.92, cy - hh * 0.9); g.lineTo(cx + irx * 0.92, cy - hh * 0.9); g.stroke();
    g.beginPath(); g.ellipse(cx, cy - hh * 0.9, irx * 0.22, iry * 0.22, 0, 0, 7); g.stroke();
    // crowd speckle between field and roof edge
    if (p > 1.4) {
      for (let i = 0; i < 26; i++) {
        const a = i / 26 * Math.PI * 2;
        const x = cx + Math.cos(a) * irx * 1.12, y = cy - hh * 0.9 + Math.sin(a) * iry * 1.12;
        g.fillStyle = ['rgba(230,220,200,0.7)', 'rgba(240,180,140,0.65)', 'rgba(160,200,240,0.6)'][i % 3];
        g.fillRect(x, y, Math.max(1, p * 0.4), Math.max(1, p * 0.4));
      }
    }
    // floodlight masts
    for (let i = 0; i < 4; i++) {
      const a = Math.PI * 0.25 + i * Math.PI / 2;
      const x = cx + Math.cos(a) * rx * 0.98, y = cy - hh * 0.9 + Math.sin(a) * ry * 0.98;
      g.strokeStyle = 'rgba(40,42,50,0.85)';
      g.lineWidth = Math.max(1, p * 0.22);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - hh * 0.5); g.stroke();
      g.fillStyle = 'rgba(255,246,210,' + (0.6 + 0.4 * Math.sin(time * 2 + i)) + ')';
      g.fillRect(x - Math.max(1, p * 0.35), y - hh * 0.55, Math.max(2, p * 0.7), Math.max(1, p * 0.4));
    }
    if (b.hp < b.maxHp) {
      g.strokeStyle = 'rgba(18,12,10,' + (0.3 + (1 - b.hp / b.maxHp) * 0.45) + ')';
      g.lineWidth = Math.max(1.5, p * 0.4);
      g.beginPath();
      g.moveTo(cx - rx * 0.3, cy + ry * 0.5);
      g.lineTo(cx - rx * 0.1, cy - hh * 0.4);
      g.lineTo(cx + rx * 0.2, cy - hh * 0.9);
      g.stroke();
    }
  }

  /* gimmick sprites drawn on top of building footprint */
  Art.drawGimmick = function (g, b, zone) {
    const c = Art.cam, p = c.ppm;
    const sx = Art.sx(b.x), sy = Art.sy(b.y + b.d / 2);
    const name = b.kind === 'gas' ? 'prop_gas' : b.kind === 'chem' ? 'prop_chem' : b.kind === 'power' ? 'prop_power' : b.kind === 'food' ? 'prop_foodtruck' : null;
    if (!name || !Art.img[name] || !Art.img[name].width) return;
    const im = Art.img[name];
    const wpx = b.w * p * 1.02;
    const hpx2 = wpx * (im.height / im.width);
    g.save();
    g.globalAlpha = 1;
    g.drawImage(im, sx - wpx / 2, sy - hpx2 * 0.96, wpx, hpx2);
    g.restore();
    if (b.kind === 'food' && !b.dead) {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 300);
      g.fillStyle = 'rgba(255,230,120,' + (0.25 + pulse * 0.3) + ')';
      g.beginPath(); g.arc(sx, sy - hpx2 * 0.55, wpx * 0.16, 0, 7); g.fill();
    }
  };

  /* ── zone landmarks ─────────────────────────────────── */
  Art.drawLandmark = function (g, b, zone, time) {
    if (b.dead) return;
    const c = Art.cam, p = c.ppm;
    const sx = Art.sx(b.x), sy = Art.sy(b.y + b.d / 2);
    if (sx < -160 || sx > c.W + 160 || sy < -320 || sy > c.H + 200) return;
    const H = b.h * p * 1.05;
    const w = b.w * p;
    const col = b.col || 0;
    if (col > 0.9) return;
    const h = H * (1 - col * 0.8);
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath(); g.ellipse(sx + p * 1.2, sy, w * 0.62, w * 0.24, 0, 0, 7); g.fill();
    const ink = 'rgba(18,14,22,0.85)';
    const mark = b.mark || 'crane';

    if (mark === 'crane') {
      const tw = Math.max(2, w * 0.10);
      g.strokeStyle = '#e0a92c'; g.lineWidth = Math.max(1.5, tw);
      g.beginPath(); g.moveTo(sx - tw, sy); g.lineTo(sx - tw * 0.5, sy - h); g.stroke();
      g.beginPath(); g.moveTo(sx + tw, sy); g.lineTo(sx + tw * 0.5, sy - h); g.stroke();
      g.lineWidth = Math.max(1, tw * 0.5);
      for (let i = 0; i < 6; i++) {
        const y1 = sy - h * (i / 6), y2 = sy - h * ((i + 1) / 6);
        g.beginPath(); g.moveTo(sx - tw, y1); g.lineTo(sx + tw, y2); g.stroke();
      }
      g.strokeStyle = ink; g.lineWidth = Math.max(1, tw * 0.4);
      g.strokeRect(sx - tw * 1.4, sy - h - tw, tw * 2.8, tw * 2);
      g.strokeStyle = '#e0a92c'; g.lineWidth = Math.max(1.5, tw * 0.8);
      g.beginPath(); g.moveTo(sx, sy - h); g.lineTo(sx + w * 0.95, sy - h * 0.98); g.stroke();
      g.beginPath(); g.moveTo(sx, sy - h); g.lineTo(sx - w * 0.35, sy - h * 0.99); g.stroke();
      g.strokeStyle = ink; g.lineWidth = Math.max(1, tw * 0.35);
      g.beginPath(); g.moveTo(sx + w * 0.7, sy - h * 0.98); g.lineTo(sx + w * 0.7, sy - h * 0.55); g.stroke();
      g.fillStyle = '#cf3a2b';
      g.fillRect(sx + w * 0.7 - tw, sy - h * 0.55, tw * 2, tw * 2.4);
      g.fillStyle = '#f5c542';
      g.fillRect(sx - w * 0.42, sy - h * 0.2, w * 0.28, w * 0.2);
      g.fillStyle = 'rgba(18,14,22,0.5)';
      g.fillRect(sx - w * 0.42, sy - h * 0.2, w * 0.28, Math.max(1, p * 0.6));
    } else if (mark === 'ship') {
      /* 정박한 컨테이너선 — 선수 방향(위)이 뱃머리 */
      const L = h * 1.05, W2 = w * 0.42;
      g.fillStyle = '#26333d';
      g.beginPath();
      g.moveTo(sx, sy - L * 0.62);
      g.lineTo(sx + W2, sy - L * 0.34);
      g.lineTo(sx + W2 * 0.92, sy + L * 0.36);
      g.lineTo(sx - W2 * 0.92, sy + L * 0.36);
      g.lineTo(sx - W2, sy - L * 0.34);
      g.closePath(); g.fill();
      g.strokeStyle = ink; g.lineWidth = Math.max(1, p * 0.34); g.stroke();
      // deck
      g.fillStyle = '#54666f';
      g.beginPath();
      g.moveTo(sx, sy - L * 0.5);
      g.lineTo(sx + W2 * 0.76, sy - L * 0.28);
      g.lineTo(sx + W2 * 0.7, sy + L * 0.28);
      g.lineTo(sx - W2 * 0.7, sy + L * 0.28);
      g.lineTo(sx - W2 * 0.76, sy - L * 0.28);
      g.closePath(); g.fill();
      // container stacks
      const cols = ['#c9532f', '#2f6bb8', '#d8b23a', '#3a9a6c', '#b8b2a4', '#8a4fa8'];
      const cw = W2 * 0.34, ch = L * 0.12;
      for (let r = 0; r < 5; r++) {
        for (let i = -1; i <= 1; i++) {
          if ((r + i) % 4 === 3) continue;
          g.fillStyle = cols[(r * 3 + i + 6) % cols.length];
          g.fillRect(sx + i * cw * 1.16 - cw / 2, sy - L * 0.3 + r * ch * 1.1, cw, ch);
          g.fillStyle = 'rgba(0,0,0,0.22)';
          g.fillRect(sx + i * cw * 1.16 - cw / 2, sy - L * 0.3 + r * ch * 1.1 + ch * 0.78, cw, ch * 0.22);
        }
      }
      // bridge tower at the stern
      g.fillStyle = '#e8e6dc';
      g.fillRect(sx - W2 * 0.42, sy + L * 0.06, W2 * 0.84, L * 0.14);
      g.fillStyle = 'rgba(30,40,56,0.65)';
      for (let i = 0; i < 4; i++) g.fillRect(sx - W2 * 0.36 + i * W2 * 0.2, sy + L * 0.1, W2 * 0.12, L * 0.05);
      g.fillStyle = 'rgba(255,90,70,' + (0.4 + 0.4 * Math.sin(time * 3 + b.id)) + ')';
      g.beginPath(); g.arc(sx, sy - L * 0.62, Math.max(1.2, p * 0.34), 0, 7); g.fill();
    } else if (mark === 'holo') {
      /* 홀로그램 타워: 기둥 위에 거대한 네온 패널과 떠 있는 괴수 형상 */
      const tw = Math.max(2, w * 0.16);
      g.fillStyle = '#2a2440';
      g.fillRect(sx - tw, sy - h * 0.72, tw * 2, h * 0.72);
      g.strokeStyle = ink; g.lineWidth = Math.max(1, p * 0.3);
      g.strokeRect(sx - tw, sy - h * 0.72, tw * 2, h * 0.72);
      g.strokeStyle = 'rgba(120,240,255,0.5)';
      g.lineWidth = Math.max(1, p * 0.2);
      for (let i = 1; i < 5; i++) {
        g.beginPath(); g.moveTo(sx - tw, sy - h * 0.72 * i / 5); g.lineTo(sx + tw, sy - h * 0.72 * i / 5); g.stroke();
      }
      const pw = w * 1.9, ph = h * 0.58;
      const px = sx - pw / 2, py = sy - h - ph * 0.12;
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.4 + b.id);
      g.fillStyle = 'rgba(30,18,54,0.82)';
      g.fillRect(px, py, pw, ph);
      const grd = g.createLinearGradient(px, py, px + pw, py + ph);
      grd.addColorStop(0, 'rgba(255,70,170,' + (0.30 + pulse * 0.22) + ')');
      grd.addColorStop(1, 'rgba(80,230,255,' + (0.24 + pulse * 0.2) + ')');
      g.fillStyle = grd; g.fillRect(px, py, pw, ph);
      // scanlines
      g.fillStyle = 'rgba(255,255,255,0.10)';
      const sl = Math.max(2, ph / 9);
      for (let i = 0; i < 9; i++) {
        const yy = py + ((i * sl + time * 14) % ph);
        g.fillRect(px, yy, pw, Math.max(1, ph * 0.02));
      }
      // floating kaiju glyph
      const gx = sx, gy = py + ph * 0.55, gs = ph * 0.3;
      g.fillStyle = 'rgba(255,255,255,' + (0.55 + pulse * 0.35) + ')';
      g.beginPath();
      g.moveTo(gx - gs * 0.5, gy + gs * 0.5);
      g.lineTo(gx - gs * 0.34, gy - gs * 0.2);
      g.lineTo(gx - gs * 0.1, gy - gs * 0.62);
      g.lineTo(gx + gs * 0.14, gy - gs * 0.3);
      g.lineTo(gx + gs * 0.42, gy - gs * 0.56);
      g.lineTo(gx + gs * 0.5, gy + gs * 0.5);
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,90,190,' + (0.6 + pulse * 0.4) + ')';
      g.lineWidth = Math.max(1.4, p * 0.5);
      g.strokeRect(px, py, pw, ph);
      g.fillStyle = 'rgba(80,230,255,' + (0.12 + pulse * 0.18) + ')';
      g.beginPath(); g.ellipse(sx, sy, pw * 0.55, pw * 0.2, 0, 0, 7); g.fill();
    } else if (mark === 'billboard') {
      const bw = w * 1.15, bh = Math.min(h * 0.55, w * 0.8);
      g.strokeStyle = ink; g.lineWidth = Math.max(2, p * 0.5);
      g.beginPath(); g.moveTo(sx - bw * 0.3, sy); g.lineTo(sx - bw * 0.3, sy - h * 0.55); g.stroke();
      g.beginPath(); g.moveTo(sx + bw * 0.3, sy); g.lineTo(sx + bw * 0.3, sy - h * 0.55); g.stroke();
      g.fillStyle = '#1b1428';
      g.fillRect(sx - bw / 2, sy - h * 0.55 - bh, bw, bh);
      const pulse = 0.55 + 0.45 * Math.sin(time * 2.2 + b.id);
      g.strokeStyle = 'rgba(255,90,170,' + (0.5 + pulse * 0.5) + ')';
      g.lineWidth = Math.max(1.5, p * 0.6);
      g.strokeRect(sx - bw / 2, sy - h * 0.55 - bh, bw, bh);
      g.fillStyle = 'rgba(90,240,220,' + (0.25 + pulse * 0.35) + ')';
      g.fillRect(sx - bw * 0.3, sy - h * 0.55 - bh * 0.68, bw * 0.6, bh * 0.2);
      g.fillStyle = 'rgba(255,220,120,' + (0.2 + pulse * 0.3) + ')';
      g.fillRect(sx - bw * 0.36, sy - h * 0.55 - bh * 0.34, bw * 0.72, bh * 0.12);
    } else if (mark === 'stack') {
      const sw = w * 0.26;
      g.fillStyle = '#b9b3a6';
      g.beginPath();
      g.moveTo(sx - sw, sy); g.lineTo(sx - sw * 0.62, sy - h); g.lineTo(sx + sw * 0.62, sy - h); g.lineTo(sx + sw, sy); g.closePath(); g.fill();
      g.strokeStyle = ink; g.lineWidth = Math.max(1.2, p * 0.35); g.stroke();
      g.fillStyle = '#cf3a2b';
      for (let i = 0; i < 3; i++) {
        const yy = sy - h * (0.30 + i * 0.22);
        g.fillRect(sx - sw * (1 - i * 0.09), yy, sw * 2 * (1 - i * 0.09), Math.max(2, p * 1.1));
      }
      g.fillStyle = 'rgba(230,225,215,0.55)';
      for (let i = 0; i < 3; i++) {
        const t2 = (time * 0.35 + i * 0.33 + b.id * 0.1) % 1;
        g.beginPath();
        g.arc(sx + Math.sin(t2 * 6 + i) * sw * 0.8, sy - h - t2 * h * 0.35, sw * (0.5 + t2 * 0.9), 0, 7);
        g.fill();
      }
    } else if (mark === 'cooling') {
      /* 쌍곡면 냉각탑 */
      const bw = w * 0.62, tw = w * 0.34;
      const grd = g.createLinearGradient(sx - bw, 0, sx + bw, 0);
      grd.addColorStop(0, '#8d8880'); grd.addColorStop(0.35, '#d8d2c6'); grd.addColorStop(1, '#8a857c');
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(sx - bw, sy);
      g.bezierCurveTo(sx - bw * 0.5, sy - h * 0.5, sx - tw, sy - h * 0.82, sx - tw, sy - h);
      g.lineTo(sx + tw, sy - h);
      g.bezierCurveTo(sx + tw, sy - h * 0.82, sx + bw * 0.5, sy - h * 0.5, sx + bw, sy);
      g.closePath(); g.fill();
      g.strokeStyle = ink; g.lineWidth = Math.max(1.2, p * 0.36); g.stroke();
      g.strokeStyle = 'rgba(70,66,60,0.35)';
      g.lineWidth = Math.max(1, p * 0.2);
      for (let i = 1; i < 4; i++) {
        const yy = sy - h * i / 4;
        const kk = 1 - Math.abs(i / 4 - 0.5) * 0.7;
        g.beginPath(); g.moveTo(sx - bw * kk, yy); g.lineTo(sx + bw * kk, yy); g.stroke();
      }
      g.fillStyle = 'rgba(232,228,220,0.5)';
      for (let i = 0; i < 4; i++) {
        const t2 = (time * 0.22 + i * 0.26 + b.id * 0.1) % 1;
        g.beginPath();
        g.arc(sx + Math.sin(t2 * 5 + i) * tw * 1.3, sy - h - t2 * h * 0.45, tw * (0.6 + t2 * 1.5), 0, 7);
        g.fill();
      }
      g.fillStyle = 'rgba(255,90,70,' + (0.35 + 0.4 * Math.sin(time * 3.4 + b.id)) + ')';
      g.beginPath(); g.arc(sx, sy - h - Math.max(1, p * 0.4), Math.max(1, p * 0.32), 0, 7); g.fill();
    } else if (mark === 'spire') {
      /* 수도 초고층 랜드마크: 세트백 + 첨탑 */
      const b0 = w * 0.62;
      g.fillStyle = '#c8d2da';
      g.beginPath();
      g.moveTo(sx - b0, sy); g.lineTo(sx - b0 * 0.78, sy - h * 0.62);
      g.lineTo(sx + b0 * 0.78, sy - h * 0.62); g.lineTo(sx + b0, sy); g.closePath(); g.fill();
      g.strokeStyle = ink; g.lineWidth = Math.max(1.2, p * 0.34); g.stroke();
      // glass rows
      g.fillStyle = 'rgba(80,140,190,0.55)';
      for (let i = 0; i < 8; i++) {
        const yy = sy - h * (0.08 + i * 0.066);
        const kk = 1 - i * 0.05;
        g.fillRect(sx - b0 * 0.8 * kk, yy, b0 * 1.6 * kk, Math.max(1, h * 0.026));
      }
      // upper tower
      g.fillStyle = '#e2e9ee';
      g.beginPath();
      g.moveTo(sx - b0 * 0.5, sy - h * 0.62); g.lineTo(sx - b0 * 0.3, sy - h * 0.9);
      g.lineTo(sx + b0 * 0.3, sy - h * 0.9); g.lineTo(sx + b0 * 0.5, sy - h * 0.62);
      g.closePath(); g.fill();
      g.strokeStyle = ink; g.lineWidth = Math.max(1, p * 0.3); g.stroke();
      // spire
      g.strokeStyle = '#9fb2c0'; g.lineWidth = Math.max(1.4, p * 0.4);
      g.beginPath(); g.moveTo(sx, sy - h * 0.9); g.lineTo(sx, sy - h * 1.18); g.stroke();
      g.fillStyle = 'rgba(255,90,80,' + (0.5 + 0.5 * Math.sin(time * 2.6 + b.id)) + ')';
      g.beginPath(); g.arc(sx, sy - h * 1.18, Math.max(1.2, p * 0.34), 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.25)';
      g.lineWidth = Math.max(1, p * 0.2);
      g.beginPath(); g.moveTo(sx - b0 * 0.9, sy - h * 0.02); g.lineTo(sx - b0 * 0.7, sy - h * 0.6); g.stroke();
    } else if (mark === 'dome') {
      /* 구형 레이더 돔 */
      const dw = w * 0.72;
      g.fillStyle = '#6f7a68';
      g.fillRect(sx - dw, sy - h * 0.42, dw * 2, h * 0.42);
      g.strokeStyle = ink; g.lineWidth = Math.max(1.2, p * 0.32);
      g.strokeRect(sx - dw, sy - h * 0.42, dw * 2, h * 0.42);
      const grd = g.createRadialGradient(sx - dw * 0.3, sy - h * 0.85, dw * 0.2, sx, sy - h * 0.62, dw * 1.05);
      grd.addColorStop(0, '#e8ece6'); grd.addColorStop(1, '#9aa598');
      g.fillStyle = grd;
      g.beginPath();
      g.ellipse(sx, sy - h * 0.42, dw, h * 0.62, 0, Math.PI, 0);
      g.closePath(); g.fill();
      g.strokeStyle = ink; g.lineWidth = Math.max(1, p * 0.3); g.stroke();
      g.strokeStyle = 'rgba(70,80,66,0.35)';
      g.lineWidth = Math.max(1, p * 0.2);
      g.beginPath(); g.ellipse(sx, sy - h * 0.42, dw * 0.62, h * 0.44, 0, Math.PI, 0); g.stroke();
      g.beginPath(); g.ellipse(sx, sy - h * 0.42, dw * 0.3, h * 0.6, 0, Math.PI, 0); g.stroke();
      // support struts
      g.strokeStyle = 'rgba(60,70,58,0.6)';
      g.lineWidth = Math.max(1, p * 0.24);
      for (let i = -1; i <= 1; i += 2) {
        g.beginPath(); g.moveTo(sx + i * dw * 0.8, sy); g.lineTo(sx + i * dw * 0.5, sy - h * 0.5); g.stroke();
      }
      // rotating dish antenna beside the dome
      const ang = time * 0.8 + b.id;
      const ax = sx + dw * 1.12, ay = sy - h * 0.5;
      g.strokeStyle = ink; g.lineWidth = Math.max(1, p * 0.26);
      g.beginPath(); g.moveTo(ax, sy); g.lineTo(ax, ay); g.stroke();
      g.save(); g.translate(ax, ay); g.rotate(Math.sin(ang) * 0.5);
      g.fillStyle = '#dfe6ec';
      g.beginPath(); g.ellipse(0, 0, dw * 0.32, dw * 0.12, 0, 0, 7); g.fill();
      g.strokeStyle = ink; g.lineWidth = Math.max(1, p * 0.24); g.stroke();
      g.restore();
      g.fillStyle = 'rgba(255,70,60,' + (0.4 + 0.4 * Math.sin(time * 4 + b.id)) + ')';
      g.beginPath(); g.arc(sx, sy - h * 1.04, Math.max(1.2, p * 0.3), 0, 7); g.fill();
    } else {
      /* radar mast (fallback) */
      const mw = Math.max(2, w * 0.14);
      g.fillStyle = '#7c8694';
      g.fillRect(sx - mw, sy - h, mw * 2, h);
      g.strokeStyle = ink; g.lineWidth = Math.max(1, p * 0.3); g.strokeRect(sx - mw, sy - h, mw * 2, h);
      const ang = time * 0.6 + b.id;
      g.save();
      g.translate(sx, sy - h + mw * 2);
      g.rotate(Math.sin(ang) * 0.18);
      g.fillStyle = '#dfe6ec';
      g.beginPath(); g.ellipse(0, 0, w * 0.62, w * 0.26, 0.4, 0, 7); g.fill();
      g.strokeStyle = ink; g.lineWidth = Math.max(1, p * 0.3); g.stroke();
      g.fillStyle = '#8d98a4';
      g.beginPath(); g.ellipse(0, 0, w * 0.2, w * 0.1, 0.4, 0, 7); g.fill();
      g.restore();
      g.fillStyle = 'rgba(255,70,60,' + (0.4 + 0.4 * Math.sin(time * 4 + b.id)) + ')';
      g.beginPath(); g.arc(sx, sy - h - mw * 2, Math.max(1.4, p * 0.4), 0, 7); g.fill();
    }
    // damage cracks
    if (b.hp < b.maxHp) {
      g.strokeStyle = 'rgba(18,12,10,' + (0.3 + (1 - b.hp / b.maxHp) * 0.45) + ')';
      g.lineWidth = Math.max(1, p * 0.3);
      g.beginPath(); g.moveTo(sx - w * 0.2, sy); g.lineTo(sx + w * 0.1, sy - h * 0.4); g.lineTo(sx - w * 0.05, sy - h * 0.7); g.stroke();
    }
    g.restore();
  };

  /* ── props ─────────────────────────────────────────── */
  Art.drawProp = function (g, pr, zone) {
    if (pr.dead) return;
    const c = Art.cam, p = c.ppm;
    const x = Art.sx(pr.x), y = Art.sy(pr.y);
    if (x < -40 || x > c.W + 40 || y < -40 || y > c.H + 60) return;
    const s = pr.r * p;
    if (s < 1.2) return;
    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(0,0,0,0.20)';
    g.beginPath(); g.ellipse(1, 1, s * 0.9, s * 0.42, 0, 0, 7); g.fill();
    if (pr.kind === 'tree') {
      g.fillStyle = '#5b3d27';
      g.fillRect(-s * 0.09, -s * 0.1, s * 0.18, s * 0.55);
      g.fillStyle = pr.c2 || '#3f7a3a';
      g.beginPath(); g.arc(0, -s * 0.28, s * 0.78, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.beginPath(); g.arc(-s * 0.24, -s * 0.5, s * 0.3, 0, 7); g.fill();
    } else if (pr.kind === 'lamp') {
      g.fillStyle = '#3a3a44';
      g.fillRect(-s * 0.07, -s * 1.5, s * 0.14, s * 1.55);
      g.fillStyle = '#ffe9a8';
      g.beginPath(); g.arc(0, -s * 1.6, s * 0.24, 0, 7); g.fill();
    } else if (pr.kind === 'kiosk') {
      g.fillStyle = pr.c1 || '#d86a3a';
      g.fillRect(-s, -s * 0.9, s * 2, s * 0.95);
      g.fillStyle = '#f4e6c8';
      g.fillRect(-s, -s * 1.15, s * 2, s * 0.3);
    } else if (pr.kind === 'tanker') {
      g.fillStyle = pr.c1 || '#c9cdd4';
      rr(g, -s, -s * 0.55, s * 2, s * 1.05, s * 0.3); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.2)';
      g.fillRect(-s * 0.85, -s * 0.18, s * 1.7, s * 0.16);
    } else {
      // car / bus : top-down-ish with body + roof
      const len = s * (pr.kind === 'bus' ? 2.7 : 2.1), wid = s * (pr.kind === 'bus' ? 1.15 : 1.15);
      g.rotate(pr.rot || 0);
      g.fillStyle = pr.c1 || '#e0e4ea';
      rr(g, -len / 2, -wid / 2, len, wid, s * 0.28); g.fill();
      g.fillStyle = 'rgba(30,38,52,0.78)';
      rr(g, -len * 0.22, -wid * 0.32, len * 0.34, wid * 0.64, s * 0.14); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.28)';
      g.fillRect(-len * 0.44, -wid * 0.38, len * 0.14, wid * 0.76);
      if (pr.kind === 'bus') {
        g.fillStyle = 'rgba(255,230,140,0.5)';
        g.fillRect(len * 0.18, -wid * 0.3, len * 0.24, wid * 0.6);
      }
    }
    g.restore();
  };

  /* ── monsters ──────────────────────────────────────── */
  /* 한 장 스프라이트 위에 보행 리듬(좌우 발구름·상체 기울기·착지 압축)과
     포효·강타·발톱 모션을 캔버스로 얹는다 */
  Art.kaijuSprite = function (g, pl, time) {
    const c = Art.cam, p = c.ppm;
    const def = K.KAIJU.find((k) => k.id === pl.kaijuId) || K.KAIJU[0];
    const im = Art.img[def.sprite];
    const hr = K.TIERS[pl.tier - 1];
    const sy = Art.sy(pl.y + pl.r * 0.55);
    const sx = Art.sx(pl.x);
    const hpx3 = Math.min(hr.m * p * 1.4, c.H * 0.66);
    const wpx3 = im && im.width ? hpx3 * (im.width / im.height) : hpx3 * 0.8;

    const ph = pl.stepT || 0;
    const swing = Math.sin(ph * Math.PI * 2);
    const impact = Math.abs(Math.cos(ph * Math.PI * 2));
    const gait = pl.moving ? 1 : 0.14;
    const side = pl.stepSide || 1;
    const roar = pl.roarT > 0 ? Math.sin((1 - pl.roarT / 0.62) * Math.PI) : 0;
    const lunge = pl.atkAnim > 0 ? Math.sin((1 - pl.atkAnim / 0.3) * Math.PI) : 0;
    let jump = 0;
    if (pl.stompAnim > 0) {
      const q = 1 - pl.stompAnim / 0.5;
      jump = q < 0.34 ? Math.sin((q / 0.34) * Math.PI / 2) * 0.26 : Math.max(0, 0.26 - ((q - 0.34) / 0.3) * 0.34);
    }

    // body shadow (shrinks while airborne)
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.beginPath();
    g.ellipse(sx, sy, pl.r * p * 1.05 * (1 - jump * 0.32), pl.r * p * 0.45 * (1 - jump * 0.32), 0, 0, 7);
    g.fill();

    // alternating feet pads — one plants, the other lifts
    const fxr = -pl.faceY, fyr = pl.faceX;
    for (let i = -1; i <= 1; i += 2) {
      const lift = (i === side ? Math.max(0, swing) : Math.max(0, -swing)) * 0.42 * gait;
      const wx = pl.x + fxr * i * pl.r * 0.46 + pl.faceX * pl.r * 0.16;
      const wy = pl.y + fyr * i * pl.r * 0.46 + pl.faceY * pl.r * 0.16;
      const ax = Art.sx(wx), ay = Art.sy(wy);
      g.fillStyle = 'rgba(24,20,30,' + Math.max(0.03, 0.155 - lift * 0.09) + ')';
      g.beginPath();
      g.ellipse(ax, ay - lift * pl.r * p * 0.34, pl.r * p * (0.36 - lift * 0.1), pl.r * p * (0.18 - lift * 0.05), 0, 0, 7);
      g.fill();
    }

    g.save();
    g.translate(sx, sy);
    const lean = (pl.tilt || 0) + lunge * 0.11 * pl.dir + roar * 0.04 * pl.dir;
    g.rotate(swing * 0.032 * gait + lean);
    const sqY = 1 - impact * 0.042 * gait + roar * 0.055 - jump * 0.05;
    const sqX = 1 + impact * 0.045 * gait - roar * 0.028 + lunge * 0.035;
    g.scale(pl.dir * sqX, sqY);
    g.translate(swing * hpx3 * 0.012 * gait, -jump * hpx3 - Math.abs(swing) * hpx3 * 0.02 * gait - roar * hpx3 * 0.028);
    if (im && im.width) {
      g.drawImage(im, -wpx3 / 2, -hpx3, wpx3, hpx3);
    } else {
      g.fillStyle = def.tint;
      rr(g, -wpx3 * 0.3, -hpx3, wpx3 * 0.6, hpx3, wpx3 * 0.14); g.fill();
    }
    // mutation glow overlays
    const mut = K.META.muts;
    if (mut.reactor) {
      const r = hpx3 * (0.03 + mut.reactor * 0.008);
      const a = 0.35 + 0.25 * Math.sin(time * 4);
      g.fillStyle = 'rgba(80,255,220,' + a + ')';
      g.beginPath(); g.arc(0, -hpx3 * 0.55, r, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,' + (a * 0.7) + ')';
      g.beginPath(); g.arc(0, -hpx3 * 0.55, r * 0.45, 0, 7); g.fill();
    }
    if (mut.scale) {
      g.strokeStyle = 'rgba(255,236,170,0.55)';
      g.lineWidth = Math.max(1, hpx3 * 0.012);
      for (let i = 0; i < Math.min(5, mut.scale); i++) {
        g.beginPath();
        g.arc(0, -hpx3 * (0.3 + i * 0.1), wpx3 * (0.3 - i * 0.03), Math.PI * 0.15, Math.PI * 0.85);
        g.stroke();
      }
    }
    if (mut.claw) {
      g.strokeStyle = 'rgba(255,90,60,0.7)';
      g.lineWidth = Math.max(1, hpx3 * 0.014);
      for (let i = 0; i < Math.min(5, mut.claw); i++) {
        const a0 = -0.5 - i * 0.16;
        g.beginPath();
        g.moveTo(wpx3 * 0.18, -hpx3 * 0.12);
        g.lineTo(wpx3 * (0.34 + i * 0.03), -hpx3 * 0.12 + Math.sin(a0) * hpx3 * 0.1);
        g.stroke();
      }
    }
    if (mut.tail) {
      g.strokeStyle = 'rgba(255,255,255,0.25)';
      g.lineWidth = Math.max(1, hpx3 * 0.02);
      g.beginPath();
      g.moveTo(-wpx3 * 0.32, -hpx3 * 0.2);
      g.quadraticCurveTo(-wpx3 * (0.55 + mut.tail * 0.04), -hpx3 * 0.16, -wpx3 * (0.7 + mut.tail * 0.05), -hpx3 * 0.3);
      g.stroke();
    }
    g.restore();

    // roar: head lifts, muzzle shockwave + glow
    if (roar > 0.04) {
      const hx = sx + pl.dir * wpx3 * 0.16, hy = sy - hpx3 * 0.88;
      g.strokeStyle = 'rgba(140,240,255,' + (roar * 0.55) + ')';
      g.lineWidth = Math.max(1.4, hpx3 * 0.014);
      g.beginPath(); g.arc(hx, hy, hpx3 * (0.06 + (1 - roar) * 0.3), 0, 7); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,' + (roar * 0.4) + ')';
      g.beginPath(); g.arc(hx, hy, hpx3 * (0.04 + (1 - roar) * 0.18), 0, 7); g.stroke();
      g.fillStyle = 'rgba(210,255,255,' + (roar * 0.55) + ')';
      g.beginPath(); g.arc(hx, hy, hpx3 * 0.045, 0, 7); g.fill();
    }
    // claw swipe on contact with a too-big building
    if (lunge > 0.04) {
      const ax0 = sx + pl.dir * wpx3 * 0.46, ay0 = sy - hpx3 * 0.26;
      g.strokeStyle = 'rgba(255,240,200,' + (lunge * 0.85) + ')';
      g.lineWidth = Math.max(1.5, hpx3 * 0.022);
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.arc(ax0, ay0 + (i - 1) * hpx3 * 0.09, hpx3 * (0.17 + i * 0.035), -0.85, 0.65);
        g.stroke();
      }
    }

    // tier ring
    g.strokeStyle = 'rgba(255,225,120,' + (0.18 + 0.1 * Math.sin(time * 3)) + ')';
    g.lineWidth = Math.max(1, p * 0.35);
    g.beginPath(); g.ellipse(sx, sy, pl.r * p * 1.15, pl.r * p * 0.5, 0, 0, 7); g.stroke();
  };

  Art.enemySprite = function (g, e, time) {
    const c = Art.cam, p = c.ppm;
    const def = e.boss ? K.BOSSES[e.type] : K.ENEMIES[e.type];
    if (!def) return;
    const im = Art.img[def.sprite];
    const total = e.boss ? e.r * 2.2 : e.r * 2.5;
    const wpx4 = total * p * (e.boss && def.scale ? def.scale : 1);
    const sx = Art.sx(e.x), sy = Art.sy(e.y + e.r * 0.4);
    if (sx < -120 || sx > c.W + 120 || sy < -160 || sy > c.H + 140) return;
    const hpx4 = im && im.width ? wpx4 * (im.height / im.width) : wpx4 * 0.7;
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.24)';
    const sh = e.type === 'heli' ? 0.55 : 1;
    g.beginPath(); g.ellipse(sx, sy + (e.type === 'heli' ? e.r * p * 0.9 : 0), e.r * p * 1.0 * sh, e.r * p * 0.42 * sh, 0, 0, 7); g.fill();
    g.translate(sx, sy - (e.type === 'heli' ? e.r * p * 1.1 : 0));
    if (e.boss) {
      // 보스는 3/4 뷰 일러스트라 회전시키지 않고 좌우만 뒤집는다
      const face = Math.cos(e.angle || 0) >= 0 ? 1 : -1;
      g.scale(face, 1);
    } else if (e.angle) g.rotate(e.angle);
    if (im && im.width) g.drawImage(im, -wpx4 / 2, -hpx4 * 0.92, wpx4, hpx4);
    g.restore();
    if (e.hitT > 0) {
      g.fillStyle = 'rgba(255,255,255,' + (e.hitT * 0.5) + ')';
      g.beginPath(); g.ellipse(sx, sy - e.r * p * 0.5, e.r * p, e.r * p * 0.8, 0, 0, 7); g.fill();
    }
  };

  /* ── fx ────────────────────────────────────────────── */
  Art.drawOrb = function (g, o, time) {
    const c = Art.cam, p = c.ppm;
    const x = Art.sx(o.x), y = Art.sy(o.y) - Math.sin(time * 4 + o.seed) * p * 2.2 - p * 2;
    const r = Math.max(1.4, p * o.r);
    g.fillStyle = 'rgba(90,255,215,0.20)';
    g.beginPath(); g.arc(x, y, r * 2.1, 0, 7); g.fill();
    g.fillStyle = '#5fffd6';
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = '#eafff8';
    g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, 7); g.fill();
  };

  Art.drawParticles = function (g, parts) {
    const c = Art.cam, p = c.ppm;
    for (const q of parts) {
      const x = Art.sx(q.x), y = Art.sy(q.y) - q.z * p;
      if (x < -30 || x > c.W + 30 || y < -30 || y > c.H + 30) continue;
      const a = Math.max(0, q.life / q.max);
      g.globalAlpha = a;
      if (q.kind === 'dust') {
        g.fillStyle = q.color || 'rgba(210,200,180,0.55)';
        g.beginPath(); g.arc(x, y, q.size * p * (1.6 - a * 0.6), 0, 7); g.fill();
      } else if (q.kind === 'ring') {
        g.strokeStyle = q.color || 'rgba(255,255,255,0.7)';
        g.lineWidth = Math.max(1, p * 0.5 * a);
        g.beginPath(); g.ellipse(x, y, q.size * p * (2 - a), q.size * p * 0.55 * (2 - a), 0, 0, 7); g.stroke();
      } else if (q.kind === 'spark') {
        g.strokeStyle = q.color || 'rgba(255,200,90,0.9)';
        g.lineWidth = Math.max(1, p * 0.3);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - q.vx * p * 0.06, y + q.vz * p * 0.06); g.stroke();
      } else {
        g.fillStyle = q.color || 'rgba(150,140,130,0.9)';
        g.save(); g.translate(x, y); g.rotate(q.rot || 0);
        g.fillRect(-q.size * p * 0.5, -q.size * p * 0.35, q.size * p, q.size * p * 0.7);
        g.restore();
      }
    }
    g.globalAlpha = 1;
  };

  Art.drawTelegraphs = function (g, list, time) {
    const c = Art.cam, p = c.ppm;
    for (const t of list) {
      const k = t.max ? Math.min(1, 1 - t.t / t.max) : 0.5;
      const a = 0.17 + 0.19 * (0.5 + 0.5 * Math.sin(time * 15)) + k * 0.14;
      if (t.kind === 'circle') {
        const x = Art.sx(t.x), y = Art.sy(t.y), r = t.r * p;
        g.fillStyle = 'rgba(255,52,40,' + a + ')';
        g.beginPath(); g.ellipse(x, y, r, r * 0.55, 0, 0, 7); g.fill();
        g.strokeStyle = 'rgba(255,80,60,0.95)';
        g.lineWidth = Math.max(1.2, p * 0.4);
        g.beginPath(); g.ellipse(x, y, r, r * 0.55, 0, 0, 7); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,0.6)';
        g.beginPath(); g.ellipse(x, y, r * k, r * 0.55 * k, 0, 0, 7); g.stroke();
      } else if (t.kind === 'arc') {
        const x = Art.sx(t.x), y = Art.sy(t.y), R = t.r * p;
        const sy2 = 0.55;
        g.beginPath();
        g.moveTo(x, y);
        g.ellipse(x, y, R, R * sy2, 0, t.ang - t.spread, t.ang + t.spread);
        g.closePath();
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = 'rgba(200,30,18,' + (0.34 + 0.18 * (0.5 + 0.5 * Math.sin(time * 15))) + ')';
        g.fill();
        g.restore();
        // radial hatch so the sector reads as a firing fan
        g.save();
        g.globalAlpha = 0.35 + 0.25 * k;
        g.strokeStyle = 'rgba(255,96,70,0.8)';
        g.lineWidth = Math.max(1, p * 0.18);
        for (let i = 1; i < 6; i++) {
          const aa = t.ang - t.spread + (2 * t.spread) * i / 6;
          g.beginPath();
          g.moveTo(x + Math.cos(aa) * R * 0.12, y + Math.sin(aa) * R * sy2 * 0.12);
          g.lineTo(x + Math.cos(aa) * R, y + Math.sin(aa) * R * sy2);
          g.stroke();
        }
        g.restore();
        g.strokeStyle = 'rgba(255,92,64,0.95)';
        g.lineWidth = Math.max(1.4, p * 0.45);
        g.stroke();
        // 밖으로 뻗는 경계선 + 차오르는 안쪽 호
        g.strokeStyle = 'rgba(255,255,255,' + (0.3 + 0.45 * k) + ')';
        g.lineWidth = Math.max(1, p * 0.34);
        for (let s = -1; s <= 1; s += 2) {
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + Math.cos(t.ang + s * t.spread) * R, y + Math.sin(t.ang + s * t.spread) * R * sy2);
          g.stroke();
        }
        g.beginPath();
        g.ellipse(x, y, R * (0.18 + 0.82 * k), R * sy2 * (0.18 + 0.82 * k), 0, t.ang - t.spread, t.ang + t.spread);
        g.stroke();
      } else {
        const x1 = Art.sx(t.x), y1 = Art.sy(t.y), x2 = Art.sx(t.x2), y2 = Art.sy(t.y2);
        const wpx = Math.max(1.6, p * (t.w || 1.6));
        g.strokeStyle = 'rgba(255,66,48,' + (a + 0.2) + ')';
        g.lineWidth = wpx;
        g.lineCap = 'butt';
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        g.strokeStyle = 'rgba(255,140,90,0.6)';
        g.lineWidth = Math.max(1, wpx * 0.32);
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        // 진행률만큼 밝게 채워지는 중심선
        g.strokeStyle = 'rgba(255,235,210,' + (0.25 + 0.5 * k) + ')';
        g.lineWidth = Math.max(1, wpx * 0.28);
        g.beginPath();
        g.moveTo(x1, y1);
        g.lineTo(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k);
        g.stroke();
        // 셰브런: 어느 쪽이 위험한지 읽히게
        if (t.chev) {
          const L = Math.hypot(x2 - x1, y2 - y1) || 1;
          const ux = (x2 - x1) / L, uy = (y2 - y1) / L;
          const nx = -uy, ny = ux;
          const sz = Math.max(2.4, wpx * 0.55);
          g.fillStyle = 'rgba(255,120,90,' + (0.35 + 0.4 * k) + ')';
          for (let i = 0; i < 5; i++) {
            const d0 = ((i / 5) + (time * 0.55) % 0.2) * L;
            if (d0 > L - sz) continue;
            const cx = x1 + ux * d0, cy = y1 + uy * d0;
            g.beginPath();
            g.moveTo(cx + ux * sz, cy + uy * sz);
            g.lineTo(cx + nx * sz * 0.7, cy + ny * sz * 0.7);
            g.lineTo(cx - nx * sz * 0.7, cy - ny * sz * 0.7);
            g.closePath(); g.fill();
          }
        }
      }
    }
  };

  Art.drawBeam = function (g, b, time) {
    const c = Art.cam, p = c.ppm;
    const x1 = Art.sx(b.x), y1 = Art.sy(b.y) - (b.hpx || 0);
    const x2 = Art.sx(b.x2), y2 = Art.sy(b.y2) - (b.hpx || 0);
    const w = Math.max(2, b.w * p * (0.7 + 0.3 * Math.sin(time * 30)));
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = b.color || 'rgba(120,220,255,0.55)';
    g.lineWidth = w * 1.55;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.92)';
    g.lineWidth = w * 0.45;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    g.restore();
    g.fillStyle = 'rgba(180,240,255,0.5)';
    g.beginPath(); g.arc(x2, y2, w * 1.6, 0, 7); g.fill();
  };

  Art.drawFlash = function (g, flash, hurt) {
    const c = Art.cam;
    if (flash > 0) {
      g.fillStyle = 'rgba(255,255,255,' + Math.min(0.55, flash) + ')';
      g.fillRect(0, 0, c.W, c.H);
    }
    if (hurt > 0) {
      const grd = g.createRadialGradient(c.W / 2, c.H / 2, Math.min(c.W, c.H) * 0.28, c.W / 2, c.H / 2, Math.max(c.W, c.H) * 0.72);
      grd.addColorStop(0, 'rgba(255,0,0,0)');
      grd.addColorStop(1, 'rgba(220,20,20,' + Math.min(0.5, hurt * 0.5) + ')');
      g.fillStyle = grd; g.fillRect(0, 0, c.W, c.H);
    }
  };
})();
