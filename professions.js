window.TB = window.TB || {};

(() => {
  let G = null; // Bridge context injected by game.js via TB.PROF.init(ctx)

  // Minimalist TickTick UI state
  let activeTab = 0;       // 0 = Prof 1, 1 = Prof 2, 2 = Calendar
  let showDone = false;    // Collapsible "Completed" section
  let calScope = 'hero';   // 'hero' | 'all'
  let calYear = new Date().getFullYear();
  let calMonth = new Date().getMonth();
  let selDate = null;      // null = Agenda view, 'YYYY-MM-DD' = Single-day view

  // Bottom sheet state: null | { type:'add',... } | { type:'detail',... } | { type:'rename',... }
  let sheet = null;
  let claimPqId = null;
  let claimIdx = 0;

  const D = () => TB.DATA;

  /* =====================================================================
     1. INIT, ESCAPING & LOCAL DATE HELPERS
  ===================================================================== */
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

  const pid = (pfx = 't') => `${pfx}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  function localDateStr(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function offsetDateStr(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return localDateStr(d);
  }

  function fmtShortDate(iso) {
    if (!iso) return '';
    const today = localDateStr();
    if (iso === today) return 'Today';
    if (iso === offsetDateStr(1)) return 'Tomorrow';
    if (iso === offsetDateStr(-1)) return 'Yesterday';
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[Math.max(0, Number(parts[1]) - 1)] || ''} ${Number(parts[2])}`;
  }

  function fmtTime12(hhmm) {
    if (!hhmm) return '';
    const [hStr, mStr] = hhmm.split(':');
    const h = Number(hStr);
    if (isNaN(h)) return hhmm;
    const ampm = h >= 12 ? 'pm' : 'am';
    const h12 = h % 12 || 12;
    return `${h12}:${mStr || '00'}${ampm}`;
  }

  /* =====================================================================
     2. DEFENSIVE HERO DATA SANITIZATION (BACKWARDS-COMPATIBLE)
  ===================================================================== */
  function sanitizeSubtask(raw) {
    return {
      id: (raw && raw.id) || pid('st'),
      title: String((raw && raw.title) || 'Subtask').slice(0, 64),
      dueDate: (raw && typeof raw.dueDate === 'string') ? raw.dueDate : '',
      dueTime: (raw && typeof raw.dueTime === 'string') ? raw.dueTime : '',
      prio: Math.max(0, Math.min(2, Number(raw && raw.prio) || 0)),
      isDaily: Boolean(raw && raw.isDaily),
      done: Boolean(raw && raw.done),
      xpAwarded: Boolean(raw && raw.xpAwarded),
      lastDoneDate: (raw && typeof raw.lastDoneDate === 'string') ? raw.lastDoneDate : null,
      rewardedDate: (raw && typeof raw.rewardedDate === 'string') ? raw.rewardedDate : null,
      streak: Math.max(0, Number(raw && raw.streak) || 0)
    };
  }

  function sanitizeProject(raw) {
    return {
      id: (raw && raw.id) || pid('pr'),
      title: String((raw && raw.title) || 'Untitled Task').slice(0, 64),
      note: String((raw && raw.note) || '').slice(0, 140),
      dueDate: (raw && typeof raw.dueDate === 'string') ? raw.dueDate : '',
      dueTime: (raw && typeof raw.dueTime === 'string') ? raw.dueTime : '',
      prio: Math.max(0, Math.min(2, Number(raw && raw.prio) || 1)),
      isDaily: Boolean(raw && raw.isDaily),
      done: Boolean(raw && raw.done),
      xpAwarded: Boolean(raw && raw.xpAwarded),
      countedMajor: Boolean(raw && raw.countedMajor),
      lastDoneDate: (raw && typeof raw.lastDoneDate === 'string') ? raw.lastDoneDate : null,
      rewardedDate: (raw && typeof raw.rewardedDate === 'string') ? raw.rewardedDate : null,
      streak: Math.max(0, Number(raw && raw.streak) || 0),
      collapsed: Boolean(raw && raw.collapsed),
      subtasks: Array.isArray(raw && raw.subtasks) ? raw.subtasks.map(sanitizeSubtask) : []
    };
  }

  function ensureHero(h) {
    if (!h) return;
    const defs = D().PROF_DEFAULTS || [
      { name: 'Blacksmithing', ic: '⚒️' },
      { name: 'Alchemy', ic: '⚗️' }
    ];

    if (!Array.isArray(h.profs)) h.profs = [];
    const clean = [];
    for (let i = 0; i < 2; i++) {
      const src = h.profs[i] || {};
      const def = defs[i] || defs[0];
      clean.push({
        id: src.id || `p${i + 1}`,
        name: String(src.name || def.name).trim().slice(0, 22) || def.name,
        ic: src.ic || def.ic,
        projects: Array.isArray(src.projects) ? src.projects.map(sanitizeProject) : []
      });
    }
    h.profs = clean;

    const ps = (h.profStats && typeof h.profStats === 'object') ? h.profStats : {};
    h.profStats = {
      majorDone: Math.max(0, Number(ps.majorDone) || 0),
      dailyDone: Math.max(0, Number(ps.dailyDone) || 0),
      bountyProg: Math.max(0, Number(ps.bountyProg) || 0),
      bountyClaimed: Math.max(0, Number(ps.bountyClaimed) || 0)
    };

    const pq = (h.profQuests && typeof h.profQuests === 'object') ? h.profQuests : {};
    h.profQuests = {};
    (D().PROF_QUESTS || []).forEach(q => {
      h.profQuests[q.id] = { done: Boolean(pq[q.id] && pq[q.id].done) };
    });
  }

  /* =====================================================================
     3. COMPLETION STATUS, DUE COUNTS & QUEST READY CHECKS
  ===================================================================== */
  function isDoneNow(item) {
    if (!item) return false;
    return item.isDaily ? item.lastDoneDate === localDateStr() : Boolean(item.done);
  }

  function isOverdue(item) {
    if (!item || item.isDaily || isDoneNow(item) || !item.dueDate) return false;
    return item.dueDate < localDateStr();
  }

  function getQuestProg(h, q) {
    ensureHero(h);
    return q.kind === 'daily' ? h.profStats.dailyDone : h.profStats.majorDone;
  }

  function hasReadyQuest(h) {
    if (!h) return false;
    ensureHero(h);
    const bounty = D().PROF_BOUNTY;
    if (bounty && h.profStats.bountyProg >= bounty.req) return true;
    return (D().PROF_QUESTS || []).some(q => {
      const st = h.profQuests[q.id];
      return st && !st.done && getQuestProg(h, q) >= q.req && h.lvl >= q.lvl;
    });
  }

  function countDueToday(h) {
    if (!h) return 0;
    ensureHero(h);
    const today = localDateStr();
    let count = 0;
    h.profs.forEach(p => {
      p.projects.forEach(pr => {
        if (!isDoneNow(pr) && (pr.isDaily || (pr.dueDate && pr.dueDate <= today))) count++;
        pr.subtasks.forEach(st => {
          if (!isDoneNow(st) && (st.isDaily || (st.dueDate && st.dueDate <= today))) count++;
        });
      });
    });
    return count;
  }
  function countActiveOrders(h) {
    if (!h) return 0;
    ensureHero(h);
    let count = 0;
    h.profs.forEach(p => {
      p.projects.forEach(pr => {
        if (!isDoneNow(pr)) count++;
        pr.subtasks.forEach(st => {
          if (!isDoneNow(st)) count++;
        });
      });
    });
    return count;
  }

  function hasActiveOrders(h) {
    return countActiveOrders(h) > 0;
  }
  function findTaskRef(heroId, profIdx, projId, subId) {
    const S = G.getS();
    const h = S.roster.find(x => x.id === heroId) || G.getH();
    if (!h) return null;
    ensureHero(h);
    const prof = h.profs[profIdx];
    if (!prof) return null;
    const proj = prof.projects.find(p => p.id === projId);
    if (!proj) return null;
    if (!subId) return { h, prof, proj, sub: null };
    const sub = proj.subtasks.find(s => s.id === subId);
    if (!sub) return null;
    return { h, prof, proj, sub };
  }

  /* =====================================================================
     4. TASK COMPLETION & REWARDS (XP FOR TASKS, GOLD FOR DAILIES)
  ===================================================================== */
  function grantGold(h, baseAmt) {
    const gain = h.race === 'human' ? Math.round(baseAmt * 1.1) : baseAmt;
    G.getS().gold += gain;
    return gain;
  }

  function toggleTask(heroId, profIdx, projId, subId = '') {
    const ref = findTaskRef(heroId, profIdx, projId, subId || null);
    if (!ref) return;
    const { h, proj, sub } = ref;
    const item = sub || proj;
    const isMajor = !sub;
    const today = localDateStr();
    const yest = offsetDateStr(-1);
    const R = D().PROF_REWARDS;

    if (item.isDaily) {
      if (item.lastDoneDate === today) {
        item.lastDoneDate = null;
        G.sfx('click');
      } else {
        const firstToday = item.rewardedDate !== today;
        if (firstToday) {
          item.streak = item.lastDoneDate === yest ? (item.streak || 0) + 1 : 1;
          item.rewardedDate = today;
          h.profStats.dailyDone++;
          if (isMajor) {
            h.profStats.majorDone++;
            h.profStats.bountyProg++;
          }
          const baseG = isMajor ? R.majorDaily(h.lvl) : R.minorDaily(h.lvl);
          const gGain = grantGold(h, baseG);
          G.sfx('coin');
          const strk = item.streak > 1 ? ` · 🔥${item.streak}d` : '';
          G.toast(`🔄 ${item.title}: +${gGain}g${strk}`);
        } else {
          G.sfx('click');
        }
        item.lastDoneDate = today;
      }
    } else {
      item.done = !item.done;
      if (item.done) {
        if (!item.xpAwarded) {
          item.xpAwarded = true;
          const baseXp = isMajor ? R.majorXp(h.lvl) : R.minorXp(h.lvl);
          const xpGain = G.addXp(h, baseXp);
          if (isMajor && !item.countedMajor) {
            item.countedMajor = true;
            h.profStats.majorDone++;
            h.profStats.bountyProg++;
          }
          G.sfx(isMajor ? 'ready' : 'coin');
          G.toast(`${isMajor ? '⚒️' : '✓'} ${item.title}: +${xpGain} XP`);
        } else {
          G.sfx('click');
        }
      } else {
        G.sfx('click');
      }
    }

    G.save();
    G.renderAll();
    render();
    if (!document.getElementById('mQuest').classList.contains('hidden')) {
      if (typeof window.renderQuests === 'function') window.renderQuests();
    }
  }

  /* =====================================================================
     5. SHEETS: QUICK ADD, TASK DETAIL & RENAME
  ===================================================================== */
  function focusEl(id) {
    setTimeout(() => {
      const el = document.getElementById(id);
      if (el) el.focus();
    }, 30);
  }

  function closeSheet() {
    sheet = null;
    render();
  }

  /* ---- QUICK ADD SHEET ---- */
  function openQuickAdd(prefillDate = '') {
    G.sfx('click');
    const dateVal = prefillDate || (activeTab === 2 && selDate ? selDate : '');
    sheet = {
      type: 'add',
      profIdx: activeTab === 1 ? 1 : 0,
      title: '',
      note: '',
      dueDate: dateVal,
      dueTime: '',
      prio: 1,
      isDaily: false,
      showDate: Boolean(dateVal)
    };
    render();
    focusEl('ttAddTitle');
  }

  function syncAddDraft() {
    if (!sheet || sheet.type !== 'add') return;
    const t = document.getElementById('ttAddTitle');
    const n = document.getElementById('ttAddNote');
    const d = document.getElementById('ttAddDate');
    const tm = document.getElementById('ttAddTime');
    if (t) sheet.title = t.value;
    if (n) sheet.note = n.value;
    if (d) sheet.dueDate = d.value;
    if (tm) sheet.dueTime = tm.value;
  }

  function addToggleDate() {
    if (!sheet || sheet.type !== 'add') return;
    syncAddDraft();
    G.sfx('click');
    sheet.showDate = !sheet.showDate;
    render();
  }

  function addSetDate(val) {
    if (!sheet || sheet.type !== 'add') return;
    syncAddDraft();
    G.sfx('click');
    sheet.dueDate = val;
    if (!val) sheet.dueTime = '';
    render();
  }

  function addToggleDaily() {
    if (!sheet || sheet.type !== 'add') return;
    syncAddDraft();
    G.sfx('click');
    sheet.isDaily = !sheet.isDaily;
    render();
  }

  function addCyclePrio() {
    if (!sheet || sheet.type !== 'add') return;
    syncAddDraft();
    G.sfx('click');
    sheet.prio = (sheet.prio + 1) % 3;
    render();
  }

  function addCycleProf() {
    if (!sheet || sheet.type !== 'add') return;
    syncAddDraft();
    G.sfx('click');
    sheet.profIdx = sheet.profIdx === 0 ? 1 : 0;
    render();
  }

  function submitQuickAdd() {
    if (!sheet || sheet.type !== 'add') return;
    syncAddDraft();
    const h = G.getH();
    if (!h) return;
    ensureHero(h);
    const title = (sheet.title || '').trim().slice(0, 64);
    if (!title) { G.toast('Type a task name first'); focusEl('ttAddTitle'); return; }

    const prof = h.profs[sheet.profIdx] || h.profs[0];
    prof.projects.unshift(sanitizeProject({
      id: pid('pr'),
      title,
      note: (sheet.note || '').trim().slice(0, 140),
      dueDate: sheet.dueDate || '',
      dueTime: sheet.dueTime || '',
      prio: sheet.prio,
      isDaily: sheet.isDaily,
      subtasks: []
    }));

    const wasDaily = sheet.isDaily;
    sheet = null;
    G.sfx('click');
    G.save();
    G.renderAll();
    render();
    G.toast(wasDaily ? `🔄 Added Daily: ${title}` : `✓ Added: ${title}`);
  }

  /* ---- TASK DETAIL SHEET ---- */
  function openDetail(heroId, profIdx, projId) {
    const ref = findTaskRef(heroId, profIdx, projId, null);
    if (!ref) return;
    G.sfx('click');
    sheet = {
      type: 'detail',
      heroId: ref.h.id,
      profIdx,
      projId,
      showDate: false,
      subDaily: false,
      subDate: '',
      showSubDate: false
    };
    render();
  }

  function getDetailRef() {
    if (!sheet || sheet.type !== 'detail') return null;
    return findTaskRef(sheet.heroId, sheet.profIdx, sheet.projId, null);
  }

  function detUpdateField(field, val) {
    const ref = getDetailRef();
    if (!ref) return;
    if (field === 'title') {
      const clean = String(val || '').trim().slice(0, 64);
      if (clean) ref.proj.title = clean;
    } else if (field === 'note') {
      ref.proj.note = String(val || '').trim().slice(0, 140);
    } else if (field === 'dueDate') {
      ref.proj.dueDate = val || '';
      if (!val) ref.proj.dueTime = '';
    } else if (field === 'dueTime') {
      ref.proj.dueTime = val || '';
    }
    G.save();
    G.renderAll();
    if (field === 'dueDate' || field === 'dueTime') render();
  }

  function detToggleDate() {
    if (!sheet || sheet.type !== 'detail') return;
    G.sfx('click');
    sheet.showDate = !sheet.showDate;
    render();
  }

  function detSetDate(val) {
    G.sfx('click');
    detUpdateField('dueDate', val);
  }

  function detToggleDaily() {
    const ref = getDetailRef();
    if (!ref) return;
    G.sfx('click');
    ref.proj.isDaily = !ref.proj.isDaily;
    G.save();
    G.renderAll();
    render();
  }

  function detCyclePrio() {
    const ref = getDetailRef();
    if (!ref) return;
    G.sfx('click');
    ref.proj.prio = ((ref.proj.prio || 0) + 1) % 3;
    G.save();
    G.renderAll();
    render();
  }

  function detToggleSubDaily() {
    if (!sheet || sheet.type !== 'detail') return;
    G.sfx('click');
    sheet.subDaily = !sheet.subDaily;
    render();
  }

  function detToggleSubDate() {
    if (!sheet || sheet.type !== 'detail') return;
    G.sfx('click');
    sheet.showSubDate = !sheet.showSubDate;
    render();
  }

  function detAddSub() {
    const ref = getDetailRef();
    if (!ref) return;
    const inp = document.getElementById('ttDetSubIn');
    const title = (inp ? inp.value : '').trim().slice(0, 64);
    if (!title) return;
    const dueDate = document.getElementById('ttDetSubDate')?.value || '';
    const dueTime = document.getElementById('ttDetSubTime')?.value || '';

    ref.proj.subtasks.push(sanitizeSubtask({
      id: pid('st'),
      title,
      dueDate,
      dueTime,
      isDaily: Boolean(sheet.subDaily),
      prio: 0
    }));
    ref.proj.collapsed = false;
    sheet.subDaily = false;
    sheet.showSubDate = false;
    G.sfx('click');
    G.save();
    G.renderAll();
    render();
    focusEl('ttDetSubIn');
  }

  function detDeleteSub(subId) {
    const ref = getDetailRef();
    if (!ref) return;
    ref.proj.subtasks = ref.proj.subtasks.filter(s => s.id !== subId);
    G.sfx('hit');
    G.save();
    G.renderAll();
    render();
  }

  function detDeleteProj() {
    const ref = getDetailRef();
    if (!ref) return;
    ref.prof.projects = ref.prof.projects.filter(p => p.id !== ref.proj.id);
    sheet = null;
    G.sfx('hit');
    G.save();
    G.renderAll();
    render();
    G.toast('Task deleted');
  }

  /* ---- RENAME PROFESSION SHEET ---- */
  function openRename(idx) {
    const h = G.getH();
    if (!h) return;
    ensureHero(h);
    const p = h.profs[idx];
    if (!p) return;
    G.sfx('click');
    sheet = { type: 'rename', idx, name: p.name, ic: p.ic };
    render();
    focusEl('ttRenName');
  }

  function pickRenameIcon(ic) {
    if (!sheet || sheet.type !== 'rename') return;
    const inp = document.getElementById('ttRenName');
    if (inp) sheet.name = inp.value;
    G.sfx('click');
    sheet.ic = ic;
    render();
  }

  function saveRename() {
    if (!sheet || sheet.type !== 'rename') return;
    const h = G.getH();
    if (!h) return;
    ensureHero(h);
    const inp = document.getElementById('ttRenName');
    const name = (inp ? inp.value : sheet.name).trim().slice(0, 22);
    if (!name) { G.toast('Enter a name'); return; }
    h.profs[sheet.idx].name = name;
    h.profs[sheet.idx].ic = sheet.ic || '⚒️';
    const ic = h.profs[sheet.idx].ic;
    sheet = null;
    G.sfx('coin');
    G.save();
    G.renderAll();
    render();
    G.toast(`${ic} Renamed to ${name}`);
  }

  /* =====================================================================
     6. NAVIGATION, COLLAPSE & CALENDAR CONTROLS
  ===================================================================== */
  function open(tabIdx) {
    const h = G.getH();
    if (!h) return;
    ensureHero(h);
    if (typeof tabIdx === 'number') activeTab = tabIdx;
    sheet = null;
    render();
    document.getElementById('mProf').classList.remove('hidden');
  }

  function setTab(idx) {
    G.sfx('click');
    activeTab = idx;
    sheet = null;
    render();
  }

  function toggleDoneSection() {
    G.sfx('click');
    showDone = !showDone;
    render();
  }

  function toggleCollapse(heroId, profIdx, projId) {
    const ref = findTaskRef(heroId, profIdx, projId, null);
    if (!ref) return;
    G.sfx('click');
    ref.proj.collapsed = !ref.proj.collapsed;
    G.save();
    render();
  }

  function setCalScope(sc) {
    G.sfx('click');
    calScope = sc;
    render();
  }

  function shiftMonth(delta) {
    G.sfx('click');
    calMonth += delta;
    if (calMonth < 0) { calMonth = 11; calYear--; }
    else if (calMonth > 11) { calMonth = 0; calYear++; }
    render();
  }

  function goToday() {
    G.sfx('click');
    const now = new Date();
    calYear = now.getFullYear();
    calMonth = now.getMonth();
    selDate = localDateStr(now);
    render();
  }

  function pickDate(iso) {
    G.sfx('click');
    selDate = selDate === iso ? null : iso;
    render();
  }

  function clearSelDate() {
    G.sfx('click');
    selDate = null;
    render();
  }

  /* =====================================================================
     7. MINIMALIST RENDERING: TASK LIST, CALENDAR & SHEETS
  ===================================================================== */
  function prioClass(p) {
    return p === 2 ? 'p-hi' : (p === 1 ? 'p-med' : 'p-lo');
  }

  function prioLabel(p) {
    return p === 2 ? 'High' : (p === 1 ? 'Med' : 'Low');
  }

  function dateTextHtml(item) {
    if (!item.dueDate && !item.dueTime) return '';
    const bits = [];
    if (item.dueDate) bits.push(fmtShortDate(item.dueDate));
    if (item.dueTime) bits.push(fmtTime12(item.dueTime));
    const over = isOverdue(item);
    const isT = item.dueDate === localDateStr();
    const cls = over ? 'tt-meta-over' : (isT ? 'tt-meta-today' : '');
    return `<span class="${cls}">${esc(bits.join(' · '))}</span>`;
  }

  function renderProjectRow(h, pIdx, pr) {
    const done = isDoneNow(pr);
    const R = D().PROF_REWARDS;
    const subTot = pr.subtasks.length;
    const subDone = pr.subtasks.filter(s => isDoneNow(s)).length;

    const metaBits = [];
    const dt = dateTextHtml(pr);
    if (dt) metaBits.push(dt);
    if (pr.isDaily) {
      metaBits.push(`<span class="tt-meta-daily">↻ Daily${pr.streak > 1 ? ` · 🔥${pr.streak}` : ''}</span>`);
    }
    if (subTot > 0) {
      metaBits.push(`<span>${subDone}/${subTot}</span>`);
    }
    if (!metaBits.length && pr.note) {
      metaBits.push(`<span class="trunc">${esc(pr.note)}</span>`);
    }

    const rewHtml = pr.isDaily
      ? `<span class="tt-rew gold">🪙${R.majorDaily(h.lvl)}g</span>`
      : `<span class="tt-rew xp">+${R.majorXp(h.lvl)} XP</span>`;

    const subRows = (!pr.collapsed && subTot > 0)
      ? `<div class="tt-subs">
          ${pr.subtasks.map(st => {
            const sDone = isDoneNow(st);
            const sDt = dateTextHtml(st);
            const sRew = st.isDaily
              ? `<span class="tt-rew gold">↻ 🪙${R.minorDaily(h.lvl)}g</span>`
              : `<span class="tt-rew xp">+${R.minorXp(h.lvl)}</span>`;
            return `<div class="tt-sub-row ${sDone ? 'done' : ''}">
              <button class="tt-chk sm ${prioClass(st.prio)} ${st.isDaily ? 'daily' : ''} ${sDone ? 'on' : ''}" onclick="TB.PROF.toggleTask('${h.id}',${pIdx},'${pr.id}','${st.id}')">${sDone ? '✓' : ''}</button>
              <div class="tt-row-main" onclick="TB.PROF.openDetail('${h.id}',${pIdx},'${pr.id}')">
                <div class="tt-sub-title">${esc(st.title)}</div>
                ${sDt ? `<div class="tt-meta">${sDt}</div>` : ''}
              </div>
              ${sRew}
            </div>`;
          }).join('')}
        </div>`
      : '';

    return `<div class="tt-item ${done ? 'done' : ''}">
      <div class="tt-row">
        <button class="tt-chk ${prioClass(pr.prio)} ${pr.isDaily ? 'daily' : ''} ${done ? 'on' : ''}" onclick="TB.PROF.toggleTask('${h.id}',${pIdx},'${pr.id}')">${done ? '✓' : ''}</button>
        <div class="tt-row-main" onclick="TB.PROF.openDetail('${h.id}',${pIdx},'${pr.id}')">
          <div class="tt-title">${esc(pr.title)}</div>
          ${metaBits.length ? `<div class="tt-meta">${metaBits.join('<span class="tt-sep">·</span>')}</div>` : ''}
        </div>
        <div class="tt-row-end">
          ${rewHtml}
          ${subTot > 0 ? `<button class="tt-chev" onclick="TB.PROF.toggleCollapse('${h.id}',${pIdx},'${pr.id}')" title="Toggle subtasks">${pr.collapsed ? '▸' : '▾'}</button>` : ''}
        </div>
      </div>
      ${subRows}
    </div>`;
  }

  function renderProfTab(h, idx) {
    const prof = h.profs[idx];
    const active = prof.projects.filter(p => !isDoneNow(p));
    const completed = prof.projects.filter(p => isDoneNow(p));

    const subbar = `<div class="tt-subbar">
      <button class="tt-rename-trigger" onclick="TB.PROF.openRename(${idx})" title="Rename profession">
        <span>${esc(prof.ic)}</span>
        <span class="tt-subbar-name">${esc(prof.name)}</span>
        <span class="tt-pencil">✎</span>
      </button>
      <span class="tt-count">${active.length} active</span>
    </div>`;

    const activeHtml = active.length
      ? `<div class="tt-list">${active.map(p => renderProjectRow(h, idx, p)).join('')}</div>`
      : `<div class="tt-empty">
          <div class="tt-empty-ic">${esc(prof.ic)}</div>
          <div class="tt-empty-title">All clear in ${esc(prof.name)}</div>
          <div class="tt-empty-sub">Tap <b>+</b> to add a task or daily</div>
        </div>`;

    const doneHtml = completed.length
      ? `<div class="tt-done-wrap">
          <button class="tt-done-toggle" onclick="TB.PROF.toggleDoneSection()">
            <span>Completed</span>
            <span class="tt-done-cnt">${completed.length}</span>
            <span style="margin-left:auto">${showDone ? '▾' : '▸'}</span>
          </button>
          ${showDone ? `<div class="tt-list">${completed.map(p => renderProjectRow(h, idx, p)).join('')}</div>` : ''}
        </div>`
      : '';

    return `<div class="tt-view">${subbar}${activeHtml}${doneHtml}</div>`;
  }

  /* ---- SOFT CALENDAR & AGENDA ---- */
  function collectCalendarItems(h) {
    const S = G.getS();
    const heroes = calScope === 'all' ? S.roster : [h];
    const items = [];
    heroes.forEach(hero => {
      ensureHero(hero);
      hero.profs.forEach((prof, pIdx) => {
        prof.projects.forEach(pr => {
          items.push({ hero, pIdx, prof, proj: pr, sub: null, item: pr, isMajor: true });
          pr.subtasks.forEach(st => {
            items.push({ hero, pIdx, prof, proj: pr, sub: st, item: st, isMajor: false });
          });
        });
      });
    });
    return items;
  }

  function sortAgenda(list) {
    return list.slice().sort((a, b) => {
      const da = a.item.dueDate || '9999-99-99';
      const db = b.item.dueDate || '9999-99-99';
      if (da !== db) return da < db ? -1 : 1;
      const ta = a.item.dueTime || '99:99';
      const tb = b.item.dueTime || '99:99';
      if (ta !== tb) return ta < tb ? -1 : 1;
      return (b.item.prio || 0) - (a.item.prio || 0);
    });
  }

  function renderAgendaRow(entry) {
    const { hero, pIdx, prof, proj, sub, item, isMajor } = entry;
    const done = isDoneNow(item);
    const R = D().PROF_REWARDS;

    const metaBits = [`<span>${esc(prof.ic)} ${esc(prof.name)}</span>`];
    if (calScope === 'all') metaBits.push(`<span>${esc(hero.name)}</span>`);
    if (sub) metaBits.push(`<span class="trunc">↳ ${esc(proj.title)}</span>`);
    const dt = dateTextHtml(item);
    if (dt) metaBits.push(dt);
    if (item.isDaily) metaBits.push(`<span class="tt-meta-daily">↻ Daily</span>`);

    const rew = item.isDaily
      ? `<span class="tt-rew gold">🪙${isMajor ? R.majorDaily(hero.lvl) : R.minorDaily(hero.lvl)}g</span>`
      : `<span class="tt-rew xp">+${isMajor ? R.majorXp(hero.lvl) : R.minorXp(hero.lvl)} XP</span>`;

    return `<div class="tt-item ${done ? 'done' : ''}">
      <div class="tt-row">
        <button class="tt-chk sm ${prioClass(item.prio)} ${item.isDaily ? 'daily' : ''} ${done ? 'on' : ''}" onclick="TB.PROF.toggleTask('${hero.id}',${pIdx},'${proj.id}','${sub ? sub.id : ''}')">${done ? '✓' : ''}</button>
        <div class="tt-row-main" onclick="TB.PROF.openDetail('${hero.id}',${pIdx},'${proj.id}')">
          <div class="tt-title">${esc(item.title)}</div>
          <div class="tt-meta">${metaBits.join('<span class="tt-sep">·</span>')}</div>
        </div>
        <div class="tt-row-end">${rew}</div>
      </div>
    </div>`;
  }

  function renderCalendarTab(h) {
    const today = localDateStr();
    const allItems = collectCalendarItems(h);
    const S = G.getS();
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];

    const byDate = {};
    let hasAnyDaily = false;
    allItems.forEach(e => {
      if (e.item.isDaily) hasAnyDaily = true;
      if (e.item.dueDate) {
        if (!byDate[e.item.dueDate]) byDate[e.item.dueDate] = { over: false, open: 0 };
        if (!isDoneNow(e.item)) {
          byDate[e.item.dueDate].open++;
          if (e.item.dueDate < today && !e.item.isDaily) byDate[e.item.dueDate].over = true;
        }
      }
    });

    const firstDay = new Date(calYear, calMonth, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

    let cells = '';
    for (let i = 0; i < startOffset; i++) cells += `<div class="tt-cal-cell empty"></div>`;
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const info = byDate[iso];
      const isT = iso === today;
      const isSel = iso === selDate;
      let dot = '';
      if (info && info.over) dot = `<span class="tt-dot red"></span>`;
      else if (info && info.open > 0) dot = `<span class="tt-dot gold"></span>`;
      else if (isT && hasAnyDaily) dot = `<span class="tt-dot blue"></span>`;

      cells += `<button class="tt-cal-cell ${isT ? 'today' : ''} ${isSel ? 'sel' : ''}" onclick="TB.PROF.pickDate('${iso}')">
        <span class="tt-cal-num">${d}</span>
        <span class="tt-cal-dots">${dot}</span>
      </button>`;
    }

    const scopeHtml = S.roster.length > 1
      ? `<div class="tt-seg">
          <button class="${calScope === 'hero' ? 'on' : ''}" onclick="TB.PROF.setCalScope('hero')">${esc(h.name)}</button>
          <button class="${calScope === 'all' ? 'on' : ''}" onclick="TB.PROF.setCalScope('all')">Party</button>
        </div>`
      : '';

    const calPanel = `<div class="tt-cal-panel">
      <div class="tt-cal-hd">
        <div class="tt-cal-month">${monthNames[calMonth]} ${calYear}</div>
        <div class="tt-cal-nav">
          ${scopeHtml}
          <button class="tt-ghost-btn" onclick="TB.PROF.goToday()">Today</button>
          <button class="tt-icon-btn" onclick="TB.PROF.shiftMonth(-1)">‹</button>
          <button class="tt-icon-btn" onclick="TB.PROF.shiftMonth(1)">›</button>
        </div>
      </div>
      <div class="tt-cal-grid tt-cal-wd">
        <span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span>
      </div>
      <div class="tt-cal-grid">${cells}</div>
    </div>`;

    let agendaHtml = '';
    if (selDate) {
      const dayItems = sortAgenda(allItems.filter(e =>
        e.item.dueDate === selDate || (selDate === today && e.item.isDaily)
      ));
      agendaHtml = `<div class="tt-ag-sec">
        <div class="tt-ag-hd">
          <span>${fmtShortDate(selDate)} · ${selDate}</span>
          <button class="tt-link-btn" onclick="TB.PROF.clearSelDate()">All Agenda</button>
        </div>
        ${dayItems.length
          ? `<div class="tt-list">${dayItems.map(renderAgendaRow).join('')}</div>`
          : `<div class="tt-empty compact"><div class="tt-empty-sub">Nothing scheduled — tap <b>+</b> to add</div></div>`}
      </div>`;
    } else {
      const overdue = sortAgenda(allItems.filter(e => isOverdue(e.item)));
      const todayList = sortAgenda(allItems.filter(e =>
        e.item.isDaily || (e.item.dueDate === today && !isDoneNow(e.item))
      ));
      const upcoming = sortAgenda(allItems.filter(e =>
        !e.item.isDaily && !isDoneNow(e.item) && e.item.dueDate && e.item.dueDate > today
      ));
      const unsched = sortAgenda(allItems.filter(e =>
        !e.item.isDaily && !isDoneNow(e.item) && !e.item.dueDate
      ));

      const sec = (label, cls, arr) => !arr.length ? '' : `
        <div class="tt-ag-sec">
          <div class="tt-ag-hd ${cls}"><span>${label}</span><span>${arr.length}</span></div>
          <div class="tt-list">${arr.map(renderAgendaRow).join('')}</div>
        </div>`;

      agendaHtml = sec('Overdue', 'over', overdue)
        + sec('Today & Dailies', 'today', todayList)
        + sec('Upcoming', '', upcoming)
        + sec('Unscheduled', 'muted', unsched);

      if (!agendaHtml) {
        agendaHtml = `<div class="tt-empty compact"><div class="tt-empty-sub">Schedule is clear — tap <b>+</b> to plan ahead</div></div>`;
      }
    }

    return `<div class="tt-cal-layout">${calPanel}<div class="tt-ag-panel">${agendaHtml}</div></div>`;
  }

  /* ---- BOTTOM SHEETS (QUICK ADD / TASK DETAIL / RENAME) ---- */
  function renderSheet(h) {
    if (!sheet) return '';
    const R = D().PROF_REWARDS;

    if (sheet.type === 'rename') {
      const icons = (D().PROF_ICONS || ['⚒️', '⚗️']).map(ic =>
        `<button class="tt-ic-opt ${sheet.ic === ic ? 'on' : ''}" onclick="TB.PROF.pickRenameIcon('${ic}')">${ic}</button>`
      ).join('');
      return `<div class="tt-sheet-bg" onclick="TB.PROF.closeSheet()">
        <div class="tt-sheet" onclick="event.stopPropagation()">
          <div class="tt-sheet-handle"></div>
          <div class="tt-sheet-hd">
            <span>Rename Profession</span>
            <button class="tt-icon-btn" onclick="TB.PROF.closeSheet()">✕</button>
          </div>
          <input id="ttRenName" type="text" maxlength="22" class="tt-title-in" value="${esc(sheet.name)}" placeholder="e.g. Fitness, Study, Work..." onkeydown="if(event.key==='Enter')TB.PROF.saveRename()" />
          <div class="tt-ic-grid">${icons}</div>
          <div class="tt-sheet-foot">
            <button class="tt-ghost-btn" onclick="TB.PROF.closeSheet()">Cancel</button>
            <button class="tt-primary-btn" onclick="TB.PROF.saveRename()">Save</button>
          </div>
        </div>
      </div>`;
    }

    if (sheet.type === 'add') {
      const prof = h.profs[sheet.profIdx] || h.profs[0];
      const dateLbl = sheet.dueDate
        ? `${fmtShortDate(sheet.dueDate)}${sheet.dueTime ? ' ' + fmtTime12(sheet.dueTime) : ''}`
        : 'Date';
      const rewHint = sheet.isDaily ? `🪙+${R.majorDaily(h.lvl)}g` : `⭐+${R.majorXp(h.lvl)} XP`;

      return `<div class="tt-sheet-bg" onclick="TB.PROF.closeSheet()">
        <div class="tt-sheet" onclick="event.stopPropagation()">
          <div class="tt-sheet-handle"></div>
          <input id="ttAddTitle" type="text" maxlength="64" class="tt-title-in" placeholder="What would you like to do?" value="${esc(sheet.title)}" onkeydown="if(event.key==='Enter')TB.PROF.submitQuickAdd()" />
          <input id="ttAddNote" type="text" maxlength="140" class="tt-note-in" placeholder="Description (optional)" value="${esc(sheet.note)}" />
          ${sheet.showDate ? `
            <div class="tt-date-drawer">
              <div class="tt-quick-dates">
                <button class="tt-chip ${sheet.dueDate === localDateStr() ? 'on' : ''}" onclick="TB.PROF.addSetDate('${localDateStr()}')">Today</button>
                <button class="tt-chip ${sheet.dueDate === offsetDateStr(1) ? 'on' : ''}" onclick="TB.PROF.addSetDate('${offsetDateStr(1)}')">Tomorrow</button>
                <button class="tt-chip ${sheet.dueDate === offsetDateStr(7) ? 'on' : ''}" onclick="TB.PROF.addSetDate('${offsetDateStr(7)}')">Next Week</button>
                ${sheet.dueDate ? `<button class="tt-chip" onclick="TB.PROF.addSetDate('')">Clear</button>` : ''}
              </div>
              <div class="grid2">
                <input id="ttAddDate" type="date" class="tt-dt-in" value="${esc(sheet.dueDate)}" onchange="TB.PROF.addSetDate(this.value)" />
                <input id="ttAddTime" type="time" class="tt-dt-in" value="${esc(sheet.dueTime)}" />
              </div>
            </div>` : ''}
          <div class="tt-toolbar">
            <div class="tt-tool-pills">
              <button class="tt-chip ${sheet.dueDate || sheet.showDate ? 'on' : ''}" onclick="TB.PROF.addToggleDate()">📅 ${esc(dateLbl)}</button>
              <button class="tt-chip ${sheet.isDaily ? 'on-daily' : ''}" onclick="TB.PROF.addToggleDaily()">🔄 ${sheet.isDaily ? 'Daily' : 'Once'}</button>
              <button class="tt-chip ${prioClass(sheet.prio)}" onclick="TB.PROF.addCyclePrio()">🚩 ${prioLabel(sheet.prio)}</button>
              ${activeTab === 2 ? `<button class="tt-chip" onclick="TB.PROF.addCycleProf()">${esc(prof.ic)} ${esc(prof.name)}</button>` : ''}
            </div>
            <button class="tt-send-btn" onclick="TB.PROF.submitQuickAdd()" title="${rewHint}">Add ↑</button>
          </div>
          <div class="tt-sheet-hint">Reward on completion: <b>${rewHint}</b></div>
        </div>
      </div>`;
    }

    if (sheet.type === 'detail') {
      const ref = getDetailRef();
      if (!ref) return '';
      const { h: th, prof, proj } = ref;
      const done = isDoneNow(proj);
      const dateLbl = proj.dueDate
        ? `${fmtShortDate(proj.dueDate)}${proj.dueTime ? ' ' + fmtTime12(proj.dueTime) : ''}`
        : 'Set date';
      const rewHint = proj.isDaily
        ? `🔄 Daily · 🪙+${R.majorDaily(th.lvl)}g`
        : `⭐ +${R.majorXp(th.lvl)} XP`;

      const subsHtml = proj.subtasks.map(st => {
        const sDone = isDoneNow(st);
        const sMeta = [
          st.dueDate ? fmtShortDate(st.dueDate) : '',
          st.dueTime ? fmtTime12(st.dueTime) : '',
          st.isDaily ? `↻ 🪙${R.minorDaily(th.lvl)}g` : `+${R.minorXp(th.lvl)} XP`
        ].filter(Boolean).join(' · ');
        return `<div class="tt-det-sub ${sDone ? 'done' : ''}">
          <button class="tt-chk sm ${prioClass(st.prio)} ${st.isDaily ? 'daily' : ''} ${sDone ? 'on' : ''}" onclick="TB.PROF.toggleTask('${th.id}',${sheet.profIdx},'${proj.id}','${st.id}')">${sDone ? '✓' : ''}</button>
          <div class="f1" style="min-width:0">
            <div class="tt-sub-title">${esc(st.title)}</div>
            <div class="tt-meta">${esc(sMeta)}</div>
          </div>
          <button class="tt-icon-btn sm" onclick="TB.PROF.detDeleteSub('${st.id}')" title="Remove">✕</button>
        </div>`;
      }).join('');

      return `<div class="tt-sheet-bg" onclick="TB.PROF.closeSheet()">
        <div class="tt-sheet tall" onclick="event.stopPropagation()">
          <div class="tt-sheet-handle"></div>
          <div class="tt-sheet-hd">
            <span class="tt-sheet-crumb">${esc(prof.ic)} ${esc(prof.name)} · ${rewHint}</span>
            <button class="tt-icon-btn" onclick="TB.PROF.closeSheet()">✕</button>
          </div>
          <div class="tt-det-top">
            <button class="tt-chk ${prioClass(proj.prio)} ${proj.isDaily ? 'daily' : ''} ${done ? 'on' : ''}" onclick="TB.PROF.toggleTask('${th.id}',${sheet.profIdx},'${proj.id}')">${done ? '✓' : ''}</button>
            <input type="text" maxlength="64" class="tt-title-in f1" value="${esc(proj.title)}" onchange="TB.PROF.detUpdateField('title',this.value)" />
          </div>
          <input type="text" maxlength="140" class="tt-note-in" placeholder="Add a note..." value="${esc(proj.note)}" onchange="TB.PROF.detUpdateField('note',this.value)" />

          <div class="tt-tool-pills" style="margin:6px 0 8px">
            <button class="tt-chip ${proj.dueDate || sheet.showDate ? 'on' : ''}" onclick="TB.PROF.detToggleDate()">📅 ${esc(dateLbl)}</button>
            <button class="tt-chip ${proj.isDaily ? 'on-daily' : ''}" onclick="TB.PROF.detToggleDaily()">🔄 ${proj.isDaily ? `Daily${proj.streak > 1 ? ` 🔥${proj.streak}` : ''}` : 'One-time'}</button>
            <button class="tt-chip ${prioClass(proj.prio)}" onclick="TB.PROF.detCyclePrio()">🚩 ${prioLabel(proj.prio)}</button>
          </div>

          ${sheet.showDate ? `
            <div class="tt-date-drawer">
              <div class="tt-quick-dates">
                <button class="tt-chip ${proj.dueDate === localDateStr() ? 'on' : ''}" onclick="TB.PROF.detSetDate('${localDateStr()}')">Today</button>
                <button class="tt-chip ${proj.dueDate === offsetDateStr(1) ? 'on' : ''}" onclick="TB.PROF.detSetDate('${offsetDateStr(1)}')">Tomorrow</button>
                ${proj.dueDate ? `<button class="tt-chip" onclick="TB.PROF.detSetDate('')">Clear</button>` : ''}
              </div>
              <div class="grid2">
                <input type="date" class="tt-dt-in" value="${esc(proj.dueDate)}" onchange="TB.PROF.detUpdateField('dueDate',this.value)" />
                <input type="time" class="tt-dt-in" value="${esc(proj.dueTime)}" onchange="TB.PROF.detUpdateField('dueTime',this.value)" />
              </div>
            </div>` : ''}

          <div class="tt-det-subs-sec">
            <div class="tt-ag-hd"><span>Subtasks</span><span>${proj.subtasks.filter(s => isDoneNow(s)).length}/${proj.subtasks.length}</span></div>
            <div class="tt-det-subs-list">${subsHtml}</div>
            <div class="tt-sub-add-bar">
              <input id="ttDetSubIn" type="text" maxlength="64" class="tt-sub-in f1" placeholder="+ Add subtask..." onkeydown="if(event.key==='Enter')TB.PROF.detAddSub()" />
              <button class="tt-chip ${sheet.showSubDate ? 'on' : ''}" onclick="TB.PROF.detToggleSubDate()" title="Date/Time">📅</button>
              <button class="tt-chip ${sheet.subDaily ? 'on-daily' : ''}" onclick="TB.PROF.detToggleSubDaily()" title="Make Daily">🔄</button>
              <button class="tt-send-btn sm" onclick="TB.PROF.detAddSub()">+</button>
            </div>
            ${sheet.showSubDate ? `
              <div class="grid2" style="margin-top:6px">
                <input id="ttDetSubDate" type="date" class="tt-dt-in" />
                <input id="ttDetSubTime" type="time" class="tt-dt-in" />
              </div>` : ''}
          </div>

          <div class="tt-sheet-foot">
            <button class="tt-danger-btn" onclick="TB.PROF.detDeleteProj()">Delete Task</button>
            <button class="tt-primary-btn" onclick="TB.PROF.closeSheet()">Done</button>
          </div>
        </div>
      </div>`;
    }

    return '';
  }

  function render() {
    const mod = document.getElementById('mProf');
    if (!mod) return;
    const S = G.getS();
    const h = G.getH();
    if (!h) return;
    ensureHero(h);

    // Hide hero switcher cleanly when only 1 hero exists
    const bar = document.getElementById('profHeroBar');
    if (bar) {
      if (S.roster.length <= 1) {
        bar.classList.add('hidden');
      } else {
        bar.classList.remove('hidden');
        bar.innerHTML = S.roster.map(x => {
          const due = countDueToday(x);
          return `<button class="hero-chip ${x.id === S.activeId ? 'on' : ''}" onclick="TB.PROF.switchHero('${x.id}')">${esc(x.name)}${due ? `<span class="tt-chip-badge">${due}</span>` : ''}</button>`;
        }).join('');
      }
    }

    // 3 Underlined Tabs
    const t0 = document.getElementById('pt0');
    const t1 = document.getElementById('pt1');
    const t2 = document.getElementById('pt2');
    if (t0 && t1 && t2) {
      t0.innerHTML = `<span class="trunc">${esc(h.profs[0].ic)} ${esc(h.profs[0].name)}</span>`;
      t1.innerHTML = `<span class="trunc">${esc(h.profs[1].ic)} ${esc(h.profs[1].name)}</span>`;
      t2.innerHTML = `<span>📅 Calendar</span>`;
      t0.className = `btn-tab trunc ${activeTab === 0 ? 'on' : ''}`;
      t1.className = `btn-tab trunc ${activeTab === 1 ? 'on' : ''}`;
      t2.className = `btn-tab ${activeTab === 2 ? 'on' : ''}`;
    }

    const bd = document.getElementById('mProfBd');
    if (!bd) return;
    const bodyHtml = activeTab === 2 ? renderCalendarTab(h) : renderProfTab(h, activeTab);
    const fabHtml = `<button class="tt-fab" onclick="TB.PROF.openQuickAdd()" title="Add Task">+</button>`;
    bd.innerHTML = bodyHtml + fabHtml + renderSheet(h);
  }

  function switchHero(id) {
    sheet = null;
    if (typeof window.selectHero === 'function') window.selectHero(id);
  }

  /* =====================================================================
     8. QUEST BOARD: ARTISAN CONTRACTS & REPEATABLE BOUNTY
  ===================================================================== */
  function questBoardHtml() {
    const h = G.getH();
    if (!h) return '';
    ensureHero(h);

    const b = D().PROF_BOUNTY;
    const bProg = h.profStats.bountyProg;
    const bReady = bProg >= b.req;
    const bXp = b.xp(h.lvl);
    const bGold = h.race === 'human' ? Math.round(b.gold(h.lvl) * 1.1) : b.gold(h.lvl);

    const summary = `<div class="card flex between aic g6">
      <div>
        <div class="rpg" style="font-size:11px;color:#fef08a">⚒️ ${esc(h.name)}'s Artisan Ledger</div>
        <div class="px" style="font-size:9px;color:#cbd5e1">Major Done: ${h.profStats.majorDone} • Dailies Done: ${h.profStats.dailyDone}</div>
      </div>
      <button class="btn btn-gold shrink0" style="font-size:9px;padding:5px 7px" onclick="closeModal('mQuest');TB.PROF.open(0)">OPEN TASKS</button>
    </div>`;

    const bountyCard = `<div class="parch ${bReady ? 'sel' : ''} flex between aic g6">
      <div class="f1">
        <div class="flex aic g4">
          <span class="px" style="font-size:10px;color:#b45309">${bReady ? '?' : '∞'}</span>
          <span class="rpg" style="font-size:11px;color:#7c2d12">Repeatable Artisan Bounty</span>
        </div>
        <div style="font-size:10px;color:#4a3520">Complete ${b.req} Major Profession Tasks (${Math.min(bProg, b.req)}/${b.req})</div>
        <div style="font-size:9px;color:#5c4214">+${bXp} XP • +${bGold}g • +1 Bonus Potion/Food</div>
      </div>
      ${bReady
        ? `<button class="btn btn-gold unleash shrink0" onclick="TB.PROF.claimBounty()">CLAIM!</button>`
        : `<button class="btn shrink0" onclick="closeModal('mQuest');TB.PROF.open(0)">TASKS</button>`}
    </div>`;

    const milestones = (D().PROF_QUESTS || []).map(q => {
      const st = h.profQuests[q.id] || { done: false };
      const cur = Math.min(q.req, getQuestProg(h, q));
      const metCount = cur >= q.req;
      const lvlOk = h.lvl >= q.lvl;
      const ready = !st.done && metCount && lvlOk;

      let actHtml = '';
      if (st.done) {
        actHtml = `<span class="px shrink0" style="font-size:10px;color:#15803d">DONE ✓</span>`;
      } else if (ready) {
        actHtml = `<button class="btn btn-gold unleash shrink0" onclick="TB.PROF.openClaim('${q.id}')">TURN IN!</button>`;
      } else if (metCount && !lvlOk) {
        actHtml = `<span class="px shrink0" style="font-size:9px;color:#b91c1c">REQ LV${q.lvl}</span>`;
      } else {
        actHtml = `<button class="btn shrink0" onclick="closeModal('mQuest');TB.PROF.open(0)">TASKS</button>`;
      }

      const chPreview = q.choices.map(c => `<span class="rar-${c.rar}" style="font-weight:700">${esc(c.name)}</span>`).join(' / ');
      return `<div class="parch flex aic g6" style="${q.boss ? 'border-color:#2563eb' : ''}">
        <div class="prof-q-ic">${q.kind === 'daily' ? '🔄' : (q.boss ? '👑' : '⚒️')}</div>
        <div class="f1" style="min-width:0">
          <div class="flex aic g4">
            <span class="px" style="font-size:10px;color:#b45309">${ready ? '?' : '!'}</span>
            <span class="px" style="font-size:9px;color:#5c4214">Lv${q.lvl}</span>
            <span class="rpg trunc" style="font-size:11px;color:${q.boss ? '#1d4ed8' : '#261b12'}">${esc(q.title)}</span>
          </div>
          <div style="font-size:10px;color:#4a3520">${esc(q.desc)} (${cur}/${q.req})</div>
          <div style="font-size:9px;color:#5c4214">+${q.xp} XP • +${q.gold}g • Choose 1: ${chPreview}</div>
        </div>
        ${actHtml}
      </div>`;
    }).join('');

    return summary + bountyCard + milestones;
  }

  function claimBounty() {
    const S = G.getS();
    const h = G.getH();
    if (!h) return;
    ensureHero(h);
    const b = D().PROF_BOUNTY;
    if (h.profStats.bountyProg < b.req) return;

    h.profStats.bountyProg -= b.req;
    h.profStats.bountyClaimed++;
    const xpGain = G.addXp(h, b.xp(h.lvl));
    const gGain = grantGold(h, b.gold(h.lvl));

    const drops = [
      { kind: 'pot', id: 'minor_hp', name: 'Minor Health Potion' },
      { kind: 'pot', id: 'fury',     name: 'Elixir of Fury' },
      { kind: 'pot', id: 'ironbark', name: 'Ironbark Tonic' },
      { kind: 'food', id: 'boar',    name: 'Roast Boar Haunch' }
    ];
    const bonus = drops[Math.floor(Math.random() * drops.length)];
    if (bonus.kind === 'pot') S.pots[bonus.id] = (S.pots[bonus.id] || 0) + 1;
    else S.food[bonus.id] = (S.food[bonus.id] || 0) + 1;

    G.sfx('win');
    G.save();
    G.renderAll();
    if (typeof window.renderQuests === 'function') window.renderQuests();
    G.toast(`⚒️ Bounty Claimed! +${xpGain} XP, +${gGain}g & ${bonus.name}!`);
  }

  function openClaim(qid) {
    const h = G.getH();
    const q = (D().PROF_QUESTS || []).find(x => x.id === qid);
    if (!h || !q) return;
    ensureHero(h);
    if (h.profQuests[q.id].done) return;
    if (getQuestProg(h, q) < q.req) return;
    if (h.lvl < q.lvl) { G.toast(`🔒 Requires Level ${q.lvl} to claim this reward!`); return; }

    claimPqId = qid;
    claimIdx = 0;
    G.sfx('click');
    renderClaim();
    G.closeModal('mQuest');
    document.getElementById('mQClaim').classList.remove('hidden');
  }

  function pickClaim(idx) {
    G.sfx('click');
    claimIdx = idx;
    renderClaim();
  }

  function renderClaim() {
    const h = G.getH();
    const q = (D().PROF_QUESTS || []).find(x => x.id === claimPqId);
    if (!q || !h) return;
    const gGain = h.race === 'human' ? Math.round(q.gold * 1.1) : q.gold;
    const cards = q.choices.map((c, idx) => {
      const eq = G.heroEq(h, c.slot);
      const d = (v, n) => v ? `<span style="color:${v > 0 ? '#15803d' : '#b91c1c'};font-weight:700">${v > 0 ? '+' : ''}${v}${n}</span>` : '';
      const del = [
        d((c.atk || 0) - (eq.atk || 0), 'ATK'),
        d((c.def || 0) - (eq.def || 0), 'DEF'),
        d((c.hp || 0) - (eq.hp || 0), 'HP'),
        d((c.crit || 0) - (eq.crit || 0), 'CRT')
      ].filter(Boolean).join(' ') || 'Same stats';

      return `<div class="parch ${claimIdx === idx ? 'sel' : ''}" style="cursor:pointer" onclick="TB.PROF.pickClaim(${idx})">
        <div class="flex between aic"><span class="rpg rar-${c.rar}" style="font-size:12px">${claimIdx === idx ? '✔ ' : ''}${esc(c.name)}</span><span class="px" style="font-size:9px;color:#5c4214;text-transform:uppercase">${c.slot}</span></div>
        <div style="font-size:10px;color:#4a3520;margin-top:2px">+${c.atk || 0}ATK +${c.def || 0}DEF +${c.hp || 0}HP +${c.crit || 0}CRT</div>
        <div style="font-size:10px;margin-top:2px">vs ${esc(h.name)}'s Equipped: ${del}</div>
      </div>`;
    }).join('');

    document.getElementById('mQClaimBd').innerHTML = `
      <div class="card" style="text-align:center"><div class="rpg" style="color:#fef08a;font-size:13px">⚒️ ${esc(q.title)}</div><div class="px" style="color:#fcd34d;font-size:11px;margin-top:2px">${esc(h.name)}: +${q.xp} XP • Shared: +${gGain}g</div></div>
      <div class="rpg" style="font-size:11px;color:#fcd34d">CHOOSE 1 ARTISAN REWARD:</div>
      <div class="flex col g6">${cards}</div>
      <div class="grid2">
        <button class="btn btn-gold rpg" style="padding:9px" onclick="TB.PROF.confirmClaim(true)">CLAIM &amp; EQUIP</button>
        <button class="btn rpg" style="padding:9px" onclick="TB.PROF.confirmClaim(false)">CLAIM TO BAG</button>
      </div>`;
  }

  function confirmClaim(autoEq) {
    const h = G.getH();
    const q = (D().PROF_QUESTS || []).find(x => x.id === claimPqId);
    if (!h || !q) return;
    ensureHero(h);
    if (h.profQuests[q.id].done || h.lvl < q.lvl) return;

    const reward = q.choices[claimIdx] || q.choices[0];
    h.profQuests[q.id].done = true;
    const gGain = grantGold(h, q.gold);
    const xpGain = G.addXp(h, q.xp);
    if (!h.inv.some(i => i.id === reward.id)) {
      h.inv.push({ ...reward });
      if (!autoEq) h.newLoot = true;
    }
    if (autoEq) h.eq[reward.slot] = reward.id;

    G.sfx('win');
    G.closeModal('mQClaim');
    G.save();
    G.renderAll();
    G.toast(`⚒️ ${h.name} claimed ${reward.name}! (+${xpGain} XP, +${gGain}g)`);
  }

  // Close open sheet on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const mod = document.getElementById('mProf');
    if (!mod || mod.classList.contains('hidden')) return;
    if (sheet) closeSheet();
    else mod.classList.add('hidden');
  });

  TB.PROF = {
    init,
    ensureHero,
    hasReadyQuest,
    countDueToday,
    countDueToday,
    countActiveOrders,
    hasActiveOrders,	
    open,
    render,
    switchHero,
    setTab,
    toggleDoneSection,
    toggleCollapse,
    setCalScope,
    shiftMonth,
    goToday,
    pickDate,
    clearSelDate,
    closeSheet,
    openQuickAdd,
    addToggleDate,
    addSetDate,
    addToggleDaily,
    addCyclePrio,
    addCycleProf,
    submitQuickAdd,
    openDetail,
    detUpdateField,
    detToggleDate,
    detSetDate,
    detToggleDaily,
    detCyclePrio,
    detToggleSubDaily,
    detToggleSubDate,
    detAddSub,
    detDeleteSub,
    detDeleteProj,
    openRename,
    pickRenameIcon,
    saveRename,
    toggleTask,
    questBoardHtml,
    claimBounty,
    openClaim,
    pickClaim,
    confirmClaim
  };
})();