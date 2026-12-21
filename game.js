(() => {
  const D = TB.DATA;
  const ART = TB.ART;
  const {
    SAVE_KEY, LEGACY_SAVE_KEY, LEVEL_CAP, MAX_PARTY, SLOTS,
    NAMES, RACES, CLASSES, STARTER_BY_CLS, TIMERS,
    EVOLUTIONS, TALENTS, FOOD, POTIONS, SHOP_GEAR, ENEMIES, QUESTS
  } = D;
  const RECRUIT_LVLS = D.RECRUIT_LVLS || [1, 3, 6, 9];

  /* =====================================================================
     1. ERROR GUARD & UTILITY HELPERS
  ===================================================================== */
  function showErr(m) {
    const c = document.getElementById('errCard');
    const t = document.getElementById('errMsg');
    if (c && t) {
      t.textContent = String(m);
      c.classList.remove('hidden');
    }
  }
  window.onerror = (m) => showErr(m);
  window.hardReset = () => {
    try {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem(LEGACY_SAVE_KEY);
    } catch {}
    location.reload();
  };

  const uid = () => 'h_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  const xpNeed = (l) => Math.round(60 + (l - 1) * 60 + Math.pow(l - 1, 1.35) * 16);
  const fmt = (sec) => {
    const s = Math.max(0, Math.ceil(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };
  const fmtS = (sec) => {
    const s = Math.max(0, Math.ceil(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  /* =====================================================================
     2. HERO & WARBAND STATE MODEL (+ AUTOMATIC v11 MIGRATION)
  ===================================================================== */
  function freshQuests() {
    const q = {};
    QUESTS.forEach(x => { q[x.id] = { k: 0, done: false }; });
    return q;
  }

  function makeHero({ id, name, gender = 'male', race = 'human', cls = 'shadowblade' } = {}) {
    const validCls = CLASSES[cls] ? cls : 'shadowblade';
    const validRace = RACES[race] ? race : 'human';
    const starters = (STARTER_BY_CLS[validCls] || STARTER_BY_CLS.shadowblade).map(x => ({ ...x }));
    const hero = {
      id: id || uid(),
      name: (name || 'Aldric').trim() || 'Aldric',
      gender: gender === 'female' ? 'female' : 'male',
      race: validRace,
      cls: validCls,
      lvl: 1,
      xp: 0,
      hp: 100,
      tal: {},
      zone: 'emeraldwood',
      eq: {
        weapon: starters[0].id,
        armor: starters[1].id,
        legs: starters[2].id,
        helm: starters[3].id,
        trinket: starters[4].id
      },
      inv: starters,
      quests: freshQuests(),
      rest: null,
      newLoot: false
    };
        hero.hp = heroStats(hero).maxHp;
    if (TB.PROF) TB.PROF.ensureHero(hero);
    if (TB.ADV) TB.ADV.ensureHero(hero);
    return hero;
  }

    function defBattle() {
    return {
      qId: null, enId: 'gob_sneak', enHp: 72, rnd: 1, enActed: false,
      enBleed: 0, enBurn: 0, enWeak: 0,
            shld: 0, fury: false, cp: 0, surge: 0, faith: 0, wardActive: false,
      focusLock: false,
      cast: null, banked: null,
      log: [{ t: 'Select an ability to Roll Initiative & cast.', c: '#f3d479' }]
    };
  }

  function defState() {
    return {
      scr: 'create',
      roster: [],
      activeId: null,
      slotsUnlocked: 1,
      gold: 50,
      pots: { minor_hp: 2, greater_hp: 0, fury: 0, ironbark: 0 },
      food: { ale: 0, bread: 0, boar: 0, mead: 0, feast: 0 },
      amuletOwned: false,
      amuletOn: false,
      focusLock: false,
      mode: 'workout',
      form: 'short',
      customSec: 120,
      potIdx: 0,
      cfg: { audio: true, wake: false, fast: false },
      battle: defBattle(),
      dungeon: null
    };
  }

  function sanitizeHero(raw) {
    const base = makeHero({
      id: raw.id,
      name: raw.name,
      gender: raw.gender,
      race: raw.race,
      cls: raw.cls
    });
    const h = Object.assign(base, raw);
    if (!RACES[h.race]) h.race = 'human';
    if (!CLASSES[h.cls]) h.cls = 'shadowblade';
    h.lvl = Math.max(1, Math.min(LEVEL_CAP, Number(h.lvl) || 1));
    h.xp = Math.max(0, Number(h.xp) || 0);
    h.tal = Object.assign({}, raw.tal || {});
    h.eq = Object.assign({}, base.eq, raw.eq || {});
    h.inv = Array.isArray(raw.inv) && raw.inv.length ? raw.inv : base.inv;
    h.quests = Object.assign(freshQuests(), raw.quests || {});
    QUESTS.forEach(x => { if (!h.quests[x.id]) h.quests[x.id] = { k: 0, done: false }; });
        if (!['emeraldwood', 'sunmane', 'artisan'].includes(h.zone)) h.zone = 'emeraldwood';
    const maxHp = heroStats(h).maxHp;
    h.hp = Math.max(0, Math.min(maxHp, typeof raw.hp === 'number' ? raw.hp : maxHp));
    if (TB.PROF) TB.PROF.ensureHero(h);
    if (TB.ADV) TB.ADV.ensureHero(h);
    return h;
  }

  function loadState() {
    const d = defState();
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === 'object') {
          const s = Object.assign(d, p);
          s.cfg = Object.assign({}, d.cfg, p.cfg || {});
          s.pots = Object.assign({}, d.pots, p.pots || {});
          s.food = Object.assign({}, d.food, p.food || {});
                    if (!['short', 'long', 'custom', 'potions'].includes(s.form)) {
            s.form = s.mode === 'focus' ? 'long' : 'short';
          }
          s.mode = s.form === 'long' ? 'focus' : (s.form === 'short' ? 'workout' : (s.mode === 'focus' ? 'focus' : 'workout'));
          s.customSec = Math.max(30, Math.min(5400, Number(s.customSec) || 120));
          s.focusLock = Boolean(s.focusLock);
          s.battle = Object.assign(defBattle(), p.battle || {});
          if (!ENEMIES[s.battle.enId]) s.battle.enId = 'gob_sneak';
          if (!Array.isArray(s.battle.log)) s.battle.log = defBattle().log;
                    s.roster = Array.isArray(p.roster) ? p.roster.slice(0, MAX_PARTY).map(sanitizeHero) : [];
          s.slotsUnlocked = Math.max(1, Math.min(MAX_PARTY, Math.max(Number(p.slotsUnlocked) || 1, s.roster.length)));
          if (!s.roster.length) {
            s.scr = 'create';
            s.activeId = null;
            s.slotsUnlocked = 1;
          } else {
            if (!s.roster.some(h => h.id === s.activeId)) s.activeId = s.roster[0].id;
            if (!['tavern', 'battle'].includes(s.scr)) s.scr = 'tavern';
          }
          s.dungeon = (TB.DUNGEON && s.scr === 'battle') ? TB.DUNGEON.sanitize(p.dungeon, s.roster) : null;
          if (s.dungeon && s.dungeon.stage === 'fight') {
            const cur = s.roster.find(h => h.id === s.activeId);
            if (cur && cur.hp <= 0) {
              const alive = s.roster.find(h => h.hp > 0);
              if (alive) s.activeId = alive.id;
            }
          }
          return s;
        }
      }

      // Smoothly migrate an existing v11 single-hero checkpoint into Hero #1
      const legRaw = localStorage.getItem(LEGACY_SAVE_KEY);
      if (legRaw) {
        const leg = JSON.parse(legRaw);
        if (leg && leg.created) {
          const hero = sanitizeHero({
            id: uid(),
            name: leg.name, gender: leg.gender, race: leg.race, cls: leg.cls,
            lvl: leg.lvl, xp: leg.xp, hp: leg.hp, tal: leg.tal, zone: leg.zone,
            eq: leg.eq, inv: leg.inv, quests: leg.quests, rest: leg.rest, newLoot: leg.newLoot
          });
          d.roster = [hero];
          d.activeId = hero.id;
			 d.slotsUnlocked = hero.lvl >= (RECRUIT_LVLS[1] || 3) ? 2 : 1;
          d.scr = leg.scr === 'battle' ? 'battle' : 'tavern';
          d.gold = typeof leg.gold === 'number' ? leg.gold : 50;
          d.pots = Object.assign({}, d.pots, leg.pots || {});
          d.food = Object.assign({}, d.food, leg.food || {});
          d.amuletOwned = Boolean(leg.amuletOwned);
          d.amuletOn = Boolean(leg.amuletOn);
          d.mode = leg.mode === 'focus' ? 'focus' : 'workout';
          d.potIdx = Number(leg.potIdx) || 0;
          d.cfg = Object.assign({}, d.cfg, leg.cfg || {});
          d.battle = Object.assign(defBattle(), {
            qId: leg.qId, enId: ENEMIES[leg.enId] ? leg.enId : 'gob_sneak',
            enHp: leg.enHp || 72, rnd: leg.rnd || 1, enActed: Boolean(leg.enActed),
            enBleed: leg.enBleed || 0, enBurn: leg.enBurn || 0, enWeak: leg.enWeak || 0,
            shld: leg.shld || 0, fury: Boolean(leg.fury), cp: leg.cp || 0, surge: leg.surge || 0,
            wardActive: Boolean(leg.wardActive), cast: leg.cast || null, banked: leg.banked || null,
            log: Array.isArray(leg.log) ? leg.log : defBattle().log
          });
          return d;
        }
      }
    } catch {}
    return d;
  }

  let S = loadState();
  let draft = { name: 'Aldric', gender: 'male', race: 'human', cls: 'shadowblade' };
  let recruiting = false;
  let castIv = null, restIv = null, wakeLock = null, blockIv = null;
    let restMins = 5, initBusy = false, deathBusy = false, deathTimer = null, shopTab = 'food', sellConfirm = false;
  let pocketOn = false, awayAt = null, pendingAmbush = null;
    let claimQId = null, claimIdx = 0, retireConfirmId = null;
  let inspectMode = false, tipPinned = false, tipHoldTimer = null, tipSuppressClick = false;

  const sfx = (k) => TB.sfx(k, S.cfg.audio);
  const H = () => S.roster.find(h => h.id === S.activeId) || S.roster[0] || null;
  const B = () => S.battle;

  function save() {
    try {
      const payload = { ...S, scr: recruiting ? 'tavern' : S.scr };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {}
  }

  /* =====================================================================
     3. HERO STATS, ABILITIES & OVERCOOKING MATH
  ===================================================================== */
  function heroEq(h, sl) {
    const found = h.inv.find(i => i.id === h.eq[sl]);
    if (found) return found;
    return (STARTER_BY_CLS[h.cls] || STARTER_BY_CLS.shadowblade).find(i => i.slot === sl);
  }
  function heroTiers(h) {
    return {
      weapon: heroEq(h, 'weapon').tier || 0,
      armor: heroEq(h, 'armor').tier || 0,
      helm: heroEq(h, 'helm').tier || 0
    };
  }
  const talRank = (h, id) => (h && h.tal ? (h.tal[id] || 0) : 0);
  const talSpent = (h) => (h && h.tal ? Object.values(h.tal).reduce((a, b) => a + b, 0) : 0);
  const talAvail = (h) => (h ? Math.max(0, (h.lvl - 1) - talSpent(h)) : 0);

  function heroStats(h) {
    const cl = CLASSES[h.cls] || CLASSES.shadowblade;
    const eq = SLOTS.map(sl => heroEq(h, sl));
    let maxHp = cl.hp + (h.lvl - 1) * 18 + eq.reduce((a, i) => a + (i.hp || 0), 0);
    let atk = cl.atk + (h.lvl - 1) * 3.5 + eq.reduce((a, i) => a + (i.atk || 0), 0);
    let def = cl.def + Math.floor((h.lvl - 1) * 0.7) + eq.reduce((a, i) => a + (i.def || 0), 0);
    let crit = cl.crit + eq.reduce((a, i) => a + (i.crit || 0), 0);
    let spd = cl.spd + Math.floor((h.lvl - 1) * 0.25);

    if (h.race === 'dwarf') { maxHp *= 1.15; def += 2; }
    if (h.race === 'elf') { crit += 8; spd += 4; }
    if (h.race === 'orc') atk *= 1.12;

    if (h.cls === 'shadowblade') {
      atk *= 1 + talRank(h, 'sb_p1') * 0.06;
      crit += talRank(h, 'sb_p1') * 3;
      spd += talRank(h, 'sb_p2') * 3;
      maxHp *= 1 + talRank(h, 'sb_p2') * 0.08;
    } else if (h.cls === 'vanguard') {
      maxHp *= 1 + talRank(h, 'vg_p1') * 0.10;
      def += talRank(h, 'vg_p1') * 2;
      atk *= 1 + talRank(h, 'vg_p2') * 0.08;
      spd += talRank(h, 'vg_p2') * 2;
        } else if (h.cls === 'archmage') {
      atk *= 1 + talRank(h, 'am_p1') * 0.07;
      crit += talRank(h, 'am_p1') * 4;
      spd += talRank(h, 'am_p2') * 3;
      maxHp *= 1 + talRank(h, 'am_p2') * 0.08;
    } else if (h.cls === 'priest') {
      atk *= 1 + talRank(h, 'pr_p1') * 0.07;
      maxHp *= 1 + talRank(h, 'pr_p1') * 0.08;
      spd += talRank(h, 'pr_p2') * 3;
      def += talRank(h, 'pr_p2') * 2;
    }

    return {
      maxHp: Math.round(maxHp),
      atk: Math.round(atk),
      def: Math.round(def),
      crit: Math.min(85, Math.round(crit)),
      spd: Math.round(spd),
      xpNext: xpNeed(h.lvl)
    };
  }

  function getSlotTier(h, idx) {
    let tier = 0;
    TALENTS[h.cls].forEach(n => {
      if (n.slot === idx && talRank(h, n.id) > 0 && n.evo > tier) tier = n.evo;
    });
    return tier;
  }

  function getAb(idx, mode = S.mode, h = H()) {
    const tier = getSlotTier(h, idx);
    const base = EVOLUTIONS[h.cls][idx][tier];
    const tm = TIMERS[mode][idx];
    return {
      ...base,
      tier,
      id: `${h.cls}_${idx}_${tier}`,
      key: String(idx + 1),
      idx,
      s: tm.s,
      fs: tm.fs,
      mult: Number((base.mult * tm.m).toFixed(2))
    };
  }

  const isProtected = () => Boolean(pocketOn || B().wardActive || (S.amuletOwned && S.amuletOn));
  const isHeavy = () => {
    const e = ENEMIES[B().enId];
    return e ? (e.boss ? B().rnd % 2 === 0 : B().rnd % 3 === 0) : false;
  };
  const effSec = (ab) => (S.cfg.fast && ab.fs) ? ab.fs : ab.s;

    function getOvercook() {
    const b = B();
    if (!b.banked || !b.banked.readyAt) return { sec: 0, pct: 0, stage: 'READY', col: '#fef08a' };
    const sec = Math.max(0, Math.floor((Date.now() - b.banked.readyAt) / 1000));
    const isLong = (b.banked.sp && b.banked.sp.s >= 300) || S.mode === 'focus';
    const rate = S.cfg.fast ? 5 : (isLong ? 0.1 : 0.5);
    const pct = Math.min(150, Math.floor(sec * rate));
    let stage = 'WARM', col = '#fde047';
    if (pct >= 100) { stage = 'SUPERHEATED'; col = '#f43f5e'; }
    else if (pct >= 50) { stage = 'MOLTEN'; col = '#fb923c'; }
    else if (pct >= 15) { stage = 'SEARING'; col = '#f59e0b'; }
    return { sec, pct, stage, col };
  }

  /* =====================================================================
     4. CHARACTER CREATION & 4-HERO ROSTER MANAGEMENT
  ===================================================================== */
  function pickFreshDraft() {
    const races = Object.keys(RACES);
    const clss = Object.keys(CLASSES);
    const usedCls = new Set(S.roster.map(h => h.cls));
    const nextCls = clss.find(c => !usedCls.has(c)) || clss[S.roster.length % clss.length];
    const nextRace = races[S.roster.length % races.length];
    const gender = S.roster.length % 2 === 1 ? 'female' : 'male';
    const pool = NAMES[gender][nextRace];
    const usedNames = new Set(S.roster.map(h => h.name.toLowerCase()));
    const name = pool.find(n => !usedNames.has(n.toLowerCase())) || pool[0];
    draft = { name, gender, race: nextRace, cls: nextCls };
    document.getElementById('crName').value = draft.name;
  }

  window.randName = () => {
    sfx('click');
    const p = NAMES[draft.gender][draft.race];
    draft.name = p[Math.floor(Math.random() * p.length)];
    document.getElementById('crName').value = draft.name;
  };
  window.setGender = (g) => {
    sfx('click');
    draft.gender = g;
    draft.name = NAMES[g][draft.race][0];
    document.getElementById('crName').value = draft.name;
    renderCreate();
  };
  window.setRace = (r) => { sfx('click'); draft.race = r; renderCreate(); };
  window.setCls = (c) => { sfx('click'); draft.cls = c; renderCreate(); };

    function getRecruitLvl(slotIdx) {
    return RECRUIT_LVLS[slotIdx] || 9;
  }

  function syncSlotUnlocks() {
    let unlocked = 0;
    S.slotsUnlocked = Math.max(1, Math.min(MAX_PARTY, Math.max(Number(S.slotsUnlocked) || 1, S.roster.length)));
    while (S.slotsUnlocked < MAX_PARTY) {
      const reqHero = S.roster[S.slotsUnlocked - 1];
      const reqLvl = getRecruitLvl(S.slotsUnlocked);
      if (reqHero && reqHero.lvl >= reqLvl) {
        S.slotsUnlocked++;
        unlocked++;
      } else {
        break;
      }
    }
    return unlocked;
  }

  function slotUnlockHint(slotIdx) {
    const reqLvl = getRecruitLvl(slotIdx);
    const reqHero = S.roster[slotIdx - 1];
    if (reqHero) {
      return `Level ${reqHero.name} to Lv ${reqLvl} (Lv ${reqHero.lvl}/${reqLvl}) to unlock Slot ${slotIdx + 1}!`;
    }
    return `Recruit Hero #${slotIdx} and reach Lv ${reqLvl} to unlock Slot ${slotIdx + 1}!`;
  }

  window.lockedSlotTap = (slotIdx) => {
    sfx('click');
    toast(`🔒 ${slotUnlockHint(slotIdx)}`);
  };

  window.startRecruit = () => {
    syncSlotUnlocks();
    if (S.roster.length >= MAX_PARTY) {
      toast('Tavern Roster is full (4/4 heroes)!');
      return;
    }
    if (S.roster.length >= S.slotsUnlocked) {
      sfx('hit');
      toast(`🔒 ${slotUnlockHint(S.slotsUnlocked)}`);
      return;
    }
    sfx('click');
    closeModal('mRoster');
    recruiting = true;
    pickFreshDraft();
    S.scr = 'create';
    renderAll();
  };

  window.cancelRecruit = () => {
    if (!S.roster.length) return;
    sfx('click');
    recruiting = false;
    S.scr = 'tavern';
    renderAll();
  };

  window.enterWorld = () => {
    const nameVal = document.getElementById('crName').value.trim() || draft.name || 'Aldric';
    const hero = makeHero({
      name: nameVal,
      gender: draft.gender,
      race: draft.race,
      cls: draft.cls
    });
    S.roster.push(hero);
    S.activeId = hero.id;
    const wasRecruit = recruiting;
    recruiting = false;
    S.scr = 'tavern';
    sfx('win');
    save();
    renderAll();
    toast(wasRecruit
      ? `🍺 ${hero.name} joined The Hourglass Tavern! (${S.roster.length}/${MAX_PARTY})`
      : `Welcome, ${hero.name}! Tap the golden ! on the Quest Board!`);
  };

  window.selectHero = (id, quiet = false) => {
    if (!S.roster.some(h => h.id === id)) return;
    S.activeId = id;
    retireConfirmId = null;
    if (!quiet) sfx('click');
    save();
    renderAll();
    if (!document.getElementById('mQuest').classList.contains('hidden')) renderQuests();
    if (!document.getElementById('mRoster').classList.contains('hidden')) renderRoster();
    if (!document.getElementById('mRest').classList.contains('hidden')) renderRest();
    if (!document.getElementById('mHero').classList.contains('hidden')) renderHero();
        if (!document.getElementById('mTalent').classList.contains('hidden')) renderTalents();
    if (!document.getElementById('mProf').classList.contains('hidden') && TB.PROF) TB.PROF.render();
    if (!document.getElementById('mAdv').classList.contains('hidden') && TB.ADV) TB.ADV.render();
    if (!quiet) toast(`⚔️ Active Hero: ${H().name}`);
  };

  window.reqRetire = (id) => {
    if (S.roster.length <= 1) { toast('Must keep at least 1 hero in the tavern!'); return; }
    sfx('click');
    retireConfirmId = id;
    renderRoster();
  };
  window.cancelRetire = () => { sfx('click'); retireConfirmId = null; renderRoster(); };
  window.confirmRetire = (id) => {
    if (S.roster.length <= 1) return;
    const idx = S.roster.findIndex(h => h.id === id);
    if (idx < 0) return;
    const gone = S.roster.splice(idx, 1)[0];
    if (S.activeId === id) S.activeId = S.roster[0].id;
    retireConfirmId = null;
    sfx('hit');
    save();
    renderRoster();
    renderAll();
    toast(`👋 ${gone.name} retired from the tavern.`);
  };

  function renderCreate() {
    const r = RACES[draft.race];
    const c = CLASSES[draft.cls];
    const isRec = recruiting && S.roster.length > 0;
    document.getElementById('btnCrBack').classList.toggle('hidden', !isRec);
    document.getElementById('crSpacer').classList.toggle('hidden', !isRec);
    document.getElementById('crSub').textContent = isRec ? 'ADD TO THE HOURGLASS TAVERN' : '16-BIT FOCUS & WORKOUT RPG';
    document.getElementById('crTitle').textContent = isRec ? `RECRUIT HERO #${S.roster.length + 1}` : 'TIMER BATTLES';
    document.getElementById('btnCrEnter').textContent = isRec ? '🍺 JOIN THE TAVERN' : '⚔️ ENTER THE WORLD';

    document.getElementById('crTag').textContent = `${draft.gender === 'female' ? 'Female' : 'Male'} ${r.name} ${c.name}`;
    document.getElementById('crRacePass').textContent = r.pass;
    document.getElementById('crRaceDesc').textContent = r.desc;
    document.getElementById('gMale').className = `btn-tab ${draft.gender === 'male' ? 'on' : ''}`;
    document.getElementById('gFemale').className = `btn-tab ${draft.gender === 'female' ? 'on' : ''}`;

    document.getElementById('crRaces').innerHTML = Object.values(RACES).map(x =>
      `<button class="btn-tab flex col center ${draft.race === x.id ? 'on' : ''}" onclick="setRace('${x.id}')"><span style="font-size:16px">${x.ic}</span><span style="font-size:9px;margin-top:2px">${x.name}</span></button>`
    ).join('');

    document.getElementById('crClasses').innerHTML = Object.values(CLASSES).map(x =>
      `<button class="btn-tab" style="text-align:left;padding:8px 9px;${draft.cls === x.id ? 'border-color:#fef08a;background:linear-gradient(180deg,#52360c,#261805)' : ''}" onclick="setCls('${x.id}')"><div class="flex between"><span class="rpg" style="color:${draft.cls === x.id ? '#fef08a' : '#e2e8f0'};font-size:12px">${x.name}</span><span style="font-size:9px;color:#fcd34d">${x.role}</span></div><div style="font-size:10px;color:#cbd5e1;margin-top:3px">${x.desc}</div></button>`
    ).join('');
  }

    function renderPartyStrip() {
    const bar = document.getElementById('tavPartyBar');
    let html = '';
    for (let i = 0; i < MAX_PARTY; i++) {
      const hero = S.roster[i];
      if (hero) {
        const isAct = hero.id === S.activeId;
        const st = heroStats(hero);
        const pct = Math.max(0, Math.min(100, (hero.hp / st.maxHp) * 100));
                const rTag = hero.adv
          ? `<span class="party-adv-tag">🧭</span>`
          : (hero.rest ? `<span class="party-rest-tag">🔥</span>` : '');
        html += `<button class="party-pill ${isAct ? 'active' : ''}" onclick="selectHero('${hero.id}')">${rTag}<div class="flex aic g4" style="width:100%"><canvas id="pp_${hero.id}" width="32" height="32" style="width:24px;height:24px;border-radius:4px;border:1px solid #5c4214;flex-shrink:0"></canvas><div class="f1" style="text-align:left;min-width:0"><div class="rpg trunc" style="font-size:9px;line-height:1.1">${hero.name}</div><div class="px" style="font-size:8px;color:#fcd34d">Lv${hero.lvl}${talAvail(hero) > 0 ? ' 🌟' : ''}</div></div></div><div class="party-mini-hp"><div style="width:${pct}%;background:${pct > 35 ? '#22c55e' : '#ef4444'}"></div></div></button>`;
      } else if (i < S.slotsUnlocked) {
        html += `<button class="party-pill empty" onclick="startRecruit()"><span class="px" style="font-size:11px;line-height:1">+</span><span class="rpg" style="font-size:8px;margin-top:2px">RECRUIT</span></button>`;
      } else {
        const reqLvl = getRecruitLvl(i);
        html += `<button class="party-pill locked" onclick="lockedSlotTap(${i})"><span style="font-size:11px;line-height:1">🔒</span><span class="px" style="font-size:8px;margin-top:2px;color:#94a3b8">LV ${reqLvl}</span></button>`;
      }
    }
    bar.innerHTML = html;
    S.roster.forEach(h => ART.drawHeroPort('pp_' + h.id, h.gender, h.race, h.cls, heroTiers(h)));
  }
  window.openHeroTalents = (id) => {
    if (id && id !== S.activeId && S.roster.some(h => h.id === id)) {
      selectHero(id, true);
    }
    closeModal('mRoster');
    closeModal('mHero');
    openModal('mTalent');
  };

  function renderRoster() {
    syncSlotUnlocks();
    const bd = document.getElementById('mRosterBd');
    document.getElementById('rosSub').textContent = `${S.roster.length}/${S.slotsUnlocked} Unlocked (${MAX_PARTY} Max) • Shared Gold (${S.gold}g)`;
    const cards = S.roster.map(h => {
      const isAct = h.id === S.activeId;
      const st = heroStats(h);
      const qDone = QUESTS.filter(q => h.quests[q.id] && h.quests[q.id].done).length;
            const rRem = h.rest ? fmt((h.rest.end - Date.now()) / 1000) : null;
      const tAv = talAvail(h);
      const isConf = retireConfirmId === h.id;
      const actions = isConf
        ? `<div class="flex g4"><button class="btn btn-red" style="padding:4px 7px;font-size:9px" onclick="confirmRetire('${h.id}')">CONFIRM</button><button class="btn" style="padding:4px 7px;font-size:9px" onclick="cancelRetire()">NO</button></div>`
        : `<div class="flex col g4 shrink0" style="align-items:flex-end">
            ${isAct ? `<span class="px" style="font-size:9px;color:#15803d;padding:2px 5px;background:#dcfce7;border-radius:4px">ACTIVE ✓</span>` : `<button class="btn btn-gold" style="padding:4px 8px;font-size:9px" onclick="selectHero('${h.id}')">SELECT</button>`}
            <button class="btn ${tAv > 0 ? 'btn-gold unleash' : ''}" style="padding:3px 7px;font-size:9px" onclick="openHeroTalents('${h.id}')">🌟 TALENTS${tAv > 0 ? ` (+${tAv})` : ''}</button>
            ${h.rest ? `<button class="btn" style="padding:3px 6px;font-size:9px" onclick="wakeHero('${h.id}')">WAKE (${rRem})</button>` : ''}
            ${S.roster.length > 1 ? `<button class="btn btn-red" style="padding:2px 6px;font-size:8px" onclick="reqRetire('${h.id}')">Retire</button>` : ''}
          </div>`;
      return `<div class="parch ${isAct ? 'sel' : ''} flex aic g6">
        <div style="width:42px;height:42px;border:1.5px solid #7c5c26;border-radius:6px;overflow:hidden;flex-shrink:0"><canvas id="rp_${h.id}" width="32" height="32" style="width:100%;height:100%"></canvas></div>
        <div class="f1" style="min-width:0">
                    <div class="flex aic g4"><span class="rpg trunc" style="font-size:12px">${h.name}</span><span class="px" style="font-size:9px;color:#7c2d12">Lv${h.lvl}</span>${h.adv ? `<span class="px" style="font-size:9px;color:#0369a1">🧭 Adventuring</span>` : (h.rest ? `<span class="px" style="font-size:9px;color:#c2410c">🔥 Resting</span>` : '')}</div>
          <div style="font-size:10px;color:#4a3520">${RACES[h.race].name} ${CLASSES[h.cls].name} • ⚔${st.atk} 🛡${st.def}</div>
          <div style="font-size:9px;color:#5c4214">HP ${h.hp}/${st.maxHp} • Quests ${qDone}/${QUESTS.length}</div>
        </div>
        ${actions}
      </div>`;
    }).join('');

    let recruitBtn = '';
    if (S.roster.length >= MAX_PARTY) {
      recruitBtn = `<div class="card" style="text-align:center;font-size:10px;color:#94a3b8">Tavern is full (4/4 heroes). Retire a hero to recruit a new one.</div>`;
    } else if (S.roster.length < S.slotsUnlocked) {
      recruitBtn = `<button class="btn btn-gold rpg" style="width:100%;padding:10px;margin-top:4px" onclick="startRecruit()">+ RECRUIT NEW HERO (${S.roster.length}/${S.slotsUnlocked} UNLOCKED)</button>`;
    } else {
      recruitBtn = `<div class="card" style="text-align:center;margin-top:4px;border-color:#475569">
        <div class="rpg" style="font-size:11px;color:#cbd5e1">🔒 SLOT ${S.slotsUnlocked + 1} LOCKED</div>
        <div style="font-size:10px;color:#fcd34d;margin-top:2px">${slotUnlockHint(S.slotsUnlocked)}</div>
      </div>`;
    }

    bd.innerHTML = cards + recruitBtn;
    S.roster.forEach(h => ART.drawHeroPort('rp_' + h.id, h.gender, h.race, h.cls, heroTiers(h)));
  }

  /* =====================================================================
     5. TAVERN INTERACTION, QUESTS, REWARD CHOICES & PER-HERO HEARTH REST
  ===================================================================== */
  function onTavTap(e) {
    const cv = document.getElementById('cvTavern');
    const r = cv.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * cv.width;
    const y = ((e.clientY - r.top) / r.height) * cv.height;
    const hit = ART.getTavernHit(x, y);
    if (!hit) return;
    if (hit.type === 'hero') {
      if (hit.heroId === S.activeId) openModal('mHero');
      else selectHero(hit.heroId);
    }     else if (hit.type === 'hearth') openModal('mRest');
    else if (hit.type === 'orders') openModal('mProf');
    else if (hit.type === 'board') openModal('mQuest');
        else if (hit.type === 'bar') openModal('mShop');
    else if (hit.type === 'door') openModal('mAdv');
  }

  window.setZone = (z) => {
    const h = H();
    if (z === 'sunmane' && h.lvl < 10) {
      toast(`🔒 Sunmane Plains unlocks at Level 10 (${h.name} is Lv ${h.lvl})!`);
      return;
    }
    sfx('click');
    h.zone = z;
    save();
    renderQuests();
  };

    function renderQuests() {
    const h = H();
    if (h.zone === 'sunmane' && h.lvl < 10) h.zone = 'emeraldwood';

    const qBar = document.getElementById('qHeroBar');
    qBar.innerHTML = `<span class="px shrink0" style="font-size:9px;color:#d4a246">HERO:</span>` + S.roster.map(x => {
      const ready = QUESTS.some(q => !x.quests[q.id].done && x.quests[q.id].k >= q.req)
        || Boolean(TB.PROF && TB.PROF.hasReadyQuest(x));
      return `<button class="hero-chip ${x.id === S.activeId ? 'on' : ''}" onclick="selectHero('${x.id}')">${x.name} <span style="color:#fcd34d">Lv${x.lvl}</span>${x.rest ? '🔥' : ''}${ready ? '<span style="color:#4ade80">?</span>' : ''}</button>`;
    }).join('');

        const fb = document.getElementById('qFocusBar');
    if (fb) {
      fb.className = `focus-bar ${S.focusLock ? 'on' : ''}`;
      fb.innerHTML = `
        <div class="f1" style="min-width:0">
          <div class="rpg" style="font-size:11px;color:${S.focusLock ? '#fca5a5' : '#cbd5e1'}">${S.focusLock ? '🔒 FOCUS MODE: ON' : '🌙 FOCUS MODE: OFF'}</div>
          <div style="font-size:9px;color:${S.focusLock ? '#fecaca' : '#94a3b8'}">${S.focusLock ? 'Leaving the app during a quest abandons your attack!' : 'Toggle ON to abandon active attacks if you leave the app.'}</div>
        </div>
        <button class="btn ${S.focusLock ? 'btn-red' : ''} shrink0" style="padding:5px 9px;font-size:9.5px" onclick="toggleFocusLock()">${S.focusLock ? 'ON 🔒' : 'OFF'}</button>`;
    }document.getElementById('qz1').className = `btn-tab ${h.zone === 'emeraldwood' ? 'on' : ''}`;
    document.getElementById('qz2').className = `btn-tab ${h.zone === 'sunmane' ? 'on' : ''}`;
    document.getElementById('qz2Sub').textContent = h.lvl >= 10 ? 'Lv 10–20 • Centaurs' : '🔒 Unlocks Lv 10';
    const qz3 = document.getElementById('qz3');
    if (qz3) qz3.className = `btn-tab ${h.zone === 'artisan' ? 'on' : ''}`;
    const pa = document.getElementById('pipArtisan');
    if (pa && TB.PROF) pa.classList.toggle('hidden', !TB.PROF.hasReadyQuest(h));

    if (h.zone === 'artisan' && TB.PROF) {
      document.getElementById('mQuestBd').innerHTML = TB.PROF.questBoardHtml();
      return;
    }

    const list = QUESTS.filter(q => q.z === h.zone);
    const dungCard = TB.DUNGEON ? TB.DUNGEON.questBoardHtml(h.zone) : '';
    const restNote = h.rest
      ? `<div class="card" style="font-size:10px;color:#fcd34d;text-align:center">🔥 ${h.name} is resting by the hearth — starting a hunt wakes them and keeps all healed HP.</div>`
      : '';
    const patrol = `<div class="parch flex between aic g6"><div><div class="rpg" style="font-size:11px;color:#7c2d12">⚔️ Repeatable Zone Patrol</div><div style="font-size:10px;color:#4a3520">Hunt random ${h.zone === 'emeraldwood' ? 'Emeraldwood' : 'Sunmane Plains'} foes as ${h.name}</div></div><button class="btn" onclick="startPatrol()">HUNT</button></div>`;

    document.getElementById('mQuestBd').innerHTML = dungCard + restNote + patrol + list.map(q => {
      const p = h.quests[q.id];
      const ready = !p.done && p.k >= q.req;
      const b = p.done
        ? `<span class="px" style="font-size:10px;color:#15803d">DONE ✓</span>`
        : ready
          ? `<button class="btn btn-gold unleash" onclick="openClaim('${q.id}')">TURN IN!</button>`
          : `<button class="btn" onclick="startHunt('${q.id}')">${p.k ? 'CONTINUE' : 'ACCEPT'}</button>`;
      const chPreview = q.choices.map(c => `<span class="rar-${c.rar}" style="font-weight:700">${c.name}</span>`).join(' / ');
      return `<div class="parch flex aic g6" style="${q.boss ? 'border-color:#b91c1c' : ''}"><div style="width:36px;height:36px;border:1.5px solid #7c5c26;border-radius:5px;overflow:hidden;flex-shrink:0"><canvas id="qp_${q.id}" width="32" height="32" style="width:100%;height:100%"></canvas></div><div class="f1"><div class="flex aic g4"><span class="px" style="font-size:10px;color:#b45309">${ready ? '?' : '!'}</span><span class="px" style="font-size:9px;color:#5c4214">Lv${q.lvl}</span><span class="rpg trunc" style="font-size:11px;color:${q.boss ? '#991b1b' : '#261b12'}">${q.title}</span></div><div style="font-size:10px;color:#4a3520">${q.desc} (${p.k}/${q.req})</div><div style="font-size:9px;color:#5c4214">+${q.xp} XP • +${q.gold}g • Choose 1: ${chPreview}</div></div>${b}</div>`;
    }).join('');
    list.forEach(q => ART.drawEnemyPort(`qp_${q.id}`, q.en));
  }
  window.renderQuests = renderQuests;

    window.openClaim = (id) => {
    claimQId = id;
    claimIdx = 0;
    sfx('click');
    renderClaim();
    closeModal('mQuest');
    openModal('mQClaim');
  };
  window.pickClaim = (idx) => { sfx('click'); claimIdx = idx; renderClaim(); };

  function renderClaim() {
    const h = H();
    const q = QUESTS.find(x => x.id === claimQId);
    if (!q || !h) return;
    const gGain = h.race === 'human' ? Math.round(q.gold * 1.1) : q.gold;
    const cards = q.choices.map((c, idx) => {
      const eq = heroEq(h, c.slot);
      const d = (v, n) => v ? `<span style="color:${v > 0 ? '#15803d' : '#b91c1c'};font-weight:700">${v > 0 ? '+' : ''}${v}${n}</span>` : '';
      const del = [d(c.atk - (eq.atk || 0), 'ATK'), d(c.def - (eq.def || 0), 'DEF'), d(c.hp - (eq.hp || 0), 'HP'), d(c.crit - (eq.crit || 0), 'CRT')].filter(Boolean).join(' ') || 'Same stats';
      return `<div class="parch ${claimIdx === idx ? 'sel' : ''}" style="cursor:pointer" onclick="pickClaim(${idx})">
        <div class="flex between aic"><span class="rpg rar-${c.rar}" style="font-size:12px">${claimIdx === idx ? '✔ ' : ''}${c.name}</span><span class="px" style="font-size:9px;color:#5c4214;text-transform:uppercase">${c.slot}</span></div>
        <div style="font-size:10px;color:#4a3520;margin-top:2px">+${c.atk}ATK +${c.def}DEF +${c.hp}HP +${c.crit}CRT</div>
        <div style="font-size:10px;margin-top:2px">vs ${h.name}'s Equipped: ${del}</div>
      </div>`;
    }).join('');
    document.getElementById('mQClaimBd').innerHTML = `
      <div class="card" style="text-align:center"><div class="rpg" style="color:#fef08a;font-size:13px">${q.title}</div><div class="px" style="color:#fcd34d;font-size:11px;margin-top:2px">${h.name}: +${q.xp} XP • Shared: +${gGain}g</div></div>
      <div class="rpg" style="font-size:11px;color:#fcd34d">CHOOSE 1 REWARD:</div>
      <div class="flex col g6">${cards}</div>
      <div class="grid2"><button class="btn btn-gold rpg" style="padding:9px" onclick="confirmClaim(true)">CLAIM &amp; EQUIP</button><button class="btn rpg" style="padding:9px" onclick="confirmClaim(false)">CLAIM TO BAG</button></div>`;
  }

  window.confirmClaim = (autoEq) => {
    const h = H();
    const q = QUESTS.find(x => x.id === claimQId);
    const p = h && h.quests[claimQId];
    if (!q || !p || p.done) return;
    const reward = q.choices[claimIdx] || q.choices[0];
    p.done = true;
    const gGain = h.race === 'human' ? Math.round(q.gold * 1.1) : q.gold;
    S.gold += gGain;
    const xp = addXp(h, q.xp);
    if (!h.inv.some(i => i.id === reward.id)) {
      h.inv.push({ ...reward });
      if (!autoEq) h.newLoot = true;
    }
    if (autoEq) h.eq[reward.slot] = reward.id;
    sfx('win');
    closeModal('mQClaim');
    save();
    renderAll();
    toast(`📜 ${h.name} claimed ${reward.name}! (+${xp} XP, +${gGain}g)`);
  };

  function enterBattle(enId, qId) {
    const h = H();
    if (!h) return;
    if (h.adv) { toast(`🧭 ${h.name} is out on an Adventure! Tap the Doormat to return first.`); return; }
    if (h.rest) stopRestHero(h, false, true);
    sfx('click');
    closeModal('mQuest');
    S.dungeon = null;
        S.battle = Object.assign(defBattle(), {
      qId,
      enId,
      enHp: ENEMIES[enId].hp,
      focusLock: Boolean(S.focusLock),
      log: [{ t: `${h.name} encountered ${ENEMIES[enId].name}!${S.focusLock ? ' (🔒 Focus Mode ON)' : ''}`, c: '#f3d479' }]
    });
    clearDeathTimer();
    ART.animEnemy('idle', 0);
    pendingAmbush = null;
    S.scr = 'battle';
    save();
    renderAll();
  }

  window.startHunt = (id) => { const q = QUESTS.find(x => x.id === id); if (q) enterBattle(q.en, q.id); };
    window.startPatrol = () => {
    const h = H();
    const z = h.zone === 'sunmane' ? 'sunmane' : 'emeraldwood';
    const pool = Object.values(ENEMIES).filter(e => e.z === z && !e.boss);
    enterBattle(pool[Math.floor(Math.random() * pool.length)].id, null);
  };

  /* ---- PER-HERO BACKGROUND HEARTH REST TIMER ---- */
  window.setRestM = (m) => {
    sfx('click');
    restMins = Math.max(1, Math.min(120, Math.round(m)));
    document.getElementById('rMins').value = restMins;
    renderRest();
  };
  window.adjRest = (d) => setRestM(restMins + d);
  window.onRestIn = () => {
    const v = parseInt(document.getElementById('rMins').value, 10);
    if (!isNaN(v)) { restMins = Math.max(1, Math.min(120, v)); renderRest(); }
  };

  window.startRest = () => {
    const h = H();
    const st = heroStats(h);
    if (h.adv) { toast(`🧭 ${h.name} is out on an Adventure! Return to Tavern first.`); return; }
    if (h.hp >= st.maxHp) { toast(`🔥 ${h.name} is already at Full HP!`); return; }
    const m = Math.max(1, Math.min(120, restMins));
    const tick = S.cfg.fast ? 3000 : 60000;
    const now = Date.now();
    h.rest = { st: now, end: now + m * tick, tick, tot: m, got: 0, healed: 0 };
    sfx('heal');
    save();
    ensureRestIv();
    renderRest();
    renderAll();
  };

  function stopRestHero(h, auto, silent = false) {
    if (!h || !h.rest) return;
    const healed = h.rest.healed || 0;
    h.rest = null;
    if (!S.roster.some(x => x.rest) && restIv) {
      clearInterval(restIv);
      restIv = null;
    }
    save();
    if (!silent) {
      toast(auto ? `🔥 ${h.name} finished resting! (+${healed} HP)` : `🔥 ${h.name} woke up. Kept +${healed} HP.`);
    }
  }

  window.stopRest = (auto) => {
    stopRestHero(H(), auto, false);
    renderRest();
    renderAll();
  };

  window.wakeHero = (id) => {
    const hero = S.roster.find(x => x.id === id);
    if (!hero || !hero.rest) return;
    stopRestHero(hero, false, false);
    renderRoster();
    renderAll();
  };

  function ensureRestIv() {
    if (restIv) clearInterval(restIv);
    if (S.roster.some(x => x.rest)) {
      restIv = setInterval(() => syncAllRest(false), 300);
    }
  }

  function syncAllRest(wake) {
    let anyChanged = false;
    let totalWakeHeal = 0;
    const now = Date.now();

    S.roster.forEach(h => {
      if (!h.rest) return;
      const r = h.rest;
      const st = heroStats(h);
      const earned = Math.min(r.tot, Math.floor(Math.max(0, now - r.st) / r.tick));
      const d = earned - r.got;
      if (d > 0) {
        const gain = Math.min(st.maxHp - h.hp, d * 5);
        h.hp = Math.min(st.maxHp, h.hp + gain);
        r.got = earned;
        r.healed += gain;
        totalWakeHeal += gain;
        anyChanged = true;
        if (gain > 0 && S.scr === 'tavern') {
          sfx('heal');
          ART.addTavFloat(40 + Math.random() * 25, 130, `+${gain} HP`, 42);
        }
      }
      if (h.hp >= st.maxHp || now >= r.end) {
        stopRestHero(h, true, wake);
        anyChanged = true;
      }
    });

    if (anyChanged) {
      save();
      renderAll();
    }
    if (wake && totalWakeHeal > 0) toast(`🌙 Party restored +${totalWakeHeal} HP while away!`);
    updRestBadges();
    if (!document.getElementById('mRest').classList.contains('hidden')) renderRest();
    if (!document.getElementById('mRoster').classList.contains('hidden') && anyChanged) renderRoster();
  }

    function updRestBadges() {
    const h = H();
    const p = document.getElementById('tavRestPill');
    if (!h || !h.rest) {
      p.classList.add('hidden');
      return;
    }
    const rem = Math.max(0, (h.rest.end - Date.now()) / 1000);
    document.getElementById('tavRestPillTxt').textContent = fmt(rem);
    p.classList.remove('hidden');
  }

  function renderRest() {
    const h = H();
    if (!h) return;
    const st = heroStats(h);
    const miss = Math.max(0, st.maxHp - h.hp);
    document.getElementById('rModalTitle').textContent = `🔥 HEARTH REST — ${h.name.toUpperCase()}`;
    document.getElementById('rHeroLabel').textContent = `${h.name}'s Health`;
    document.getElementById('rHpTxt').textContent = `${h.hp}/${st.maxHp} HP`;
    document.getElementById('rHpFill').style.width = `${(h.hp / st.maxHp) * 100}%`;
    document.getElementById('rRate').textContent = S.cfg.fast ? '⚡ Fast-Timers: +5 HP / 3 sec' : '+5 HP per minute spent resting';

    if (h.rest) {
      document.getElementById('rSetup').classList.add('hidden');
      document.getElementById('rActive').classList.remove('hidden');
      const r = h.rest, now = Date.now(), rem = Math.max(0, r.end - now);
      document.getElementById('rRem').textContent = fmt(rem / 1000);
      document.getElementById('rBar').style.width = `${Math.min(100, ((r.end - r.st - rem) / Math.max(1, r.end - r.st)) * 100)}%`;
      document.getElementById('rNext').textContent = `Next +5 HP in ${fmt(Math.max(0, (r.st + (r.got + 1) * r.tick - now) / 1000))}`;
      document.getElementById('rEarned').textContent = `Restored: +${r.healed} HP`;
    } else {
      document.getElementById('rSetup').classList.remove('hidden');
      document.getElementById('rActive').classList.add('hidden');
      const fm = Math.max(1, Math.min(120, Math.ceil(miss / 5)));
      document.getElementById('rPresets').innerHTML = [
        { l: '1m', m: 1 }, { l: '5m', m: 5 }, { l: '10m', m: 10 }, { l: `Full(${fm}m)`, m: fm }
      ].map(x => `<button class="btn-tab ${restMins === x.m ? 'on' : ''}" onclick="setRestM(${x.m})">${x.l}</button>`).join('');
      document.getElementById('rPrev').textContent = miss <= 0 ? 'Full HP!' : `${restMins}m → +${Math.min(miss, restMins * 5)} HP`;
      document.getElementById('rStartBtn').disabled = miss <= 0;
    }
  }

  /* =====================================================================
     6. GARRICK'S SHOP, HERO SHEET & CLASS TALENTS
  ===================================================================== */
  window.setShopTab = (t) => { sfx('click'); shopTab = t; sellConfirm = false; renderShop(); };

  window.buyFood = (id, eat) => {
    const h = H();
    const f = FOOD.find(x => x.id === id);
    if (!f || S.gold < f.price) { toast('Not enough gold!'); return; }
    const st = heroStats(h);
    if (eat) {
      if (h.hp >= st.maxHp) { toast(`${h.name} is already at Full HP!`); return; }
      S.gold -= f.price;
      const gain = f.full ? st.maxHp - h.hp : Math.min(st.maxHp - h.hp, f.heal);
      h.hp = Math.min(st.maxHp, h.hp + gain);
      if (h.hp >= st.maxHp && h.rest) stopRestHero(h, true, true);
      sfx('heal');
      ART.addTavFloat(110, 140, `+${gain} HP`, 40);
      toast(`${f.ic} ${h.name} ate ${f.name}! +${gain} HP`);
    } else {
      S.gold -= f.price;
      S.food[id] = (S.food[id] || 0) + 1;
      sfx('coin');
      toast(`Stashed ${f.name} in shared bag`);
    }
    save(); renderShop(); renderAll();
  };

  window.eatBag = (id) => {
    if (S.scr !== 'tavern') return;
    const h = H();
    const f = FOOD.find(x => x.id === id);
    const st = heroStats(h);
    if (!f || !S.food[id] || h.hp >= st.maxHp) return;
    S.food[id]--;
    const gain = f.full ? st.maxHp - h.hp : Math.min(st.maxHp - h.hp, f.heal);
    h.hp = Math.min(st.maxHp, h.hp + gain);
    if (h.hp >= st.maxHp && h.rest) stopRestHero(h, true, true);
    sfx('heal');
    save(); renderHero(); renderAll();
    toast(`${f.ic} ${h.name} +${gain} HP`);
  };

  window.buyPot = (id) => {
    const p = POTIONS.find(x => x.id === id);
    if (!p || S.gold < p.price) { toast('Not enough gold!'); return; }
    S.gold -= p.price;
    S.pots[id] = (S.pots[id] || 0) + 1;
    sfx('coin');
    save(); renderShop(); renderAll();
    toast(`Bought ${p.name}`);
  };

  window.buyWard = () => {
    if (B().wardActive) { toast('Ward already active!'); return; }
    if (S.gold < 25) { toast('Need 25g!'); return; }
    S.gold -= 25;
    B().wardActive = true;
    sfx('coin');
    save(); renderShop(); renderAll();
    toast('🛡️ Ward of Sanctuary active for next battle!');
  };

  window.buyAmulet = () => {
    if (S.amuletOwned) return;
    if (S.gold < 150) { toast('Need 150g!'); return; }
    S.gold -= 150;
    S.amuletOwned = true;
    S.amuletOn = true;
    sfx('win');
    save(); renderShop(); renderCfg(); renderAll();
    toast('🧿 Amulet of Unbroken Focus unlocked & ON!');
  };

  window.togAmulet = () => {
    if (!S.amuletOwned) return;
    S.amuletOn = !S.amuletOn;
    sfx('click');
    save(); renderCfg(); renderAll();
    toast(`🧿 Focus Amulet ${S.amuletOn ? 'ON (Safe)' : 'OFF (Ambushes Active)'}`);
  };

  window.quickWard = () => {
    if (S.amuletOwned) { togAmulet(); return; }
    if (B().wardActive) { toast('🛡️ Ward already active for this battle!'); return; }
    buyWard();
  };

  window.buyGear = (id) => {
    const h = H();
    const g = SHOP_GEAR.find(x => x.id === id);
    if (!g) return;
    if (h.lvl < g.req) { toast(`Requires Lv ${g.req}!`); return; }
    if (S.gold < g.price) { toast('Not enough gold!'); return; }
    if (h.inv.some(i => i.id === g.id)) return;
    S.gold -= g.price;
    h.inv.push({ ...g });
    h.eq[g.slot] = g.id;
    sfx('coin');
    save(); renderShop(); renderAll();
    toast(`${h.name} equipped ${g.name}!`);
  };

  window.sellOne = (id) => {
    const h = H();
    const idx = h.inv.findIndex(i => i.id === id);
    if (idx < 0) return;
    const it = h.inv[idx];
    if (h.eq[it.slot] === it.id) return;
    const v = Math.max(5, Math.round((it.price || 30) * 0.5));
    h.inv.splice(idx, 1);
    S.gold += v;
    sfx('coin');
    save(); renderShop(); renderAll();
    toast(`Sold for +${v}g`);
  };

  window.sellAll = () => {
    const h = H();
    const sp = h.inv.filter(i => h.eq[i.slot] !== i.id);
    if (!sp.length) return;
    if (!sellConfirm) { sellConfirm = true; renderShop(); return; }
    const tot = sp.reduce((a, i) => a + Math.max(5, Math.round((i.price || 30) * 0.5)), 0);
    h.inv = h.inv.filter(i => h.eq[i.slot] === i.id);
    S.gold += tot;
    sellConfirm = false;
    sfx('coin');
    save(); renderShop(); renderAll();
    toast(`Sold ${sp.length} items for +${tot}g!`);
  };

  function renderShop() {
    const h = H();
    if (!h) return;
    document.getElementById('shGold').textContent = `🪙 ${S.gold}g • Shopping as ${h.name} (Lv${h.lvl})`;
    ['Food', 'Pot', 'Gear', 'Sell'].forEach(k => {
      document.getElementById('st' + k).className = `btn-tab ${shopTab === k.toLowerCase() ? 'on' : ''}`;
    });
    const bd = document.getElementById('mShopBd');
    const st = heroStats(h);

    if (shopTab === 'food') {
      bd.innerHTML = FOOD.map(f =>
        `<div class="parch flex between aic g6"><div class="flex aic g6 f1"><span style="font-size:20px">${f.ic}</span><div class="f1"><div class="rpg trunc" style="font-size:11px">${f.name} ${S.food[f.id] ? `<span style="color:#15803d">(x${S.food[f.id]})</span>` : ''}</div><div style="font-size:10px;color:#4a3520">${f.desc} • 🪙${f.price}g</div></div></div><div class="flex col g4 shrink0"><button class="btn btn-green" style="padding:3px 6px;font-size:9px" ${S.gold >= f.price && h.hp < st.maxHp ? '' : 'disabled'} onclick="buyFood('${f.id}',true)">Buy &amp; Eat</button><button class="btn" style="padding:3px 6px;font-size:9px" ${S.gold >= f.price ? '' : 'disabled'} onclick="buyFood('${f.id}',false)">Buy to Bag</button></div></div>`
      ).join('');
    } else if (shopTab === 'pot') {
      const wards = `
        <div class="parch flex between aic g6" style="border-color:#0284c7"><div><div class="rpg" style="font-size:11px;color:#0369a1">🛡️ Ward of Sanctuary (1 Battle)</div><div style="font-size:10px;color:#4a3520">Disables Distraction Ambushes for 1 battle</div></div>${B().wardActive ? '<span class="px" style="font-size:9px;color:#15803d">ACTIVE</span>' : `<button class="btn btn-blue shrink0" ${S.gold >= 25 ? '' : 'disabled'} onclick="buyWard()">🪙25g</button>`}</div>
        <div class="parch flex between aic g6" style="border-color:#7e22ce"><div><div class="rpg" style="font-size:11px;color:#6b21a8">🧿 Amulet of Unbroken Focus</div><div style="font-size:10px;color:#4a3520">Permanent toggle to disable Distraction Ambushes</div></div>${S.amuletOwned ? '<span class="px" style="font-size:9px;color:#15803d">OWNED</span>' : `<button class="btn btn-gold shrink0" ${S.gold >= 150 ? '' : 'disabled'} onclick="buyAmulet()">🪙150g</button>`}</div>`;
      bd.innerHTML = wards + POTIONS.map(p =>
        `<div class="parch flex between aic g6"><div class="flex aic g6 f1"><canvas id="sp_${p.id}" width="16" height="16" style="width:28px;height:28px;flex-shrink:0"></canvas><div><div class="rpg" style="font-size:11px">${p.name} <span style="color:#15803d">(x${S.pots[p.id] || 0})</span></div><div style="font-size:10px;color:#4a3520">${p.desc}</div></div></div><button class="btn shrink0" ${S.gold >= p.price ? '' : 'disabled'} onclick="buyPot('${p.id}')">🪙${p.price}g</button></div>`
      ).join('');
      POTIONS.forEach(p => ART.drawIcon('sp_' + p.id, p.ic));
    } else if (shopTab === 'gear') {
      const note = h.lvl < 20 ? `<div class="card" style="font-size:10px;color:#93c5fd;text-align:center">🔒 Rare (Blue) gear unlocks at Level 20.</div>` : '';
      bd.innerHTML = note + SHOP_GEAR.map(g => {
        const eq = heroEq(h, g.slot), own = h.inv.some(i => i.id === g.id), ok = h.lvl >= g.req;
        const d = (v, n) => v ? `<span style="color:${v > 0 ? '#15803d' : '#b91c1c'};font-weight:700">${v > 0 ? '+' : ''}${v}${n}</span>` : '';
        const del = [d(g.atk - (eq.atk || 0), 'ATK'), d(g.def - (eq.def || 0), 'DEF'), d(g.hp - (eq.hp || 0), 'HP'), d(g.crit - (eq.crit || 0), 'CRT')].filter(Boolean).join(' ') || 'Same';
        return `<div class="parch flex between aic g6" style="${ok ? '' : 'opacity:.55'}"><div class="f1"><div class="flex aic g4"><span class="px" style="font-size:9px;color:${ok ? '#7c2d12' : '#b91c1c'}">Lv${g.req}</span><span class="rpg rar-${g.rar} trunc" style="font-size:11px">${g.name}</span></div><div style="font-size:10px;color:#4a3520;text-transform:uppercase">${g.slot} • ${del}</div></div>${own ? '<span class="px" style="font-size:9px;color:#15803d">OWNED</span>' : `<button class="btn shrink0" ${ok && S.gold >= g.price ? '' : 'disabled'} onclick="buyGear('${g.id}')">🪙${g.price}g</button>`}</div>`;
      }).join('');
    } else {
      const sp = h.inv.filter(i => h.eq[i.slot] !== i.id);
      const tot = sp.reduce((a, i) => a + Math.max(5, Math.round((i.price || 30) * 0.5)), 0);
      bd.innerHTML = !sp.length
        ? `<div style="text-align:center;padding:24px;color:#94a3b8">${h.name} has no spare items to sell.</div>`
        : `<div class="card flex between aic"><span style="color:#fef08a">${sp.length} spare • 🪙${tot}g</span><button class="btn ${sellConfirm ? 'btn-red' : 'btn-gold'}" onclick="sellAll()">${sellConfirm ? 'CONFIRM SELL ALL' : 'SELL ALL SPARE'}</button></div>` +
          sp.map(i => {
            const v = Math.max(5, Math.round((i.price || 30) * 0.5));
            return `<div class="parch flex between aic"><div><div class="rpg rar-${i.rar}" style="font-size:11px">${i.name}</div><div style="font-size:10px;color:#4a3520;text-transform:uppercase">${i.slot}</div></div><button class="btn btn-green" onclick="sellOne('${i.id}')">Sell +${v}g</button></div>`;
          }).join('');
    }
  }

  window.equip = (id) => {
    const h = H();
    const it = h.inv.find(i => i.id === id);
    if (!it) return;
    sfx('click');
    h.eq[it.slot] = it.id;
    save(); renderHero(); renderAll();
  };

  function renderHero() {
    const h = H();
    if (!h) return;
    h.newLoot = false;
    save();
    const st = heroStats(h), r = RACES[h.race];
    const eqHtml = SLOTS.map(sl => {
      const it = heroEq(h, sl);
      return `<div class="card"><div style="font-size:8px;color:#94a3b8;text-transform:uppercase">${sl}</div><div class="rpg rar-dk-${it.rar} trunc" style="font-size:10px">${it.name}</div></div>`;
    }).join('');
    const sbHtml = [0, 1, 2, 3].map(i => {
      const ab = getAb(i, S.mode, h);
      return `<div class="parch flex aic g6"><canvas id="sb_ic_${i}" width="16" height="16" style="width:24px;height:24px;flex-shrink:0"></canvas><div class="f1"><div class="rpg" style="font-size:10px">${ab.name} <span class="px" style="font-size:9px;color:#7c2d12">[T${ab.tier}]</span></div><div style="font-size:9px;color:#4a3520">${ab.desc}</div></div></div>`;
    }).join('');
    const fd = FOOD.filter(f => S.food[f.id] > 0);
    const fdHtml = !fd.length
      ? `<div class="card" style="text-align:center;color:#94a3b8;font-size:11px">No tavern food in shared bag.</div>`
      : fd.map(f => `<div class="card flex between aic"><span>${f.ic} ${f.name} x${S.food[f.id]}</span><button class="btn btn-green" style="padding:3px 8px;font-size:10px" ${h.hp < st.maxHp ? '' : 'disabled'} onclick="eatBag('${f.id}')">EAT</button></div>`).join('');
    const bagHtml = h.inv.map(i => {
      const on = h.eq[i.slot] === i.id;
      return `<div class="card flex between aic"><div><div class="rpg rar-dk-${i.rar}" style="font-size:11px">${i.name}</div><div style="font-size:9px;color:#94a3b8;text-transform:uppercase">${i.slot} • +${i.atk}ATK +${i.def || 0}DEF +${i.hp}HP</div></div><button class="btn ${on ? 'btn-green' : ''}" style="padding:3px 8px;font-size:10px" onclick="equip('${i.id}')">${on ? 'EQUIPPED' : 'EQUIP'}</button></div>`;
    }).join('');

        const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    let profCard = '';
    if (TB.PROF) {
      TB.PROF.ensureHero(h);
      const due = TB.PROF.countDueToday(h);
      profCard = `<div class="card flex between aic g6">
        <div class="f1" style="min-width:0">
          <div class="rpg" style="font-size:10px;color:#d4a246">⚒️ PROFESSIONS${due ? ` <span class="px" style="color:#fb923c">(${due} DUE)</span>` : ''}</div>
          <div style="font-size:10px;color:#e2e8f0;margin-top:2px" class="trunc">${esc(h.profs[0].ic)} ${esc(h.profs[0].name)} &nbsp;•&nbsp; ${esc(h.profs[1].ic)} ${esc(h.profs[1].name)}</div>
        </div>
        <button class="btn btn-gold shrink0" style="padding:4px 8px;font-size:9px" onclick="closeModal('mHero');openModal('mProf')">OPEN</button>
      </div>`;
    }
    const tAv = talAvail(h), tSp = talSpent(h);
    const talCard = `<div class="card flex between aic g6" style="${tAv > 0 ? 'border-color:#fef08a' : ''}">
      <div class="f1" style="min-width:0">
        <div class="rpg" style="font-size:10px;color:#d4a246">🌟 CLASS TALENTS${tAv > 0 ? ` <span class="px" style="color:#4ade80">(+${tAv} AVAIL)</span>` : ''}</div>
        <div style="font-size:10px;color:#e2e8f0;margin-top:2px">${CLASSES[h.cls].name} Tree • ${tSp} Spent / ${tAv} Available</div>
      </div>
      <button class="btn ${tAv > 0 ? 'btn-gold unleash' : ''} shrink0" style="padding:4px 8px;font-size:9px" onclick="openHeroTalents('${h.id}')">OPEN</button>
    </div>`;
document.getElementById('mHeroBd').innerHTML = `
      <div class="card flex aic g8"><div style="width:52px;height:52px;border:2px solid #d4a246;border-radius:7px;overflow:hidden;background:#121c16;flex-shrink:0"><canvas id="cvHeroMod" width="48" height="48" style="width:100%;height:100%"></canvas></div><div><div class="rpg" style="color:#fef08a;font-size:14px">${h.name}</div><div style="font-size:11px;color:#fcd34d">Lv ${h.lvl}/60 • ${h.gender === 'female' ? 'Female' : 'Male'} ${r.name} ${CLASSES[h.cls].name}</div><div style="font-size:10px;color:#4ade80">${r.pass}: ${r.desc}</div></div></div>
      <div class="grid5" style="text-align:center">
        <div class="card"><div style="font-size:8px;color:#94a3b8">ATK</div><div class="px" style="color:#fcd34d">${st.atk}</div></div>
        <div class="card"><div style="font-size:8px;color:#94a3b8">DEF</div><div class="px" style="color:#7dd3fc">${st.def}</div></div>
        <div class="card"><div style="font-size:8px;color:#94a3b8">HP</div><div class="px" style="color:#4ade80">${st.maxHp}</div></div>
        <div class="card"><div style="font-size:8px;color:#94a3b8">CRIT</div><div class="px" style="color:#f87171">${st.crit}%</div></div>
                             <div class="card"><div style="font-size:8px;color:#94a3b8">SPD</div><div class="px" style="color:#c084fc">+${st.spd}</div></div>
      </div>
      ${talCard}
      ${profCard}
      <div class="rpg" style="font-size:10px;color:#d4a246">EQUIPPED GEAR (5 SLOTS)</div><div class="grid3">${eqHtml}</div>
      <div class="rpg" style="font-size:10px;color:#d4a246">📖 CURRENT SPELLBOOK</div><div class="grid2">${sbHtml}</div>
      <div class="rpg" style="font-size:10px;color:#fcd34d">🍖 SHARED TAVERN FOOD</div><div class="flex col g4">${fdHtml}</div>
      <div class="rpg" style="font-size:10px;color:#d4a246">${h.name.toUpperCase()}'S GEAR BAG</div><div class="flex col g4">${bagHtml}</div>`;
    [0, 1, 2, 3].forEach(i => ART.drawIcon('sb_ic_' + i, getAb(i, S.mode, h).ic));
    ART.drawHeroPreview('cvHeroMod', { gender: h.gender, race: h.race, cls: h.cls, tiers: heroTiers(h) });
  }

  window.buyTal = (id) => {
    const h = H();
    const n = TALENTS[h.cls].find(x => x.id === id);
    if (!n) return;
    if (talSpent(h) < n.req || talAvail(h) <= 0 || talRank(h, id) >= n.max) return;
    if (n.pre && !talRank(h, n.pre)) { toast('Unlock previous evolution first!'); return; }
    h.tal[id] = talRank(h, id) + 1;
    sfx('coin');
    save(); renderTalents(); renderAll();
    if (n.evo) toast(`✨ ${h.name} evolved into ${n.name}!`);
  };

  window.respecTalents = () => {
    const h = H();
    h.tal = {};
    sfx('click');
    save(); renderTalents(); renderAll();
    toast(`${h.name}'s talents reset!`);
  };

  function renderTalents() {
    const h = H();
    if (!h) return;
    const tr = TALENTS[h.cls], av = talAvail(h), sp = talSpent(h);
    document.getElementById('talTitle').textContent = `${h.name.toUpperCase()} — ${CLASSES[h.cls].name.toUpperCase()}`;
    document.getElementById('talPts').textContent = `Available: ${av} • Spent: ${sp}`;
    document.getElementById('mTalentBd').innerHTML = [1, 2, 3, 4].map(t => {
      const req = [0, 0, 2, 4, 6][t], unl = sp >= req, ns = tr.filter(x => x.t === t);
      return `<div><div class="px" style="font-size:9px;color:${unl ? '#f3d479' : '#64748b'};margin-bottom:4px">TIER ${t} (${req} Pts Req)${t >= 3 ? ' — CAPSTONE EVOLUTIONS' : ''}</div><div class="${ns.length === 2 ? 'grid2' : 'grid3'}">${ns.map(n => {
        const r = talRank(h, n.id), preOk = !n.pre || talRank(h, n.pre) > 0, can = unl && preOk && av > 0 && r < n.max;
        return `<button class="card" style="text-align:left;border-color:${r >= n.max ? '#f3d479' : (can ? '#9e7626' : '#272e3d')};opacity:${r >= n.max || can ? 1 : .5}" onclick="buyTal('${n.id}')"><div class="flex between"><span>${n.ic}</span><span class="px" style="font-size:9px;color:#fcd34d">${r}/${n.max}</span></div><div class="rpg" style="font-size:10px;color:#fef08a">${n.name}</div><div style="font-size:9px;color:#cbd5e1;margin-top:2px">${n.desc}</div></button>`;
      }).join('')}</div></div>`;
    }).join('');
  }

  /* =====================================================================
     7. COMBAT, CASTING, OVERCOOKING & DISTRACTION AMBUSHES
  ===================================================================== */
    let alertIv = null;
  let alertCount = 0;
  let blurTimer = null;
  let focusAbandonedPending = false;
  const BASE_TITLE = 'Timer Battles — 16-Bit Retro RPG';

  function fireAlertPulse() {
    if (S.cfg.audio) TB.sfx('alarm', true);
    try {
      if (navigator.vibrate) {
        navigator.vibrate([320, 120, 320, 120, 520, 140, 320]);
      }
    } catch {}
  }

  function startTimerAlert(spellName) {
    stopTimerAlert(false);
    alertCount = 1;
    fireAlertPulse();
    document.title = `⏰ READY: ${spellName}! — Timer Battles`;
    const sb = document.getElementById('btSilenceBtn');
    if (sb) sb.classList.remove('hidden');
    alertIv = setInterval(() => {
      if (!B().banked || alertCount >= 6) {
        stopTimerAlert(false);
        return;
      }
      alertCount++;
      fireAlertPulse();
    }, 4500);
  }

  function stopTimerAlert(resetTitle = true) {
    if (alertIv) { clearInterval(alertIv); alertIv = null; }
    try { if (navigator.vibrate) navigator.vibrate(0); } catch {}
    const sb = document.getElementById('btSilenceBtn');
    if (sb) sb.classList.add('hidden');
    if (resetTitle) document.title = BASE_TITLE;
  }

  window.silenceAlert = () => {
    stopTimerAlert(false);
    sfx('click');
    toast('🔕 Alert silenced — spell still ready to Unleash!');
  };

  function showInitStage(spellName, text) {
    const dock = document.getElementById('battleDock');
    const stage = document.getElementById('battleTimerStage');
    if (dock) dock.classList.add('hidden');
    if (stage) {
      stage.classList.remove('hidden');
      stage.classList.remove('timer-finished');
    }
    ['btCast', 'btReady'].forEach(id => document.getElementById(id)?.classList.add('hidden'));
    const initEl = document.getElementById('btInit');
    if (initEl) initEl.classList.remove('hidden');
    const spEl = document.getElementById('btInitSpell');
    const txEl = document.getElementById('btInitTxt');
    if (spEl) spEl.textContent = spellName || 'ATTACK';
    if (txEl) txEl.textContent = text;
    requestAnimationFrame(ART.syncAllCanvases);
  }

  function updateInitStage(text) {
    const txEl = document.getElementById('btInitTxt');
    if (txEl) txEl.textContent = text;
  }

  function hideInitStage() {
    document.getElementById('btInit')?.classList.add('hidden');
  }

  async function reqWake() {
    if (!S.cfg.wake && !pocketOn) return;
    if (!B().cast && !pocketOn) return;
    try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch {}
  }
  async function relWake() {
    try { if (wakeLock) { await wakeLock.release(); wakeLock = null; } } catch {}
  }

  window.setPocket = (on) => {
    pocketOn = on;
    document.getElementById('pocketOverlay').classList.toggle('hidden', !on);
    if (on) reqWake();
    else if (!S.cfg.wake) relWake();
    renderCast();
  };

  function stopCastIv() { if (castIv) { clearInterval(castIv); castIv = null; } }
  function startCastIv() {
    stopCastIv();
    if (!B().cast && !B().banked) return;
    castIv = setInterval(() => {
      if (B().cast) {
        if (B().cast.end - Date.now() <= 0) finishCast();
        else renderCast();
      } else if (B().banked) {
        renderCast();
      } else stopCastIv();
    }, 250);
  }

    window.castSlot = (idx) => {
    if (tipSuppressClick) { tipSuppressClick = false; return; }
    if (inspectMode) { sfx('click'); showTip('ab', idx, true); return; }
    hideTip();
    if (TB.unlockAudio) TB.unlockAudio();
    if (S.dungeon && TB.DUNGEON) { TB.DUNGEON.startComboInit(idx); return; }
    startInit(getAb(idx));
  };

    function clearDeathTimer() {
    if (deathTimer) { clearTimeout(deathTimer); deathTimer = null; }
    deathBusy = false;
  }

  function playEnemyDeath(onDone) {
    if (deathBusy) return;
    const b = B(), en = ENEMIES[b.enId];
    const isBoss = Boolean(en && en.boss);
    deathBusy = true;

    deathTimer = setTimeout(() => {
      if (S.scr !== 'battle') { clearDeathTimer(); return; }
      const frames = isBoss ? 84 : 62;
      ART.animEnemy('die', frames, 10);
      ART.setShake(isBoss ? 14 : 9);
      sfx(isBoss ? 'die_boss' : 'die');
      ART.addFloat(126, 56, isBoss ? 'VANQUISHED!' : 'DEFEATED!', '#fef08a', true, 56);

      deathTimer = setTimeout(() => {
        deathTimer = null;
        deathBusy = false;
        if (S.scr === 'battle' && typeof onDone === 'function') onDone();
      }, isBoss ? 1400 : 1050);
    }, 280);
  }

  function startInit(sp) {
    const h = H(), b = B();
    if (b.cast || b.banked || initBusy || deathBusy || h.hp <= 0) return;
    if (TB.unlockAudio) TB.unlockAudio();
    initBusy = true;
    b.enActed = false;
    const st = heroStats(h), en = ENEMIES[b.enId];
    const hr = Math.floor(Math.random() * 20) + 1 + st.spd;
    const er = Math.floor(Math.random() * 20) + 1 + en.spd;
    const win = hr >= er;
    sfx('dice');

    showInitStage(sp.name, '🎲 ROLLING INITIATIVE...');

    setTimeout(() => {
      if (win) {
        updateInitStage(`🎲 INIT ${hr} vs ${er} — HERO FIRST!`);
        addLog(`🎲 Init ${hr} vs ${er}: ${h.name} acts first!`, '#4ade80');
      } else {
        b.enActed = true;
        updateInitStage(`🎲 INIT ${hr} vs ${er} — ${en.sh} STRIKES FIRST!`);
        addLog(`🎲 Init ${hr} vs ${er}: ${en.sh} strikes first!`, '#f87171');
        enemyHit(1.0, false);
      }
      setTimeout(() => {
        initBusy = false;
        hideInitStage();
        if (h.hp > 0) beginCast(sp);
        else { save(); renderAll(); }
      }, 480);
    }, 250);
  }

  function beginCast(sp) {
    if (TB.unlockAudio) TB.unlockAudio();
    const dur = effSec(sp) * 1000;
    const now = Date.now();
    B().cast = { sp, st: now, dur, end: now + dur };
    sfx('cast');
    if (S.cfg.wake) reqWake();
    save(); startCastIv(); renderCast(); renderBar();
  }

  function finishCast() {
    const b = B();
    if (!b.cast) return;
    const sp = b.cast.sp, readyAt = b.cast.end;
    b.cast = null;
    b.banked = { sp, readyAt };
    startTimerAlert(sp.name);
    toast(`⏰ ${sp.name} Ready! Tap UNLEASH!`);
    save(); startCastIv(); renderAll();
  }

  window.abandonCast = (reason) => {
    if (S.dungeon && TB.DUNGEON) { TB.DUNGEON.onAbandonCast(reason); return; }
    const b = B();
    if (!b.cast) return;
    stopCastIv(); stopTimerAlert(true); relWake(); setPocket(false);
    b.cast = null; b.surge = 0;
    if (reason === 'focus') {
      addLog('🔒 FOCUS BROKEN! Left app — attack abandoned!', '#f87171');
    } else {
      addLog('ABANDONED CAST! Enemy strikes!', '#f87171');
      toast('⚠ Cast Abandoned! Enemy Counterattack!');
    }
    enemyHit(1.25, true);
  };

    function triggerFocusAbandon() {
    if (S.scr !== 'battle' || !B().cast || !B().focusLock) return;
    focusAbandonedPending = true;
    window.abandonCast('focus');
    save();
  }

  // Native bridge hook (for Capacitor Android/iOS later to trigger only on real app switches)
  window.onNativeAppSwitch = () => triggerFocusAbandon();

  function onAway() {
    if (S.scr !== 'battle') return;
    const b = B();
    if (!b.cast && !b.banked) return;

    // Screen lock / page hide -> safely enter Pocket Mode instead of abandoning
    if (document.hidden) {
      if (blurTimer) { clearTimeout(blurTimer); blurTimer = null; }
      if (!pocketOn) window.setPocket(true);
      return;
    }

    // Desktop / split-screen focus loss while still visible (Focus Mode ON)
    if (b.cast && b.focusLock && !blurTimer) {
      blurTimer = setTimeout(() => {
        blurTimer = null;
        if (!document.hidden && !document.hasFocus() && S.scr === 'battle' && B().cast && B().focusLock) {
          triggerFocusAbandon();
        }
      }, 1200);
    }
  }

  function onReturn() {
    if (blurTimer) { clearTimeout(blurTimer); blurTimer = null; }
    syncAllRest(true);
    if (TB.ADV) TB.ADV.onReturn();
    if (S.scr !== 'battle') return;
    const b = B();
    if (focusAbandonedPending) {
      focusAbandonedPending = false;
      sfx('int');
      toast('🔒 Focus Broken! You left the app — attack abandoned!');
      renderAll();
      return;
    }
    if (b.cast && b.cast.end - Date.now() <= 0) finishCast();
    if (b.cast || b.banked) {
      startCastIv();
      renderCast();
      if (pocketOn) reqWake();
    }
  }

  function clearAmbush() {
    if (blockIv) { clearInterval(blockIv); blockIv = null; }
    pendingAmbush = null;
  }

  function enemyHit(mult, isAmbush) {
    if (S.dungeon && TB.DUNGEON) { TB.DUNGEON.enemyHit(mult, isAmbush); return; }
    const h = H(), b = B(), st = heroStats(h), en = ENEMIES[b.enId];
    const hvy = !isAmbush && isHeavy();
    let raw = en.atk * mult * (hvy ? 1.5 : 1.0) * (0.9 + Math.random() * 0.2);
    if (b.enWeak > 0) { raw *= 0.80; b.enWeak--; }
    if (h.cls === 'vanguard' && (isAmbush || hvy)) raw *= 0.60;
    if (h.race === 'undead' && isAmbush) raw *= 0.70;

    let dmg = Math.max(4, Math.round(Math.max(raw * 0.45, raw - st.def * 1.35)));
    let rem = dmg;
    if (b.shld > 0) {
      const abs = Math.min(b.shld, rem);
      b.shld -= abs;
      rem -= abs;
    }
    h.hp = Math.max(0, h.hp - rem);

    const v = document.getElementById('hitVig');
    v.classList.remove('hidden');
    void v.offsetWidth;
    clearTimeout(v._t);
    v._t = setTimeout(() => v.classList.add('hidden'), 420);

    ART.animEnemy('atk', 16);
    ART.animHero('hurt', 12, 8);
    ART.setShake(hvy || isAmbush ? 12 : 7);
    sfx(isAmbush ? 'int' : 'hit');
    ART.spawnParts(50, 95, '#ef4444', 14);
    ART.addFloat(34, 74, hvy ? `-${dmg} ${en.hvy}!` : `-${dmg}`, '#f87171', hvy || isAmbush, 46);
    addLog(`${en.sh} hit for ${dmg} DMG!`, '#f87171');
    save(); renderAll();
  }

  window.unleashSpell = () => {
    if (S.dungeon && TB.DUNGEON) { TB.DUNGEON.unleashCombo(); return; }
    const h = H(), b = B();
    if (!b.banked) return;
        const oc = getOvercook(), sp = b.banked.sp;
    b.banked = null;
    stopCastIv(); stopTimerAlert(true); setPocket(false);

    const st = heroStats(h), en = ENEMIES[b.enId];
    let dmg = st.atk * sp.mult * (1 + oc.pct / 100);
    let cc = st.crit + (sp.critB || 0);
    if (b.fury) dmg *= 1.25;
    if (sp.exec && b.enHp / en.hp <= 0.4) dmg *= 1.30;

        let faithUtilMult = 1;
    if (h.cls === 'shadowblade') {
      if (sp.finCp && b.cp > 0) { dmg *= 1 + b.cp * sp.finCp; cc += b.cp * 8; b.cp = 0; }
      else if (sp.cp) b.cp = Math.min(5, b.cp + sp.cp);
    } else if (h.cls === 'archmage') {
      if (sp.finSurge && b.surge > 0) { dmg *= 1 + b.surge * sp.finSurge; b.surge = 0; }
      else if (sp.surge) b.surge = Math.min(3, b.surge + sp.surge);
    } else if (h.cls === 'priest') {
      if (sp.finFaith && (b.faith || 0) > 0) {
        dmg *= 1 + b.faith * sp.finFaith;
        faithUtilMult = 1 + b.faith * 0.25;
        b.faith = 0;
      } else if (sp.faith) {
        b.faith = Math.min(3, (b.faith || 0) + sp.faith);
      }
    }

    const crit = Math.random() * 100 < cc;
    dmg = Math.max(1, Math.round(dmg * (0.94 + Math.random() * 0.12) * (crit ? 1.65 : 1)));

    if (sp.shld) {
      const shGain = Math.round(sp.shld * faithUtilMult);
      b.shld = Math.min(st.maxHp, b.shld + shGain);
      if (h.cls === 'priest') ART.addFloat(34, 62, `+${shGain} SH`, '#7dd3fc', false, 40);
    }
    let soloHeal = 0;
    if (sp.heal) soloHeal += Math.round(sp.heal * faithUtilMult);
    if (sp.healPct) soloHeal += Math.round(st.maxHp * sp.healPct * faithUtilMult);
    if (soloHeal > 0) {
      h.hp = Math.min(st.maxHp, h.hp + soloHeal);
      if (h.cls === 'priest') ART.addFloat(34, 74, `+${soloHeal} HP`, '#4ade80', false, 42);
    }
    if (h.race === 'undead') h.hp = Math.min(st.maxHp, h.hp + Math.max(1, Math.round(dmg * 0.05)));
    if (sp.bleed) b.enBleed = Math.max(b.enBleed, sp.bleed);
    if (sp.burn) b.enBurn = Math.max(b.enBurn, sp.burn);
    if (sp.weak) b.enWeak = Math.max(b.enWeak, sp.weak);

    let dot = 0;
    if (b.enBleed > 0) { dot += Math.max(3, Math.round(st.atk * 0.35)); b.enBleed--; }
    if (b.enBurn > 0) { dot += Math.max(4, Math.round(st.atk * 0.40)); b.enBurn--; }
    b.enHp = Math.max(0, b.enHp - dmg - dot);

    ART.animHero('atk', 16);
    ART.animEnemy('hurt', 12, 8);
    const tier = sp.tier || 0;
    ART.setShake(crit || tier >= 2 || oc.pct >= 50 ? 11 : (tier === 1 ? 6 : 3));
    sfx(crit || oc.pct >= 50 ? 'crit' : ('atk' + tier));
    const vCol = oc.pct >= 50 ? '#fb923c' : (tier === 0 ? '#e2e8f0' : (tier === 1 ? '#facc15' : '#c084fc'));
    ART.spawnParts(155, 92, vCol, tier === 0 ? 8 : (tier === 1 ? 16 : 24));
    ART.addFloat(136, 70, crit ? `CRIT -${dmg}!` : `-${dmg}!`, crit ? '#fef08a' : '#fff', crit || tier >= 2 || oc.pct >= 25, 48);
    if (dot > 0) ART.addFloat(145, 56, `-${dot} DoT`, '#fb923c', false, 40);
    addLog(`Unleashed ${sp.name}${oc.pct ? ` (+${oc.pct}% Overcook)` : ''} for ${dmg} DMG!`, crit ? '#fef08a' : '#4ade80');

        if (b.enHp <= 0) {
      playEnemyDeath(() => {
        winBattle();
        save();
        renderAll();
      });
    } else if (!b.enActed) {
      setTimeout(() => {
        if (B().enHp > 0 && H().hp > 0) {
          enemyHit(1.0, false);
          B().rnd++;
          save(); renderAll();
        }
      }, 440);
    } else {
      b.enActed = false;
      b.rnd++;
    }
    save(); renderAll();
  };

    function addXp(h, base) {
    const g = h.race === 'human' ? Math.round(base * 1.1) : base;
    if (h.lvl >= LEVEL_CAP) return 0;
    h.xp += g;
    while (h.lvl < LEVEL_CAP && h.xp >= xpNeed(h.lvl)) {
      h.xp -= xpNeed(h.lvl);
      h.lvl++;
      h.hp = heroStats(h).maxHp;
      const unlocked = syncSlotUnlocks();
      sfx('win');
      toast(unlocked
        ? `🌟 ${h.name} hit Lv ${h.lvl}! 🍺 Tavern Slot ${S.slotsUnlocked} unlocked!`
        : `🌟 ${h.name} hit Lv ${h.lvl}! +1 Talent Pt!`);
    }
    return g;
  }

  function winBattle() {
    if (S.dungeon && TB.DUNGEON) { TB.DUNGEON.onBossDefeated(); return; }
    const h = H(), b = B(), en = ENEMIES[b.enId];
    const xp = addXp(h, en.xp);
    const gGain = h.race === 'human' ? Math.round(en.gold * 1.1) : en.gold;
    S.gold += gGain;
    b.fury = false;
    b.wardActive = false;

    let qDone = false;
    QUESTS.forEach(q => {
      if (q.en === en.id && !h.quests[q.id].done && h.quests[q.id].k < q.req) {
        h.quests[q.id].k++;
        if (h.quests[q.id].k >= q.req) qDone = true;
      }
    });

    sfx('win');
    document.getElementById('vTitle').textContent = en.boss ? '👑 BOSS VANQUISHED!' : '⚔️ VICTORY!';
    document.getElementById('vSub').textContent = `${h.name} defeated ${en.name}!`;
    document.getElementById('vRew').textContent = `+${xp} XP • +${gGain} Gold`;
    document.getElementById('vQDone').classList.toggle('hidden', !qDone);
    openModal('mVic');
  }

  window.vicTavern = () => { closeModal('mVic'); S.scr = 'tavern'; save(); renderAll(); };
    window.vicNext = () => {
    const b = B();
    clearDeathTimer();
    ART.animEnemy('idle', 0);
    closeModal('mVic');
    b.enHp = ENEMIES[b.enId].hp;
    b.rnd = 1; b.enActed = false; b.enBleed = 0; b.enBurn = 0; b.enWeak = 0;
    save(); renderAll();
  };

    window.cycPot = () => { sfx('click'); S.potIdx = (S.potIdx + 1) % POTIONS.length; save(); renderBar(); };
  window.usePot = () => {
    const p = POTIONS[S.potIdx];
    if (p) usePotById(p.id);
  };
        window.usePotById = (potId) => {
    if (tipSuppressClick) { tipSuppressClick = false; return; }
    if (inspectMode) { sfx('click'); showTip('pot', potId, true); return; }
    hideTip();
    if (deathBusy) return;
    if (S.dungeon && TB.DUNGEON) { TB.DUNGEON.usePartyPotById(potId); return; }
    const h = H(), b = B();
    if (h.hp <= 0) return;
    const p = POTIONS.find(x => x.id === potId);
    if (!p) return;
    const q = S.pots[p.id] || 0;
    if (!q) { toast(`Out of ${p.name}!`); return; }
    const st = heroStats(h);
    S.pots[p.id]--;
    sfx('heal');
    if (p.id === 'minor_hp' || p.id === 'greater_hp') {
      const gain = Math.round(st.maxHp * (p.id === 'minor_hp' ? 0.35 : 0.70));
      h.hp = Math.min(st.maxHp, h.hp + gain);
      ART.addFloat(42, 74, `+${gain} HP`, '#4ade80', true, 44);
      addLog(`Drank ${p.name}! +${gain} HP.`, '#4ade80');
    } else if (p.id === 'fury') {
      b.fury = true;
      ART.addFloat(42, 74, 'FURY +25%!', '#fb923c', true, 44);
      addLog('Elixir of Fury active!', '#fb923c');
    } else {
      const sh = Math.round(st.maxHp * 0.30);
      b.shld = Math.min(st.maxHp, b.shld + sh);
      ART.addFloat(42, 74, `+${sh} SHIELD`, '#34d399', true, 44);
      addLog('Ironbark Tonic active!', '#34d399');
    }
    save(); renderAll();
  };

  /* =====================================================================
     8. UI RENDERERS, MODALS & CONFIG
  ===================================================================== */
  function addLog(t, c = '#cbd5e1') {
    B().log.unshift({ t, c });
    if (B().log.length > 18) B().log.pop();
  }

  function toast(m) {
    const el = document.getElementById('toast');
    el.textContent = m;
    el.classList.remove('hidden');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  function renderAll() {
    ['Create', 'Tavern', 'Battle'].forEach(n => {
      document.getElementById('screen' + n).classList.toggle('hidden', S.scr !== n.toLowerCase());
    });
    requestAnimationFrame(ART.syncAllCanvases);
    const h = H();
    if (S.scr === 'create' || !h) {
      renderCreate();
      return;
    }

    const st = heroStats(h);
    const xpPct = h.lvl >= LEVEL_CAP ? 100 : Math.min(100, (h.xp / st.xpNext) * 100);
    const xpStr = h.lvl >= LEVEL_CAP ? 'LVL 60 / 60 • MAX' : `LVL ${h.lvl} / 60 • ${h.xp} / ${st.xpNext} XP`;

        if (S.scr === 'tavern') {
      hideTip();
      if (inspectMode) setInspect(false);
      ART.drawHeroPort('cvTavPort', h.gender, h.race, h.cls, heroTiers(h));
      document.getElementById('tavLvl').textContent = h.lvl;
      document.getElementById('tavName').textContent = h.name.toUpperCase();
      document.getElementById('tavGold').textContent = `🪙 ${S.gold}g`;
      document.getElementById('tavHpFill').style.width = `${(h.hp / st.maxHp) * 100}%`;
      document.getElementById('tavHpTxt').textContent = `${h.hp}/${st.maxHp}`;
      document.getElementById('tavSub').textContent = `${h.gender === 'female' ? 'Female' : 'Male'} ${RACES[h.race].name} ${CLASSES[h.cls].name}`;
      document.getElementById('tavStat').textContent = `⚔${st.atk} 🛡${st.def}`;
            document.getElementById('tavPartyCount').textContent = `${S.roster.length}/${MAX_PARTY}`;
      document.getElementById('tavXpFill').style.width = `${xpPct}%`;
      document.getElementById('tavXpTxt').textContent = xpStr;

      const pp = document.getElementById('pipProf');
      if (pp && TB.PROF) {
        const due = TB.PROF.countDueToday(h);
        pp.textContent = due > 9 ? '9+' : String(due);
        pp.classList.toggle('hidden', due <= 0);
      }

            const fp = document.getElementById('tavFocusPill');
      if (fp) {
        fp.textContent = S.focusLock ? '🔒 FOCUS: ON' : '🌙 FOCUS: OFF';
        fp.className = `btn focus-pill ${S.focusLock ? 'on' : ''}`;
      }
      renderPartyStrip();
      updRestBadges();
      if (TB.ADV) TB.ADV.updPill();
    } else {
      const b = B(), en = ENEMIES[b.enId];
      ART.drawEnemyPort('cvBatEn', b.enId);

      if (S.dungeon && TB.DUNGEON) {
        TB.DUNGEON.renderBattleHud();
      } else {
        ART.drawHeroPort('cvBatHero', h.gender, h.race, h.cls, heroTiers(h));
        document.getElementById('bHeroLvl').textContent = h.lvl;
        document.getElementById('bHeroName').textContent = h.name.toUpperCase();
                document.getElementById('bHeroBuffs').textContent = `${b.fury ? '🔥' : ''}${b.shld > 0 ? '🛡️' : ''}${b.focusLock ? '🔒' : ''}`;
        document.getElementById('bHeroHp').style.width = `${(h.hp / st.maxHp) * 100}%`;
        document.getElementById('bHeroSh').style.width = `${Math.min(100, (b.shld / st.maxHp) * 100)}%`;
        document.getElementById('bHeroHpTxt').textContent = `${h.hp}/${st.maxHp}`;

        const rp = document.getElementById('bResPips'), rt = document.getElementById('bResTxt');
        rt.style.color = '#bae6fd';
        if (h.cls === 'shadowblade') {
          rp.innerHTML = Array.from({ length: 5 }, (_, i) => `<span style="width:7px;height:7px;border-radius:50%;background:${i < b.cp ? '#ef4444' : '#1e293b'};border:1px solid #fef08a"></span>`).join('');
          rt.textContent = `${b.cp}/5 CP`;
                } else if (h.cls === 'archmage') {
          rp.innerHTML = Array.from({ length: 3 }, (_, i) => `<span style="width:7px;height:7px;border-radius:50%;background:${i < b.surge ? '#a855f7' : '#1e293b'};border:1px solid #f0abfc"></span>`).join('');
          rt.textContent = `${b.surge}/3 SRG`;
        } else if (h.cls === 'priest') {
          const f = b.faith || 0;
          rp.innerHTML = Array.from({ length: 3 }, (_, i) => `<span style="width:7px;height:7px;border-radius:50%;background:${i < f ? '#facc15' : '#1e293b'};border:1px solid #fef9c3"></span>`).join('');
          rt.textContent = `${f}/3 FTH`;
        } else {
          rp.innerHTML = '';
          rt.textContent = `🛡 ${b.shld} SH`;
        }
      }

      const enMaxHp = (S.dungeon && TB.DUNGEON) ? TB.DUNGEON.getBossMaxHp() : en.hp;
      document.getElementById('bEnName').textContent = en.sh;
      document.getElementById('bEnHp').style.width = `${Math.max(0, Math.min(100, (b.enHp / Math.max(1, enMaxHp)) * 100))}%`;
      document.getElementById('bEnHpTxt').textContent = `${b.enHp}/${enMaxHp}`;
      document.getElementById('bEnLvl').textContent = `LV${en.lvl}`;
      document.getElementById('bBossCrown').classList.toggle('hidden', !en.boss);
      document.getElementById('bEnDebuff').textContent = `${b.enBleed ? '🩸' : ''}${b.enBurn ? '🔥' : ''}${b.enWeak ? '⬇️' : ''}`;

      const hvy = isHeavy(), hw = document.getElementById('bHeavyWarn'), ei = document.getElementById('bEnInt');
      if (hvy) {
        const isRaidCleave = S.dungeon && TB.DUNGEON && TB.DUNGEON.getSynergy().count > 1;
        ei.textContent = `⚠ ${en.hvy}`;
        ei.style.color = '#f87171';
        hw.textContent = isRaidCleave
          ? `⚠️ RAID CLEAVE NEXT: ${en.hvy} (ALL HEROES) — GUARD COMBO OR TONIC!`
          : `⚠️ HEAVY NEXT: ${en.hvy} (+50% DMG) — SHIELD OR POTION!`;
        hw.classList.remove('hidden');
      } else {
        ei.textContent = 'Strike';
        ei.style.color = '#cbd5e1';
        hw.classList.add('hidden');
      }

      if (TB.DUNGEON) TB.DUNGEON.renderBattlePartyBar();
      const aq = QUESTS.find(x => x.id === b.qId);
      const dTag = S.dungeon && TB.DUNGEON ? TB.DUNGEON.getTagLabel() : null;
      document.getElementById('bQuestTag').textContent = dTag || (aq ? `📜 ${aq.title} (${h.quests[aq.id].k}/${aq.req})` : '⚔️ Zone Patrol');

      const wiped = S.dungeon && TB.DUNGEON ? TB.DUNGEON.isWiped() : (h.hp <= 0);
      document.getElementById('defeatBox').classList.toggle('hidden', !wiped);
      document.getElementById('defTitle').textContent = S.dungeon ? 'PARTY WIPED' : 'DEFEATED';
      document.getElementById('defSub').textContent = S.dungeon
        ? 'Your entire party fell! All earned gold, XP, and boss loot were kept. Return to the Tavern to recover at 15% HP.'
        : 'Carried back to The Hourglass Tavern battered at 15% HP. Rest by the hearth, eat tavern food, or swap to a fresh hero!';

            document.getElementById('bLog').innerHTML = b.log.map(l => `<div style="color:${l.c}">${l.t}</div>`).join('');
      document.getElementById('bXpFill').style.width = `${xpPct}%`;
      document.getElementById('bXpTxt').textContent = xpStr;
      renderCast(); renderBar();
    }
  }

    const FORMS = ['short', 'long', 'custom', 'potions'];
  const FORM_META = {
    short:   { lbl: 'SHORT',  ic: 'form_short',   cls: 'form-short',   dot: 0, toast: '⚡ Short Form (30–90s)' },
    long:    { lbl: 'LONG',   ic: 'form_long',    cls: 'form-long',    dot: 1, toast: '🔮 Long Form (5–45m)' },
    custom:  { lbl: 'CUSTOM', ic: 'form_custom',  cls: 'form-custom',  dot: 2, toast: '⏱ Custom Timer Form' },
    potions: { lbl: 'POTS',   ic: 'form_potions', cls: 'form-potions', dot: 3, toast: '🧪 Potions Form' }
  };

  window.toggleFocusLock = () => {
    S.focusLock = !S.focusLock;
    sfx('click');
    save();
    renderAll();
    if (!document.getElementById('mQuest').classList.contains('hidden')) renderQuests();
    toast(S.focusLock
      ? '🔒 Focus Mode ON — leaving the app during a quest abandons your attack!'
      : '🌙 Focus Mode OFF — safe to switch apps while timers run.');
  };

      function escTip(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function setInspect(on) {
    inspectMode = Boolean(on);
    document.getElementById('btnInspect')?.classList.toggle('on', inspectMode);
    document.getElementById('battleDock')?.classList.toggle('inspect-on', inspectMode);
    if (!inspectMode) hideTip();
  }

  window.toggleInspect = () => {
    if (B().cast || B().banked || initBusy || deathBusy) return;
    sfx('click');
    setInspect(!inspectMode);
    toast(inspectMode
      ? '🔍 Inspect Mode ON — tap any ability to see its effects'
      : 'Inspect Mode OFF');
  };

  function hideTip() {
    tipPinned = false;
    const el = document.getElementById('battleTip');
    if (el) {
      el.classList.add('hidden');
      el.classList.remove('pinned');
    }
  }
  window.hideTip = hideTip;

  window.confirmTipAction = (kind, val) => {
    tipSuppressClick = false;
    hideTip();
    if (inspectMode) setInspect(false);
    if (kind === 'ab') castSlot(Number(val));
    else if (kind === 'pot') usePotById(val);
    else if (kind === 'form') switchForm();
  };

  function buildAbEffectTags(ab, st, res, enHpRatio, isParty, cls) {
    const tags = [];
    const fUtil = (cls === 'priest' && ab.finFaith && (res.faith || 0) > 0)
      ? (1 + res.faith * 0.25)
      : 1;

    if (ab.cp) tags.push({ c: 't-cp', t: `🔴 +${ab.cp} CP` });
    if (ab.finCp) {
      const cur = res.cp || 0;
      const nowTxt = cur > 0 ? ` (NOW +${Math.round(cur * ab.finCp * 100)}%, +${cur * 8}% Crit)` : '';
      tags.push({ c: 't-cp', t: `🔴 Spends CP: +${Math.round(ab.finCp * 100)}% DMG & +8% Crit/CP${nowTxt}` });
    }
    if (ab.surge) tags.push({ c: 't-res', t: `🟣 +${ab.surge} Surge` });
    if (ab.finSurge) {
      const cur = res.surge || 0;
      const nowTxt = cur > 0 ? ` (NOW +${Math.round(cur * ab.finSurge * 100)}%)` : '';
      tags.push({ c: 't-res', t: `🟣 Spends Surge: +${Math.round(ab.finSurge * 100)}% DMG/Surge${nowTxt}` });
    }
    if (ab.faith) tags.push({ c: 't-faith', t: `🟡 +${ab.faith} Faith` });
    if (ab.finFaith) {
      const cur = res.faith || 0;
      const nowTxt = cur > 0 ? ` (NOW +${Math.round(cur * ab.finFaith * 100)}% DMG)` : '';
      tags.push({ c: 't-faith', t: `🟡 Spends Faith: +${Math.round(ab.finFaith * 100)}% DMG, +25% Heal & Shield/Faith${nowTxt}` });
    }
    if (ab.shld) {
      const shVal = Math.round(ab.shld * fUtil);
      const teamTxt = isParty
        ? (cls === 'priest' ? ' (+75% Team)' : (cls === 'vanguard' ? ' (+35% Team)' : ''))
        : '';
      tags.push({ c: 't-shld', t: `🛡️ +${shVal} Shield${teamTxt}` });
    }
    const hFlat = ab.heal ? Math.round(ab.heal * fUtil) : 0;
    const hPct = ab.healPct ? Math.round(st.maxHp * ab.healPct * fUtil) : 0;
    const hTot = hFlat + hPct;
    if (hTot > 0) {
      const pctTxt = ab.healPct ? ` (${Math.round(ab.healPct * 100)}%)` : '';
      const teamTxt = isParty ? (cls === 'priest' ? ' · All Allies' : ' · +50% Team') : '';
      tags.push({ c: 't-heal', t: `💚 +${hTot} HP${pctTxt}${teamTxt}` });
    }
    if (ab.bleed) {
      const tick = Math.max(3, Math.round(st.atk * (isParty ? 0.40 : 0.35)));
      tags.push({ c: 't-dot', t: `🩸 Bleed ${ab.bleed}r (~${tick}/r)` });
    }
    if (ab.burn) {
      const tick = Math.max(4, Math.round(st.atk * (isParty ? 0.45 : 0.40)));
      tags.push({ c: 't-dot', t: `🔥 Burn ${ab.burn}r (~${tick}/r)` });
    }
    if (ab.weak) tags.push({ c: 't-debuff', t: `⬇️ Weaken ${ab.weak}r (-20% Foe DMG)` });
    if (ab.exec) tags.push({ c: 't-exec', t: `💀 Execute +30% (<40% HP${enHpRatio <= 0.4 ? ' • ACTIVE!' : ''})` });
    if (ab.critB) tags.push({ c: 't-crit', t: `🎯 +${ab.critB}% Crit` });
    return tags;
  }

  function showTip(kind, val, pinned = false) {
    const el = document.getElementById('battleTip');
    const b = B();
    if (!el || S.scr !== 'battle' || b.cast || b.banked) { hideTip(); return; }

    let html = '';
    if (kind === 'ab') {
      const idx = Number(val);
      if (S.dungeon && TB.DUNGEON && TB.DUNGEON.getComboTipData) {
        const data = TB.DUNGEON.getComboTipData(idx);
        if (!data || !data.sp) return;
        const d = effSec(data.sp);
        const durLbl = d < 60 ? `${d}s` : `${Math.round(d / 60)}m`;
        const enRatio = b.enHp / Math.max(1, data.bossMaxHp);

        if (data.members.length === 1) {
          const { h, st, hs, ab } = data.members[0];
          const tags = buildAbEffectTags(ab, st, hs, enRatio, false, h.cls);
          const tBadge = ab.tier > 0 ? `<span class="ab-tip-tier t${ab.tier}">T${ab.tier}</span>` : '';
          html = `
            <div class="ab-tip-hd">
              <div class="flex aic g6 f1" style="min-width:0">
                <span class="rpg trunc" style="font-size:12.5px;color:#fef08a">${escTip(ab.name)}</span>
                ${tBadge}
              </div>
              <span class="px shrink0" style="font-size:10px;color:#4ade80">~${data.est} DMG • ${durLbl}</span>
            </div>
            <div class="ab-tip-desc">${escTip(ab.desc)}</div>
            ${tags.length ? `<div class="ab-tip-tags">${tags.map(t => `<span class="ab-tag ${t.c}">${t.t}</span>`).join('')}</div>` : ''}`;
        } else {
          const rows = data.members.map(({ h, st, hs, ab }) => {
            const tags = buildAbEffectTags(ab, st, hs, enRatio, true, h.cls);
            const effTxt = tags.length
              ? tags.map(t => t.t).join(' · ')
              : escTip(ab.desc);
            return `<div class="ab-tip-member">
              <div><span class="rpg" style="color:#fef08a">${escTip(h.name)}</span> <span style="color:#94a3b8">—</span> <span style="color:#fcd34d;font-weight:700">${escTip(ab.name)}</span></div>
              <div class="px" style="font-size:8.5px;color:#cbd5e1;margin-top:2px">${effTxt}</div>
            </div>`;
          }).join('');
          html = `
            <div class="ab-tip-hd">
              <div class="flex aic g6 f1" style="min-width:0">
                <span class="rpg trunc" style="font-size:12.5px;color:#fef08a">${escTip(data.sp.name)}</span>
                <span class="px" style="font-size:8.5px;color:#fcd34d">${data.syn.label}</span>
              </div>
              <span class="px shrink0" style="font-size:10px;color:#4ade80">~${data.est} DMG • ${durLbl}</span>
            </div>
            <div class="ab-tip-party">${rows}</div>`;
        }
        if (pinned) {
          html += `<div class="ab-tip-foot">
            <button class="btn btn-gold rpg f1" style="padding:6px;font-size:11px" onclick="confirmTipAction('ab',${idx})">⚔️ CAST (${durLbl})</button>
            <button class="btn shrink0" style="padding:6px 10px" onclick="hideTip()">✕</button>
          </div>`;
        }
      } else {
        const h = H(), st = heroStats(h), en = ENEMIES[b.enId];
        const ab = getAb(idx, S.mode, h);
        const d = effSec(ab);
        const durLbl = d < 60 ? `${d}s` : `${Math.round(d / 60)}m`;
        const enRatio = b.enHp / Math.max(1, en ? en.hp : 100);

        let dmg = st.atk * ab.mult;
        if (b.fury) dmg *= 1.25;
        if (ab.exec && enRatio <= 0.4) dmg *= 1.30;
        if (h.cls === 'shadowblade' && ab.finCp && b.cp > 0) dmg *= 1 + b.cp * ab.finCp;
        else if (h.cls === 'archmage' && ab.finSurge && b.surge > 0) dmg *= 1 + b.surge * ab.finSurge;
        else if (h.cls === 'priest' && ab.finFaith && (b.faith || 0) > 0) dmg *= 1 + b.faith * ab.finFaith;
        const est = Math.max(1, Math.round(dmg));

        const tags = buildAbEffectTags(ab, st, b, enRatio, false, h.cls);
        const tBadge = ab.tier > 0 ? `<span class="ab-tip-tier t${ab.tier}">T${ab.tier}</span>` : '';
        html = `
          <div class="ab-tip-hd">
            <div class="flex aic g6 f1" style="min-width:0">
              <span class="rpg trunc" style="font-size:12.5px;color:#fef08a">${escTip(ab.name)}</span>
              ${tBadge}
            </div>
            <span class="px shrink0" style="font-size:10px;color:#4ade80">~${est} DMG • ${durLbl}</span>
          </div>
          <div class="ab-tip-desc">${escTip(ab.desc)}</div>
          ${tags.length ? `<div class="ab-tip-tags">${tags.map(t => `<span class="ab-tag ${t.c}">${t.t}</span>`).join('')}</div>` : ''}
          ${pinned ? `<div class="ab-tip-foot">
            <button class="btn btn-gold rpg f1" style="padding:6px;font-size:11px" onclick="confirmTipAction('ab',${idx})">⚔️ CAST ${escTip(ab.sh.toUpperCase())} (${durLbl})</button>
            <button class="btn shrink0" style="padding:6px 10px" onclick="hideTip()">✕</button>
          </div>` : ''}`;
      }
    } else if (kind === 'pot') {
      const p = POTIONS.find(x => x.id === val);
      if (!p) return;
      const qty = S.pots[p.id] || 0;
      const h = H(), st = heroStats(h);
      let extra = '';
      if (S.dungeon) extra = 'Applies to ALL living party members!';
      else if (p.id === 'minor_hp') extra = `Restores +${Math.round(st.maxHp * 0.35)} HP immediately.`;
      else if (p.id === 'greater_hp') extra = `Restores +${Math.round(st.maxHp * 0.70)} HP immediately.`;
      else if (p.id === 'ironbark') extra = `Grants +${Math.round(st.maxHp * 0.30)} Shield immediately.`;
      else extra = 'Boosts all strikes by +25% for this battle.';

      html = `
        <div class="ab-tip-hd">
          <span class="rpg" style="font-size:12.5px;color:#6ee7b7">🧪 ${escTip(p.name)}</span>
          <span class="px" style="font-size:10px;color:${qty ? '#fef08a' : '#f87171'}">x${qty} in Bag</span>
        </div>
        <div class="ab-tip-desc">${escTip(p.desc)} — ${extra}</div>
        ${pinned ? `<div class="ab-tip-foot">
          <button class="btn btn-green rpg f1" style="padding:6px;font-size:11px" ${qty ? '' : 'disabled'} onclick="confirmTipAction('pot','${p.id}')">🧪 USE ${escTip(p.sh.toUpperCase())}</button>
          <button class="btn shrink0" style="padding:6px 10px" onclick="hideTip()">✕</button>
        </div>` : ''}`;
    } else if (kind === 'form') {
      const idx = FORMS.indexOf(S.form || 'short');
      const cur = FORM_META[FORMS[idx]] || FORM_META.short;
      const nxt = FORM_META[FORMS[(idx + 1) % FORMS.length]];
      html = `
        <div class="ab-tip-hd">
          <span class="rpg" style="font-size:12.5px;color:#fef08a">↻ Switch Form</span>
          <span class="px" style="font-size:10px;color:#fcd34d">Now: ${cur.lbl}</span>
        </div>
        <div class="ab-tip-desc">Cycles your action bar: Short (30–90s) → Long (5–45m) → Custom Timer → Potions. Next: <b>${nxt.lbl}</b>.</div>
        ${pinned ? `<div class="ab-tip-foot">
          <button class="btn btn-gold rpg f1" style="padding:6px;font-size:11px" onclick="confirmTipAction('form','')">↻ SWITCH TO ${nxt.lbl}</button>
          <button class="btn shrink0" style="padding:6px 10px" onclick="hideTip()">✕</button>
        </div>` : ''}`;
    } else {
      return;
    }

    tipPinned = Boolean(pinned);
    el.innerHTML = html;
    el.classList.toggle('pinned', tipPinned);
    el.classList.remove('hidden');
  }

  function initAbilityTips() {
    const bBarEl = document.getElementById('bBar');
    if (!bBarEl) return;
    let holdX = 0, holdY = 0;

    bBarEl.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'mouse' || tipPinned) return;
      const el = e.target.closest('[data-tip]');
      if (el) showTip(el.dataset.tip, el.dataset.idx ?? el.dataset.id ?? '', false);
    });
    bBarEl.addEventListener('pointerout', (e) => {
      if (e.pointerType !== 'mouse' || tipPinned) return;
      const from = e.target.closest('[data-tip]');
      const to = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('[data-tip]') : null;
      if (from && from !== to) hideTip();
    });
    bBarEl.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      const el = e.target.closest('[data-tip]');
      if (!el) return;
      clearTimeout(tipHoldTimer);
      tipSuppressClick = false;
      holdX = e.clientX;
      holdY = e.clientY;
      const kind = el.dataset.tip;
      const val = el.dataset.idx ?? el.dataset.id ?? '';
      tipHoldTimer = setTimeout(() => {
        tipHoldTimer = null;
        tipSuppressClick = true;
        sfx('click');
        showTip(kind, val, true);
      }, 320);
    });
    const endHold = () => {
      if (tipHoldTimer) { clearTimeout(tipHoldTimer); tipHoldTimer = null; }
      if (tipSuppressClick) setTimeout(() => { tipSuppressClick = false; }, 120);
    };
    bBarEl.addEventListener('pointerup', endHold);
    bBarEl.addEventListener('pointercancel', endHold);
    bBarEl.addEventListener('pointermove', (e) => {
      if (tipHoldTimer && Math.hypot(e.clientX - holdX, e.clientY - holdY) > 12) {
        clearTimeout(tipHoldTimer);
        tipHoldTimer = null;
      }
    });
    bBarEl.addEventListener('contextmenu', (e) => {
      if (e.target.closest('[data-tip]')) e.preventDefault();
    });

    document.addEventListener('pointerdown', (e) => {
      if (!tipPinned) return;
      if (e.target.closest('#battleTip') || e.target.closest('#bBar') || e.target.closest('#btnInspect')) return;
      hideTip();
    });
  }

  window.switchForm = () => {
    if (tipSuppressClick) { tipSuppressClick = false; return; }
    if (inspectMode) { sfx('click'); showTip('form', '', true); return; }
    hideTip();
    if (B().cast || B().banked || initBusy || deathBusy || (TB.DUNGEON && TB.DUNGEON.isComboBusy())) return;
    const idx = FORMS.indexOf(S.form || 'short');
    const next = FORMS[(idx + 1) % FORMS.length];
    S.form = next;
    if (next === 'short') S.mode = 'workout';
    else if (next === 'long') S.mode = 'focus';
    sfx('click');
    save();
    renderBar();
    toast(FORM_META[next].toast);
  };

  function renderFormSlotHtml() {
    const f = FORM_META[S.form] || FORM_META.short;
    const dots = [0, 1, 2, 3].map(i => `<span class="fdot ${i === f.dot ? 'on' : ''}"></span>`).join('');
    return `<button class="slot form-btn ${f.cls}" onclick="switchForm()" data-tip="form">
      <span class="px" style="position:absolute;top:2px;left:4px;font-size:8px;color:#fef08a">↻</span>
      <span class="form-dots">${dots}</span>
      <canvas id="form_ic" width="16" height="16" style="width:24px;height:24px;margin-top:8px"></canvas>
      <span class="px trunc" style="font-size:8px;width:100%;text-align:center;color:#fef08a">${f.lbl}</span>
    </button>`;
  }

  function drawFormSlotIcon() {
    const f = FORM_META[S.form] || FORM_META.short;
    ART.drawIcon('form_ic', f.ic);
  }

  function renderCustomSlotsHtml() {
    const s = Math.max(30, Math.min(5400, Number(S.customSec) || 120));
    const m = Number((0.9 + Math.pow(Math.min(s, 3600) / 30, 0.55) * 0.6).toFixed(2));
    const durTxt = s >= 60
      ? (s % 60 ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s` : `${Math.floor(s / 60)}m`)
      : `${s}s`;
    const est = (S.dungeon && TB.DUNGEON)
      ? TB.DUNGEON.estimateComboDmg({ idx: -1, mult: m }, 0)
      : Math.round(heroStats(H()).atk * m);
    return `<div class="custom-bar-slot">
      <button class="btn custom-adj" onclick="adjCustomInline(-1)" title="Decrease time">−</button>
      <button class="custom-readout" onclick="openModal('mCustom')" title="Open full duration slider">
        <span class="px" style="font-size:13px;color:#fef08a;line-height:1.1">⏱ ${durTxt}</span>
        <span class="px" style="font-size:8px;color:#4ade80;margin-top:2px">~${est} DMG • SLIDER</span>
      </button>
      <button class="btn custom-adj" onclick="adjCustomInline(1)" title="Increase time">+</button>
      <button class="btn btn-gold rpg custom-go" onclick="castCustomInline()">⚔️ CAST</button>
    </div>`;
  }

  function renderPotionSlotsHtml(isDungeon) {
    return POTIONS.map((p, idx) => {
      const qty = S.pots[p.id] || 0;
      const lbl = isDungeon ? `All ${p.sh}` : p.sh;
            return `<button class="slot pot" style="${qty ? '' : 'opacity:.48'}" onclick="usePotById('${p.id}')" data-tip="pot" data-id="${p.id}">
        <span class="px" style="position:absolute;top:2px;left:4px;font-size:8px;color:#6ee7b7">${idx + 1}</span>
        <span class="px" style="position:absolute;top:2px;right:4px;font-size:8px;color:${qty ? '#fff' : '#f87171'}">x${qty}</span>
        <canvas id="pot_ic_${idx}" width="16" height="16" style="width:26px;height:26px;margin-top:8px"></canvas>
        <span class="trunc" style="font-size:8px;width:100%;text-align:center;color:#a7f3d0">${lbl}</span>
      </button>`;
    }).join('');
  }

  function renderCast() {
    if (initBusy) return;
    const h = H(), b = B();
    if (!h) return;
    const dock = document.getElementById('battleDock');
    const stage = document.getElementById('battleTimerStage');
    const pkOv = document.getElementById('pocketOverlay');
    const pkBtn = document.getElementById('pkWakeBtn');
    const activeTimer = Boolean(b.cast || b.banked);

        if (activeTimer) {
      hideTip();
      if (inspectMode) setInspect(false);
    }
    if (dock) dock.classList.toggle('hidden', activeTimer);
    if (stage) {
      const wasHidden = stage.classList.contains('hidden');
      stage.classList.toggle('hidden', !activeTimer);
      stage.classList.toggle('timer-finished', Boolean(b.banked));
      if (wasHidden !== !activeTimer) requestAnimationFrame(ART.syncAllCanvases);
    }
    ['btInit', 'btCast', 'btReady'].forEach(id => document.getElementById(id)?.classList.add('hidden'));
    document.getElementById('btnPocket')?.classList.add('hidden');

    if (b.banked) {
      document.getElementById('btReady').classList.remove('hidden');
      const oc = getOvercook();
      const est = (S.dungeon && TB.DUNGEON)
        ? TB.DUNGEON.estimateComboDmg(b.banked.sp, oc.pct)
        : Math.round(heroStats(h).atk * b.banked.sp.mult * (1 + oc.pct / 100));
      document.getElementById('btReadyClock').textContent = `+${fmt(oc.sec)}`;
      document.getElementById('btHeatStage').textContent = `🔥 ${oc.stage}`;
      document.getElementById('btHeatStage').style.color = oc.col;
      document.getElementById('btHeatPct').textContent = `+${oc.pct}% OVERCOOK DMG`;
      document.getElementById('btReadyTxt').textContent = `UNLEASH ${b.banked.sp.name.toUpperCase()}!`;
      document.getElementById('btReadyEst').textContent = `~${est} DMG`;
      document.getElementById('btUnleashBtn').className = `btn ${oc.pct >= 50 ? 'btn-molten' : 'btn-gold'} unleash rpg big-unleash-btn`;
      if (pocketOn && pkOv) {
        pkOv.classList.add('pocket-alert');
        document.getElementById('pkSpell').textContent = `⏰ ${b.banked.sp.name} READY!`;
        document.getElementById('pkTime').textContent = `+${fmt(oc.sec)}`;
        document.getElementById('pkHeat').textContent = `🔥 ${oc.stage} (+${oc.pct}% DMG)`;
        if (pkBtn) {
          pkBtn.textContent = '⚡ TAP TO WAKE & UNLEASH!';
          pkBtn.className = 'btn btn-gold unleash rpg';
        }
      }
    } else if (b.cast) {
      document.getElementById('btCast').classList.remove('hidden');
      const rem = Math.max(0, b.cast.end - Date.now());
      document.getElementById('btSpellName').textContent = b.cast.sp.name;
      ART.drawIcon('btSpellIc', b.cast.sp.ic || 'spark');
      document.getElementById('btClock').textContent = fmt(rem / 1000);
      const pct = Math.min(100, ((b.cast.dur - rem) / Math.max(1, b.cast.dur)) * 100);
      document.getElementById('btBar').style.width = `${pct}%`;
      document.getElementById('btClockSub').textContent = `${Math.round(pct)}% CHARGED`;
      const fb = document.getElementById('btFocusBadge');
      if (b.focusLock) {
        fb.textContent = '🔒 FOCUS ON • STAY IN APP';
        fb.style.background = '#7f1d1d'; fb.style.borderColor = '#f87171'; fb.style.color = '#fef08a';
      } else {
        fb.textContent = '🌙 Relaxed';
        fb.style.background = '#0f172a'; fb.style.borderColor = '#475569'; fb.style.color = '#cbd5e1';
      }
      if (pocketOn && pkOv) {
        pkOv.classList.remove('pocket-alert');
        document.getElementById('pkSpell').textContent = b.cast.sp.name;
        document.getElementById('pkTime').textContent = fmt(rem / 1000);
                document.getElementById('pkHeat').textContent = b.focusLock
          ? '🔒 Pocket Mode Active • Screen-Lock Safe'
          : 'Dimmed Screen • Timer Running';
        if (pkBtn) {
          pkBtn.textContent = '🔓 TAP TO WAKE SCREEN';
          pkBtn.className = 'btn';
        }
      }
    } else if (pkOv) {
      pkOv.classList.remove('pocket-alert');
    }
  }

  function renderBar() {
    if (S.dungeon && TB.DUNGEON) { TB.DUNGEON.renderActionBar(); return; }
    const h = H(), b = B();
    if (!h) return;
    const form = S.form || 'short';
    const fSlot = renderFormSlotHtml();

    if (form === 'custom') {
      document.getElementById('bBar').innerHTML = renderCustomSlotsHtml() + fSlot;
      drawFormSlotIcon();
      return;
    }

    if (form === 'potions') {
      document.getElementById('bBar').innerHTML = renderPotionSlotsHtml(false) + fSlot;
      POTIONS.forEach((p, idx) => ART.drawIcon('pot_ic_' + idx, p.ic));
      drawFormSlotIcon();
      return;
    }

    const longCls = form === 'long' ? 'form-long-slot' : '';
    const spells = [0, 1, 2, 3].map(i => {
      const ab = getAb(i, S.mode, h), d = effSec(ab), lbl = d < 60 ? `${d}s` : `${Math.round(d / 60)}m`;
      const ac = b.cast && b.cast.sp.id === ab.id ? 'casting' : '';
      const tc = ab.tier === 1 ? 'tier1' : (ab.tier === 2 ? 'tier2' : '');
            return `<button class="slot ${tc} ${longCls} ${ac}" onclick="castSlot(${i})" data-tip="ab" data-idx="${i}"><span class="px" style="position:absolute;top:2px;left:4px;font-size:8px;color:#f3d479">${ab.key}</span><span class="px" style="position:absolute;top:2px;right:4px;font-size:8px;color:#fcd34d">${lbl}</span><canvas id="ab_ic_${i}" width="16" height="16" style="width:28px;height:28px;margin-top:8px"></canvas><span class="trunc" style="font-size:8px;width:100%;text-align:center;color:#e2e8f0">${ab.sh}</span></button>`;
    }).join('');
    document.getElementById('bBar').innerHTML = spells + fSlot;
    [0, 1, 2, 3].forEach(i => ART.drawIcon('ab_ic_' + i, getAb(i, S.mode, h).ic));
    drawFormSlotIcon();
  }

  function renderCfg() {
    document.getElementById('cFast').checked = S.cfg.fast;
    document.getElementById('cWake').checked = S.cfg.wake;
    document.getElementById('cAudio').checked = S.cfg.audio;
    const ab = document.getElementById('cAmuletBox');
    if (ab) {
      ab.innerHTML = `<div><div style="font-weight:700;font-size:12px;color:${S.focusLock ? '#fca5a5' : '#cbd5e1'}">🔒 Tavern Focus Mode</div><div style="font-size:10px;color:#94a3b8">When ON, leaving the app during a quest abandons your attack</div></div><button class="btn ${S.focusLock ? 'btn-red' : ''}" onclick="toggleFocusLock();renderCfg()">${S.focusLock ? 'ON' : 'OFF'}</button>`;
    }
  }

  window.setMode = (m) => {
    if (B().cast || B().banked || initBusy || (TB.DUNGEON && TB.DUNGEON.isComboBusy())) return;
    sfx('click');
    S.mode = m;
    S.form = m === 'focus' ? 'long' : 'short';
    save(); renderAll();
  };

  window.adjCustomInline = (dir) => {
    let cur = Math.max(30, Math.min(5400, Number(S.customSec) || 120));
    const step = (cur < 300 || (cur === 300 && dir < 0)) ? 30 : 300;
    cur = Math.max(30, Math.min(5400, cur + dir * step));
    S.customSec = cur;
    sfx('click');
    save();
    renderBar();
  };

  window.castCustomInline = () => {
    if (TB.unlockAudio) TB.unlockAudio();
    const s = Math.max(30, Math.min(5400, Number(S.customSec) || 120));
    const m = Number((0.9 + Math.pow(Math.min(s, 3600) / 30, 0.55) * 0.6).toFixed(2));
    const sp = { id: 'custom', key: 'C', name: 'Focused Strike', sh: 'Custom', ic: 'form_custom', tier: 1, s, fs: 5, mult: m };
    if (S.dungeon && TB.DUNGEON) TB.DUNGEON.startComboInit(-1, sp);
    else startInit(sp);
  };

  window.updCustom = () => {
    const s = Number(document.getElementById('cuRange').value);
    S.customSec = s;
    const m = Number((0.9 + Math.pow(Math.min(s, 3600) / 30, 0.55) * 0.6).toFixed(2));
    document.getElementById('cuDur').textContent = s >= 60 ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s` : `${s}s`;
    const est = (S.dungeon && TB.DUNGEON)
      ? TB.DUNGEON.estimateComboDmg({ idx: -1, mult: m }, 0)
      : Math.round(heroStats(H()).atk * m);
    document.getElementById('cuDmg').textContent = `~${est} DMG`;
    if (S.scr === 'battle' && S.form === 'custom') renderBar();
  };

  window.goCustom = () => {
    const s = Number(document.getElementById('cuRange').value);
    S.customSec = s;
    closeModal('mCustom');
    castCustomInline();
  };

  window.reqRetreat = () => {
        if (B().cast || initBusy || deathBusy || (TB.DUNGEON && TB.DUNGEON.isComboBusy())) {
      toast(deathBusy ? 'Victory is right around the corner!' : 'Finish or abandon your cast first!');
      return;
    }
    document.getElementById('retTitle').textContent = S.dungeon ? 'LEAVE DUNGEON?' : 'RETREAT TO TAVERN?';
    document.getElementById('retSub').textContent = S.dungeon
      ? 'Return to The Hourglass Tavern? You keep all Gold, XP, and Loot earned from defeated bosses.'
      : 'Flee this battle and return safely to The Hourglass Tavern.';
    openModal('mRetreat');
  };
  window.doRetreat = () => {
    if (S.dungeon && TB.DUNGEON) {
      TB.DUNGEON.leaveToTavern('🏳️ Left Dungeon — earned gold, XP & loot kept!');
      return;
    }
        closeModal('mRetreat');
    stopTimerAlert(true);
    B().banked = null; B().fury = false; B().wardActive = false;
    S.scr = 'tavern';
    save(); renderAll();
    toast('🏳️ Retreated to Tavern.');
  };
  window.reviveTavern = () => {
    if (S.dungeon && TB.DUNGEON) {
      sfx('heal');
      TB.DUNGEON.leaveToTavern('🍺 Party carried back to Tavern at 15% HP. Earned loot kept!');
      return;
    }
    const h = H(), b = B();
    h.hp = Math.max(10, Math.round(heroStats(h).maxHp * 0.15));
    b.shld = 0; b.fury = false; b.wardActive = false; b.cast = null; b.banked = null;
        stopCastIv(); stopTimerAlert(true); relWake(); setPocket(false);
    S.scr = 'tavern';
    sfx('heal');
    save(); renderAll();
    toast(`${h.name} returned to Tavern at 15% HP.`);
  };

  window.togCfg = (k) => {
    S.cfg[k] = !S.cfg[k];
    if (k === 'wake') { if (S.cfg.wake && B().cast) reqWake(); else relWake(); }
    save(); renderAll();
  };

  function findGearItem(id) {
    const sg = SHOP_GEAR.find(x => x.id === id);
    if (sg) return { ...sg };
    for (const q of QUESTS) {
      const ch = q.choices.find(x => x.id === id);
      if (ch) return { ...ch };
    }
    return null;
  }

    window.testLvl = () => {
    const h = H(); if (!h || h.lvl >= LEVEL_CAP) return;
    h.lvl++; h.hp = heroStats(h).maxHp;
    const unlocked = syncSlotUnlocks();
    sfx('win'); save(); renderAll();
    toast(unlocked
      ? `🌟 ${h.name} Lv ${h.lvl}! 🍺 Tavern Slot ${S.slotsUnlocked} unlocked!`
      : `🌟 ${h.name} Lv ${h.lvl}! +1 Talent Pt`);
  };
  window.testLvlAll = (n = 5) => {
    if (!S.roster.length) return;
    S.roster.forEach(h => {
      h.lvl = Math.min(LEVEL_CAP, h.lvl + n);
      h.hp = heroStats(h).maxHp;
    });
    const unlocked = syncSlotUnlocks();
    sfx('win'); save(); renderAll();
    toast(unlocked
      ? `🌟 Full party +${n} Levels! 🍺 Slot ${S.slotsUnlocked} unlocked!`
      : `🌟 Full party +${n} Levels!`);
  };
  window.testGold = (amt = 200) => {
    S.gold += amt; sfx('coin'); save(); renderCfg(); renderAll();
    toast(`🪙 +${amt}g (${S.gold}g)`);
  };
  window.testDmg = () => {
    const h = H(); if (!h) return;
    h.hp = Math.max(5, h.hp - Math.round(heroStats(h).maxHp * 0.5));
    sfx('hit'); save(); renderAll();
  };
  window.devPreset = (targetLvl) => {
    if (!S.roster.length) { toast('Create your first hero first!'); return; }
    const fills = [
      { gender: 'female', race: 'dwarf',  cls: 'vanguard',    name: 'Astrid' },
      { gender: 'female', race: 'elf',    cls: 'archmage',    name: 'Lyra' },
      { gender: 'male',   race: 'orc',    cls: 'shadowblade', name: 'Durok' },
            { gender: 'male',   race: 'human',  cls: 'priest',      name: 'Elara' }
    ];
    fills.forEach(p => {
      if (S.roster.length >= MAX_PARTY) return;
      if (!S.roster.some(x => x.cls === p.cls)) {
        const dup = S.roster.some(x => x.name.toLowerCase() === p.name.toLowerCase());
        S.roster.push(makeHero({ ...p, name: dup ? `${p.name} II` : p.name }));
      }
    });
    while (S.roster.length < MAX_PARTY) {
      const p = fills[S.roster.length % fills.length];
      S.roster.push(makeHero({ ...p, name: `${p.name} ${S.roster.length + 1}` }));
    }

    const gearIds = targetLvl >= 20
      ? ['sg_w4', 'sg_a4', 'sg_l4', 'q7_h', 'q10_t']
      : ['q5_w', 'sg_a2', 'q3_l', 'q5_h', 'q5_t'];

    S.roster.forEach(h => {
      if (h.rest) stopRestHero(h, false, true);
      if (h.lvl < targetLvl) { h.lvl = targetLvl; h.xp = 0; }
      gearIds.forEach(gid => {
        const it = findGearItem(gid);
        if (!it) return;
        if (!h.inv.some(i => i.id === it.id)) h.inv.push(it);
        h.eq[it.slot] = it.id;
      });
      h.hp = heroStats(h).maxHp;
    });

    const lead = H();
    const unlockIds = targetLvl >= 20
      ? QUESTS.map(q => q.id)
      : QUESTS.filter(q => q.z === 'emeraldwood').map(q => q.id);
    unlockIds.forEach(qid => {
      const q = QUESTS.find(x => x.id === qid);
      if (q) lead.quests[qid] = { k: q.req, done: true };
    });
    lead.zone = targetLvl >= 20 ? 'sunmane' : 'emeraldwood';

    S.gold = Math.max(S.gold, targetLvl >= 20 ? 3000 : 1000);
    S.pots.minor_hp = Math.max(S.pots.minor_hp || 0, 5);
    S.pots.greater_hp = Math.max(S.pots.greater_hp || 0, 5);
    S.pots.fury = Math.max(S.pots.fury || 0, 3);
    S.pots.ironbark = Math.max(S.pots.ironbark || 0, 3);
syncSlotUnlocks();
    sfx('win');
    save(); renderCfg(); renderAll();
    if (!document.getElementById('mQuest').classList.contains('hidden')) renderQuests();
    toast(targetLvl >= 20
      ? '☀️ Lv 20 Raid Party ready! Sanctum unlocked!'
      : '🌲 Lv 10 Party ready! Hollowroot unlocked!');
  };

  window.devUnlockDungeons = () => {
    const h = H(); if (!h) return;
    QUESTS.forEach(q => { h.quests[q.id] = { k: q.req, done: true }; });
    sfx('win'); save(); renderAll();
    if (!document.getElementById('mQuest').classList.contains('hidden')) renderQuests();
    toast('🔓 All quests & Dungeons unlocked! (Lv 10 needed for Sunmane tab)');
  };

  window.devHealAll = () => {
    S.roster.forEach(h => {
      if (h.rest) stopRestHero(h, false, true);
      h.hp = heroStats(h).maxHp;
    });
    sfx('heal'); save(); renderAll();
    toast('💚 Full party restored to 100% HP!');
  };

  window.devKillFoe = () => {
    if (S.scr !== 'battle') { toast('Only works during a battle!'); return; }
        if (deathBusy) return;
    if (S.dungeon && S.dungeon.stage !== 'fight') { toast('No active boss fight right now!'); return; }
    if (TB.DUNGEON) TB.DUNGEON.clearComboTimers();
    stopCastIv(); stopTimerAlert(true); relWake(); setPocket(false); clearAmbush();
    B().cast = null; B().banked = null; initBusy = false;
    hideInitStage();
    closeModal('mCfg');
    B().enHp = 0;
    ART.animEnemy('hurt', 12, 8);
    save(); renderAll();
        playEnemyDeath(() => {
      winBattle();
      save();
      renderAll();
    });
  };

  window.devKoHero = () => {
    if (deathBusy) return;
    if (S.scr !== 'battle') { toast('Only works during a battle!'); return; }
    if (S.dungeon && S.dungeon.stage !== 'fight') { toast('No active boss fight right now!'); return; }
    closeModal('mCfg');
    if (S.dungeon && TB.DUNGEON) {
      TB.DUNGEON.devKoNextHero();
    } else {
      const h = H(); if (!h || h.hp <= 0) return;
      h.hp = 0;
      stopCastIv(); relWake(); setPocket(false); clearAmbush();
      B().cast = null; B().banked = null; initBusy = false;
    }
    sfx('hit'); save(); renderAll();
  };

    window.doReset = () => {
    clearDeathTimer();
    ART.animEnemy('idle', 0);
    if (TB.DUNGEON) TB.DUNGEON.clearComboTimers();
        stopCastIv();
    stopTimerAlert(true);
    if (restIv) { clearInterval(restIv); restIv = null; }
    relWake(); setPocket(false);
    recruiting = false;
    S = defState();
    try { localStorage.removeItem(LEGACY_SAVE_KEY); } catch {}
    save();
    closeModal('mReset'); closeModal('mCfg');
        closeModal('mDungLoot'); closeModal('mDungCamp'); closeModal('mProf');
    if (TB.ADV) TB.ADV.stopTick();
    closeModal('mAdv');
    renderAll();
  };

  window.openModal = (id) => {
    sfx('click');
    if (id === 'mQuest') renderQuests();
    if (id === 'mRoster') { retireConfirmId = null; renderRoster(); }
    if (id === 'mRest') renderRest();
    if (id === 'mShop') { sellConfirm = false; renderShop(); }
    if (id === 'mHero') renderHero();
    if (id === 'mTalent') renderTalents();
        if (id === 'mCustom') {
      const cr = document.getElementById('cuRange');
      if (cr) cr.value = Math.max(30, Math.min(5400, Number(S.customSec) || 120));
      updCustom();
    }
        if (id === 'mCfg') renderCfg();
        if (id === 'mProf' && TB.PROF) { TB.PROF.open(); return; } 
    if (id === 'mAdv' && TB.ADV) { TB.ADV.open(); return; }
    document.getElementById(id).classList.remove('hidden');
    document.getElementById(id).classList.remove('hidden');
  };
  window.closeModal = (id) => document.getElementById(id).classList.add('hidden');

  /* =====================================================================
     9. EVENTS & BOOTSTRAP
  ===================================================================== */
  document.addEventListener('visibilitychange', () => { if (document.hidden) onAway(); else onReturn(); });
  window.addEventListener('blur', onAway);
  window.addEventListener('focus', onReturn);
  window.addEventListener('keydown', (e) => {
        if (S.scr !== 'battle' || e.target.tagName === 'INPUT' || deathBusy) return;
        if (S.dungeon && S.dungeon.stage !== 'fight') return;
    if (e.key === 'Escape' && (tipPinned || inspectMode)) { setInspect(false); return; }
        if (['1', '2', '3', '4'].includes(e.key)) {
      const idx = Number(e.key) - 1;
      if (S.form === 'potions') {
        const p = POTIONS[idx];
        if (p) usePotById(p.id);
      } else if (S.form === 'custom') {
        if (idx === 0) adjCustomInline(-1);
        else if (idx === 1) openModal('mCustom');
        else if (idx === 2) adjCustomInline(1);
        else castCustomInline();
      } else {
        castSlot(idx);
      }
    } else if (e.key === '5') {
      switchForm();
    } else if (e.code === 'Space') {
      e.preventDefault();
      if (B().banked) unleashSpell();
    }
  });

  try {
    document.getElementById('cvTavern').addEventListener('click', onTavTap);
    initAbilityTips();
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(ART.syncAllCanvases);
      ['wrapCreate', 'wrapTavern', 'wrapBattle'].forEach(id => {
        const el = document.getElementById(id);
        if (el) ro.observe(el);
      });
    }
    window.addEventListener('resize', ART.syncAllCanvases);

    if (TB.DUNGEON) {
      TB.DUNGEON.init({
        getS: () => S,
        getH: () => H(),
        getB: () => B(),
        setBattle: (b) => { S.battle = b; },
        defBattle,
                isBusy: () => Boolean(B().cast || B().banked || initBusy || deathBusy || TB.DUNGEON.isComboBusy()),
        setInitBusy: (v) => { initBusy = Boolean(v); },
        playEnemyDeath,
        clearDeathTimer,
        beginCast,
        getAb,
        getOvercook,
        isHeavy,
        isProtected,
        effSec,
        heroStats,
        heroEq,
        heroTiers,
        addXp,
        syncAllRest,
        stopRestHero,
        stopCastIv,
        stopTimerAlert,
        showInitStage,
        updateInitStage,
        hideInitStage,
        renderFormSlotHtml,
        drawFormSlotIcon,
        renderCustomSlotsHtml,
        renderPotionSlotsHtml,
        relWake,
        setPocket: (on) => window.setPocket(on),
        clearAmbush,
        addLog,
        save,
        renderAll,
        toast,
        sfx,
        openModal: (id) => window.openModal(id),
                openModal: (id) => window.openModal(id),
        closeModal: (id) => window.closeModal(id)
      });
    }
    if (TB.PROF) {
      TB.PROF.init({
        getS: () => S,
        getH: () => H(),
        heroEq,
        addXp,
        save,
        renderAll,
        toast,
        sfx,
        closeModal: (id) => window.closeModal(id)
      });
    }
    if (TB.ADV) {
      TB.ADV.init({
        getS: () => S,
        getH: () => H(),
        heroStats,
        addXp,
        stopRestHero,
        save,
        renderAll,
        toast,
        sfx,
        closeModal: (id) => window.closeModal(id)
      });
    }
syncSlotUnlocks();
    renderAll();
syncSlotUnlocks();
    renderAll();
    if (TB.DUNGEON) TB.DUNGEON.resumeOverlayIfNeeded();
    if (S.scr === 'battle' && B().enHp <= 0 && (!S.dungeon || S.dungeon.stage === 'fight')) {
      winBattle();
      save();
      renderAll();
    }
    if (B().cast || B().banked) startCastIv();
    if (S.roster.some(x => x.rest)) {
      ensureRestIv();
      syncAllRest(true);
    }
    if (TB.ADV && S.roster.some(x => x.adv)) TB.ADV.ensureTick();

    ART.startLoop(() => {
      const h = H();
      const b = B();
      return {
        scr: S.scr,
        draft,
        tavern: {
          roster: S.roster,
          activeId: S.activeId,
                    hasReadyQuest: h
            ? (QUESTS.some(q => !h.quests[q.id].done && h.quests[q.id].k >= q.req) || Boolean(TB.PROF && TB.PROF.hasReadyQuest(h)))
            : false,
          hasAvailableQuest: h ? QUESTS.some(q => !h.quests[q.id].done) : false,
          hasActiveOrders: h ? Boolean(TB.PROF && TB.PROF.hasActiveOrders(h)) : false,
          anyAdv: S.roster.some(x => Boolean(x.adv)),
          getHeroMaxHp: (hero) => heroStats(hero).maxHp,
          getHeroTiers: (hero) => heroTiers(hero)
        },
          battle: {
          enId: b.enId,
          enHp: b.enHp,
          dying: deathBusy,
          cast: b.cast,
          banked: b.banked,
          overcook: getOvercook(),
          shld: b.shld,
          party: (S.dungeon && TB.DUNGEON) ? TB.DUNGEON.getArtParty() : null,
          trinity: (S.dungeon && TB.DUNGEON) ? TB.DUNGEON.getSynergy().trinity : false,
          gender: h ? h.gender : 'male',
          race: h ? h.race : 'human',
          cls: h ? h.cls : 'shadowblade',
          tiers: h ? heroTiers(h) : { weapon: 0, armor: 0, helm: 0 }
        }
      };
    });
  } catch (err) {
    showErr(err);
  }
})();