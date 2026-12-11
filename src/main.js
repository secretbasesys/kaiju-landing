/* KAIJU LANDING — boot, input, loop, render */
(function () {
  const K = (window.K = window.K || {});
  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d', { alpha: false });
  let DPR = 1;
  const input = { x: 0, y: 0, keys: new Set() };
  let joy = null;
  let last = 0, fpsAcc = 0, fpsN = 0;

  function resize() {
    const W = Math.max(280, window.innerWidth);
    const H = Math.max(320, window.innerHeight);
    DPR = Math.min(2, window.devicePixelRatio || 1);
    window.DPR = DPR;
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';
    K.Art.cam.W = W; K.Art.cam.H = H;
    if (K.G) K.Art.cam.tppm = K.Game ? K.Art.cam.tppm : K.Art.cam.tppm;
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 120));

  /* ── input ─────────────────────────────────────── */
  function joyStart(e) {
    if (!K.G || K.UI.cur !== 'game' || K.G.paused) return;
    if (e.target.closest && e.target.closest('button')) return;
    joy = { id: e.pointerId, sx: e.clientX, sy: e.clientY };
    const el = document.getElementById('joy');
    el.style.left = e.clientX + 'px';
    el.style.top = e.clientY + 'px';
    el.classList.remove('hidden');
    const knob = el.querySelector('b');
    knob.style.transform = 'translate(0,0)';
  }
  function joyMove(e) {
    if (!joy || e.pointerId !== joy.id) return;
    const dx = e.clientX - joy.sx, dy = e.clientY - joy.sy;
    const d = Math.hypot(dx, dy);
    const max = 52;
    const k = d > max ? max / d : 1;
    const kx = dx * k, ky = dy * k;
    input.x = kx / max; input.y = ky / max;
    const knob = document.querySelector('#joy b');
    if (knob) knob.style.transform = 'translate(' + kx + 'px,' + ky + 'px)';
  }
  function joyEnd(e) {
    if (!joy || (e && e.pointerId !== joy.id)) return;
    joy = null; input.x = 0; input.y = 0;
    document.getElementById('joy').classList.add('hidden');
  }
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); joyStart(e); });
  window.addEventListener('pointermove', joyMove, { passive: false });
  window.addEventListener('pointerup', joyEnd);
  window.addEventListener('pointercancel', joyEnd);
  cv.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

  const KEYMAP = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') { if (K.G && K.UI.cur === 'game') K.UI.pause(!K.G.paused); return; }
    if (e.code === 'Space') { if (K.G) K.Game.useStomp(); e.preventDefault(); return; }
    if (e.code === 'KeyE' || e.code === 'KeyF') { if (K.G) K.Game.useBreath(); return; }
    if (KEYMAP[e.code]) { input.keys.add(e.code); e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => { input.keys.delete(e.code); });

  function readInput() {
    if (K.BOT && K.BOT.on) return { x: K.BOT.x, y: K.BOT.y };
    let x = input.x, y = input.y;
    let kx = 0, ky = 0;
    input.keys.forEach((code) => { const m = KEYMAP[code]; if (m) { kx += m[0]; ky += m[1]; } });
    const km = Math.hypot(kx, ky);
    if (km > 0) { x = kx / km; y = ky / km; }
    return { x, y };
  }

  /* ── render ────────────────────────────────────── */
  function render() {
    const c = K.Art.cam, W = c.W, H = c.H;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#100e1c';
    ctx.fillRect(0, 0, W, H);
    if (!K.G || !K.G.world) return;
    const g = K.G;
    const time = g.real;
    K.Art.drawGround(ctx, g.world, g.zone);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    K.Art.drawTelegraphs(ctx, g.tele, time);
    for (const b of g.beams) K.Art.drawBeam(ctx, b, time);

    const v = K.Art.view();
    const list = [];
    for (const b of g.world.buildings) {
      if (b.dead) continue;
      if (b.x + b.w / 2 < v.x0 || b.x - b.w / 2 > v.x1 || b.y + b.d / 2 < v.y0 || b.y - b.d / 2 > v.y1 + 40) continue;
      list.push({ y: b.y + b.d / 2, o: b, t: 'b' });
    }
    for (const p of g.world.props) {
      if (p.dead) continue;
      if (p.x < v.x0 || p.x > v.x1 || p.y < v.y0 || p.y > v.y1) continue;
      list.push({ y: p.y, o: p, t: 'p' });
    }
    for (const e of g.enemies) list.push({ y: e.y + e.r * 0.4, o: e, t: 'e' });
    if (g.boss) list.push({ y: g.boss.y + g.boss.r * 0.5, o: g.boss, t: 'B' });
    list.sort((a, b) => a.y - b.y);
    for (const it of list) {
      if (it.t === 'b') {
        if (it.o.kind === 'landmark') K.Art.drawLandmark(ctx, it.o, g.zone, time);
        else { K.Art.drawBuilding(ctx, it.o, g.zone, time); if (['gas','chem','power','food'].indexOf(it.o.kind) >= 0) K.Art.drawGimmick(ctx, it.o, g.zone); }
      }
      else if (it.t === 'p') K.Art.drawProp(ctx, it.o, g.zone);
      else if (it.t === 'e') K.Art.enemySprite(ctx, it.o, time);
      else if (it.t === 'B') K.Art.enemySprite(ctx, it.o, time);
    }
    K.Art.kaijuSprite(ctx, g.pl, time);
    for (const o of g.orbs) K.Art.drawOrb(ctx, o, time);
    K.Art.drawParticles(ctx, g.parts);
    // fire zones
    if (g.fireZones) for (const f of g.fireZones) {
      const x = K.Art.sx(f.x), y = K.Art.sy(f.y), r = f.r * c.ppm;
      ctx.fillStyle = 'rgba(255,110,40,' + (0.16 + 0.1 * Math.sin(time * 9 + f.x)) + ')';
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.6, 0, 0, 7); ctx.fill();
    }
    // off-screen boss marker
    if (g.boss && g.boss.state !== 'dead') {
      const bs = K.Art.sx(g.boss.x), by = K.Art.sy(g.boss.y);
      const W2 = c.W, H2 = c.H, pad = 30;
      if (bs < pad || bs > W2 - pad || by < pad || by > H2 - pad) {
        const cx2 = W2 / 2, cy2 = H2 / 2;
        const ang = Math.atan2(by - cy2, bs - cx2);
        const m = Math.min((W2 / 2 - pad) / Math.abs(Math.cos(ang) || 1e-4), (H2 / 2 - pad) / Math.abs(Math.sin(ang) || 1e-4));
        const mx = cx2 + Math.cos(ang) * m, my = cy2 + Math.sin(ang) * m;
        ctx.save();
        ctx.translate(mx, my); ctx.rotate(ang);
        ctx.fillStyle = 'rgba(255,70,60,0.95)';
        ctx.strokeStyle = 'rgba(20,10,14,0.9)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-9, -9); ctx.lineTo(-4, 0); ctx.lineTo(-9, 9); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
        ctx.fillStyle = 'rgba(255,190,180,0.95)';
        ctx.font = '700 10px Oswald, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('BOSS', mx, my + 22);
      }
    }
    K.Art.drawFlash(ctx, g.flash, g.hurtFx);
    // danger vignette when hp low
    if (g.pl.hp / g.pl.maxHp < 0.3) {
      const grd = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
      grd.addColorStop(0, 'rgba(180,0,0,0)');
      grd.addColorStop(1, 'rgba(180,10,10,' + (0.18 + 0.1 * Math.sin(time * 5)) + ')');
      ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
    }
  }

  /* ── loop ──────────────────────────────────────── */
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!last) last = ts;
    let dt = (ts - last) / 1000;
    last = ts;
    dt = Math.min(dt, 1 / 24);
    fpsAcc += dt; fpsN++;
    if (fpsAcc > 0.5) { K.fps = Math.round(fpsN / fpsAcc); K.fpsLow = K.fps; fpsAcc = 0; fpsN = 0; }
    if (K.G && K.UI.cur === 'game' && !K.G.paused && !K.G.over) {
      K.Game.update(dt, readInput());
    } else if (K.G && K.G.paused) {
      K.Art.follow(K.G.pl.x, K.G.pl.y, K.Art.cam.tppm, dt);
    }
    if (K.UI.cur === 'game' || K.UI.cur === 'pause') render();
  }

  /* ── boot ──────────────────────────────────────── */
  function boot() {
    K.loadMeta();
    resize();
    K.UI.bind();
    K.UI.show('title');
    document.getElementById('loading').classList.add('hidden');
    requestAnimationFrame(frame);
    // expose stats
    K.QA = {
      transform: () => { const t = ctx.getTransform(); return [t.a, t.b, t.c, t.d, t.e, t.f]; },
      fps: () => K.fps || 0,
      overflow: () => {
        const d = document.documentElement;
        const bad = [];
        document.querySelectorAll('*').forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width <= 0) return;
          if (r.right <= window.innerWidth + 1.5 && r.left >= -1.5) return;
          let p = el.parentElement, scrollable = false;
          while (p) {
            const ox = getComputedStyle(p).overflowX;
            if (ox === 'auto' || ox === 'scroll') { scrollable = true; break; }
            p = p.parentElement;
          }
          if (!scrollable) bad.push(el.id || el.className || el.tagName);
        });
        return { scrollW: d.scrollWidth, innerW: window.innerWidth, bodyOverflowX: getComputedStyle(document.body).overflowX, bad: bad.slice(0, 8), badN: bad.length };
      },
      consoleErrors: window.__errs || [],
    };
  }
  window.addEventListener('error', (e) => { (window.__errs = window.__errs || []).push(String(e.message)); });
  window.addEventListener('unhandledrejection', (e) => { (window.__errs = window.__errs || []).push('promise:' + String(e.reason)); });

  K.Art.load().then(boot).catch(boot);
})();
