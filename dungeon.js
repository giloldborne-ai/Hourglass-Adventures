window.TB = window.TB || {};

(() => {
  let G = null; // Bridge context injected by game.js via TB.DUNGEON.init(ctx)
  let comboBusy = false;
  let comboTimers = [];

  const D = () => TB.DATA;
  const ART = () => TB.ART;

  const COMBO_SLOTS = [
    { name: 'Quick Combo',    sh: 'Quick',  ic: 'sword',   desc: 'All living heroes unleash Slot 1 quick strikes.' },
    { name: 'Guard Combo',    sh: 'Guard',  ic: 'aegis',   desc: 'All living heroes unleash Slot 2 shields & weakens.' },
    { name: 'Burst Combo',    sh: 'Burst',  ic: 'fire',    desc: 'All living heroes unleash Slot 3 heavy attacks.' },
    { name: 'Finisher Combo', sh: 'Finish', ic: 'sblade',  desc: 'All living heroes unleash Slot 4 finishers & heals.' }
  ];

  /* =====================================================================
     1. INIT, TIMERS & DEFENSIVE SAVE SANITIZATION
  ===================================================================== */
  function init(ctx) {
    G = ctx;
  }

  function clearComboTimers() {
    comboTimers.forEach(id => clearTimeout(id));
    comboTimers = [];
    comboBusy = false;
  }

  function scheduleCombo(fn, ms) {
    const id = setTimeout(() => {
      comboTimers = comboTimers.filter(t => t !== id);
      fn();
    }, ms);
    comboTimers.push(id);
    return id;
  }

  function isComboBusy() {
    return comboBusy;
  }

  function sanitize(raw, roster) {
    if (!raw || typeof raw !== 'object') return null;
    const dung = D().DUNGEONS && D().DUNGEONS[raw.id];
    if (!dung || !Array.isArray(roster) || !roster.length) return null;

    const bossIdx = Math.max(0, Math.min(dung.bosses.length - 1, Number(raw.bossIdx) || 0));
    const bossId = dung.bosses[bossIdx];
    const baseEn = D().ENEMIES[bossId];
    const stage = ['fight', 'loot', 'camp', 'cleared'].includes(raw.stage) ? raw.stage : 'fight';
    const defeated = Array.isArray(raw.defeated)
      ? raw.defeated.filter(id => dung.bosses.includes(id))
      : [];

    const heroState = {};
    const rawHs = (raw.heroState && typeof raw.heroState === 'object') ? raw.heroState : {};
    roster.forEach(h => {
      const s = rawHs[h.id] || {};
      heroState[h.id] = {
        shld: Math.max(0, Number(s.shld) || 0),
        fury: Boolean(s.fury),
                cp: Math.max(0, Math.min(5, Number(s.cp) || 0)),
        surge: Math.max(0, Math.min(3, Number(s.surge) || 0)),
        faith: Math.max(0, Math.min(3, Number(s.faith) || 0))
      };
    });

    let pendingLoot = null;
    if (stage === 'loot' && raw.pendingLoot && raw.pendingLoot.item) {
      const tid = roster.some(h => h.id === raw.pendingLoot.targetId)
        ? raw.pendingLoot.targetId
        : roster[0].id;
      pendingLoot = {
        item: { ...raw.pendingLoot.item },
        bossId: raw.pendingLoot.bossId || bossId,
        xp: Number(raw.pendingLoot.xp) || 0,
        gold: Number(raw.pendingLoot.gold) || 0,
        targetId: tid
      };
    }

    return {
      id: dung.id,
      bossIdx,
      bossMaxHp: Math.max(baseEn ? baseEn.hp : 100, Number(raw.bossMaxHp) || (baseEn ? baseEn.hp : 100)),
      defeated,
      stage: (stage === 'loot' && !pendingLoot) ? 'camp' : stage,
      heroState,
      pendingLoot,
      runGold: Number(raw.runGold) || 0,
      runXp: Number(raw.runXp) || 0,
      runItems: Number(raw.runItems) || 0
    };
  }

  /* =====================================================================
     2. PARTY STATE, SYNERGY & SCALING HELPERS
  ===================================================================== */
  function getLiving() {
    const S = G.getS();
    return S.roster.filter(h => h.hp > 0);
  }

  function isWiped() {
    return getLiving().length === 0;
  }

    function ensureHeroState(heroId) {
    const dg = G.getS().dungeon;
    if (!dg) return { shld: 0, fury: false, cp: 0, surge: 0, faith: 0 };
    if (!dg.heroState) dg.heroState = {};
    if (!dg.heroState[heroId]) {
      dg.heroState[heroId] = { shld: 0, fury: false, cp: 0, surge: 0, faith: 0 };
    }
    return dg.heroState[heroId];
  }

  function resetAllHeroState() {
    const S = G.getS();
    const dg = S.dungeon;
    if (!dg) return;
    dg.heroState = {};
    S.roster.forEach(h => {
      dg.heroState[h.id] = { shld: 0, fury: false, cp: 0, surge: 0, faith: 0 };
    });
  }

    function getSynergy() {
    const living = getLiving();
    const count = living.length;
    const squadPct = count > 1 ? (count - 1) * 10 : 0;
    const clss = new Set(living.map(h => h.cls));
    const fellowship = clss.size >= 4;
    const trinity = clss.size >= 3;
    const dmgPct = squadPct + (fellowship ? 15 : (trinity ? 10 : 0));
    const critBonus = fellowship ? 8 : (trinity ? 5 : 0);
    const mult = 1 + dmgPct / 100;
    let label = count > 1 ? `+${dmgPct}% COMBO` : 'SOLO';
    if (fellowship) label = `✦ FELLOWSHIP +${dmgPct}%`;
    else if (trinity) label = `✦ TRINITY +${dmgPct}%`;
    return { count, squadPct, trinity, fellowship, dmgPct, critBonus, mult, label };
  }

  function getBossHpScale(partyCount) {
    const table = [1.0, 1.0, 1.7, 2.4, 3.1];
    return table[Math.max(1, Math.min(4, partyCount || 1))];
  }

  function getBossMaxHp() {
    const S = G.getS();
    const b = G.getB();
    const en = D().ENEMIES[b.enId];
    if (S.dungeon && S.dungeon.bossMaxHp) return S.dungeon.bossMaxHp;
    return en ? en.hp : 100;
  }

  function getArtParty() {
    const S = G.getS();
    if (!S.dungeon) return null;
    return S.roster.map(h => {
      const hs = ensureHeroState(h.id);
      return {
        id: h.id,
        gender: h.gender,
        race: h.race,
        cls: h.cls,
        tiers: G.heroTiers(h),
        alive: h.hp > 0,
        shld: hs.shld || 0
      };
    });
  }

  /* =====================================================================
     3. UNLOCK CHECKS & QUEST BOARD PORTAL CARD
  ===================================================================== */
  function getZoneDungeon(zoneId) {
    return Object.values(D().DUNGEONS || {}).find(d => d.z === zoneId) || null;
  }

  function getUnlockProgress(dungId) {
    const dung = D().DUNGEONS[dungId];
    const S = G.getS();
    if (!dung) return { done: 0, total: 0, unlocked: false };
    const done = dung.reqQuests.filter(qid =>
      S.roster.some(h => h.quests[qid] && h.quests[qid].done)
    ).length;
    return { done, total: dung.reqQuests.length, unlocked: done >= dung.reqQuests.length };
  }

  function questBoardHtml(zoneId) {
    const dung = getZoneDungeon(zoneId);
    if (!dung) return '';
    const S = G.getS();
    const prog = getUnlockProgress(dung.id);
    const isSun = dung.z === 'sunmane';
    const cls = `dung-portal ${isSun ? 'sunmane' : ''} ${prog.unlocked ? '' : 'locked'}`;
    const restingCount = S.roster.filter(h => h.rest).length;
    const bossNames = dung.bosses.map(id => D().ENEMIES[id].sh).join(' → ');

    if (!prog.unlocked) {
      return `<div class="${cls}">
        <div class="flex between aic g6">
          <div class="f1">
            <div class="rpg" style="font-size:12px;color:#cbd5e1">🔒 ${dung.name}</div>
            <div style="font-size:10px;color:#94a3b8">${dung.sub} • ${dung.rarLabel}</div>
            <div class="px" style="font-size:9px;color:#fcd34d;margin-top:3px">Complete all zone quests to unlock (${prog.done}/${prog.total})</div>
          </div>
          <span class="px shrink0" style="font-size:9px;color:#94a3b8">LOCKED</span>
        </div>
      </div>`;
    }

    const syn = getSynergy();
    const synNote = S.roster.length > 1 ? ` • ${syn.label}` : '';
    const partyTag = `Team Combo: ${S.roster.length}/${D().MAX_PARTY} Heroes${synNote}${restingCount ? ` • Wakes ${restingCount}` : ''}`;
    return `<div class="${cls}">
      <div class="flex between aic g6">
        <div class="f1" style="min-width:0">
          <div class="flex aic g4">
            <span class="px" style="font-size:9px;color:${isSun ? '#93c5fd' : '#86efac'}">🏰 TEAM RAID</span>
            <span class="rpg trunc" style="font-size:12px;color:#fef08a">${dung.name}</span>
          </div>
          <div style="font-size:10px;color:#e2e8f0;margin-top:1px">${dung.sub} • <span class="rar-dk-${isSun ? 'rare' : 'uncommon'}" style="font-weight:700">${dung.rarLabel}</span></div>
          <div style="font-size:9px;color:#cbd5e1;margin-top:2px" class="trunc">${bossNames}</div>
          <div class="px" style="font-size:9px;color:#fcd34d;margin-top:2px">${partyTag}</div>
        </div>
        <button class="btn btn-gold shrink0 rpg" style="padding:7px 9px;font-size:10px" onclick="TB.DUNGEON.enter('${dung.id}')">ENTER</button>
      </div>
    </div>`;
  }

  /* =====================================================================
     4. ENTER DUNGEON, START BOSS FIGHT & EXIT TO TAVERN
  ===================================================================== */
  function enter(dungId) {
    const S = G.getS();
    const dung = D().DUNGEONS[dungId];
    if (!dung) return;
    if (!getUnlockProgress(dungId).unlocked) {
      G.toast('🔒 Complete all quests in this zone first!');
      return;
    }

    G.syncAllRest(false);
    let woken = 0;
    S.roster.forEach(h => {
      if (h.rest) {
        G.stopRestHero(h, false, true);
        woken++;
      }
    });

    const firstAlive = S.roster.find(h => h.hp > 0);
    if (!firstAlive) {
      G.toast('Heal at least one hero before entering!');
      return;
    }
    if (G.getH().hp <= 0) S.activeId = firstAlive.id;

    S.dungeon = {
      id: dung.id,
      bossIdx: 0,
      bossMaxHp: D().ENEMIES[dung.bosses[0]].hp,
      defeated: [],
      stage: 'fight',
      heroState: {},
      pendingLoot: null,
      runGold: 0,
      runXp: 0,
      runItems: 0
    };

    G.sfx('click');
    G.closeModal('mQuest');
    startCurrentBoss();
    const syn = getSynergy();
    if (woken > 0) {
      G.toast(`🏰 ${dung.name}: ${syn.count} heroes ready! Woke ${woken} resting.`);
    } else {
      G.toast(`🏰 ${dung.name}: ${syn.count}-Hero Team Combo (${syn.label})!`);
    }
  }

  function startCurrentBoss() {
    const S = G.getS();
    const dg = S.dungeon;
    if (!dg) return;
    const dung = D().DUNGEONS[dg.id];
    const bossId = dung.bosses[dg.bossIdx];
    const en = D().ENEMIES[bossId];

    clearComboTimers();
    if (ART().resetPartyAnims) ART().resetPartyAnims();
    if (ART().animEnemy) ART().animEnemy('idle', 0);

    const living = getLiving();
    const scale = getBossHpScale(living.length);
    const scaledHp = Math.round(en.hp * scale);

    dg.stage = 'fight';
    dg.bossMaxHp = scaledHp;
    resetAllHeroState();
    G.clearAmbush();

    const syn = getSynergy();
    const scaleTag = living.length > 1 ? ` (${scale.toFixed(1)}x HP • ${syn.label})` : '';
        const freshB = Object.assign(G.defBattle(), {
      qId: null,
      enId: bossId,
      enHp: scaledHp,
      focusLock: Boolean(S.focusLock),
      log: [{ t: `🏰 Boss ${dg.bossIdx + 1}/${dung.bosses.length}: ${en.name} appears!${scaleTag}${S.focusLock ? ' • 🔒 Focus ON' : ''}`, c: '#f3d479' }]
    });
    G.setBattle(freshB);
    S.scr = 'battle';
    G.save();
    G.renderAll();
  }

  function leaveToTavern(msg) {
    const S = G.getS();
    clearComboTimers();
    if (G.clearDeathTimer) G.clearDeathTimer();
    if (ART().resetPartyAnims) ART().resetPartyAnims();
    G.stopCastIv();
    G.stopTimerAlert(true);
    G.relWake();
    G.setPocket(false);
    G.clearAmbush();
    G.closeModal('mDungLoot');
    G.closeModal('mDungCamp');
    G.closeModal('mRetreat');

    S.roster.forEach(h => {
      if (h.hp <= 0) h.hp = Math.max(10, Math.round(G.heroStats(h).maxHp * 0.15));
    });

    const b = G.getB();
    b.cast = null;
    b.banked = null;
    b.shld = 0;
    b.fury = false;
    b.wardActive = false;

    S.dungeon = null;
    S.scr = 'tavern';
    G.save();
    G.renderAll();
    if (msg) G.toast(msg);
  }

  /* =====================================================================
     5. FULL-PARTY COMBO BUILDING, INITIATIVE & STAGGERED UNLEASH
  ===================================================================== */
  function buildComboSpell(slotIdx, customSp) {
    const S = G.getS();
    const living = getLiving();
    if (!living.length) return null;

    if (customSp) {
      return {
        ...customSp,
        id: 'combo_custom',
        idx: -1,
        isCombo: true,
        name: living.length > 1 ? `${living.length}-Hero Focus Combo` : customSp.name,
        sh: 'Combo'
      };
    }

    const meta = COMBO_SLOTS[slotIdx] || COMBO_SLOTS[0];
    const tm = D().TIMERS[S.mode][slotIdx];
    const abs = living.map(h => ({ h, ab: G.getAb(slotIdx, S.mode, h) }));
    const maxTier = abs.reduce((m, x) => Math.max(m, x.ab.tier || 0), 0);
    const soloAb = living.length === 1 ? abs[0].ab : null;

    return {
      id: `combo_${slotIdx}`,
      key: String(slotIdx + 1),
      idx: slotIdx,
      isCombo: true,
      name: soloAb ? soloAb.name : meta.name,
      sh: soloAb ? soloAb.sh : meta.sh,
      ic: soloAb ? soloAb.ic : meta.ic,
      tier: maxTier,
      s: tm.s,
      fs: tm.fs,
      mult: tm.m,
      desc: abs.map(x => `${x.h.name}: ${x.ab.name}`).join(' + ')
    };
  }

  function estimateComboDmg(sp, ocPct = 0) {
    const S = G.getS();
    const living = getLiving();
    if (!living.length || !sp) return 0;
    const syn = getSynergy();
    const ocMult = 1 + (ocPct || 0) / 100;
    let total = 0;

    living.forEach(h => {
      const st = G.heroStats(h);
      const hs = ensureHeroState(h.id);
      const ab = (typeof sp.idx === 'number' && sp.idx >= 0)
        ? G.getAb(sp.idx, S.mode, h)
        : { mult: sp.mult || 1.2 };
      let d = st.atk * ab.mult * ocMult * syn.mult;
      if (hs.fury) d *= 1.25;
      if (h.cls === 'shadowblade' && ab.finCp && hs.cp > 0) d *= 1 + hs.cp * ab.finCp;
      if (h.cls === 'archmage' && ab.finSurge && hs.surge > 0) d *= 1 + hs.surge * ab.finSurge;
      if (h.cls === 'priest' && ab.finFaith && (hs.faith || 0) > 0) d *= 1 + hs.faith * ab.finFaith;
      total += Math.max(1, Math.round(d));
    });

    return total;
  }

  function startComboInit(slotIdx, customSp) {
    const S = G.getS();
    const b = G.getB();
    if (G.isBusy() || isWiped()) return;

    const sp = buildComboSpell(slotIdx, customSp);
    if (!sp) return;

    const living = getLiving();
    // Fastest living hero leads the Party Initiative roll
    let fastest = living[0];
    let bestSpd = G.heroStats(fastest).spd;
    living.forEach(h => {
      const spd = G.heroStats(h).spd;
      if (spd > bestSpd) { bestSpd = spd; fastest = h; }
    });

    G.setInitBusy(true);
    b.enActed = false;
    const en = D().ENEMIES[b.enId];
    const hr = Math.floor(Math.random() * 20) + 1 + bestSpd;
    const er = Math.floor(Math.random() * 20) + 1 + en.spd;
    const win = hr >= er;
    G.sfx('dice');

        G.showInitStage(sp.name, '🎲 ROLLING PARTY INITIATIVE...');

    scheduleCombo(() => {
      if (win) {
        G.updateInitStage(`🎲 INIT ${hr} vs ${er} (${fastest.name}) — PARTY FIRST!`);
        G.addLog(`🎲 Party Init ${hr} vs ${er} (${fastest.name}): Squad acts first!`, '#4ade80');
      } else {
        b.enActed = true;
        G.updateInitStage(`🎲 INIT ${hr} vs ${er} — ${en.sh} STRIKES FIRST!`);
        G.addLog(`🎲 Party Init ${hr} vs ${er}: ${en.sh} strikes first!`, '#f87171');
        enemyHit(1.0, false);
      }
      scheduleCombo(() => {
        G.setInitBusy(false);
        G.hideInitStage();
        if (!isWiped()) G.beginCast(sp);
        else { G.save(); G.renderAll(); }
      }, 480);
    }, 250);
  }

  function unleashCombo() {
    const S = G.getS();
    const b = G.getB();
    if (!b.banked || comboBusy || isWiped()) return;

    const oc = G.getOvercook();
    const sp = b.banked.sp;
    b.banked = null;
    G.stopCastIv();
    G.stopTimerAlert(true);
    G.setPocket(false);

    // Order strikes cleanly: frontline Vanguards -> Shadowblades -> Archmages
    const prio = (cls) => (cls === 'vanguard' ? 0 : (cls === 'shadowblade' ? 1 : 2));
    const strikers = getLiving().sort((a, z) => prio(a.cls) - prio(z.cls));
    if (!strikers.length) return;

    const syn = getSynergy();
    const bossMaxHp = getBossMaxHp();
    comboBusy = true;

    let totalDmg = 0;
    let totalCrits = 0;
    let hitsLanded = 0;
    let defeatedEarly = false;

    const finishVolley = () => {
      const stillAlive = getLiving();
      let dot = 0;
      if (b.enHp > 0 && stillAlive.length) {
        const avgAtk = stillAlive.reduce((acc, h) => acc + G.heroStats(h).atk, 0) / stillAlive.length;
        if (b.enBleed > 0) { dot += Math.max(4, Math.round(avgAtk * 0.40)); b.enBleed--; }
        if (b.enBurn > 0) { dot += Math.max(5, Math.round(avgAtk * 0.45)); b.enBurn--; }
        if (dot > 0) {
          b.enHp = Math.max(0, b.enHp - dot);
          ART().addFloat(144, 52, `-${dot} DoT`, '#fb923c', false, 40);
        }
      }

      if (hitsLanded > 1) {
        ART().addFloat(112, 42, `COMBO -${totalDmg}!`, '#fef08a', true, 54);
      }

      const synStr = syn.dmgPct > 0 ? ` (${syn.label})` : '';
      const ocStr = oc.pct > 0 ? ` +${oc.pct}% Overcook` : '';
      const critStr = totalCrits > 0 ? ` • ${totalCrits} CRIT!` : '';
      G.addLog(`⚡ ${hitsLanded}-Hero ${sp.name}${synStr}${ocStr}: ${totalDmg} DMG${critStr}`, totalCrits > 0 ? '#fef08a' : '#4ade80');

      comboBusy = false;
      G.save();
      G.renderAll();

            if (b.enHp <= 0) {
        G.playEnemyDeath(() => onBossDefeated());
      } else if (!b.enActed) {
        scheduleCombo(() => {
          if (G.getS().dungeon && G.getB().enHp > 0 && !isWiped()) {
            enemyHit(1.0, false);
            G.getB().rnd++;
            G.save();
            G.renderAll();
          }
        }, 380);
      } else {
        b.enActed = false;
        b.rnd++;
        G.save();
        G.renderAll();
      }
    };

    strikers.forEach((h, i) => {
      scheduleCombo(() => {
        if (defeatedEarly || !G.getS().dungeon || b.enHp <= 0 || h.hp <= 0) return;

        const st = G.heroStats(h);
        const hs = ensureHeroState(h.id);
        const ab = (typeof sp.idx === 'number' && sp.idx >= 0)
          ? G.getAb(sp.idx, S.mode, h)
          : { name: sp.name, tier: sp.tier || 1, mult: sp.mult || 1.2 };

        let dmg = st.atk * ab.mult * (1 + oc.pct / 100) * syn.mult;
        let cc = st.crit + (ab.critB || 0) + syn.critBonus;
        if (hs.fury) dmg *= 1.25;
        if (ab.exec && b.enHp / bossMaxHp <= 0.4) dmg *= 1.30;

                let faithUtilMult = 1;
        if (h.cls === 'shadowblade') {
          if (ab.finCp && hs.cp > 0) { dmg *= 1 + hs.cp * ab.finCp; cc += hs.cp * 8; hs.cp = 0; }
          else if (ab.cp) hs.cp = Math.min(5, hs.cp + ab.cp);
        } else if (h.cls === 'archmage') {
          if (ab.finSurge && hs.surge > 0) { dmg *= 1 + hs.surge * ab.finSurge; hs.surge = 0; }
          else if (ab.surge) hs.surge = Math.min(3, hs.surge + ab.surge);
        } else if (h.cls === 'priest') {
          if (ab.finFaith && (hs.faith || 0) > 0) {
            dmg *= 1 + hs.faith * ab.finFaith;
            faithUtilMult = 1 + hs.faith * 0.25;
            hs.faith = 0;
          } else if (ab.faith) {
            hs.faith = Math.min(3, (hs.faith || 0) + ab.faith);
          }
        }

        const crit = Math.random() * 100 < cc;
        dmg = Math.max(1, Math.round(dmg * (0.94 + Math.random() * 0.12) * (crit ? 1.65 : 1)));

        // Hero & Team Utility (Priest shields splash 75% & heals 100% to allies; Vanguard shields 35%, other heals 50%)
        if (ab.shld) {
          const shGain = Math.round(ab.shld * faithUtilMult);
          hs.shld = Math.min(st.maxHp, hs.shld + shGain);
          if (h.cls === 'vanguard' || h.cls === 'priest') {
            const pct = h.cls === 'priest' ? 0.75 : 0.35;
            const splash = Math.max(4, Math.round(shGain * pct));
            getLiving().forEach(ally => {
              if (ally.id === h.id) return;
              const ast = G.heroStats(ally);
              const ahs = ensureHeroState(ally.id);
              ahs.shld = Math.min(ast.maxHp, ahs.shld + splash);
              if (h.cls === 'priest') {
                const apos = ART().getPartyPos(ally.id);
                ART().addFloat(apos.x - 14, apos.topY - 8, `+${splash} SH`, '#7dd3fc', false, 36);
              }
            });
          }
        }

        let selfHeal = 0;
        if (ab.heal) selfHeal += Math.round(ab.heal * faithUtilMult);
        if (ab.healPct) selfHeal += Math.round(st.maxHp * ab.healPct * faithUtilMult);
        if (selfHeal > 0) {
          h.hp = Math.min(st.maxHp, h.hp + selfHeal);
          if (h.cls === 'priest') {
            const hpos = ART().getPartyPos(h.id);
            ART().addFloat(hpos.x - 14, hpos.topY - 2, `+${selfHeal}`, '#4ade80', false, 40);
          }
          const allyHeal = Math.max(4, Math.round(selfHeal * (h.cls === 'priest' ? 1.0 : 0.50)));
          getLiving().forEach(ally => {
            if (ally.id === h.id) return;
            const ast = G.heroStats(ally);
            ally.hp = Math.min(ast.maxHp, ally.hp + allyHeal);
            if (h.cls === 'priest') {
              const apos = ART().getPartyPos(ally.id);
              ART().addFloat(apos.x - 14, apos.topY - 2, `+${allyHeal}`, '#4ade80', false, 40);
            }
          });
        }
        if (h.race === 'undead') {
          h.hp = Math.min(st.maxHp, h.hp + Math.max(1, Math.round(dmg * 0.05)));
        }
        if (ab.bleed) b.enBleed = Math.max(b.enBleed, ab.bleed);
        if (ab.burn) b.enBurn = Math.max(b.enBurn, ab.burn);
        if (ab.weak) b.enWeak = Math.max(b.enWeak, ab.weak);

        b.enHp = Math.max(0, b.enHp - dmg);
        totalDmg += dmg;
        if (crit) totalCrits++;
        hitsLanded++;

        ART().animPartyHero(h.id, 'atk', 14);
        ART().animEnemy('hurt', 10, 6);
        const tier = ab.tier || 0;
        ART().setShake(crit || tier >= 2 || oc.pct >= 50 ? 9 : (tier === 1 ? 5 : 3));
        G.sfx(crit || oc.pct >= 50 ? 'crit' : ('atk' + tier));
        const vCol = oc.pct >= 50 ? '#fb923c' : (tier === 0 ? '#e2e8f0' : (tier === 1 ? '#facc15' : '#c084fc'));
        ART().spawnParts(152 + (i % 2) * 8, 86 + (i % 3) * 6, vCol, tier === 0 ? 7 : (tier === 1 ? 12 : 16));
        ART().addFloat(
          122 + (i % 2) * 18,
          62 + i * 10,
          crit ? `CRIT -${dmg}!` : `-${dmg}`,
          crit ? '#fef08a' : '#fff',
          crit || tier >= 2,
          44
        );

        G.renderAll();

        if (b.enHp <= 0) {
          defeatedEarly = true;
          clearComboTimers();
          comboBusy = true;
          scheduleCombo(finishVolley, 260);
        }
      }, i * 210);
    });

    scheduleCombo(() => {
      if (!defeatedEarly) finishVolley();
    }, strikers.length * 210 + 180);

    G.save();
    G.renderAll();
  }

  /* =====================================================================
     6. BOSS ATTACKS (TANK AGGRO & RAID-WIDE HEAVY CLEAVE) + PARTY POTIONS
  ===================================================================== */
  function pickAggroTarget(living) {
    if (living.length <= 1) return living[0] || null;
    const tanks = living.filter(h => h.cls === 'vanguard');
    const others = living.filter(h => h.cls !== 'vanguard');
    if (tanks.length && others.length) {
      const pool = Math.random() < 0.65 ? tanks : others;
      return pool[Math.floor(Math.random() * pool.length)];
    }
    return living[Math.floor(Math.random() * living.length)];
  }

  function applyDamageToHero(h, raw, isHeavyOrAmbush, isAmbush) {
    const st = G.heroStats(h);
    const hs = ensureHeroState(h.id);
    let adj = raw;
    if (h.cls === 'vanguard' && isHeavyOrAmbush) adj *= 0.60;
    if (h.race === 'undead' && isAmbush) adj *= 0.70;

    const dmg = Math.max(4, Math.round(Math.max(adj * 0.45, adj - st.def * 1.35)));
    let rem = dmg;
    if (hs.shld > 0) {
      const abs = Math.min(hs.shld, rem);
      hs.shld -= abs;
      rem -= abs;
    }
    h.hp = Math.max(0, h.hp - rem);
    return dmg;
  }

  function handleFallenHeroes(fallenList) {
    if (!fallenList.length) return;
    const dg = G.getS().dungeon;
    fallenList.forEach(h => {
            if (dg && dg.heroState) dg.heroState[h.id] = { shld: 0, fury: false, cp: 0, surge: 0, faith: 0 };
      G.addLog(`☠️ ${h.name} fell in battle!`, '#fb923c');
    });

    if (isWiped()) {
      clearComboTimers();
          G.stopCastIv();
    G.stopTimerAlert(true);
    G.relWake();
      G.setPocket(false);
      G.clearAmbush();
      const b = G.getB();
      b.cast = null;
      b.banked = null;
      G.addLog('☠️ Entire party wiped!', '#f87171');
      G.toast('☠️ Entire party wiped!');
    } else {
      const names = fallenList.map(x => x.name).join(', ');
      G.toast(`☠️ ${names} KO'd! Surviving teammates fight on!`);
    }
  }

  function enemyHit(mult, isAmbush) {
    const b = G.getB();
    const en = D().ENEMIES[b.enId];
    const living = getLiving();
    if (!living.length) return;

    const hvy = !isAmbush && G.isHeavy();
    let weakMult = 1.0;
    if (b.enWeak > 0) { weakMult = 0.80; b.enWeak--; }

    const fallen = [];

    if (hvy && living.length > 1) {
      // RAID-WIDE HEAVY CLEAVE: Hits all living heroes at 60% of heavy damage
      let totalDmg = 0;
      living.forEach(h => {
        const raw = en.atk * mult * 1.5 * 0.60 * weakMult * (0.9 + Math.random() * 0.2);
        const dmg = applyDamageToHero(h, raw, true, false);
        totalDmg += dmg;
        const pos = ART().getPartyPos(h.id);
        ART().animPartyHero(h.id, 'hurt', 12, 8);
        ART().spawnParts(pos.x, pos.y, '#ef4444', 8);
        ART().addFloat(pos.x - 14, pos.topY - 2, `-${dmg}`, '#f87171', true, 46);
        if (h.hp <= 0) fallen.push(h);
      });
      ART().addFloat(32, 38, `${en.hvy}!`, '#fca5a5', true, 48);
      G.addLog(`⚠️ ${en.sh} cleaved the squad with ${en.hvy} (${totalDmg} total DMG)!`, '#f87171');
    } else {
      // SINGLE-TARGET STRIKE (65% Vanguard Tank Aggro Bias)
      const target = pickAggroTarget(living);
      if (!target) return;
      const raw = en.atk * mult * (hvy ? 1.5 : 1.0) * weakMult * (0.9 + Math.random() * 0.2);
      const dmg = applyDamageToHero(target, raw, hvy || isAmbush, isAmbush);
      const pos = ART().getPartyPos(target.id);
      ART().animPartyHero(target.id, 'hurt', 12, 8);
      ART().spawnParts(pos.x, pos.y, '#ef4444', 14);
      ART().addFloat(pos.x - 14, pos.topY - 2, hvy ? `-${dmg} ${en.hvy}!` : `-${dmg}`, '#f87171', hvy || isAmbush, 46);
      G.addLog(`${en.sh} struck ${target.name} for ${dmg} DMG!`, '#f87171');
      if (target.hp <= 0) fallen.push(target);
    }

    const v = document.getElementById('hitVig');
    if (v) {
      v.classList.remove('hidden');
      void v.offsetWidth;
      clearTimeout(v._t);
      v._t = setTimeout(() => v.classList.add('hidden'), 420);
    }

    ART().animEnemy('atk', 16);
    ART().setShake(hvy || isAmbush ? 12 : 7);
    G.sfx(isAmbush ? 'int' : 'hit');
    handleFallenHeroes(fallen);
    G.save();
    G.renderAll();
  }

    function onAbandonCast(reason) {
    const S = G.getS();
    const b = G.getB();
    if (!b.cast) return;
    G.stopCastIv();
    G.stopTimerAlert(true);
    G.relWake();
    G.setPocket(false);
    b.cast = null;
    S.roster.forEach(h => {
      const hs = ensureHeroState(h.id);
      hs.surge = 0;
    });
    if (reason === 'focus') {
      G.addLog('🔒 FOCUS BROKEN! Left app — combo abandoned!', '#f87171');
    } else {
      G.addLog('ABANDONED COMBO! Boss counterattacks!', '#f87171');
      G.toast('⚠ Combo Abandoned! Boss Counterattack!');
    }
    enemyHit(1.25, true);
  }

  function usePartyPot() {
    const S = G.getS();
    const p = D().POTIONS[S.potIdx];
    if (p) usePartyPotById(p.id);
  }

    function usePartyPotById(potId) {
    const S = G.getS();
    const living = getLiving();
    if (!living.length) return;
    const p = D().POTIONS.find(x => x.id === potId);
    if (!p) return;
    const q = S.pots[p.id] || 0;
    if (!q) { G.toast(`Out of ${p.name}!`); return; }

    S.pots[p.id]--;
    G.sfx('heal');

    if (p.id === 'minor_hp' || p.id === 'greater_hp') {
      const pct = p.id === 'minor_hp' ? 0.35 : 0.70;
      living.forEach(h => {
        const st = G.heroStats(h);
        const gain = Math.round(st.maxHp * pct);
        h.hp = Math.min(st.maxHp, h.hp + gain);
        const pos = ART().getPartyPos(h.id);
        ART().addFloat(pos.x - 14, pos.topY - 2, `+${gain}`, '#4ade80', false, 42);
      });
      G.addLog(`🧪 Squad drank ${p.name}! Healed ${living.length} hero${living.length > 1 ? 'es' : ''}.`, '#4ade80');
    } else if (p.id === 'fury') {
      living.forEach(h => {
        ensureHeroState(h.id).fury = true;
        const pos = ART().getPartyPos(h.id);
        ART().addFloat(pos.x - 14, pos.topY - 2, 'FURY!', '#fb923c', false, 42);
      });
      G.addLog('🧪 Squad Elixir of Fury active (+25% ATK)!', '#fb923c');
    } else {
      living.forEach(h => {
        const st = G.heroStats(h);
        const hs = ensureHeroState(h.id);
        const sh = Math.round(st.maxHp * 0.30);
        hs.shld = Math.min(st.maxHp, hs.shld + sh);
        const pos = ART().getPartyPos(h.id);
        ART().addFloat(pos.x - 14, pos.topY - 2, `+${sh} SH`, '#34d399', false, 42);
      });
      G.addLog('🧪 Squad Ironbark Tonic active (+30% Shields)!', '#34d399');
    }

    G.save();
    G.renderAll();
  }

  function devKoNextHero() {
    const living = getLiving();
    if (!living.length) return;
    const victim = living[0];
    victim.hp = 0;
    handleFallenHeroes([victim]);
  }

  /* =====================================================================
     7. BATTLE HUD, SQUAD MONITOR & TEAM ACTION BAR RENDERERS
  ===================================================================== */
  function renderBattleHud() {
    const S = G.getS();
    const living = getLiving();
    const lead = living[0] || S.roster[0];
    if (!lead) return;

    const syn = getSynergy();
    let totHp = 0, totMax = 0, totSh = 0, anyFury = false;
    S.roster.forEach(h => {
      const st = G.heroStats(h);
      const hs = ensureHeroState(h.id);
      totHp += Math.max(0, h.hp);
      totMax += st.maxHp;
      if (h.hp > 0) {
        totSh += hs.shld || 0;
        if (hs.fury) anyFury = true;
      }
    });

    ART().drawHeroPort('cvBatHero', lead.gender, lead.race, lead.cls, G.heroTiers(lead));
    document.getElementById('bHeroLvl').textContent = `${living.length}👥`;
    document.getElementById('bHeroName').textContent = `PARTY (${living.length}/${S.roster.length})`;
        document.getElementById('bHeroBuffs').textContent = `${anyFury ? '🔥' : ''}${totSh > 0 ? '🛡️' : ''}${G.getB().focusLock ? '🔒' : ''}`;
    document.getElementById('bHeroHp').style.width = `${Math.max(0, Math.min(100, (totHp / Math.max(1, totMax)) * 100))}%`;
    document.getElementById('bHeroSh').style.width = `${Math.max(0, Math.min(100, (totSh / Math.max(1, totMax)) * 100))}%`;
    document.getElementById('bHeroHpTxt').textContent = `${totHp}/${totMax}`;

    const rp = document.getElementById('bResPips');
    const rt = document.getElementById('bResTxt');
    rp.innerHTML = S.roster.map(h =>
      `<span style="width:7px;height:7px;border-radius:50%;background:${h.hp > 0 ? (syn.trinity ? '#facc15' : '#4ade80') : '#450a0a'};border:1px solid #fef08a"></span>`
    ).join('');
    rt.textContent = syn.label;
    rt.style.color = syn.trinity ? '#fef08a' : '#bae6fd';
  }

  function renderBattlePartyBar() {
    const el = document.getElementById('bPartyBar');
    if (!el) return;
    const S = G.getS();
    const dg = S.dungeon;
    if (!dg) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');

    el.innerHTML = S.roster.map(h => {
      const isKo = h.hp <= 0;
      const st = G.heroStats(h);
      const hs = ensureHeroState(h.id);
      const hpPct = Math.max(0, Math.min(100, (h.hp / Math.max(1, st.maxHp)) * 100));
      const shPct = Math.max(0, Math.min(100, ((hs.shld || 0) / Math.max(1, st.maxHp)) * 100));

      let resHtml = '';
      if (!isKo) {
        if (h.cls === 'shadowblade') {
          resHtml = `<div class="squad-pips">${Array.from({ length: 5 }, (_, i) => `<span class="spip ${i < hs.cp ? 'cp' : ''}"></span>`).join('')}</div>`;
                } else if (h.cls === 'archmage') {
          resHtml = `<div class="squad-pips">${Array.from({ length: 3 }, (_, i) => `<span class="spip ${i < hs.surge ? 'srg' : ''}"></span>`).join('')}</div>`;
        } else if (h.cls === 'priest') {
          const f = hs.faith || 0;
          resHtml = `<div class="squad-pips">${Array.from({ length: 3 }, (_, i) => `<span class="spip ${i < f ? 'fth' : ''}"></span>`).join('')}</div>`;
        } else {
          resHtml = `<span class="px" style="font-size:7px;color:#7dd3fc">🛡${hs.shld || 0}</span>`;
        }
      }
      const cls = `b-party-chip squad-card ${isKo ? 'ko' : 'alive'}`;
      return `<div class="${cls}">
        <div class="flex aic g4" style="width:100%">
          <canvas id="bp_${h.id}" width="32" height="32" style="width:19px;height:19px;border-radius:3px;border:1px solid #5c4214;flex-shrink:0"></canvas>
          <div class="f1" style="min-width:0">
            <div class="flex between aic g4">
              <span class="rpg trunc" style="font-size:8px;line-height:1.1;color:${isKo ? '#94a3b8' : '#fef08a'}">${h.name}</span>
              ${hs.fury && !isKo ? '<span style="font-size:8px">🔥</span>' : ''}
            </div>
            <div class="flex between aic">
              <span class="px" style="font-size:7px;color:${isKo ? '#f87171' : '#cbd5e1'}">${isKo ? 'KO' : `${h.hp}/${st.maxHp}`}</span>
              ${resHtml}
            </div>
          </div>
        </div>
        <div class="party-mini-hp" style="position:relative">
          <div style="width:${hpPct}%;background:${hpPct > 35 ? '#22c55e' : '#ef4444'}"></div>
          ${shPct > 0 && !isKo ? `<div class="party-mini-sh" style="width:${shPct}%"></div>` : ''}
        </div>
      </div>`;
    }).join('');

    S.roster.forEach(h => ART().drawHeroPort('bp_' + h.id, h.gender, h.race, h.cls, G.heroTiers(h)));
  }

    function renderActionBar() {
    const S = G.getS();
    const b = G.getB();
    const living = getLiving();
    const form = S.form || 'short';
    const fSlot = G.renderFormSlotHtml();

    if (form === 'custom') {
      document.getElementById('bBar').innerHTML = G.renderCustomSlotsHtml() + fSlot;
      G.drawFormSlotIcon();
      return;
    }

    if (form === 'potions') {
      document.getElementById('bBar').innerHTML = G.renderPotionSlotsHtml(true) + fSlot;
      D().POTIONS.forEach((p, idx) => ART().drawIcon('pot_ic_' + idx, p.ic));
      G.drawFormSlotIcon();
      return;
    }

    const longCls = form === 'long' ? 'form-long-slot' : '';
    const spells = [0, 1, 2, 3].map(i => {
      const sp = buildComboSpell(i) || {
        id: `combo_${i}`, key: String(i + 1), sh: COMBO_SLOTS[i].sh, ic: COMBO_SLOTS[i].ic,
        tier: 0, s: D().TIMERS[S.mode][i].s, fs: D().TIMERS[S.mode][i].fs, desc: COMBO_SLOTS[i].desc
      };
      const d = G.effSec(sp);
      const lbl = d < 60 ? `${d}s` : `${Math.round(d / 60)}m`;
      const ac = b.cast && b.cast.sp.id === sp.id ? 'casting' : '';
      const tc = sp.tier === 1 ? 'tier1' : (sp.tier === 2 ? 'tier2' : '');
      const countTag = living.length > 1 ? `<span class="combo-badge">x${living.length}</span>` : '';
                  return `<button class="slot ${tc} ${longCls} ${ac}" onclick="castSlot(${i})" data-tip="ab" data-idx="${i}">${countTag}<span class="px" style="position:absolute;top:2px;left:4px;font-size:8px;color:#f3d479">${sp.key}</span><span class="px" style="position:absolute;top:2px;right:4px;font-size:8px;color:#fcd34d">${lbl}</span><canvas id="ab_ic_${i}" width="16" height="16" style="width:28px;height:28px;margin-top:8px"></canvas><span class="trunc" style="font-size:8px;width:100%;text-align:center;color:#e2e8f0">${sp.sh}</span></button>`;
    }).join('');

    document.getElementById('bBar').innerHTML = spells + fSlot;
    [0, 1, 2, 3].forEach(i => {
      const sp = buildComboSpell(i);
      ART().drawIcon('ab_ic_' + i, sp ? sp.ic : COMBO_SLOTS[i].ic);
    });
    G.drawFormSlotIcon();
  }

  /* =====================================================================
     8. BOSS DEFEAT & RANDOMIZED 3-ITEM LOOT DROP MODAL
  ===================================================================== */
  function onBossDefeated() {
    const S = G.getS();
    const dg = S.dungeon;
    const b = G.getB();
    if (!dg) return;

    clearComboTimers();
    const en = D().ENEMIES[b.enId];
    const hasHuman = S.roster.some(h => h.hp > 0 && h.race === 'human');
    const gGain = hasHuman ? Math.round(en.gold * 1.1) : en.gold;
    S.gold += gGain;
    dg.runGold += gGain;
    dg.runXp += en.xp;

    S.roster.forEach(h => {
      const wasKo = h.hp <= 0;
      const baseXp = wasKo ? Math.round(en.xp * 0.5) : en.xp;
      G.addXp(h, baseXp);
      if (wasKo) h.hp = 0;
    });

    if (!dg.defeated.includes(en.id)) dg.defeated.push(en.id);
    b.fury = false;
    b.shld = 0;
    b.cp = 0;
    b.surge = 0;
    b.faith = 0;
    b.wardActive = false;
    resetAllHeroState();

    const pool = en.loot || [];
    const rolled = pool.length ? { ...pool[Math.floor(Math.random() * pool.length)] } : null;

    G.sfx('win');
    if (rolled) {
      const preferred = S.roster.find(h => !h.inv.some(i => i.id === rolled.id)) || G.getH();
      dg.stage = 'loot';
      dg.pendingLoot = {
        item: rolled,
        bossId: en.id,
        xp: en.xp,
        gold: gGain,
        targetId: preferred.id
      };
      G.save();
      G.renderAll();
      openLootModal();
    } else {
      advanceAfterLoot();
    }
  }

  function pickLootHero(heroId) {
    const dg = G.getS().dungeon;
    if (!dg || !dg.pendingLoot) return;
    G.sfx('click');
    dg.pendingLoot.targetId = heroId;
    renderLootModal();
  }

  function openLootModal() {
    renderLootModal();
    document.getElementById('mDungLoot').classList.remove('hidden');
  }

  function renderLootModal() {
    const S = G.getS();
    const dg = S.dungeon;
    if (!dg || !dg.pendingLoot) return;

    const pl = dg.pendingLoot;
    const it = pl.item;
    const en = D().ENEMIES[pl.bossId];
    const target = S.roster.find(h => h.id === pl.targetId) || S.roster[0];
    const eq = G.heroEq(target, it.slot);
    const owned = target.inv.some(i => i.id === it.id);
    const sellVal = Math.max(10, Math.round((it.price || 100) * 0.5));

    const delta = (v, lbl) => v
      ? `<span style="color:${v > 0 ? '#15803d' : '#b91c1c'};font-weight:700">${v > 0 ? '+' : ''}${v}${lbl}</span>`
      : '';
    const deltas = [
      delta((it.atk || 0) - (eq.atk || 0), 'ATK'),
      delta((it.def || 0) - (eq.def || 0), 'DEF'),
      delta((it.hp || 0) - (eq.hp || 0), 'HP'),
      delta((it.crit || 0) - (eq.crit || 0), 'CRT')
    ].filter(Boolean).join(' ') || '<span style="color:#5c4214">Same stats</span>';

    document.getElementById('dlTitle').textContent = `👑 ${en.sh} DEFEATED!`;
    document.getElementById('dlSub').textContent = `Party +${pl.xp} XP • Shared +${pl.gold}g`;

    const heroBtns = S.roster.map(h => {
      const sel = h.id === target.id;
      const hasIt = h.inv.some(i => i.id === it.id);
      return `<button class="loot-hero-btn ${sel ? 'on' : ''}" onclick="TB.DUNGEON.pickLootHero('${h.id}')">
        <canvas id="lh_${h.id}" width="32" height="32" style="width:24px;height:24px;border-radius:4px;border:1px solid #5c4214;flex-shrink:0"></canvas>
        <div class="f1" style="min-width:0">
          <div class="rpg trunc" style="font-size:10px">${h.name}</div>
          <div class="px" style="font-size:8px;color:${hasIt ? '#f87171' : '#fcd34d'}">${hasIt ? 'OWNED' : `Lv${h.lvl}`}</div>
        </div>
      </button>`;
    }).join('');

    const gridCls = S.roster.length === 1 ? '' : 'grid2';
    document.getElementById('mDungLootBd').innerHTML = `
      <div class="parch sel">
        <div class="flex between aic g6">
          <span class="rpg rar-${it.rar}" style="font-size:13px">${it.name}</span>
          <span class="px" style="font-size:9px;color:#5c4214;text-transform:uppercase">${it.slot}</span>
        </div>
        <div style="font-size:11px;color:#261b12;font-weight:700;margin-top:3px">+${it.atk || 0}ATK  +${it.def || 0}DEF  +${it.hp || 0}HP  +${it.crit || 0}CRT</div>
        <div style="font-size:9px;color:#5c4214;margin-top:2px">Dungeon Exclusive • Sell Value: 🪙${sellVal}g</div>
      </div>

      <div>
        <div class="rpg" style="font-size:10px;color:#d4a246;margin-bottom:4px">ASSIGN TO PARTY HERO:</div>
        <div class="${gridCls} flex col g4" style="${S.roster.length > 1 ? 'display:grid' : ''}">${heroBtns}</div>
      </div>

      <div class="parch">
        <div class="flex between aic" style="font-size:10px;color:#4a3520">
          <span>${target.name}'s Current ${it.slot.toUpperCase()}:</span>
          <span class="rpg rar-${eq.rar}" style="font-size:10px">${eq.name}</span>
        </div>
        <div style="font-size:11px;margin-top:4px">Stat Delta: ${deltas}</div>
        ${owned ? `<div class="px" style="font-size:9px;color:#b91c1c;margin-top:3px">⚠ ${target.name} already owns this item — assign to another hero or Sell!</div>` : ''}
      </div>

      <div class="grid2">
        <button class="btn btn-gold rpg" style="padding:9px;font-size:10px" ${owned ? 'disabled' : ''} onclick="TB.DUNGEON.resolveLoot('equip')">EQUIP ON ${target.name.toUpperCase()}</button>
        <button class="btn rpg" style="padding:9px;font-size:10px" ${owned ? 'disabled' : ''} onclick="TB.DUNGEON.resolveLoot('bag')">SEND TO BAG</button>
      </div>
      <button class="btn btn-green rpg" style="width:100%;padding:8px;font-size:11px" onclick="TB.DUNGEON.resolveLoot('sell')">💰 SELL DUPLICATE (+${sellVal}g)</button>
    `;

    S.roster.forEach(h => ART().drawHeroPort('lh_' + h.id, h.gender, h.race, h.cls, G.heroTiers(h)));
  }

  function resolveLoot(action) {
    const S = G.getS();
    const dg = S.dungeon;
    if (!dg || !dg.pendingLoot) return;

    const pl = dg.pendingLoot;
    const it = pl.item;
    const target = S.roster.find(h => h.id === pl.targetId) || S.roster[0];

    if (action === 'sell') {
      const v = Math.max(10, Math.round((it.price || 100) * 0.5));
      S.gold += v;
      dg.runGold += v;
      G.sfx('coin');
      G.toast(`💰 Sold ${it.name} for +${v}g!`);
    } else {
      if (target.inv.some(i => i.id === it.id)) return;
      target.inv.push({ ...it });
      if (action === 'equip') {
        target.eq[it.slot] = it.id;
        G.toast(`⚔️ ${target.name} equipped ${it.name}!`);
      } else {
        target.newLoot = true;
        G.toast(`🎒 Sent ${it.name} to ${target.name}'s bag!`);
      }
      dg.runItems++;
      G.sfx('coin');
    }

    dg.pendingLoot = null;
    G.closeModal('mDungLoot');
    advanceAfterLoot();
  }

  function advanceAfterLoot() {
    const S = G.getS();
    const dg = S.dungeon;
    if (!dg) return;
    const dung = D().DUNGEONS[dg.id];

    if (dg.bossIdx + 1 >= dung.bosses.length) {
      dg.stage = 'cleared';
      S.gold += dung.clearGold;
      dg.runGold += dung.clearGold;
      G.sfx('win');
    } else {
      dg.bossIdx++;
      dg.stage = 'camp';
    }
    G.save();
    G.renderAll();
    openCampModal();
  }

  /* =====================================================================
     9. DUNGEON CAMP / GAUNTLET PROGRESS MODAL
  ===================================================================== */
  function openCampModal() {
    renderCampModal();
    document.getElementById('mDungCamp').classList.remove('hidden');
  }

  function renderCampModal() {
    const S = G.getS();
    const dg = S.dungeon;
    if (!dg) return;
    const dung = D().DUNGEONS[dg.id];
    const cleared = dg.stage === 'cleared';
    const nextBoss = !cleared ? D().ENEMIES[dung.bosses[dg.bossIdx]] : null;
    const syn = getSynergy();

    document.getElementById('dcTitle').textContent = cleared
      ? `🏆 ${dung.name.toUpperCase()} CLEARED!`
      : `🏰 ${dung.name.toUpperCase()}`;
    document.getElementById('dcSub').textContent = cleared
      ? `All ${dung.bosses.length} bosses vanquished!`
      : `Progress: ${dg.defeated.length}/${dung.bosses.length} Bosses • ${syn.label}`;

    const ladderHtml = dung.bosses.map((bid, idx) => {
      const en = D().ENEMIES[bid];
      const done = dg.defeated.includes(bid);
      const isNext = !cleared && idx === dg.bossIdx;
      const cls = `dung-step ${done ? 'done' : (isNext ? 'next' : '')}`;
      const badge = done
        ? `<span class="px" style="font-size:9px;color:#4ade80">DEFEATED ✓</span>`
        : (isNext
          ? `<span class="px" style="font-size:9px;color:#fef08a">UP NEXT ⚔️</span>`
          : `<span class="px" style="font-size:9px;color:#64748b">UPCOMING</span>`);
      return `<div class="${cls}">
        <div style="width:30px;height:30px;border:1.5px solid #7c5c26;border-radius:4px;overflow:hidden;flex-shrink:0"><canvas id="cb_${bid}" width="32" height="32" style="width:100%;height:100%"></canvas></div>
        <div class="f1" style="min-width:0">
          <div class="rpg trunc" style="font-size:11px;color:${isNext ? '#fef08a' : '#e2e8f0'}">${idx + 1}. ${en.name}</div>
          <div class="px" style="font-size:9px;color:#94a3b8">Lv${en.lvl} • ${Math.round(en.hp * getBossHpScale(syn.count))} HP • ${en.hvy}</div>
        </div>
        ${badge}
      </div>`;
    }).join('');

    const partyHtml = S.roster.map(h => {
      const st = G.heroStats(h);
      const isKo = h.hp <= 0;
      const pct = Math.max(0, Math.min(100, (h.hp / Math.max(1, st.maxHp)) * 100));
      const status = isKo
        ? `<span class="px" style="font-size:9px;color:#f87171">KO</span>`
        : `<span class="px" style="font-size:9px;color:#4ade80">READY ✓</span>`;
      return `<div class="camp-hero-card ${isKo ? 'ko' : ''}">
        <canvas id="ch_${h.id}" width="32" height="32" style="width:28px;height:28px;border-radius:4px;border:1px solid #5c4214;flex-shrink:0"></canvas>
        <div class="f1" style="min-width:0">
          <div class="flex between aic"><span class="rpg trunc" style="font-size:10px;color:#fef08a">${h.name}</span><span class="px" style="font-size:9px;color:#cbd5e1">${h.hp}/${st.maxHp}</span></div>
          <div class="party-mini-hp"><div style="width:${pct}%;background:${pct > 35 ? '#22c55e' : '#ef4444'}"></div></div>
        </div>
        ${status}
      </div>`;
    }).join('');

    const clearBanner = cleared
      ? `<div class="parch sel" style="text-align:center">
          <div class="rpg" style="font-size:13px;color:#15803d">🎉 DUNGEON COMPLETION BONUS: +${dung.clearGold}g!</div>
          <div class="px" style="font-size:10px;color:#4a3520;margin-top:2px">Total Run: 🪙${dg.runGold}g • ${dg.runItems} Gear Kept • Repeatable anytime!</div>
        </div>`
      : '';

    const footerBtns = cleared
      ? `<button class="btn btn-gold unleash rpg" style="width:100%;padding:10px;font-size:12px" onclick="TB.DUNGEON.leaveToTavern('🏆 Returned victorious from ${dung.name}!')">🍺 RETURN TO TAVERN</button>`
      : `<div class="flex col g6">
          <button class="btn btn-gold unleash rpg" style="width:100%;padding:10px;font-size:12px" onclick="TB.DUNGEON.continueNext()">⚔️ FIGHT ${nextBoss.sh} (${dg.bossIdx + 1}/${dung.bosses.length})</button>
          <button class="btn rpg" style="width:100%;padding:8px;font-size:10px" onclick="TB.DUNGEON.leaveToTavern('🍺 Left Dungeon — kept all earned gold, XP & loot!')">🍺 LEAVE DUNGEON (KEEP LOOT)</button>
        </div>`;

    document.getElementById('mDungCampBd').innerHTML = `
      ${clearBanner}
      <div>
        <div class="rpg" style="font-size:10px;color:#d4a246;margin-bottom:4px">BOSS GAUNTLET</div>
        <div class="flex col g4">${ladderHtml}</div>
      </div>
      <div>
        <div class="rpg" style="font-size:10px;color:#d4a246;margin-bottom:4px">SQUAD STATUS (${syn.count}/${S.roster.length} FIGHTING TOGETHER)</div>
        <div class="flex col g4">${partyHtml}</div>
      </div>
      ${footerBtns}
    `;

    dung.bosses.forEach(bid => ART().drawEnemyPort('cb_' + bid, bid));
    S.roster.forEach(h => ART().drawHeroPort('ch_' + h.id, h.gender, h.race, h.cls, G.heroTiers(h)));
  }

  function continueNext() {
    G.sfx('click');
    G.closeModal('mDungCamp');
    startCurrentBoss();
  }

  function resumeOverlayIfNeeded() {
    const S = G.getS();
    if (S.scr !== 'battle' || !S.dungeon) return;
    if (S.dungeon.stage === 'loot' && S.dungeon.pendingLoot) openLootModal();
    else if (S.dungeon.stage === 'camp' || S.dungeon.stage === 'cleared') openCampModal();
  }

    function getTagLabel() {
    const dg = G.getS().dungeon;
    if (!dg) return null;
    const dung = D().DUNGEONS[dg.id];
    return `🏰 ${dung.name} (${dg.bossIdx + 1}/${dung.bosses.length})`;
  }

  function getComboTipData(slotIdx) {
    const S = G.getS();
    const sp = buildComboSpell(slotIdx);
    const living = getLiving();
    const syn = getSynergy();
    const members = living.map(h => ({
      h,
      st: G.heroStats(h),
      hs: ensureHeroState(h.id),
      ab: G.getAb(slotIdx, S.mode, h)
    }));
    return {
      sp,
      syn,
      est: sp ? estimateComboDmg(sp, 0) : 0,
      bossMaxHp: getBossMaxHp(),
      members
    };
  }

  TB.DUNGEON = {
    init,
    sanitize,
    isComboBusy,
    clearComboTimers,
    questBoardHtml,
    enter,
    leaveToTavern,
    isWiped,
    getSynergy,
    getBossMaxHp,
    getArtParty,
    estimateComboDmg,
    startComboInit,
    unleashCombo,
    enemyHit,
    onAbandonCast,
    usePartyPot,
    usePartyPotById,
    devKoNextHero,
    renderBattleHud,
    renderBattlePartyBar,
    renderActionBar,
    onBossDefeated,
    pickLootHero,
    resolveLoot,
    continueNext,
    resumeOverlayIfNeeded,
    getTagLabel,
    getComboTipData
  };
})();