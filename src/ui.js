/* KAIJU LANDING — UI (screens, HUD, flow) */
(function () {
  const K = (window.K = window.K || {});
  const UI = (K.UI = {});
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  UI.cur = null;
  UI.codexTab = 'kaiju';
  UI.cache = {};

  function asset(name) { return (window.K.ASSET_SRC && K.ASSET_SRC[name]) || ('assets/' + name + '.webp'); }
  UI.asset = asset;

  UI.bind = function () {
    $$('img[data-icon]').forEach((im) => { im.src = asset(im.getAttribute('data-icon')); });
    $('#btn-campaign').onclick = () => { K.Audio.init(); K.Audio.sfx('ui'); UI.openZones(); };
    $('#btn-kaiju').onclick = () => { K.Audio.init(); K.Audio.sfx('ui'); UI.openKaiju(); };
    $('#btn-lab').onclick = () => { K.Audio.init(); K.Audio.sfx('ui'); UI.openLab(); };
    $('#btn-codex').onclick = () => { K.Audio.init(); K.Audio.sfx('ui'); UI.openCodex(); };
    $('#btn-daily').onclick = () => { K.Audio.init(); K.Audio.sfx('ui'); UI.startDaily(); };
    $('#btn-endless').onclick = () => { K.Audio.init(); K.Audio.sfx('ui'); UI.startEndless(); };
    $('#btn-resume').onclick = () => { K.Audio.init(); UI.resume(); };
    $$('[data-back]').forEach((b) => { b.onclick = () => { K.Audio.sfx('ui'); UI.show('title'); }; });
    $('#btn-pause').onclick = () => UI.pause(true);
    $('#btn-resume2').onclick = () => UI.pause(false);
    $('#btn-restart').onclick = () => { UI.pause(false); UI.startZone(K.G.zoneIdx); };
    $('#btn-abandon').onclick = () => {
      UI.pause(false);
      K.Game.clearRun();
      if (K.G) { K.G.over = true; }
      UI.show('title'); K.Audio.setMood('title');
    };
    $('#btn-sound').onclick = () => { const on = K.Audio.toggle(); $('#btn-sound').textContent = on ? '소리 끄기' : '소리 켜기'; };
    $('#btn-next').onclick = () => { const r = UI.lastResult; UI.show('zones'); UI.openZones(); };
    $('#btn-retry').onclick = () => UI.startZone((UI.lastResult && UI.lastResult.zoneIdx) || 0);
    $('#btn-home').onclick = () => { UI.show('title'); K.Audio.setMood('title'); };
    $('#btn-breath').onclick = () => { if (K.G) K.Game.useBreath(); };
    $('#btn-stomp').onclick = () => { if (K.G) K.Game.useStomp(); };
    ['breath', 'stomp'].forEach((n) => {
      const el = $('#btn-' + n);
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
    });
  };

  UI.show = function (name) {
    UI.cur = name;
    ['title', 'kaiju', 'zones', 'lab', 'codex', 'result', 'pause'].forEach((n) => {
      const el = $('#scr-' + n);
      if (el) el.classList.toggle('hidden', n !== name);
    });
    const playing = name === 'game';
    $('#hud').classList.toggle('hidden', !playing);
    if (name === 'result' || name === 'pause' || name === 'title') {
      const bn = $('#banner');
      if (bn) { bn.classList.add('hidden'); clearTimeout(UI._banT); }
      const hn = $('#hint');
      if (hn) hn.classList.add('hidden');
      const tb = $('#toasts');
      if (tb) tb.innerHTML = '';
    }
    if (name === 'title') { UI.fillTitle(); K.Audio.setMood('title'); }
    if (name === 'kaiju') UI.fillKaiju();
    if (name === 'zones') UI.fillZones();
    if (name === 'lab') UI.fillLab();
    if (name === 'codex') UI.fillCodex();
    if (name === 'result') $('#hud').classList.add('hidden');
    if (name === 'pause') $('#hud').classList.add('hidden');
  };

  UI.openZones = () => UI.show('zones');
  UI.openKaiju = () => UI.show('kaiju');
  UI.openLab = () => UI.show('lab');
  UI.openCodex = () => UI.show('codex');

  /* ── title ─────────────────────────────────────── */
  UI.fillTitle = function () {
    const art = $('.title-art');
    if (art && !art.style.backgroundImage) art.style.backgroundImage = 'url(' + asset('title') + ')';
    $('#title-dna').textContent = 'DNA ' + Math.round(K.META.dna).toLocaleString();
    $('#title-ver').textContent = 'v' + K.VERSION;
    const info = K.Game.loadRunInfo();
    const btn = $('#btn-resume');
    if (info) {
      btn.classList.remove('hidden');
      const mm = Math.floor((info.time || 0) / 60), ss = Math.floor((info.time || 0) % 60);
      btn.textContent = '이어서 상륙 · ' + info.zone.name + ' (' + mm + ':' + String(ss).padStart(2, '0') + ')';
    } else btn.classList.add('hidden');
    const endless = $('#btn-endless');
    const unlocked = !!(K.META.zones.__endless && K.META.zones.__endless.cleared);
    endless.classList.toggle('hidden', !unlocked);
    const bp = K.META.endlessBestPct || K.META.bestEndless || 0;
    const bs = K.META.endlessBestScore || 0;
    if (unlocked) endless.textContent = bp ? '무한 메가시티 · 최고 ' + bp + '%' : '무한 메가시티';
    const rec = $('#title-rec');
    if (rec) {
      if (unlocked && (bp || bs)) {
        rec.classList.remove('hidden');
        rec.innerHTML = '무한 메가시티 최고 기록 · 파괴율 <b>' + bp + '%</b> · <b>' + Number(bs).toLocaleString() + '</b>점';
      } else rec.classList.add('hidden');
    }
  };

  /* ── kaiju ─────────────────────────────────────── */
  UI.fillKaiju = function () {
    const wrap = $('#kaiju-list');
    wrap.innerHTML = '';
    $('#kaiju-dna').textContent = 'DNA ' + Math.round(K.META.dna).toLocaleString();
    K.KAIJU.forEach((k) => {
      const owned = K.META.kaiju.includes(k.id);
      const el = document.createElement('button');
      el.className = 'kcard' + (owned ? '' : ' locked-card');
      el.innerHTML =
        '<img class="ksprite" src="' + asset(k.sprite) + '" alt="">' +
        '<div class="kname">' + k.name + '<span class="ktag">' + k.tag + '</span></div>' +
        '<div class="kdesc">' + k.desc + '</div>' +
        '<div class="kstat"><span>체력 ' + k.hp + '</span><span>속도 ' + k.speed + '</span><span>' + k.trait + '</span></div>' +
        (owned ? '<div class="kown">보유</div>' : '<div class="kfoot"><span>미해금</span><b>DNA ' + k.unlock + '</b><button class="btn">해금</button></div>');
      el.onclick = (ev) => {
        if (!owned) {
          if (K.META.dna >= k.unlock) {
            K.META.dna -= k.unlock;
            K.META.kaiju.push(k.id);
            K.saveMeta(); K.Audio.sfx('tier'); UI.fillKaiju(); UI.toast(k.name + ' 해금');
            if (K.META.kaiju.length >= 4) K.Game.ach('kaiju4');
          } else UI.toast('DNA가 부족하다 · ' + k.unlock + ' 필요');
          return;
        }
        UI.selectedKaiju = k.id;
        K.Audio.sfx('ui');
        UI.toast(k.name + ' 선택 · 다음 출격에 적용');
      };
      wrap.appendChild(el);
    });
  };

  /* ── zones ─────────────────────────────────────── */
  function markNames(z) {
    const list = (z.landmarks || (z.landmark ? [z.landmark] : [])).map((m) => K.LANDMARK_NAMES[m] || m);
    return list.filter((v, i) => list.indexOf(v) === i).join('·');
  }
  function zoneUnlocked(i) {
    if (i === 0) return true;
    const prev = K.ZONES[i - 1];
    return !!(K.META.zones[prev.id] && K.META.zones[prev.id].cleared);
  }
  UI.fillZones = function () {
    const wrap = $('#zone-list');
    wrap.innerHTML = '';
    $('#zones-dna').textContent = 'DNA ' + Math.round(K.META.dna).toLocaleString();
    K.ZONES.forEach((z, i) => {
      const st = K.META.zones[z.id] || {};
      const unlocked = zoneUnlocked(i);
      const el = document.createElement('button');
      el.className = 'zcard' + (unlocked ? '' : ' locked');
      el.innerHTML =
        '<div class="znum">' + (i + 1) + '</div>' +
        '<div class="zbody"><div class="zname">' + z.name + (st.cleared ? '<span class="clear-badge">제압</span>' : '') + '<em>' + z.en + '</em></div>' +
        '<div class="zdesc">' + z.desc + '</div>' +
        '<div class="zmeta">목표 파괴율 ' + z.target + '% · 보스 ' + K.BOSSES[z.boss].name + '</div>' +
        '<div class="zmeta lmk">랜드마크 · ' + markNames(z) + '</div></div>' +
        '<div class="zbest">최고<b>' + (st.best || 0) + '%</b></div>';
      el.onclick = () => {
        if (!unlocked) { UI.toast('이전 구역을 먼저 제압해야 한다'); return; }
        UI.startZone(i);
      };
      wrap.appendChild(el);
    });
  };

  /* ── lab ───────────────────────────────────────── */
  UI.fillLab = function () {
    const wrap = $('#mut-list');
    wrap.innerHTML = '';
    $('#lab-dna').textContent = 'DNA ' + Math.round(K.META.dna).toLocaleString();
    K.MUTS.forEach((m) => {
      const lv = K.mutLv(m.id);
      const cost = lv < 5 ? m.cost[lv] : 0;
      const maxed = lv >= 5;
      const row = document.createElement('div');
      row.className = 'mrow' + (maxed ? ' max' : '');
      let pips = '';
      for (let i = 0; i < 5; i++) pips += '<i class="' + (i < lv ? 'on' : '') + '"></i>';
      row.innerHTML =
        '<div class="micon"><img src="' + asset(m.icon) + '" alt=""></div>' +
        '<div class="mbody"><div class="mname">' + m.name + ' <small style="opacity:.6;font-size:10px">Lv ' + lv + '</small></div>' +
        '<div class="mdesc">' + m.desc + '</div><div class="pips">' + pips + '</div></div>' +
        '<button class="buy"' + (maxed || K.META.dna < cost ? ' disabled' : '') + '>' + (maxed ? '완성' : 'DNA ' + cost) + '</button>';
      row.querySelector('.buy').onclick = () => {
        if (maxed) return;
        if (K.META.dna < cost) { UI.toast('DNA가 부족하다'); return; }
        K.META.dna -= cost;
        K.META.muts[m.id] = lv + 1;
        K.saveMeta(); K.Audio.sfx('tier');
        if (lv + 1 >= 5) K.Game.ach('mutmax');
        if (K.MUTS.every((x) => (K.META.muts[x.id] || 0) >= 1)) K.Game.ach('allmut');
        UI.fillLab();
        UI.toast(m.name + ' Lv ' + (lv + 1));
      };
      wrap.appendChild(row);
    });
  };

  /* ── codex ─────────────────────────────────────── */
  UI.fillCodex = function () {
    const tabs = $('#codex-tabs');
    tabs.innerHTML = '';
    Object.keys(K.CODEX_CATS).forEach((cat) => {
      const t = document.createElement('button');
      t.className = 'tab' + (UI.codexTab === cat ? ' on' : '');
      const total = K.CODEX.filter((c) => c.cat === cat).length;
      const seen = K.CODEX.filter((c) => c.cat === cat && K.META.codex.includes(cat + ':' + c.id)).length;
      t.textContent = K.CODEX_CATS[cat] + ' ' + seen + '/' + total;
      t.onclick = () => { UI.codexTab = cat; UI.fillCodex(); };
      tabs.appendChild(t);
    });
    const list = $('#codex-list');
    list.innerHTML = '';
    K.CODEX.filter((c) => c.cat === UI.codexTab).forEach((c) => {
      const has = K.META.codex.includes(c.cat + ':' + c.id);
      const row = document.createElement('div');
      row.className = 'crow' + (has ? '' : ' locked');
      row.innerHTML = '<i class="cdot"></i><span class="cname">' + (has ? c.name : '???') + '</span><span class="cnote">' + (has ? c.note : '아직 만나지 못했다') + '</span>';
      list.appendChild(row);
    });
    const total = K.CODEX.length, seen = K.META.codex.length;
    $('#codex-count').textContent = seen + '/' + total;
  };

  /* ── start ─────────────────────────────────────── */
  UI.selectedKaiju = 'rex';
  UI.startZone = function (i) {
    const kaiju = K.META.kaiju.includes(UI.selectedKaiju) ? UI.selectedKaiju : 'rex';
    K.startRun({ mode: 'campaign', zone: i, kaiju });
    UI.enterGame();
  };
  UI.startEndless = function () {
    const kaiju = K.META.kaiju.includes(UI.selectedKaiju) ? UI.selectedKaiju : 'rex';
    K.startRun({ mode: 'endless', zone: 5, kaiju, seed: 9000 + Math.floor(Math.random() * 1000) });
    K.G.targetPct = 55;
    UI.enterGame('무한 메가시티');
  };
  UI.startDaily = function () {
    const d = new Date();
    const key = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
    h = Math.abs(h);
    const zoneIdx = h % 6;
    const mods = {};
    const a = h % K.DAILY_MODS.length, b = (h >> 3) % K.DAILY_MODS.length;
    const m1 = K.DAILY_MODS[a], m2 = K.DAILY_MODS[a === b ? (b + 1) % K.DAILY_MODS.length : b];
    mods[m1.id] = true; mods[m2.id] = true;
    mods.names = [m1.name, m2.name];
    const kaiju = K.META.kaiju.includes(UI.selectedKaiju) ? UI.selectedKaiju : 'rex';
    K.startRun({ mode: 'daily', zone: zoneIdx, kaiju, seed: 7000 + (h % 5000), mods });
    UI.enterGame('오늘의 상륙 · ' + m1.name + ' / ' + m2.name);
  };
  UI.resume = function () {
    if (K.Game.resumeRun()) UI.enterGame();
    else UI.toast('이어할 기록이 없다');
  };

  UI.enterGame = function (title) {
    UI.show('game');
    K.Audio.init();
    K.Audio.setMood('rampage');
    UI.banner(title || K.G.zone.name, K.G.mode === 'daily' ? '오늘만의 변형이 적용된다' : '끌어서 걷기 · 작은 것부터 부수기');
    UI.hud(true);
    UI.cache = {};
    setTimeout(() => { if (K.UI.hint) UI.hint('끌어서 걷기 · 작은 것부터 부수기'); }, 900);
  };

  /* ── HUD ───────────────────────────────────────── */
  UI.hud = function (force) {
    const g = K.G;
    if (!g || UI.cur !== 'game') return;
    const now = performance.now();
    if (!force && now - (UI._hudT || 0) < 80) return;
    UI._hudT = now;
    const c = UI.cache, pl = g.pl;
    const hpPct = Math.max(0, (pl.hp / pl.maxHp) * 100);
    if (c.hp !== hpPct) { c.hp = hpPct; $('#hud-hp').style.width = hpPct + '%'; $('#hud-hp2').style.width = hpPct + '%'; }
    const hpNum = Math.ceil(pl.hp);
    if (c.hpNum !== hpNum) { c.hpNum = hpNum; $('#hud-hpnum').textContent = hpNum; $('#hud-hpmax').textContent = pl.maxHp; }
    if (c.tier !== pl.tier) {
      c.tier = pl.tier;
      $('#hud-tier').textContent = pl.tier;
      $('#hud-tier-name').textContent = K.TIERS[pl.tier - 1].name;
    }
    const step = K.Game.dnaStep(pl.tier);
    const dnaPct = pl.tier >= 4 ? 100 : Math.min(100, (pl.dna / step) * 100);
    if (Math.abs((c.dna || 0) - dnaPct) > 0.4) {
      c.dna = dnaPct; $('#hud-dna').style.width = dnaPct + '%';
      $('#hud-dnalabel').textContent = pl.tier >= 4 ? 'MAX · DNA ' + Math.round(pl.dna) : 'DNA ' + Math.floor(pl.dna) + ' / ' + step;
    }
    const pct = Math.round(K.Game.pct());
    if (c.pct !== pct) { c.pct = pct; $('#hud-pct').textContent = pct + '%'; }
    if (c.target !== g.targetPct) { c.target = g.targetPct; $('#hud-target').textContent = '목표 ' + g.targetPct + '%'; }
    const t = Math.floor(g.t);
    if (c.t !== t) {
      c.t = t;
      $('#hud-time').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
    }
    const br = Math.min(100, pl.breath);
    const bbtn = $('#btn-breath');
    bbtn.querySelector('.charge').style.height = br + '%';
    bbtn.classList.toggle('ready', br >= 100);
    const sbtn = $('#btn-stomp');
    const scd = pl.stompT > 0 ? (pl.stompT / pl.stompCd) * 100 : 0;
    sbtn.querySelector('.cd').style.height = scd + '%';
    sbtn.classList.toggle('ready', pl.stompT <= 0);
    const cb = $('#combo');
    if (g.combo >= 3) { cb.classList.remove('hidden'); if (c.combo !== g.combo) { c.combo = g.combo; $('#combo-n').textContent = g.combo; } }
    else if (!cb.classList.contains('hidden')) { cb.classList.add('hidden'); c.combo = 0; }
    const bb = $('#boss-bar');
    if (g.boss && g.boss.state !== 'dead') {
      bb.classList.remove('hidden');
      const bp = Math.max(0, (g.boss.hp / g.boss.maxHp) * 100);
      $('#boss-fill').style.width = bp + '%';
      $('#boss-title').textContent = g.boss.def.name + (g.boss.phase === 2 ? ' · 격노' : '');
      $('#boss-hpnum').textContent = Math.ceil(g.boss.hp) + ' / ' + Math.round(g.boss.maxHp);
    } else if (!bb.classList.contains('hidden')) bb.classList.add('hidden');
    if (c.mode !== g.mode) { c.mode = g.mode; }
  };

  UI.toast = function (txt) {
    const box = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = txt;
    box.appendChild(el);
    while (box.children.length > 2) box.removeChild(box.firstChild);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, 1900);
    setTimeout(() => el.remove(), 2300);
  };

  UI.hint = function (txt) {
    const h = $('#hint');
    h.textContent = txt;
    h.classList.remove('hidden');
    clearTimeout(UI._hintT);
    UI._hintT = setTimeout(() => h.classList.add('hidden'), 2600);
  };

  UI.banner = function (title, sub) {
    const b = $('#banner');
    $('#banner-t').textContent = title;
    $('#banner-s').textContent = sub || '';
    b.classList.remove('hidden');
    b.style.animation = 'none';
    void b.offsetWidth;
    b.style.animation = 'ban 2.4s ease-out forwards';
    clearTimeout(UI._banT);
    UI._banT = setTimeout(() => b.classList.add('hidden'), 2450);
  };

  UI.pause = function (on) {
    if (!K.G) return;
    K.G.paused = on;
    if (on) { UI.show('pause'); K.Game.saveRun(); }
    else UI.show('game');
  };

  UI.showResult = function (r) {
    UI.lastResult = r;
    UI.show('result');
    const v = $('#result-verdict');
    if (r.mode === 'endless') {
      v.textContent = '무한 메가시티 종료 · 보스 ' + (r.bossKills || 0) + '회 격파';
      v.className = 'verdict';
    } else {
      v.textContent = r.win ? '구역 제압 · ZONE CLEAR' : '상륙 실패 · KAIJU DOWN';
      v.className = 'verdict' + (r.win ? '' : ' lose');
    }
    $('#result-zone').textContent = r.zone;
    const mm = Math.floor(r.time / 60), ss = Math.floor(r.time % 60);
    $('#result-stats').innerHTML =
      '<div><b>' + r.pct + '%</b><span>파괴율</span></div>' +
      '<div><b>' + r.buildings + '</b><span>건물 파괴</span></div>' +
      '<div><b>' + r.kills + '</b><span>방위군 격파</span></div>' +
      '<div><b>' + mm + ':' + String(ss).padStart(2, '0') + '</b><span>상륙 시간</span></div>' +
      '<div><b>TIER ' + r.tier + '</b><span>최종 몸집</span></div>' +
      '<div><b>' + r.gas + '</b><span>연쇄 폭발</span></div>';
    $('#result-score').textContent = Number(r.score || 0).toLocaleString();
    $('#result-dna').textContent = '+' + r.dna.toLocaleString();
    const rec = $('#result-rec');
    if (rec) {
      if (r.best) {
        rec.classList.remove('hidden');
        rec.innerHTML = '무한 메가시티 최고 기록 · 파괴율 <b>' + r.best.pct + '%</b> · <b>' + Number(r.best.score).toLocaleString() + '</b>점' +
          (r.best.newPct || r.best.newScore ? '<span class="new">갱신</span>' : '');
      } else if (K.META.bestScore) {
        rec.classList.remove('hidden');
        rec.innerHTML = '최고 점수 <b>' + Number(K.META.bestScore).toLocaleString() + '</b>' +
          (K.META.endlessBestPct ? ' · 무한 최고 파괴율 <b>' + K.META.endlessBestPct + '%</b>' : '');
      } else rec.classList.add('hidden');
    }
    $('#btn-next').classList.toggle('hidden', !(r.win && r.zoneIdx < 5 && r.mode === 'campaign'));
    $('#btn-next').textContent = '다음 구역 · ' + (K.ZONES[Math.min(5, r.zoneIdx + 1)] || {}).name;
    if (r.win) K.Audio.sfx('win');
    UI.fillTitle();
  };
})();
