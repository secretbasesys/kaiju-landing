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
      } else {
        g.fillStyle = 'rgba(20,14,10,0.14)';
        g.beginPath(); g.ellipse(x, y, r, r * 0.7, d.rot, 0, 7); g.fill();
      }
    }
    g.restore();
  };

  /* ── building ───────────────────────────────────────── */
  const ROOFS = ['#6f6a63', '#7b7268', '#62676b', '#7d6b58', '#5f6a62', '#736d78'];
  Art.drawBuilding = function (g, b, zone, time) {
    if (b.dead) return;
    const c = Art.cam, p = c.ppm;
    const x = b.x, y = b.y, w = b.w, d = b.d;
    const left = Art.sx(x - w / 2), right = Art.sx(x + w / 2);
    const top = Art.sy(y - d / 2), bot = Art.sy(y + d / 2);
    const wpx = right - left, dpx = bot - top;
    if (wpx < 1.5 || dpx < 1.5) return;
    if (right < -80 || left > c.W + 80 || bot < -80 || top > c.H + 260) return;

    const col = b.col || 0;
    const hh = b.h * p * (0.95 + Math.min(0.95, b.h / 70)) * (1 - col * 0.9);
    const face = b.face;
    const dark = shade(face, -46), light = shade(face, 22);
    const roof = b.roof || (b.roof = ROOFS[(b.id || 0) % ROOFS.length]);

    // cast shadow (south-east)
    g.fillStyle = 'rgba(12,10,18,0.26)';
    g.beginPath();
    g.moveTo(left + wpx * 0.1, bot + 2);
    g.lineTo(right + p * 1.6, bot + 2);
    g.lineTo(right + p * 1.6, bot - hh * 0.15);
    g.lineTo(left + wpx * 0.1, bot - hh * 0.15);
    g.closePath(); g.fill();

    // front face
    g.fillStyle = face;
    g.fillRect(left, bot - hh, wpx, hh);
    // side shading
    const grd = g.createLinearGradient(left, 0, right, 0);
    grd.addColorStop(0, 'rgba(255,255,255,0.13)');
    grd.addColorStop(0.55, 'rgba(255,255,255,0)');
    grd.addColorStop(1, 'rgba(0,0,0,0.20)');
    g.fillStyle = grd;
    g.fillRect(left, bot - hh, wpx, hh);

    // storefront band (ground floor)
    const bandH = Math.min(hh * 0.24, p * 2.6);
    if (hh > 8) {
      g.fillStyle = shade(face, -26);
      g.fillRect(left, bot - bandH, wpx, bandH);
      if (b.kind === 'shop' || b.kind === 'apartment') {
        g.fillStyle = b.awning || (b.awning = ['#e2593c', '#3c8ae2', '#e2b23c', '#3cc98e'][(b.id || 0) % 4]);
        g.fillRect(left + wpx * 0.06, bot - bandH - Math.max(1.5, p * 0.5), wpx * 0.88, Math.max(1.5, p * 0.5));
      }
      g.fillStyle = 'rgba(255,236,190,0.55)';
      const dw = wpx * 0.22;
      g.fillRect(left + wpx * 0.12, bot - bandH * 0.78, dw, bandH * 0.6);
      if (wpx > 40) g.fillRect(left + wpx * 0.55, bot - bandH * 0.78, dw, bandH * 0.6);
    }

    // windows — ribbon rows
    if (hh > 12 && p > 1.1) {
      const y0 = bot - hh + Math.max(2, hh * 0.04);
      const yEnd = bot - bandH - Math.max(2, hh * 0.03);
      const span = yEnd - y0;
      if (span > 6) {
        const rows = Math.max(1, Math.min(13, Math.floor(span / Math.max(7, p * 2.4))));
        const rowH = Math.max(1.4, Math.min(span / rows * 0.5, p * 1.9));
        const bw = wpx * 0.84, bx = left + wpx * 0.08;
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
        // vertical mullions / structural bays
        const bays = Math.max(2, Math.round(b.w / 3.2));
        g.strokeStyle = 'rgba(0,0,0,0.13)';
        g.lineWidth = Math.max(1, p * 0.16);
        g.beginPath();
        for (let i = 1; i < bays; i++) {
          const xx = bx + (bw / bays) * i;
          g.moveTo(xx, y0); g.lineTo(xx, yEnd);
        }
        // recessed core strip on taller buildings
        if (b.h > 20) {
          g.fillStyle = 'rgba(0,0,0,0.10)';
          g.fillRect(left + wpx * 0.42, y0, wpx * 0.16, yEnd - y0);
        }
        g.stroke();
      }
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

    // roof slab
    const rTop = top - hh;
    g.fillStyle = roof;
    g.fillRect(left, rTop, wpx, dpx);
    // roof inner plate + parapet
    g.strokeStyle = shade(roof, -34);
    g.lineWidth = Math.max(1, p * 0.22);
    g.strokeRect(left + Math.max(1, p * 0.35), rTop + Math.max(1, p * 0.35), wpx - Math.max(2, p * 0.7), dpx - Math.max(2, p * 0.7));
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.fillRect(left + wpx * 0.06, rTop + dpx * 0.08, wpx * 0.88, Math.max(1, dpx * 0.06));

    // roof gravel texture / large-roof detail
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
    // rooftop units
    if (p > 1.0 && wpx > 9) {
      const u = Math.max(1.6, p * 0.75);
      g.fillStyle = shade(roof, -18);
      const spots = b.kind === 'tower' ? 3 : 2;
      for (let i = 0; i < spots; i++) {
        const ux = left + wpx * (0.16 + i * (0.66 / spots));
        const uy = rTop + dpx * (0.18 + (i % 2) * 0.44);
        g.fillRect(ux, uy, u * 1.5, u);
        g.fillStyle = 'rgba(255,255,255,0.18)';
        g.fillRect(ux, uy, u * 1.5, Math.max(0.8, u * 0.22));
        g.fillStyle = shade(roof, -18);
      }
      if (b.h > 40) {
        const antH = Math.min(p * 7, b.h * p * 0.12);
        g.strokeStyle = shade(roof, -50);
        g.lineWidth = Math.max(1, p * 0.16);
        g.beginPath(); g.moveTo(left + wpx * 0.72, rTop + dpx * 0.5); g.lineTo(left + wpx * 0.72, rTop + dpx * 0.5 - antH); g.stroke();
        g.fillStyle = 'rgba(255,90,80,0.9)';
        g.beginPath(); g.arc(left + wpx * 0.72, rTop + dpx * 0.5 - antH, Math.max(1.1, p * 0.28), 0, 7); g.fill();
      }
      if (b.kind === 'apartment' && wpx > 26) {
        const tx = left + wpx * 0.24, ty = rTop + dpx * 0.52, tw = Math.max(3, p * 1.5);
        g.fillStyle = '#8a8578';
        g.beginPath(); g.ellipse(tx, ty, tw * 0.5, tw * 0.62, 0, 0, 7); g.fill();
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.beginPath(); g.ellipse(tx + tw * 0.2, ty + tw * 0.2, tw * 0.4, tw * 0.4, 0, 0, 7); g.fill();
      }
    }

    // neon sign
    if ((zone.pal.neon || b.kind === 'shop') && p > 1.6 && hh > 14) {
      const pulse = 0.45 + 0.35 * Math.sin(time * 2 + (b.id || 0));
      g.fillStyle = 'rgba(255,120,190,' + (0.2 + pulse * 0.35) + ')';
      g.fillRect(left + wpx * 0.12, bot - hh * 0.86, wpx * 0.76, Math.max(1.5, hh * 0.03));
      g.fillStyle = 'rgba(120,240,255,' + (0.14 + pulse * 0.25) + ')';
      g.fillRect(left + wpx * 0.2, bot - hh * 0.78, wpx * 0.6, Math.max(1, hh * 0.02));
    }

    // silhouette outline
    g.strokeStyle = 'rgba(16,12,20,0.55)';
    g.lineWidth = Math.max(1, Math.min(2.4, p * 0.3));
    g.strokeRect(left + 0.5, rTop + 0.5, wpx - 1, bot - rTop - 1);
  };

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
    if (sx < -120 || sx > c.W + 120 || sy < -260 || sy > c.H + 160) return;
    const H = b.h * p * 1.05;
    const w = b.w * p;
    const col = b.col || 0;
    if (col > 0.9) return;
    const h = H * (1 - col * 0.8);
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath(); g.ellipse(sx + p * 1.2, sy, w * 0.6, w * 0.24, 0, 0, 7); g.fill();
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
    } else {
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
  Art.kaijuSprite = function (g, pl, time) {
    const c = Art.cam, p = c.ppm;
    const def = K.KAIJU.find((k) => k.id === pl.kaijuId) || K.KAIJU[0];
    const im = Art.img[def.sprite];
    const hr = K.TIERS[pl.tier - 1];
    const sy = Art.sy(pl.y + pl.r * 0.55);
    const sx = Art.sx(pl.x);
    const hpx3 = Math.min(hr.m * p * 1.4, c.H * 0.66);
    const wpx3 = im && im.width ? hpx3 * (im.width / im.height) : hpx3 * 0.8;

    // shadow
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.beginPath(); g.ellipse(sx, sy, pl.r * p * 1.05, pl.r * p * 0.45, 0, 0, 7); g.fill();

    g.save();
    g.translate(sx, sy);
    const walk = Math.sin(pl.walk * 7) * (pl.moving ? 1 : 0.18);
    g.rotate(pl.dir * 0.0 + walk * 0.02 + (pl.tilt || 0));
    g.scale(pl.dir, 1 + walk * 0.012);
    g.translate(0, walk * hpx3 * 0.016);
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
    if (e.angle) g.rotate(e.angle);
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
      const a = 0.16 + 0.20 * (0.5 + 0.5 * Math.sin(time * 14));
      if (t.kind === 'circle') {
        const x = Art.sx(t.x), y = Art.sy(t.y), r = t.r * p;
        g.fillStyle = 'rgba(255,52,40,' + a + ')';
        g.beginPath(); g.ellipse(x, y, r, r * 0.55, 0, 0, 7); g.fill();
        g.strokeStyle = 'rgba(255,80,60,0.95)';
        g.lineWidth = Math.max(1.2, p * 0.4);
        g.beginPath(); g.ellipse(x, y, r, r * 0.55, 0, 0, 7); g.stroke();
        const k = 1 - t.t / t.max;
        g.strokeStyle = 'rgba(255,255,255,0.55)';
        g.beginPath(); g.ellipse(x, y, r * k, r * 0.55 * k, 0, 0, 7); g.stroke();
      } else {
        const x1 = Art.sx(t.x), y1 = Art.sy(t.y), x2 = Art.sx(t.x2), y2 = Art.sy(t.y2);
        g.strokeStyle = 'rgba(255,70,50,' + (a + 0.25) + ')';
        g.lineWidth = Math.max(1.6, p * (t.w || 1.6));
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        if (t.w) {
          g.strokeStyle = 'rgba(255,120,80,0.55)';
          g.lineWidth = Math.max(1, p * 0.4);
          g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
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
