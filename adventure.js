window.TB = window.TB || {};

(() => {
  let G = null;
  let tickIv = null;
  let report = null; // Holds the completed parchment round-up until dismissed

  const D = () => TB.DATA;
  const CFG = () => D().ADVENTURE;

  function init(ctx) {
    G = ctx;
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function localDateStr(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function fmtHMS(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    if (hrs > 0) {
      return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function fmtStamp(totalMins) {
    const m = Math.max(1, Math.round(totalMins));
    const hrs = Math.floor(m / 60);
    const rem = m % 60;
    return `${String(hrs).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  /* =====================================================================
     1. DEFENSIVE HERO DATA & DAILY STAMINA
  ===================================================================== */
  function ensureHero(h) {
    if (!h) return;
    const today = localDateStr();
    if (!h.advDay || typeof h.advDay !== 'object' || h.advDay.date !== today) {
      h.advDay = { date: today, mins: 0 };
    } else {
      h.advDay.mins = Math.max(0, Number(h.advDay.mins) || 0);
    }
    if (h.adv && (typeof h.adv !== 'object' || !h.adv.st)) {
      h.adv = null;
    }
  }

  function getStaminaLeft(h) {
    ensureHero(h);
    return Math.max(0, CFG().DAILY_CAP_MINS - h.advDay.mins);
  }

  function getElapsed(adv) {
    if (!adv) return { realSec: 0, advMins: 0 };
    const realSec = Math.max(0, Math.floor((Date.now() - adv.st) / 1000));
    const advMins = adv.fast ? realSec : (realSec / 60);
    return { realSec, advMins };
  }

  function calcEffectiveMins(rewardedMins) {
    const m = Math.max(0, rewardedMins);
    const seg1 = Math.min(m, 90) * 1.0;
    const seg2 = Math.max(0, Math.min(m - 90, 30)) * 0.6;
    const seg3 = Math.max(0, Math.min(m - 120, 60)) * 0.3;
    return seg1 + seg2 + seg3;
  }

  /* =====================================================================
     2. TICKER & TAVERN STATUS PILL
  ===================================================================== */
  function stopTick() {
    if (tickIv) { clearInterval(tickIv); tickIv = null; }
  }

  function ensureTick() {
    const S = G.getS();
    if (!S.roster.some(h => h.adv)) {
      stopTick();
      return;
    }
    if (!tickIv) {
      tickIv = setInterval(() => {
        updPill();
        const mod = document.getElementById('mAdv');
        if (mod && !mod.classList.contains('hidden')) {
          const h = G.getH();
          if (h && h.adv && !report) updateLiveTimer(h);
        }
      }, 500);
    }
  }

  function updPill() {
    const pill = document.getElementById('tavAdvPill');
    const txt = document.getElementById('tavAdvPillTxt');
    if (!pill || !txt) return;
    const h = G.getH();
    if (!h || !h.adv) {
      pill.classList.add('hidden');
      return;
    }
    const { realSec, advMins } = getElapsed(h.adv);
    txt.textContent = h.adv.fast ? `${Math.floor(advMins)}m⚡` : fmtHMS(realSec);
    pill.classList.remove('hidden');
  }

  function onReturn() {
    updPill();
    const mod = document.getElementById('mAdv');
    if (mod && !mod.classList.contains('hidden')) render();
  }

  /* =====================================================================
     3. START & END ADVENTURE (PROCEDURAL ROUND-UP + REWARDS)
  ===================================================================== */
  function setZone(z) {
    const h = G.getH();
    if (!h) return;
    if (z === 'sunmane' && h.lvl < 10) {
      G.toast(`🔒 Sunmane Plains unlocks at Level 10 (${h.name} is Lv ${h.lvl})!`);
      return;
    }
    G.sfx('click');
    h.advZone = z;
    G.save();
    render();
  }

  function start() {
    const S = G.getS();
    const h = G.getH();
    if (!h || h.adv) return;
    ensureHero(h);

    if (h.rest) G.stopRestHero(h, false, true);

    const noteEl = document.getElementById('advNoteIn');
    const note = noteEl ? noteEl.value.trim().slice(0, 40) : '';
    const zone = (h.advZone === 'sunmane' && h.lvl >= 10) ? 'sunmane' : 'emeraldwood';

    h.adv = {
      st: Date.now(),
      zone,
      note,
      fast: Boolean(S.cfg.fast)
    };
    report = null;

    G.sfx('cast');
    G.save();
    ensureTick();
    G.renderAll();
    render();
    G.toast(`🧭 ${h.name} stepped out of the Tavern!`);
  }

  function end() {
    const S = G.getS();
    const h = G.getH();
    if (!h || !h.adv) return;
    ensureHero(h);

    const cfg = CFG();
    const adv = h.adv;
    const { realSec, advMins } = getElapsed(adv);
    const wholeMins = Math.floor(advMins);
    const zData = cfg.ZONES[adv.zone] || cfg.ZONES.emeraldwood;
    const st = G.heroStats(h);

    // Clear active expedition immediately so rewards cannot be double-claimed
    h.adv = null;
    if (!S.roster.some(x => x.adv)) stopTick();

    // Below minimum trip floor (< 5m): witty quick return, no XP/loot
    if (wholeMins < cfg.MIN_MINS) {
      report = {
        heroName: h.name,
        zoneName: zData.name,
        note: adv.note,
        shortTrip: true,
        elapsedMins: wholeMins,
        realSec,
        fast: adv.fast,
        xpGain: 0,
        goldGain: 0,
        curioGold: 0,
        hpLost: 0,
        foesBeaten: 0,
        lootList: [],
        madeCamp: false,
        staminaLeft: getStaminaLeft(h),
        entries: [{
          t: fmtStamp(Math.max(1, wholeMins)),
          ic: '🚪',
          text: pick(cfg.SHORT_LINES)
        }]
      };
      G.sfx('click');
      G.save();
      G.renderAll();
      render();
      return;
    }

    const madeCamp = wholeMins >= cfg.HARD_CAP_MINS;
    const cappedMins = Math.min(wholeMins, cfg.HARD_CAP_MINS);
    const availStamina = getStaminaLeft(h);
    const rewardedMins = Math.min(cappedMins, availStamina);
    const effMins = calcEffectiveMins(rewardedMins);

    // Deduct rewarded minutes from today's stamina pool
    h.advDay.mins = Math.min(cfg.DAILY_CAP_MINS, h.advDay.mins + rewardedMins);

    // Base XP & Trail Gold
    const baseXp = Math.round(effMins * (2.6 + h.lvl * 0.55));
    const xpGain = baseXp > 0 ? G.addXp(h, baseXp) : 0;

    let trailGold = Math.round(effMins * (0.7 + h.lvl * 0.14));
    if (h.race === 'human' && trailGold > 0) trailGold = Math.round(trailGold * 1.1);

    // Milestone Rolls (15m, 40m, 75m of rewarded time — max 3 per trip)
    const milestonesHit = cfg.MILESTONES.filter(m => rewardedMins >= m).length;
    let curioGold = 0;
    const lootList = [];

    for (let i = 0; i < milestonesHit; i++) {
      const roll = Math.random();
      if (roll < 0.65) {
        const curio = pick(zData.curios);
        let val = Math.round((curio.val + h.lvl * 1.8) * (0.9 + Math.random() * 0.25));
        if (h.race === 'human') val = Math.round(val * 1.1);
        curioGold += val;
        lootList.push({ kind: 'curio', ic: curio.ic, label: `${curio.name} (+${val}g)` });
      } else if (roll < 0.85) {
        const fid = pick(zData.foodDrops);
        const fObj = D().FOOD.find(f => f.id === fid);
        if (fObj) {
          S.food[fid] = (S.food[fid] || 0) + 1;
          lootList.push({ kind: 'food', ic: fObj.ic, label: `${fObj.name} (Bag)` });
        }
      } else {
        const pid = pick(zData.potDrops);
        const pObj = D().POTIONS.find(p => p.id === pid);
        if (pObj) {
          S.pots[pid] = (S.pots[pid] || 0) + 1;
          lootList.push({ kind: 'pot', ic: '🧪', label: `${pObj.name} (Bag)` });
        }
      }
    }

    const goldGain = trailGold + curioGold;
    S.gold += goldGain;

    // Gentle non-lethal HP attrition (never drops hero below 15% Max HP)
    const minSafeHp = Math.max(10, Math.round(st.maxHp * 0.15));
    const scrapes = Math.min(6, Math.floor(cappedMins / 15));
    let hpLost = 0;
    if (scrapes > 0 && h.hp > minSafeHp) {
      const rawLoss = Math.round(st.maxHp * (0.045 * scrapes));
      hpLost = Math.min(h.hp - minSafeHp, rawLoss);
      h.hp -= hpLost;
    }

    // Build Procedural Time-Stamped Travel Journal
    const entries = [];
    const verbs = cfg.CLASS_VERBS[h.cls] || cfg.CLASS_VERBS.shadowblade;
    const beatCount = Math.max(2, Math.min(7, Math.floor(cappedMins / 12) + 1));
    const usedPlaces = new Set();
    let foesBeaten = 0;

    // Opening departure beat
    entries.push({
      t: '00:01',
      ic: '🥾',
      text: `Left The Hourglass Tavern and set out along ${pick(zData.roads)}.`
    });

    for (let i = 1; i <= beatCount; i++) {
      const stamp = Math.max(2, Math.round((cappedMins / (beatCount + 1)) * i));
      const beatType = i % 3;

      if (beatType === 1) {
        // Landmark beat
        const pool = zData.landmarks.filter(l => !usedPlaces.has(l));
        const place = pool.length ? pick(pool) : pick(zData.landmarks);
        usedPlaces.add(place);
        entries.push({
          t: fmtStamp(stamp),
          ic: '🗺️',
          text: `${pick(verbs.explore)} ${place}.`
        });
      } else if (beatType === 2) {
        // Skirmish beat
        const foeId = pick(zData.foes);
        const foe = D().ENEMIES[foeId];
        const foeName = foe ? foe.name : 'wandering foe';
        foesBeaten++;
        entries.push({
          t: fmtStamp(stamp),
          ic: '⚔️',
          text: `${pick(verbs.fight)} a ${foeName} ${pick(zData.skirmishTail)}.`
        });
      } else {
        // Odd discovery or trail moment
        entries.push({
          t: fmtStamp(stamp),
          ic: '✨',
          text: pick(zData.events)
        });
      }
    }

    // Fold loot & scrapes cleanly into the log
    lootList.forEach((item, idx) => {
      const m = cfg.MILESTONES[idx] || cappedMins;
      entries.push({
        t: fmtStamp(Math.min(cappedMins, m)),
        ic: item.ic,
        text: item.kind === 'curio'
          ? `Discovered ${item.label.replace(/\s*\(.+\)$/, '')} — Garrick bought it on return!`
          : `Scavenged ${item.label.replace(/\s*\(.+\)$/, '')} for the party bag.`
      });
    });

    if (hpLost > 0) {
      entries.push({
        t: fmtStamp(Math.max(5, cappedMins - 3)),
        ic: '🩹',
        text: `Took a few trail scrapes (-${hpLost} HP) before heading back toward the Tavern.`
      });
    }

    if (madeCamp) {
      entries.push({
        t: fmtStamp(cfg.HARD_CAP_MINS),
        ic: '⛺',
        text: 'Pitched camp beneath a sheltered ridge and rested until you sounded the recall horn (3h cap reached).'
      });
    } else if (rewardedMins < cappedMins) {
      entries.push({
        t: fmtStamp(cappedMins),
        ic: '🥖',
        text: 'Ran low on daily Trail Rations — enjoyed the walk without full XP/loot.'
      });
    }

    // Sort chronologically by timestamp
    entries.sort((a, b) => a.t.localeCompare(b.t));

    report = {
      heroName: h.name,
      zoneName: zData.name,
      note: adv.note,
      shortTrip: false,
      elapsedMins: wholeMins,
      rewardedMins,
      realSec,
      fast: adv.fast,
      xpGain,
      goldGain,
      curioGold,
      hpLost,
      foesBeaten,
      lootList,
      madeCamp,
      staminaLeft: getStaminaLeft(h),
      entries
    };

    G.sfx(lootList.length > 0 ? 'win' : 'coin');
    G.save();
    G.renderAll();
    render();
  }

  function closeReport() {
    G.sfx('click');
    report = null;
    G.closeModal('mAdv');
  }

  /* =====================================================================
     4. MODAL RENDERING (SETUP / ACTIVE STOPWATCH / JOURNAL ROUND-UP)
  ===================================================================== */
  function open() {
    const h = G.getH();
    if (!h) return;
    ensureHero(h);
    report = null;
    render();
    document.getElementById('mAdv').classList.remove('hidden');
    if (h.adv) ensureTick();
  }

  function updateLiveTimer(h) {
    const clk = document.getElementById('advLiveClock');
    const sub = document.getElementById('advLiveSub');
    const btn = document.getElementById('advEndBtn');
    const bar = document.getElementById('advMileBar');
    if (!clk || !h || !h.adv) return;

    const cfg = CFG();
    const { realSec, advMins } = getElapsed(h.adv);
    const whole = Math.floor(advMins);

    clk.textContent = h.adv.fast ? `${fmtStamp(whole)} (⚡${realSec}s)` : fmtHMS(realSec);

    if (sub) {
      if (whole < cfg.MIN_MINS) {
        sub.textContent = `Warming up — reach ${cfg.MIN_MINS}m to start earning XP & loot`;
        sub.style.color = '#94a3b8';
      } else if (whole >= cfg.HARD_CAP_MINS) {
        sub.textContent = '⛺ Hero made camp (3h max reached) — ready to return!';
        sub.style.color = '#4ade80';
      } else {
        const nextM = cfg.MILESTONES.find(m => whole < m);
        const hits = cfg.MILESTONES.filter(m => whole >= m).length;
        sub.textContent = nextM
          ? `Milestones: ${hits}/3 • Next discovery at ${nextM}m`
          : 'All 3 discovery milestones unlocked!';
        sub.style.color = '#fcd34d';
      }
    }

    if (bar) {
      bar.style.width = `${Math.min(100, (advMins / cfg.MILESTONES[cfg.MILESTONES.length - 1]) * 100)}%`;
    }

    if (btn) {
      btn.textContent = whole < cfg.MIN_MINS
        ? `🚪 RETURN EARLY (<${cfg.MIN_MINS}m • No Rewards)`
        : '🏁 END ADVENTURE & READ JOURNAL';
      btn.className = `btn ${whole < cfg.MIN_MINS ? '' : 'btn-gold unleash'} rpg`;
    }
  }

  function render() {
    const mod = document.getElementById('mAdv');
    if (!mod) return;
    const S = G.getS();
    const h = G.getH();
    if (!h) return;
    ensureHero(h);

    const cfg = CFG();
    const bar = document.getElementById('advHeroBar');
    if (bar) {
      bar.innerHTML = `<span class="px shrink0" style="font-size:9px;color:#d4a246">HERO:</span>` + S.roster.map(x => {
        ensureHero(x);
        return `<button class="hero-chip ${x.id === S.activeId ? 'on' : ''}" onclick="TB.ADV.switchHero('${x.id}')">${esc(x.name)} <span style="color:#fcd34d">Lv${x.lvl}</span>${x.adv ? ' 🧭' : (x.rest ? ' 🔥' : '')}</button>`;
      }).join('');
    }

    const bd = document.getElementById('mAdvBd');
    if (!bd) return;

    // VIEW C: POST-ADVENTURE PARCHMENT ROUND-UP
    if (report) {
      const r = report;
      const titleLine = r.note
        ? `${esc(r.heroName)}'s Expedition: ${esc(r.note)}`
        : `${esc(r.heroName)}'s ${esc(r.zoneName)} Patrol`;
      const durLabel = r.fast
        ? `${r.elapsedMins}m simulated (${r.realSec}s)`
        : (r.elapsedMins >= 60 ? `${Math.floor(r.elapsedMins / 60)}h ${r.elapsedMins % 60}m` : `${r.elapsedMins}m`);

      const statsHtml = r.shortTrip
        ? `<div class="card" style="text-align:center;font-size:11px;color:#94a3b8">Short walk (&lt;${cfg.MIN_MINS}m) — no XP or loot gained.</div>`
        : `<div class="grid4" style="text-align:center">
            <div class="card"><div style="font-size:8px;color:#94a3b8">XP</div><div class="px" style="color:#c084fc">+${r.xpGain}</div></div>
            <div class="card"><div style="font-size:8px;color:#94a3b8">GOLD</div><div class="px" style="color:#fde047">+${r.goldGain}g</div></div>
            <div class="card"><div style="font-size:8px;color:#94a3b8">FOES</div><div class="px" style="color:#f87171">${r.foesBeaten}</div></div>
            <div class="card"><div style="font-size:8px;color:#94a3b8">SCRAPES</div><div class="px" style="color:${r.hpLost ? '#fb923c' : '#4ade80'}">${r.hpLost ? `-${r.hpLost}` : '0'} HP</div></div>
          </div>`;

      const lootHtml = r.lootList.length
        ? `<div class="flex col g4">
            <div class="rpg" style="font-size:10px;color:#d4a246">🎒 TRAIL DISCOVERIES</div>
            <div class="flex" style="flex-wrap:wrap;gap:5px">
              ${r.lootList.map(it => `<span class="adv-loot-chip">${it.ic} ${esc(it.label)}</span>`).join('')}
            </div>
          </div>`
        : '';

      const logHtml = r.entries.map(e =>
        `<div class="adv-entry">
          <span class="px adv-stamp">${e.t}</span>
          <span class="adv-ic">${e.ic}</span>
          <span class="f1">${esc(e.text)}</span>
        </div>`
      ).join('');

      bd.innerHTML = `
        <div class="parch sel" style="text-align:center">
          <div class="rpg" style="font-size:13px;color:#7c2d12">📜 ${titleLine}</div>
          <div class="px" style="font-size:10px;color:#4a3520;margin-top:2px">Duration: ${durLabel} • Trail Rations Left: ${r.staminaLeft}/${cfg.DAILY_CAP_MINS}m</div>
        </div>
        ${statsHtml}
        ${lootHtml}
        <div>
          <div class="rpg" style="font-size:10px;color:#d4a246;margin-bottom:4px">📖 EXPEDITION JOURNAL</div>
          <div class="parch adv-log">${logHtml}</div>
        </div>
        <button class="btn btn-gold rpg" style="width:100%;padding:10px;font-size:12px" onclick="TB.ADV.closeReport()">🍺 RETURN TO TAVERN</button>
      `;
      return;
    }

    // VIEW B: ACTIVE STOPWATCH IN PROGRESS
    if (h.adv) {
      const zData = cfg.ZONES[h.adv.zone] || cfg.ZONES.emeraldwood;
      const stam = getStaminaLeft(h);
      bd.innerHTML = `
        <div class="card" style="text-align:center;border-color:#38bdf8;padding:14px 10px">
          <div class="px" style="font-size:9px;color:#7dd3fc;letter-spacing:1.2px">🧭 ${esc(h.name.toUpperCase())} IS OUT EXPLORING</div>
          <div class="rpg" style="font-size:14px;color:#fef08a;margin-top:3px">${esc(zData.name)}</div>
          ${h.adv.note ? `<div style="font-size:11px;color:#cbd5e1;margin-top:2px">"${esc(h.adv.note)}"</div>` : ''}
          <div id="advLiveClock" class="px adv-clock">00:00</div>
          <div class="bar-bg" style="height:10px;margin:6px 0 6px"><div id="advMileBar" class="cast-fill" style="width:0%"></div></div>
          <div id="advLiveSub" class="px" style="font-size:10px;color:#fcd34d">Setting off...</div>
        </div>
        <div class="card flex between aic" style="font-size:10px;color:#cbd5e1">
          <span>🌙 Pocket &amp; Lock-Screen Safe (No Ambushes)</span>
          <span class="px" style="color:#fcd34d">${stam}m Rations</span>
        </div>
        <div class="flex col g6">
          <button id="advEndBtn" class="btn rpg" style="width:100%;padding:10px;font-size:12px" onclick="TB.ADV.end()">🏁 END ADVENTURE</button>
          <button class="btn" style="width:100%;padding:8px;font-size:11px" onclick="closeModal('mAdv')">RUN IN BACKGROUND</button>
        </div>
      `;
      updateLiveTimer(h);
      return;
    }

    // VIEW A: SETUP NEW ADVENTURE
    const zSel = (h.advZone === 'sunmane' && h.lvl >= 10) ? 'sunmane' : 'emeraldwood';
    const stam = getStaminaLeft(h);
    const stamPct = Math.round((stam / cfg.DAILY_CAP_MINS) * 100);
    const fastNote = S.cfg.fast
      ? `<div class="card" style="font-size:10px;color:#fcd34d;text-align:center">⚡ Prototype Fast-Timers ON: 1 real second = 1 Adventure minute.</div>`
      : '';
    const restNote = h.rest
      ? `<div class="card" style="font-size:10px;color:#fcd34d;text-align:center">🔥 ${esc(h.name)} is resting — heading out wakes them &amp; keeps all healed HP.</div>`
      : '';

    bd.innerHTML = `
      <div class="parch">
        <div class="rpg" style="font-size:12px;color:#7c2d12">🚪 Step Outside the Tavern</div>
        <div style="font-size:10.5px;color:#4a3520;margin-top:2px">Start an open-ended stopwatch for walks, chores, or deep focus. Return anytime for an expedition journal, XP, Gold curios &amp; supplies — with zero Distraction Ambushes.</div>
      </div>

      <div class="card">
        <div class="flex between aic" style="font-size:10px;margin-bottom:4px">
          <span class="rpg" style="color:#fcd34d">🥖 ${esc(h.name)}'s Daily Trail Rations</span>
          <span class="px" style="color:${stam > 0 ? '#4ade80' : '#f87171'}">${stam} / ${cfg.DAILY_CAP_MINS}m</span>
        </div>
        <div class="bar-bg" style="height:10px"><div class="hp-fill" style="width:${stamPct}%"></div></div>
        <div style="font-size:9px;color:#94a3b8;margin-top:4px">Min ${cfg.MIN_MINS}m for rewards • Discovery rolls at 15m / 40m / 75m • 3h camp cap</div>
      </div>

      <div>
        <div class="rpg" style="font-size:10px;color:#d4a246;margin-bottom:4px">CHOOSE TRAIL</div>
        <div class="grid2">
          <button class="btn-tab ${zSel === 'emeraldwood' ? 'on' : ''}" style="text-align:left;padding:7px" onclick="TB.ADV.setZone('emeraldwood')">
            <div>🌲 Emeraldwood</div>
            <div style="font-size:8px;color:#cbd5e1">Lv 1+ • Forest Ruins</div>
          </button>
          <button class="btn-tab ${zSel === 'sunmane' ? 'on' : ''}" style="text-align:left;padding:7px;${h.lvl < 10 ? 'opacity:.6' : ''}" onclick="TB.ADV.setZone('sunmane')">
            <div>🌾 Sunmane Plains</div>
            <div style="font-size:8px;color:#cbd5e1">${h.lvl >= 10 ? 'Lv 10+ • Golden Steppe' : '🔒 Unlocks Lv 10'}</div>
          </button>
        </div>
      </div>

      <div>
        <div class="rpg" style="font-size:10px;color:#d4a246;margin-bottom:4px">EXPEDITION NOTE (OPTIONAL)</div>
        <input id="advNoteIn" type="text" maxlength="40" class="name-input" placeholder="e.g. Dog walk, Cleaning, Reading..." />
      </div>

      ${fastNote}
      ${restNote}

      <button class="btn btn-gold unleash rpg" style="width:100%;padding:10px;font-size:12px" onclick="TB.ADV.start()">🧭 HEAD OUT ON ADVENTURE</button>
    `;
  }

  function switchHero(id) {
    report = null;
    if (typeof window.selectHero === 'function') window.selectHero(id);
  }

  TB.ADV = {
    init,
    ensureHero,
    ensureTick,
    stopTick,
    updPill,
    onReturn,
    open,
    render,
    switchHero,
    setZone,
    start,
    end,
    closeReport
  };
})();