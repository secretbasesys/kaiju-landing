/* KAIJU LANDING — WebAudio synth (BGM 3 moods + SFX) */
(function () {
  const K = (window.K = window.K || {});
  const A = (K.Audio = { ok: false, on: true, ctx: null, master: null, sfxBus: null, bgmBus: null, mood: null, nextStep: 0, step: 0 });

  function makeCtx() {
    if (A.ctx) return A.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    A.ctx = new AC();
    A.master = A.ctx.createGain(); A.master.gain.value = 0.9; A.master.connect(A.ctx.destination);
    A.sfxBus = A.ctx.createGain(); A.sfxBus.gain.value = 0.5; A.sfxBus.connect(A.master);
    A.bgmBus = A.ctx.createGain(); A.bgmBus.gain.value = 0.20; A.bgmBus.connect(A.master);
    A.ok = true;
    return A.ctx;
  }

  A.init = function () {
    const c = makeCtx();
    if (!c) return;
    if (c.state === 'suspended') c.resume();
    if (!A.bgmTimer) A.bgmTimer = setInterval(A.tick, 90);
  };
  A.setMood = function (m) { if (A.mood !== m) { A.mood = m; A.step = 0; A.nextStep = 0; } };
  A.toggle = function () { A.on = !A.on; if (A.master) A.master.gain.value = A.on ? 0.9 : 0; return A.on; };

  function env(node, t, a, d, peak) {
    const g = node.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0.0001, t);
    g.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  A.tone = function (type, f0, f1, dur, vol, when) {
    if (!A.ok || !A.on) return;
    const c = A.ctx, t = when || c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    env(g, t, 0.005, dur, vol);
    o.connect(g); g.connect(A.sfxBus); o.start(t); o.stop(t + dur + 0.05);
  };

  A.noise = function (dur, vol, lp, hp, when) {
    if (!A.ok || !A.on) return;
    const c = A.ctx, t = when || c.currentTime;
    const n = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp || 900; f.Q.value = 0.7;
    const g = c.createGain(); env(g, t, 0.006, dur, vol);
    src.connect(f); f.connect(g); g.connect(A.sfxBus); src.start(t);
    if (hp) { const h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp; }
  };

  const SFX = {
    step: () => { A.tone('sine', 90, 42, 0.12, 0.5); A.noise(0.07, 0.16, 320); },
    smash: () => { A.noise(0.20, 0.42, 1100); A.tone('square', 150, 60, 0.14, 0.16); },
    collapse: () => { A.noise(0.75, 0.55, 700); A.tone('sine', 80, 30, 0.5, 0.35); },
    boom: () => { A.noise(0.9, 0.8, 620); A.tone('sine', 110, 28, 0.8, 0.55); A.tone('sawtooth', 220, 60, 0.4, 0.14); },
    breath: () => { A.tone('sawtooth', 520, 90, 0.9, 0.30); A.tone('square', 260, 60, 0.9, 0.12); A.noise(0.8, 0.22, 2400); },
    stomp: () => { A.tone('sine', 140, 26, 0.42, 0.65); A.noise(0.35, 0.4, 480); },
    roar: () => { A.tone('sawtooth', 170, 60, 0.9, 0.28); A.tone('square', 84, 40, 0.9, 0.16); A.noise(0.6, 0.16, 700); },
    tier: () => { [0, 0.12, 0.24, 0.4].forEach((d, i) => A.tone('triangle', 262 * Math.pow(1.26, i), 0, 0.3, 0.22, A.ctx.currentTime + d)); A.tone('sine', 65, 30, 0.5, 0.5); },
    pick: () => { A.tone('triangle', 880, 1320, 0.08, 0.10); },
    hurt: () => { A.tone('square', 200, 80, 0.16, 0.20); A.noise(0.12, 0.2, 1600); },
    ui: () => { A.tone('triangle', 620, 880, 0.06, 0.12); },
    alarm: () => { A.tone('square', 440, 440, 0.18, 0.16); A.tone('square', 660, 660, 0.18, 0.12, A.ctx.currentTime + 0.2); },
    win: () => { [0, 0.14, 0.28, 0.46, 0.6].forEach((d, i) => A.tone('triangle', [523, 659, 784, 1046, 1318][i], 0, 0.3, 0.2, A.ctx.currentTime + d)); },
    lose: () => { [0, 0.18, 0.36].forEach((d, i) => A.tone('sawtooth', [300, 220, 140][i], 0, 0.4, 0.2, A.ctx.currentTime + d)); },
    coin: () => { A.tone('square', 1046, 1568, 0.09, 0.10); },
  };
  A.sfx = function (n) { if (!A.ok) return; const f = SFX[n]; if (f) { try { f(); } catch (e) { /* noop */ } } };

  /* ── BGM: 8-step patterns per mood ───────────────────── */
  const MOODS = {
    title: { bpm: 84, bass: [55, 0, 82, 0, 65, 0, 82, 73], lead: [0, 440, 0, 523, 0, 494, 0, 392], lead2: [0, 0, 587, 0, 0, 523, 0, 0], type: 'triangle' },
    rampage: { bpm: 128, bass: [65, 65, 0, 82, 65, 0, 98, 87], lead: [330, 0, 392, 0, 440, 392, 0, 330], lead2: [0, 494, 0, 523, 0, 0, 440, 0], type: 'square' },
    boss: { bpm: 152, bass: [49, 49, 49, 0, 58, 49, 0, 73], lead: [294, 0, 349, 294, 0, 392, 349, 0], lead2: [0, 233, 0, 0, 262, 0, 233, 0], type: 'sawtooth' },
  };
  A.tick = function () {
    if (!A.ok || !A.on || !A.mood) return;
    const c = A.ctx; if (c.state !== 'running') return;
    const m = MOODS[A.mood]; if (!m) return;
    const spb = 60 / m.bpm / 2;
    if (A.nextStep < c.currentTime) A.nextStep = c.currentTime + 0.05;
    while (A.nextStep < c.currentTime + 0.3) {
      const s = A.step % 8, t = A.nextStep;
      const b = m.bass[s]; if (b) A.bgmTone('sine', b, 0, spb * 1.5, 0.22, t);
      const l = m.lead[s]; if (l) A.bgmTone(m.type, l, 0, spb * 0.9, 0.09, t);
      const l2 = m.lead2[s]; if (l2) A.bgmTone('triangle', l2, 0, spb * 0.8, 0.05, t);
      if (s % 4 === 0) A.bgmNoise(spb * 0.9, 0.06, 300, t);
      if (s % 2 === 1) A.bgmNoise(0.03, 0.03, 6000, t);
      A.step++; A.nextStep += spb;
    }
  };
  A.bgmTone = function (type, f, f1, dur, vol, t) {
    const c = A.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(A.bgmBus); o.start(t); o.stop(t + dur + 0.02);
  };
  A.bgmNoise = function (dur, vol, lp, t) {
    const c = A.ctx, n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp;
    const g = c.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(A.bgmBus); s.start(t);
  };
})();
