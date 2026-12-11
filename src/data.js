/* KAIJU LANDING — data tables */
(function () {
  const K = (window.K = window.K || {});
  K.VERSION = '1.2.0';
  K.TITLE = '괴수 상륙';
  K.SLUG = 'kaiju-landing';

  /* ── 성장 티어 ───────────────────────────────────────────── */
  K.TIERS = [
    { n: 1, name: '유체', m: 8, ppm: 5.4, radius: 4.2, hpMul: 1.0, atkMul: 1.0 },
    { n: 2, name: '아성체', m: 22, ppm: 3.4, radius: 8.6, hpMul: 1.95, atkMul: 1.85 },
    { n: 3, name: '거수', m: 48, ppm: 2.3, radius: 15.0, hpMul: 3.5, atkMul: 3.3 },
    { n: 4, name: '초거수', m: 95, ppm: 1.6, radius: 26.0, hpMul: 6.2, atkMul: 6.0 },
  ];
  K.DNA_STEPS = [0, 120, 460, 1300];

  /* ── 괴수 4종 ───────────────────────────────────────────── */
  K.KAIJU = [
    {
      id: 'rex', name: '아토믹 렉스', en: 'ATOMIC REX', unlock: 0, sprite: 'kaiju_rex',
      tag: '균형형', tint: '#2f6bff', accent: '#3ff0d0',
      desc: '푸른 원자로를 단 정석 괴수. 브레스가 길고 곧게 뚫는다.',
      hp: 130, speed: 12.6, atk: 30, stompCd: 5.0, stompR: 3.3, armor: 1.0,
      breath: { type: 'atomic', len: 130, width: 9, dmg: 90, tag: '원자 브레스' },
      trait: '브레스 사거리 +20%',
    },
    {
      id: 'crab', name: '썬더 크랩', en: 'THUNDER CRAB', unlock: 320, sprite: 'kaiju_crab',
      tag: '철벽형', tint: '#e8642c', accent: '#ffd84a',
      desc: '두꺼운 등딱지로 포탄을 받아낸다. 집게 충격파와 번개 브레스.',
      hp: 195, speed: 10.6, atk: 35, stompCd: 5.4, stompR: 4.0, armor: 0.7,
      breath: { type: 'chain', len: 95, width: 12, dmg: 62, tag: '번개 브레스' },
      trait: '받는 피해 -30% · 집게 충격파',
    },
    {
      id: 'kong', name: '마그마 콩', en: 'MAGMA KONG', unlock: 640, sprite: 'kaiju_kong',
      tag: '기동형', tint: '#ff7a1a', accent: '#ffcf3a',
      desc: '빠르게 달리고 멀리 뛴다. 점프 강타가 크고 쿨이 짧다.',
      hp: 118, speed: 14.8, atk: 32, stompCd: 4.0, stompR: 4.3, armor: 1.0,
      breath: { type: 'fire', len: 72, width: 20, dmg: 74, tag: '화염 브레스' },
      trait: '점프 강타 범위 +30% · 쿨 -20%',
    },
    {
      id: 'mech', name: '메카 드래곤', en: 'MECHA DRAGON', unlock: 1050, sprite: 'kaiju_mech',
      tag: '화력형', tint: '#c42b3f', accent: '#ffe14a',
      desc: '활공으로 미끄러지고, 관통 레이저가 건물을 일직선으로 가른다.',
      hp: 124, speed: 13.6, atk: 28, stompCd: 5.0, stompR: 3.5, armor: 0.9,
      breath: { type: 'laser', len: 175, width: 7, dmg: 120, tag: '관통 레이저' },
      trait: '브레스 관통 · 이동 관성 -20%',
    },
  ];

  /* ── 연구소 변이 8종 × 5단계 ────────────────────────────── */
  K.MUTS = [
    { id: 'claw', name: '거대 발톱', desc: '파괴 공격력 +8%', per: 0.08, icon: 'icon_mut', cost: [70, 130, 220, 340, 500] },
    { id: 'scale', name: '두꺼운 비늘', desc: '최대 체력 +10% · 받는 피해 -3%', per: 0.10, icon: 'icon_mut', cost: [70, 130, 220, 340, 500] },
    { id: 'tail', name: '가속 꼬리', desc: '이동 속도 +4%', per: 0.04, icon: 'icon_mut', cost: [60, 115, 195, 300, 440] },
    { id: 'giant', name: '거대화 유전자', desc: '성장 문턱 -8% · 시작 DNA +20', per: 0.08, icon: 'icon_dna', cost: [90, 160, 270, 410, 600] },
    { id: 'reactor', name: '원자로 심장', desc: '브레스 충전 +12% · 위력 +8%', per: 0.12, icon: 'icon_breath', cost: [85, 150, 250, 380, 560] },
    { id: 'jump', name: '도약 근육', desc: '점프 강타 쿨 -8% · 범위 +6%', per: 0.08, icon: 'icon_stomp', cost: [80, 140, 235, 360, 520] },
    { id: 'gut', name: '소화 기관', desc: '회복량 +14%', per: 0.14, icon: 'icon_dna', cost: [65, 120, 200, 310, 440] },
    { id: 'greed', name: '약탈 본능', desc: 'DNA 획득 +10%', per: 0.10, icon: 'icon_dna', cost: [75, 135, 225, 350, 500] },
  ];

  /* ── 건물/기믹 ──────────────────────────────────────────── */
  K.KINDS = {
    house: { tier: 1, hp: 26, w: [7, 11], d: [6, 10], h: [5, 9], dna: 22, label: '주택', weight: 1 },
    shop: { tier: 2, hp: 70, w: [9, 14], d: [8, 12], h: [8, 15], dna: 40, label: '상가', weight: 2 },
    apartment: { tier: 3, hp: 150, w: [12, 18], d: [11, 16], h: [24, 42], dna: 80, label: '아파트', weight: 4 },
    tower: { tier: 4, hp: 300, w: [14, 20], d: [13, 19], h: [58, 104], dna: 160, label: '마천루', weight: 8 },
    gas: { tier: 2, hp: 62, w: [18, 18], d: [14, 14], h: [6, 6], dna: 60, label: '주유소', special: 'boom', weight: 0 },
    chem: { tier: 2, hp: 78, w: [17, 17], d: [14, 14], h: [9, 9], dna: 70, label: '화학 탱크', special: 'boom', weight: 0 },
    power: { tier: 3, hp: 190, w: [30, 30], d: [24, 24], h: [16, 16], dna: 190, label: '발전소', special: 'blackout', weight: 0 },
    food: { tier: 1, hp: 42, w: [11, 11], d: [8, 8], h: [5, 5], dna: 40, label: '고기 트럭', special: 'heal', weight: 0 },
    landmark: { tier: 3, hp: 150, w: [10, 13], d: [10, 13], h: [28, 42], dna: 140, label: '랜드마크', weight: 5 },
    /* ── v1.2.0 복합 형태 ──────────────────────────────── */
    complexL: { tier: 2, hp: 108, w: [18, 24], d: [16, 22], h: [11, 19], dna: 74, label: 'ㄱ자 복합 상가', shape: 'L', weight: 3 },
    complexU: { tier: 3, hp: 215, w: [24, 30], d: [21, 27], h: [17, 29], dna: 128, label: 'ㄷ자 몰', shape: 'U', weight: 5.5 },
    mall: { tier: 3, hp: 238, w: [26, 32], d: [20, 26], h: [11, 17], dna: 136, label: '대형 쇼핑몰', shape: 'mall', weight: 6 },
    stadium: { tier: 4, hp: 420, w: [32, 40], d: [27, 34], h: [12, 18], dna: 265, label: '대형 경기장', shape: 'stadium', weight: 11 },
    towerRound: { tier: 4, hp: 312, w: [11, 15], d: [11, 15], h: [46, 74], dna: 172, label: '원형 타워', shape: 'round', weight: 8 },
    towerOct: { tier: 4, hp: 326, w: [13, 18], d: [13, 18], h: [50, 84], dna: 172, label: '팔각 타워', shape: 'oct', weight: 8 },
  };

  K.SHAPE_NAMES = { box: '직육면체', L: 'ㄱ자', U: 'ㄷ자', mall: '쇼핑몰', stadium: '경기장', round: '원형', oct: '팔각' };
  K.LANDMARK_NAMES = {
    crane: '항만 크레인', ship: '컨테이너선', billboard: '네온 광고판', holo: '홀로그램 타워',
    stack: '공업 굴뚝', cooling: '냉각탑', radar: '레이더 기지', dome: '레이더 돔', spire: '수도 타워',
  };

  K.PROPS = {
    car: { tier: 1, hp: 6, r: 2.3, dna: 11, label: '승용차' },
    bus: { tier: 1, hp: 12, r: 3.2, dna: 18, label: '버스' },
    tree: { tier: 1, hp: 5, r: 2.2, dna: 8, label: '가로수' },
    lamp: { tier: 1, hp: 3, r: 1.0, dna: 5, label: '가로등' },
    kiosk: { tier: 1, hp: 6, r: 1.8, dna: 7, label: '가판대' },
    tanker: { tier: 2, hp: 24, r: 3.0, dna: 20, label: '탱크로리' },
  };

  /* ── 방위군 ─────────────────────────────────────────────── */
  K.ENEMIES = {
    police: { hp: 44, speed: 21, range: 92, cd: 2.2, tele: 0.45, dmg: 5, r: 2.6, sprite: 'enemy_police', at: 'shot', label: '경찰차', tier: 1 },
    tank: { hp: 130, speed: 12, range: 120, cd: 3.2, tele: 1.6, dmg: 15, r: 3.4, sprite: 'enemy_tank', at: 'shell', label: '탱크', tier: 2 },
    heli: { hp: 96, speed: 33, range: 118, cd: 2.6, tele: 0.95, dmg: 12, r: 3.0, sprite: 'enemy_heli', at: 'missile', label: '공격 헬기', tier: 3 },
    turret: { hp: 170, speed: 0, range: 150, cd: 3.6, tele: 1.4, dmg: 17, r: 3.4, sprite: 'enemy_turret', at: 'beam', label: '레이저 포탑', tier: 3 },
  };

  /* ── 보스 6종 ───────────────────────────────────────────── */
  K.BOSSES = {
    ship: {
      name: '해안 경비 함정', en: 'HARBOR WARDEN', sprite: 'boss_ship', hp: 3200, speed: 7, r: 11,
      scale: 1.25, atk: ['fan', 'volley', 'torpedo'], color: '#6b7684', label: '해안 경비 함정',
      pattern: '부채꼴 일제 포격 · 어뢰선',
      desc: '부채꼴 일제 포격과 어뢰 예고선. 포격 부채꼴 밖으로 돌아 파고들어라.',
    },
    dozer: {
      name: '중장갑 불도저 메카', en: 'BULLDOZER MECH', sprite: 'boss_dozer', hp: 3800, speed: 12, r: 9,
      scale: 1.05, atk: ['charge', 'shock', 'charge'], color: '#d9a41f', label: '불도저 메카',
      pattern: '직선 돌진 · 지면 충격파',
      desc: '긴 직선 돌진 예고선 뒤에 몸통을 내리찍는다. 돌진이 끝난 등 뒤가 비었다.',
    },
    flametank: {
      name: '화염 전차 대대', en: 'PYRE BATTALION', sprite: 'boss_flametank', hp: 4400, speed: 9, r: 10,
      scale: 1.1, atk: ['cone', 'napalm'], color: '#d2571f', label: '화염 전차',
      pattern: '전방 부채꼴 화염 · 소이탄',
      desc: '전방 부채꼴 화염과 불타는 땅. 옆으로 돌면 등 뒤가 빈다.',
    },
    jet: {
      name: '요격 비행 전대', en: 'INTERCEPTOR WING', sprite: 'boss_jet', hp: 4900, speed: 26, r: 12,
      scale: 1.15, atk: ['strafe', 'bombline', 'missiles'], color: '#3f74d0', label: '요격기',
      pattern: '직선 폭격 대열 · 미사일 세례',
      desc: '세 줄 폭격 대열과 유도 미사일. 폭격이 지나간 자리가 비었다.',
    },
    aegis: {
      name: '이지스 로봇', en: 'AEGIS COLOSSUS', sprite: 'boss_aegis', hp: 5500, speed: 10, r: 10,
      scale: 1.0, atk: ['cross', 'sweep', 'barrage'], color: '#3a5f86', label: '이지스 로봇',
      pattern: '십자 레이저 · 회전 빔',
      desc: '십자로 갈라지는 레이저와 회전 빔. 방패 앞에서는 피해가 반이다.',
    },
    omega: {
      name: '최종 병기 오메가', en: 'OMEGA FORTRESS', sprite: 'boss_omega', hp: 6200, speed: 9, r: 13,
      scale: 1.25, atk: ['cross', 'meteor', 'barrage', 'sweep'], color: '#c9a227', label: '최종 병기',
      pattern: '십자 레이저 · 용암 유성 · 미사일 세례',
      desc: '십자 레이저·용암 유성·미사일 세례. 코어가 열린 순간에만 크게 아파한다.',
    },
  };

  /* ── 구역 6 + 엔드리스 + 오늘의 상륙 ────────────────────── */
  K.ZONES = [
    {
      id: 'harbor', name: '해안 항구 마을', en: 'HARBOR TOWN', boss: 'ship', target: 62, startTier: 1, seed: 4101,
      cells: 10, houseMix: 0.72, shops: 0.22, towers: 0, specials: ['gas', 'food', 'food'], landmark: 'crane',
      landmarks: ['crane', 'ship', 'crane', 'ship'],
      pal: { ground: '#cdc6a7', pave: '#ded5b6', road: '#94999f', curb: '#bdb797', trim: '#6d6450',
        fac: ['#e9e2cf', '#d7cdb2', '#c8d6d9', '#e6c9a8', '#bfd3c8', '#dcd0c0'], amb: 'rgba(255,209,140,0.10)' },
      desc: '낮은 집과 부두 창고가 늘어선 바닷가. 방위군이 가장 늦게 온다.',
    },
    {
      id: 'neon', name: '네온 상업 지구', en: 'NEON STRIP', boss: 'dozer', target: 64, startTier: 1, seed: 4202,
      cells: 10, houseMix: 0.30, shops: 0.58, towers: 0.06, specials: ['gas', 'gas', 'food'], landmark: 'billboard',
      landmarks: ['holo', 'billboard', 'holo'],
      pal: { ground: '#2b2742', pave: '#3a3559', road: '#232136', curb: '#4a4470', trim: '#a06bff',
        fac: ['#4c3c6e', '#5b3560', '#2f4a63', '#6b4a3a', '#3c5e52', '#553f74'], amb: 'rgba(90,40,160,0.16)', neon: true },
      desc: '간판이 깜빡이는 밤의 상가 거리. 상가가 빽빽해 파괴가 잘 터진다.',
    },
    {
      id: 'plant', name: '공업 플랜트 지대', en: 'PLANT BELT', boss: 'flametank', target: 64, startTier: 2, seed: 4303,
      cells: 10, houseMix: 0.26, shops: 0.40, towers: 0.10, specials: ['chem', 'chem', 'power', 'gas'], landmark: 'stack',
      landmarks: ['stack', 'cooling', 'stack', 'cooling'],
      pal: { ground: '#5c4b3c', pave: '#6a5645', road: '#3c332c', curb: '#7d6a52', trim: '#e08a3c',
        fac: ['#8a6a4a', '#6e5a44', '#9a7b52', '#5d5246', '#a86b3c', '#7c6550'], amb: 'rgba(255,140,60,0.12)' },
      desc: '화학 탱크와 발전소가 널린 해 질 녘 공업 지대. 연쇄 폭발의 낙원.',
    },
    {
      id: 'capital', name: '수도 마천루', en: 'CAPITAL SPIRES', boss: 'jet', target: 66, startTier: 2, seed: 4404,
      cells: 11, houseMix: 0.18, shops: 0.42, towers: 0.28, specials: ['power', 'gas', 'food'], landmark: 'billboard',
      landmarks: ['spire', 'billboard', 'spire'],
      pal: { ground: '#c8d2da', pave: '#dbe3e9', road: '#8d98a4', curb: '#aab6c0', trim: '#5f6d7c',
        fac: ['#dfe6ec', '#c2ccd6', '#e8dfd0', '#b7cbd8', '#d5cdd9', '#cfd8dd'], amb: 'rgba(160,200,255,0.08)' },
      desc: '유리 마천루가 늘어선 수도. Tier 4가 되기 전엔 손도 못 댄다.',
    },
    {
      id: 'fortress', name: '군사 요새 섬', en: 'FORTRESS ISLE', boss: 'aegis', target: 66, startTier: 3, seed: 4505,
      cells: 10, houseMix: 0.24, shops: 0.36, towers: 0.14, specials: ['power', 'chem', 'gas'], landmark: 'radar',
      landmarks: ['radar', 'dome', 'radar'],
      pal: { ground: '#77806f', pave: '#868f7c', road: '#4f574b', curb: '#95a08a', trim: '#3f4a3c',
        fac: ['#8b9482', '#6f7a68', '#9aa190', '#5f6a5c', '#7f8a86', '#79846f'], amb: 'rgba(120,140,110,0.14)' },
      desc: '포탑과 레이더가 밀집한 요새. 레이저 포탑이 사방에서 조준한다.',
    },
    {
      id: 'megacity', name: '메가시티 코어', en: 'MEGACITY CORE', boss: 'omega', target: 68, startTier: 3, seed: 4606,
      cells: 11, houseMix: 0.16, shops: 0.36, towers: 0.30, specials: ['power', 'chem', 'gas', 'food'], landmark: 'radar',
      landmarks: ['holo', 'spire', 'dome'],
      pal: { ground: '#232038', pave: '#2f2b4a', road: '#1a1830', curb: '#3d3760', trim: '#ff4f8b',
        fac: ['#3a3358', '#4a2f52', '#24405a', '#5a3a3e', '#2c4a46', '#443a66'], amb: 'rgba(60,20,90,0.20)', neon: true },
      desc: '최종 병기 오메가가 기다리는 심야의 거대 도시.',
    },
  ];

  K.DAILY_MODS = [
    { id: 'army', name: '조기 출격', desc: '방위군이 2배 빨리 온다' },
    { id: 'tough', name: '강화 건물', desc: '건물 체력 +35%' },
    { id: 'dna2', name: 'DNA 폭주', desc: 'DNA 획득 2배' },
    { id: 'weak', name: '약한 괴수', desc: '최대 체력 -25%' },
    { id: 'boss', name: '보스 선발', desc: '파괴율 40%에서 보스 등장' },
    { id: 'fast', name: '질주', desc: '이동 속도 +25%' },
  ];

  /* ── 업적 24 ────────────────────────────────────────────── */
  K.ACH = [
    { id: 'first', name: '첫 상륙', desc: '건물 하나를 무너뜨린다' },
    { id: 'b50', name: '철거반', desc: '건물 50채 파괴' },
    { id: 'b200', name: '도시 청소', desc: '건물 200채 파괴' },
    { id: 't2', name: '아성체', desc: 'Tier 2에 도달' },
    { id: 't3', name: '거수', desc: 'Tier 3에 도달' },
    { id: 't4', name: '초거수', desc: 'Tier 4에 도달' },
    { id: 'boss1', name: '함정 격침', desc: '해안 경비 함정 격파' },
    { id: 'boss6', name: '오메가 격파', desc: '최종 병기 오메가 격파' },
    { id: 'clear1', name: '항구 정리', desc: '1구역 클리어' },
    { id: 'clear3', name: '3구역 돌파', desc: '3구역 클리어' },
    { id: 'clear6', name: '전 구역 제압', desc: '6구역 클리어' },
    { id: 'gas10', name: '연쇄 폭발', desc: '한 판에서 주유소·화학 탱크 10개 폭발' },
    { id: 'breath50', name: '브레스 장인', desc: '브레스로 건물 50채 파괴' },
    { id: 'stomp50', name: '밟기의 정석', desc: '점프 강타로 건물 50채 파괴' },
    { id: 'cars100', name: '차량 학살', desc: '누적 차량 100대 파괴' },
    { id: 'mutmax', name: '변이 완성', desc: '변이 하나를 5단계까지' },
    { id: 'allmut', name: '연구소장', desc: '변이 8종을 모두 1단계 이상' },
    { id: 'kaiju4', name: '괴수 사육사', desc: '괴수 4종 해금' },
    { id: 'daily', name: '오늘의 상륙', desc: '오늘의 상륙을 클리어' },
    { id: 'endless10', name: '끝없는 도시', desc: '무한 모드에서 보스 3회 격파' },
    { id: 'flawless', name: '무피해 보스', desc: '보스전에서 피해 없이 격파' },
    { id: 'codex20', name: '도감 수집가', desc: '도감 20종 등록' },
    { id: 'dna5000', name: 'DNA 부호', desc: '누적 DNA 5,000 획득' },
    { id: 'speed', name: '2분 클리어', desc: '한 구역을 2분 안에 클리어' },
  ];

  /* ── 도감 ───────────────────────────────────────────────── */
  K.CODEX = [
    { cat: 'kaiju', id: 'rex', name: '아토믹 렉스', note: '푸른 원자로 브레스. 균형형.' },
    { cat: 'kaiju', id: 'crab', name: '썬더 크랩', note: '등딱지로 포탄을 막고 번개를 뱉는다.' },
    { cat: 'kaiju', id: 'kong', name: '마그마 콩', note: '용암이 흐르는 팔로 땅을 찍는다.' },
    { cat: 'kaiju', id: 'mech', name: '메카 드래곤', note: '관통 레이저. 활공으로 미끄러진다.' },
    ...K.ZONES.map((z) => ({ cat: 'zone', id: z.id, name: z.name, note: z.desc })),
    { cat: 'building', id: 'house', name: '주택', note: 'Tier 1부터 밟아 부순다.' },
    { cat: 'building', id: 'shop', name: '상가', note: 'Tier 2. 파괴하면 간판이 떨어진다.' },
    { cat: 'building', id: 'apartment', name: '아파트', note: 'Tier 3. 층층이 무너진다.' },
    { cat: 'building', id: 'tower', name: '마천루', note: 'Tier 4. 초거수만이 손댈 수 있다.' },
    { cat: 'building', id: 'complexL', name: 'ㄱ자 복합 상가', note: 'Tier 2. 두 동이 ㄱ자로 맞붙은 상가.' },
    { cat: 'building', id: 'complexU', name: 'ㄷ자 몰', note: 'Tier 3. 안마당을 감싼 ㄷ자 대형 몰.' },
    { cat: 'building', id: 'mall', name: '대형 쇼핑몰', note: 'Tier 3. 유리 아트리움과 주차장이 붙은 저층 거대 건물.' },
    { cat: 'building', id: 'stadium', name: '대형 경기장', note: 'Tier 4. 관중석 고리가 통째로 무너진다.' },
    { cat: 'building', id: 'towerRound', name: '원형 타워', note: 'Tier 4. 둥근 외피가 한 층씩 벗겨진다.' },
    { cat: 'building', id: 'towerOct', name: '팔각 타워', note: 'Tier 4. 모서리 기둥이 먼저 부러진다.' },
    { cat: 'gimmick', id: 'gas', name: '주유소', note: '부수면 반경 내 연쇄 대폭발.' },
    { cat: 'gimmick', id: 'chem', name: '화학 탱크', note: '주유소보다 큰 연쇄 폭발.' },
    { cat: 'gimmick', id: 'power', name: '발전소', note: '터뜨리면 도시가 정전되고 브레스가 찬다.' },
    { cat: 'gimmick', id: 'food', name: '고기 트럭', note: '부수면 고기가 튀어나와 체력을 채운다.' },
    { cat: 'gimmick', id: 'crane', name: '항만 크레인', note: '해안 구역의 격자 마스트. 쓰러뜨리면 지브가 함께 꺾인다.' },
    { cat: 'gimmick', id: 'ship', name: '컨테이너선', note: '항구에 정박한 거대 화물선. 컨테이너 더미가 쏟아진다.' },
    { cat: 'gimmick', id: 'holo', name: '홀로그램 타워', note: '네온 구역의 거대 홀로그램. 부수면 화면이 꺼진다.' },
    { cat: 'gimmick', id: 'cooling', name: '냉각탑', note: '플랜트의 쌍곡면 냉각탑. 무너지면 증기가 퍼진다.' },
    { cat: 'gimmick', id: 'spire', name: '수도 타워', note: '수도의 초고층 랜드마크. 첨탑까지 무너진다.' },
    { cat: 'gimmick', id: 'dome', name: '레이더 돔', note: '요새의 구형 레이더. 안테나가 멈춘다.' },
    { cat: 'enemy', id: 'police', name: '경찰차', note: '가장 먼저 오는 방위군. 단발 사격.' },
    { cat: 'enemy', id: 'tank', name: '탱크', note: '착탄 지점을 붉게 예고한 뒤 포격.' },
    { cat: 'enemy', id: 'heli', name: '공격 헬기', note: '미사일로 위에서 압박한다.' },
    { cat: 'enemy', id: 'turret', name: '레이저 포탑', note: '긴 사거리의 직선 빔. 예고선을 보고 벗어나라.' },
    { cat: 'boss', id: 'ship', name: '해안 경비 함정', note: '주포 일제 사격과 어뢰.' },
    { cat: 'boss', id: 'dozer', name: '불도저 메카', note: '돌진 뒤에 등이 빈다.' },
    { cat: 'boss', id: 'flametank', name: '화염 전차', note: '부채꼴 화염. 옆으로 돌아라.' },
    { cat: 'boss', id: 'jet', name: '요격기', note: '폭격 뒤 착륙이 기회.' },
    { cat: 'boss', id: 'aegis', name: '이지스 로봇', note: '방패 앞에서는 피해가 반.' },
    { cat: 'boss', id: 'omega', name: '최종 병기 오메가', note: '코어가 열린 순간에만 크게 아프다.' },
  ];
  K.CODEX_CATS = { kaiju: '괴수', zone: '구역', building: '건물', gimmick: '기믹', enemy: '방위군', boss: '보스' };

  /* ── 저장 키 ────────────────────────────────────────────── */
  K.KEY_META = 'kaiju_meta_v1';
  K.KEY_RUN = 'kaiju_run_v1';
})();
