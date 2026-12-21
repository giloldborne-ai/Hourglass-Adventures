window.TB = window.TB || {};

(() => {
  const OUT = '#140f1c';
  let actx = null;

  /* =====================================================================
     1. PROCEDURAL 16-BIT WEB AUDIO SYNTH
  ===================================================================== */
  TB.sfx = function sfx(kind, enabled = true) {
    if (!enabled) return;
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume().catch(() => {});
      const now = actx.currentTime;
      const tone = (wave, f1, f2, dur, vol = 0.06, delay = 0) => {
        const o = actx.createOscillator();
        const g = actx.createGain();
        o.type = wave;
        o.frequency.setValueAtTime(f1, now + delay);
        if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + delay + dur);
        g.gain.setValueAtTime(vol, now + delay);
        g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
        o.connect(g);
        g.connect(actx.destination);
        o.start(now + delay);
        o.stop(now + delay + dur + 0.02);
      };

      if (kind === 'click') tone('square', 440, 320, 0.05, 0.04);
      else if (kind === 'coin') {
        tone('square', 988, 1318, 0.07, 0.05);
        tone('square', 1318, 1568, 0.09, 0.05, 0.06);
      } else if (kind === 'heal') {
        tone('sine', 340, 680, 0.12, 0.06);
        tone('sine', 520, 880, 0.12, 0.05, 0.07);
      } else if (kind === 'dice') {
        [320, 460, 380, 540].forEach((f, i) => tone('square', f, f * 1.1, 0.04, 0.05, i * 0.05));
      } else if (kind === 'cast') tone('square', 240, 520, 0.14, 0.05);
      else if (kind === 'ready' || kind === 'win') {
        [523, 659, 784, 1046].forEach((f, i) => tone('square', f, f, 0.13, 0.06, i * 0.07));
      } else if (kind === 'block') {
        tone('square', 660, 880, 0.08, 0.07);
        tone('triangle', 980, 620, 0.12, 0.06, 0.04);
      } else if (kind === 'atk0') tone('triangle', 220, 90, 0.11, 0.07);
      else if (kind === 'atk1') {
        tone('square', 340, 120, 0.15, 0.07);
        tone('triangle', 580, 240, 0.11, 0.05, 0.03);
            } else if (kind === 'atk2' || kind === 'crit') {
        tone('sawtooth', 480, 95, 0.22, 0.08);
        tone('square', 880, 260, 0.18, 0.06, 0.04);
      } else if (kind === 'hit') tone('sawtooth', 180, 50, 0.15, 0.08);
      else if (kind === 'die') {
        tone('sawtooth', 260, 75, 0.24, 0.07, 0.00);
        tone('square',   190, 45, 0.34, 0.06, 0.14);
        tone('triangle', 320, 60, 0.30, 0.05, 0.28);
      } else if (kind === 'die_boss') {
        tone('sawtooth', 220, 55, 0.32, 0.09, 0.00);
        tone('square',   180, 40, 0.36, 0.07, 0.18);
        tone('sawtooth', 140, 32, 0.48, 0.08, 0.38);
        tone('triangle', 520, 90, 0.42, 0.05, 0.52);
      } else if (kind === 'int') {
        tone('sawtooth', 170, 70, 0.2, 0.08);
        tone('square', 120, 55, 0.22, 0.06, 0.1);
      } else if (kind === 'alarm') {
        const notes = [
          [523.25, 0.00, 0.16],
          [659.25, 0.14, 0.16],
          [783.99, 0.28, 0.16],
          [1046.5, 0.42, 0.36],
          [783.99, 0.80, 0.14],
          [1046.5, 0.94, 0.46]
        ];
        notes.forEach(([f, d, dur]) => {
          tone('square', f, f, dur, 0.22, d);
          tone('triangle', f * 2, f * 2, dur * 0.9, 0.13, d);
        });
      }
    } catch {}
  };

  TB.unlockAudio = function unlockAudio() {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume().catch(() => {});
    } catch {}
  };

  /* =====================================================================
     2. PIXEL PRIMITIVES & INTEGER 1:1 CANVAS SIZING
  ===================================================================== */
  function rPx(c, x, y, w, h, col) {
    c.fillStyle = col;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function outBox(c, x, y, w, h, fill, hi) {
    rPx(c, x - 1, y - 1, w + 2, h + 2, OUT);
    rPx(c, x, y, w, h, fill);
    if (hi) rPx(c, x, y, w, Math.max(1, Math.floor(h * 0.3)), hi);
  }

  function syncCanvasSize(wrapId, cvId) {
    const wrap = document.getElementById(wrapId);
    const cv = document.getElementById(cvId);
    if (!wrap || !cv) return;
    const r = wrap.getBoundingClientRect();
    if (r.width < 20 || r.height < 20) return;
    const scale = 2;
    const w = Math.max(120, Math.round(r.width / scale));
    const h = Math.max(90, Math.round(r.height / scale));
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
  }

  function syncAllCanvases() {
    syncCanvasSize('wrapCreate', 'cvCreate');
    syncCanvasSize('wrapTavern', 'cvTavern');
    syncCanvasSize('wrapBattle', 'cvBattle');
  }

  /* =====================================================================
     3. 16x16 ABILITY & POTION ICONS
  ===================================================================== */
  function drawIcon(cvId, ic) {
    const el = document.getElementById(cvId);
    if (!el) return;
    const c = el.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, 16, 16);

    if (ic.startsWith('pot_')) {
      const col = ic === 'pot_r' ? '#ef4444' : (ic === 'pot_g' ? '#f43f5e' : (ic === 'pot_o' ? '#f59e0b' : '#38bdf8'));
      outBox(c, 6, 2, 4, 2, '#92400e');
      outBox(c, 5, 5, 6, 2, '#cbd5e1');
      outBox(c, 4, 7, 8, 6, col, '#ffffff66');
      rPx(c, 6, 8, 2, 2, '#fff');
      return;
    }
    if (['shiv', 'dagger', 'sblade', 'sword', 'gsword'].includes(ic)) {
      const bCol = ic === 'sblade' ? '#c084fc' : (ic === 'gsword' ? '#facc15' : '#e2e8f0');
      const gCol = ic === 'sblade' ? '#facc15' : (ic === 'gsword' ? '#fef08a' : '#94a3b8');
      for (let i = 0; i < 8; i++) outBox(c, 12 - i, 2 + i, 2, 2, bCol);
      outBox(c, 3, 9, 5, 2, gCol);
      outBox(c, 2, 11, 2, 3, '#78350f');
      return;
    }
    if (['buckler', 'aegis', 'ward'].includes(ic)) {
      const f = ic === 'aegis' ? '#eab308' : (ic === 'ward' ? '#0284c7' : '#64748b');
      const h = ic === 'aegis' ? '#fef08a' : (ic === 'ward' ? '#7dd3fc' : '#cbd5e1');
      outBox(c, 3, 2, 10, 10, f, h);
      outBox(c, 5, 11, 6, 2, f);
      rPx(c, 6, 5, 4, 4, h);
      return;
    }
    if (ic === 'sand' || ic === 'smoke') {
      const f = ic === 'smoke' ? '#94a3b8' : '#eab308';
      const h = ic === 'smoke' ? '#e2e8f0' : '#fef08a';
      outBox(c, 3, 5, 6, 6, f, h);
      outBox(c, 7, 4, 6, 6, f, h);
      outBox(c, 5, 7, 6, 5, f);
      return;
    }
        if (ic === 'frost') {
      outBox(c, 7, 2, 2, 12, '#38bdf8');
      outBox(c, 2, 7, 12, 2, '#38bdf8');
      outBox(c, 5, 5, 6, 6, '#e0f2fe');
      return;
    }
    if (ic === 'form_short') {
      outBox(c, 7, 1, 4, 5, '#facc15', '#fef9c3');
      outBox(c, 4, 6, 8, 3, '#f59e0b', '#fef08a');
      outBox(c, 5, 9, 4, 5, '#eab308', '#fef08a');
      return;
    }
    if (ic === 'form_long') {
      outBox(c, 3, 2, 10, 12, '#4338ca', '#818cf8');
      outBox(c, 5, 4, 6, 8, '#1e1b4b');
      rPx(c, 7, 4, 2, 4, '#fef08a');
      rPx(c, 7, 7, 4, 2, '#38bdf8');
      return;
    }
    if (ic === 'form_custom') {
      outBox(c, 3, 1, 10, 2, '#d4a246', '#fef08a');
      outBox(c, 3, 13, 10, 2, '#d4a246', '#fef08a');
      outBox(c, 4, 3, 8, 4, '#38bdf8', '#bae6fd');
      outBox(c, 6, 7, 4, 2, '#fef08a');
      outBox(c, 4, 9, 8, 4, '#f59e0b', '#fef08a');
      return;
    }
    if (ic === 'form_potions') {
      outBox(c, 6, 2, 4, 2, '#92400e');
      outBox(c, 5, 5, 6, 2, '#cbd5e1');
      outBox(c, 4, 7, 8, 6, '#10b981', '#6ee7b7');
      rPx(c, 6, 8, 2, 2, '#fff');
      return;
    }
    if (ic === 'smite' || ic === 'hfire') {
      const f = ic === 'hfire' ? '#f97316' : '#facc15';
      const h = ic === 'hfire' ? '#fef08a' : '#fff';
      outBox(c, 6, 2, 4, 12, f, h);
      outBox(c, 3, 5, 10, 3, f, h);
      rPx(c, 7, 5, 2, 5, '#fff');
      return;
    }
    if (ic === 'mend') {
      outBox(c, 6, 2, 4, 12, '#22c55e', '#86efac');
      outBox(c, 2, 6, 12, 4, '#22c55e', '#86efac');
      rPx(c, 6, 6, 4, 4, '#fef9c3');
      return;
    }
    if (ic === 'hshield') {
      outBox(c, 3, 2, 10, 10, '#eab308', '#fef9c3');
      outBox(c, 5, 11, 6, 2, '#d97706');
      rPx(c, 7, 4, 2, 7, '#fff');
      rPx(c, 5, 6, 6, 2, '#fff');
      return;
    }
    if (ic === 'holy') {
      outBox(c, 4, 4, 8, 8, '#eab308', '#fef08a');
      outBox(c, 7, 1, 2, 14, '#fef08a');
      outBox(c, 1, 7, 14, 2, '#fef08a');
      rPx(c, 6, 6, 4, 4, '#fff');
      return;
    }
    const f = ['ember', 'fire', 'pyro'].includes(ic) ? '#ef4444' : (ic === 'bolt' ? '#a855f7' : '#facc15');
    const h = ['ember', 'fire', 'pyro'].includes(ic) ? '#fef08a' : '#f8fafc';
    outBox(c, 4, 4, 8, 8, f);
    outBox(c, 6, 2, 4, 12, f);
    rPx(c, 6, 6, 4, 4, h);
  }

  /* =====================================================================
     4. HERO & ENEMY SPRITES + PORTRAITS
  ===================================================================== */
  function drawHero(c, x, y, s, opts) {
    const { RACES, CLASSES } = TB.DATA;
    const r = RACES[opts.race] || RACES.human;
    const cl = CLASSES[opts.cls] || CLASSES.shadowblade;
    const isF = opts.gender === 'female';
    const isD = opts.race === 'dwarf';
    const isE = opts.race === 'elf';
    const isO = opts.race === 'orc';
    const tiers = opts.tiers || { weapon: 0, armor: 0, helm: 0 };
    const wT = tiers.weapon || 0;
    const aT = tiers.armor || 0;
    const hT = tiers.helm || 0;

    const arm  = aT >= 3 ? '#2563eb' : (aT === 2 ? '#d4a246' : (aT === 1 ? '#64748b' : cl.armor));
    const armH = aT >= 3 ? '#93c5fd' : (aT === 2 ? '#fef08a' : (aT === 1 ? '#94a3b8' : cl.trim));
    const wep  = wT >= 3 ? '#60a5fa' : (wT === 2 ? '#facc15' : (wT === 1 ? '#e2e8f0' : '#94a3b8'));

    const p = (dx, dy, dw, dh, col) => rPx(c, x + dx * s, y + dy * s, dw * s, dh * s, col);
    const ob = (dx, dy, dw, dh, fill, hi) => {
      p(dx - 0.5, dy - 0.5, dw + 1, dh + 1, OUT);
      p(dx, dy, dw, dh, fill);
      if (hi) p(dx, dy, dw, Math.max(1, dh * 0.35), hi);
    };

    const dy0 = isD ? 1.5 : 0;
    ob(2, 7 + dy0, 3, 8, cl.cloak);

    if (opts.seated) {
      ob(4, 14 + dy0, 7, 2.5, '#1e293b');
      ob(10, 14.5 + dy0, 2.5, 2, '#451a03');
    } else {
      ob(4.5, 13 + dy0, 2.5, 4, '#1e293b');
      ob(8, 13 + dy0, 2.5, 4, '#1e293b');
      p(4.5, 16 + dy0, 2.5, 1.5, '#451a03');
      p(8, 16 + dy0, 2.5, 1.5, '#451a03');
    }

    ob(4, 7 + dy0, isF ? 6.5 : 7.5, 6.5, arm, armH);
    p(4.5, 11 + dy0, 6.5, 1.2, '#451a03');
    p(7, 11 + dy0, 1.5, 1.2, '#facc15');
    ob(4.5, 1.5 + dy0, 6.5, 5.5, r.skin, r.skinS);

    if (isE) {
      p(3, 3 + dy0, 1.5, 1.5, r.skin);
      p(11, 3 + dy0, 1.5, 1.5, r.skin);
    }
    p(6, 3.8 + dy0, 1.2, 1.2, r.eye);
    p(8.8, 3.8 + dy0, 1.2, 1.2, r.eye);

    if (isO) {
      p(6, 5.8 + dy0, 1, 1.2, '#fef08a');
      p(9, 5.8 + dy0, 1, 1.2, '#fef08a');
    }

        const hCol = hT >= 2 ? '#d4a246' : (hT === 1 ? '#94a3b8' : r.hair);
    if (opts.cls === 'archmage' && hT === 0) {
      ob(3.5, 0.5 + dy0, 8.5, 2, '#312e81', '#a855f7');
      ob(5, -1.5 + dy0, 5, 2, '#312e81');
    } else if (opts.cls === 'shadowblade' && hT === 0) {
      ob(4, 0.8 + dy0, 7.5, 2.2, '#1e293b', '#475569');
    } else if (opts.cls === 'priest' && hT === 0) {
      ob(4, 0.8 + dy0, 7.5, 2, '#f1f5f9', '#fef08a');
      p(6.8, 1.0 + dy0, 1.8, 1.4, '#eab308');
    } else {
      ob(4, 0.8 + dy0, 7.5, 2, hCol);
    }

    if (isF) {
      p(3.5, 2.5 + dy0, 1.2, 4.5, r.hair);
      p(10.8, 2.5 + dy0, 1.2, 4.5, r.hair);
    }
    if (isD && !isF) ob(4.5, 5.5 + dy0, 6.5, 3, r.hair);

    if (opts.cls === 'vanguard') {
      ob(11.5, 6 + dy0, 1.8, 7, wep, '#fff');
      ob(10.5, 10.5 + dy0, 3.8, 1.2, '#d4a246');
      ob(1.5, 8 + dy0, 3.5, 5, '#475569', '#d4a246');
    } else if (opts.cls === 'archmage') {
      ob(11.8, 4 + dy0, 1.4, 11, '#78350f');
      ob(11, 2.5 + dy0, 3, 2.5, wep, '#fff');
    } else if (opts.cls === 'priest') {
      ob(11.8, 4.5 + dy0, 1.4, 10.5, '#92400e');
      ob(10.5, 2 + dy0, 4, 1.6, '#eab308', '#fef9c3');
      ob(11.7, 0.8 + dy0, 1.6, 4.2, '#eab308', '#fef9c3');
      ob(1.8, 9 + dy0, 2.6, 3.4, '#fef08a', '#fff');
    } else {
      ob(11.5, 8 + dy0, 1.6, 5, wep, '#fff');
      ob(2, 9 + dy0, 1.5, 4, wep);
    }
  }

  function drawHeroPort(id, gender, raceId, clsId, tiers) {
    const el = document.getElementById(id);
    if (!el) return;
    const c = el.getContext('2d');
    c.imageSmoothingEnabled = false;
    rPx(c, 0, 0, 32, 32, '#151c2a');
    drawHero(c, 1, 2, 2.2, { gender, race: raceId, cls: clsId, tiers: tiers || { weapon: 0, armor: 0, helm: 0 } });
  }

  function drawEnemyPort(id, enId) {
    const el = document.getElementById(id);
    if (!el) return;
    const c = el.getContext('2d');
    c.imageSmoothingEnabled = false;
    rPx(c, 0, 0, 32, 32, '#230d12');
    const en = TB.DATA.ENEMIES[enId] || TB.DATA.ENEMIES.gob_sneak;
    drawEnemy(c, 1, 2, 2.1, en.sp);
  }

    function drawEnemy(c, x, y, s, spKey) {
    const p = (dx, dy, dw, dh, col) => rPx(c, x + dx * s, y + dy * s, dw * s, dh * s, col);
    const ob = (dx, dy, dw, dh, fill, hi) => {
      p(dx - 0.5, dy - 0.5, dw + 1, dh + 1, OUT);
      p(dx, dy, dw, dh, fill);
      if (hi) p(dx, dy, dw, Math.max(1, dh * 0.3), hi);
    };

    if (spKey === 'slime') {
      ob(3, 8, 10, 7, '#15803d', '#4ade80');
      ob(4.5, 6, 7, 3, '#22c55e', '#86efac');
      p(5.5, 10, 1.5, 1.5, OUT);
      p(9, 10, 1.5, 1.5, OUT);
      p(6, 7, 2, 1.2, '#dcfce7');
      return;
    }

    /* ---- HOLLOWROOT DEPTHS BOSSES (DUNGEON 1) ---- */
    if (spKey === 'd_spider') {
      // Splayed dark legs (left & right)
      [1, 3, 11.5, 13.5].forEach((lx, i) => {
        const ly = i === 0 || i === 3 ? 9 : 11;
        ob(lx, ly, 1.6, 5.5, '#1e293b', '#3f6212');
      });
      // Moss-draped abdomen
      ob(6, 4, 8.5, 7.5, '#14532d', '#4ade80');
      p(7.5, 3, 5, 2, '#22c55e');
      p(9, 6.5, 2, 1.5, '#86efac');
      // Thorax & head
      ob(2.5, 7, 6.5, 5.5, '#1e293b', '#475569');
      // Glowing red spider eyes
      p(3.2, 8.5, 1.2, 1.2, '#ef4444');
      p(5, 8.2, 1.4, 1.4, '#ef4444');
      p(7, 8.5, 1.2, 1.2, '#ef4444');
      p(5.3, 8.4, 0.6, 0.6, '#fef08a');
      // Dripping venom fangs
      ob(2.5, 11.8, 1.5, 3, '#a3e635', '#ecfccb');
      ob(5.8, 11.8, 1.5, 3, '#a3e635', '#ecfccb');
      return;
    }

    if (spKey === 'd_shroom') {
      // Gnarled root legs
      ob(4, 13.5, 3, 3.5, '#57534e', '#78716c');
      ob(9, 13.5, 3, 3.5, '#57534e', '#78716c');
      // Hulking stalk torso & mossy arms
      ob(3.5, 6.5, 9, 7.5, '#d6d3d1', '#e7e5e4');
      ob(1.2, 7.5, 2.5, 6, '#65a30d', '#84cc16');
      ob(12.3, 7.5, 2.5, 6, '#65a30d', '#84cc16');
      p(5.5, 9.5, 5, 1.5, '#84cc16'); // spore gills
      // Glowing eyes under cap
      p(5.5, 7.2, 1.5, 1.4, '#bef264');
      p(9, 7.2, 1.5, 1.4, '#bef264');
      // Giant purple mushroom cap + glowing spots
      ob(1, 2.5, 14, 4.5, '#581c87', '#9333ea');
      ob(3, 0.5, 10, 2.5, '#6b21a8', '#a855f7');
      p(3, 4, 1.8, 1.5, '#a3e635');
      p(7.2, 1.5, 2, 1.6, '#f0abfc');
      p(11.2, 3.8, 1.8, 1.5, '#a3e635');
      return;
    }

    if (spKey === 'd_warlord') {
      // Crimson war-cloak
      ob(3.5, 5.5, 10.5, 10, '#7f1d1d', '#b91c1c');
      // Iron greaves
      ob(5, 13, 2.8, 4, '#334155', '#64748b');
      ob(8.8, 13, 2.8, 4, '#334155', '#64748b');
      // Heavy iron chest & bone pauldrons
      ob(4, 6.5, 8.5, 7, '#475569', '#94a3b8');
      ob(2.8, 6, 3, 2.5, '#d6d3d1', '#fef08a');
      ob(10.8, 6, 3, 2.5, '#d6d3d1', '#fef08a');
      // Hobgoblin head, horns & tusks
      ob(5, 2, 6.5, 4.8, '#3f6212', '#65a30d');
      ob(4.5, 0.8, 7.5, 2, '#1e293b', '#94a3b8');
      p(3.2, 0.2, 1.8, 2, '#fef08a');
      p(11.5, 0.2, 1.8, 2, '#fef08a');
      p(6.2, 3.6, 1.3, 1.2, '#f97316');
      p(9, 3.6, 1.3, 1.2, '#f97316');
      p(6, 5.4, 1, 1.3, '#fef9c3');
      p(9.5, 5.4, 1, 1.3, '#fef9c3');
      // Massive jagged iron cleaver
      ob(0.5, 2.5, 2.8, 8.5, '#cbd5e1', '#f8fafc');
      p(0.5, 5.5, 1, 1.5, '#ef4444');
      ob(1.2, 10.5, 1.5, 3.5, '#78350f');
      return;
    }

    /* ---- SANCTUM OF THE SUN-KING BOSSES (DUNGEON 2) ---- */
    if (spKey === 'd_khorak') {
      // Obsidian-plated minotaur legs & torso
      ob(4.5, 13, 3, 4, '#0f172a', '#334155');
      ob(9, 13, 3, 4, '#0f172a', '#334155');
      ob(3.5, 6, 9.5, 7.5, '#1e293b', '#475569');
      p(6.8, 7.5, 3, 4, '#38bdf8'); // cobalt rune plate
      p(4.5, 11.5, 7.5, 1.2, '#d4a246');
      // Bull head & gilded horns
      ob(4.8, 1.5, 7, 4.8, '#3b1d12', '#5c2d1b');
      ob(2, 0, 3, 2, '#facc15', '#fef08a');
      ob(11.5, 0, 3, 2, '#facc15', '#fef08a');
      p(6, 3.3, 1.4, 1.3, '#38bdf8');
      p(9.2, 3.3, 1.4, 1.3, '#38bdf8');
      // Twin-bladed obsidian halberd
      ob(1.2, 2, 1.5, 13.5, '#475569');
      ob(0, 1, 3.8, 4.2, '#0f172a', '#60a5fa');
      return;
    }

    if (spKey === 'd_aurelia') {
      // Solar halo behind head
      p(4.5, -0.5, 6.5, 5, '#facc15');
      // Palomino centaur body with royal blue/gold barding
      ob(4, 9.5, 11, 4.8, '#b45309', '#f59e0b');
      p(5.5, 9.8, 7.5, 3, '#1d4ed8');
      p(5.5, 12.2, 7.5, 1, '#facc15');
      ob(4.5, 14, 2, 3.2, '#fef08a');
      ob(12.5, 14, 2, 3.2, '#fef08a');
      // Golden-robed torso & head
      ob(5, 4.5, 5.5, 5.2, '#d97706', '#fef08a');
      p(6.8, 5.5, 2, 3.8, '#2563eb');
      ob(5.5, 0.8, 4.5, 3.8, '#f3c7a2', '#fde68a');
      p(6.5, 2.2, 1, 1, '#fef08a');
      p(8.5, 2.2, 1, 1, '#fef08a');
      // Solar orb staff
      ob(1.5, 2.5, 1.4, 12.5, '#d4a246');
      ob(0.4, 0, 3.6, 3.4, '#f59e0b', '#fef9c3');
      p(1.5, 1, 1.4, 1.4, '#fff');
      return;
    }

    if (spKey === 'd_colossus') {
      // Towering sandstone construct legs & torso
      ob(4, 12.8, 3.4, 4.2, '#92400e', '#d97706');
      ob(8.8, 12.8, 3.4, 4.2, '#92400e', '#d97706');
      ob(3, 5.2, 10.2, 8, '#b45309', '#f59e0b');
      // Gold shoulder blocks & glowing cobalt core
      ob(2, 4.8, 3, 3, '#d4a246', '#fef08a');
      ob(11.2, 4.8, 3, 3, '#d4a246', '#fef08a');
      ob(6.3, 7.2, 3.6, 3.8, '#2563eb', '#60a5fa');
      p(7.3, 8.2, 1.6, 1.8, '#e0f2fe');
      // Jackal-crested sandstone head
      ob(5.2, 1.2, 5.8, 4.2, '#92400e', '#d97706');
      ob(5, -0.5, 1.6, 2.2, '#facc15');
      ob(9.6, -0.5, 1.6, 2.2, '#facc15');
      p(6.2, 2.8, 1.3, 1.2, '#38bdf8');
      p(8.8, 2.8, 1.3, 1.2, '#38bdf8');
      // Sandstone war-blade
      ob(0.4, 3, 2.4, 10.5, '#d97706', '#60a5fa');
      return;
    }

    if (spKey === 'd_pharaoh') {
      // Hovering spectral lower robes (floating above ground)
      ob(4.5, 11.5, 7.5, 3.8, '#1e1b4b', '#312e81');
      p(5, 15.2, 1.8, 1.5, '#38bdf8');
      p(7.5, 15.5, 2, 1.5, '#60a5fa');
      p(10.2, 15, 1.6, 1.4, '#38bdf8');
      // Royal torso & gilded lapis collar
      ob(4, 5.8, 8.5, 6.2, '#312e81', '#1d4ed8');
      ob(4.5, 5.8, 7.5, 2.2, '#eab308', '#fef08a');
      p(6.5, 6.3, 1.2, 1.2, '#2563eb');
      p(8.8, 6.3, 1.2, 1.2, '#2563eb');
      // Striped Nemes headdress & skull face
      ob(3.8, 1.5, 8.8, 4.6, '#1d4ed8', '#facc15');
      ob(5.5, 2.2, 5.4, 3.8, '#cbd5e1', '#f8fafc');
      p(6.5, 3.5, 1.2, 1.2, '#38bdf8');
      p(8.8, 3.5, 1.2, 1.2, '#38bdf8');
      // Floating Eclipse Crown
      ob(6.3, -1, 3.8, 2.6, '#0f172a', '#fef08a');
      p(7.2, -0.4, 2, 1.4, '#0f172a');
      // Eclipse Scepter
      ob(1.2, 2.8, 1.4, 11.5, '#eab308');
      ob(0.2, 0.2, 3.4, 3.2, '#2563eb', '#fef08a');
      p(1.1, 1, 1.6, 1.6, '#0f172a');
      return;
    }

    if (['goblin', 'archer', 'brute', 'gob_king'].includes(spKey)) {
      const big = spKey === 'brute' || spKey === 'gob_king';
      const g1 = spKey === 'brute' ? '#4d7c0f' : '#65a30d';
      const g2 = '#84cc16';
      if (spKey === 'gob_king') ob(3, 6, 10, 9, '#991b1b', '#dc2626');
      ob(5, 13, 2.5, 3.5, '#3f6212');
      ob(8.5, 13, 2.5, 3.5, '#3f6212');
      ob(4, 7, big ? 8.5 : 7.5, 6.5, '#78350f', '#92400e');
      ob(4.5, 2, 7, 5, g1, g2);
      p(2, 3, 2.5, 1.8, g1);
      p(11.5, 3, 2.5, 1.8, g1);
      p(6, 4, 1.3, 1.3, '#ef4444');
      p(9, 4, 1.3, 1.3, '#ef4444');
      if (spKey === 'gob_king') {
        ob(5, -0.5, 6, 2.2, '#facc15', '#fef08a');
        ob(1, 5, 2.5, 8, '#cbd5e1');
        ob(0, 3, 4.5, 3.5, '#facc15');
      } else if (spKey === 'archer') {
        ob(1.5, 5, 1.5, 8, '#92400e');
        p(2.8, 6, 1, 6, '#e2e8f0');
      } else {
        ob(1.5, 7, 2, 6, '#cbd5e1', '#fff');
      }
    } else if (spKey === 'centaur' || spKey === 'witch') {
      const isW = spKey === 'witch';
      ob(4, 9, 11, 5, isW ? '#4c1d95' : '#78350f', isW ? '#7e22ce' : '#92400e');
      ob(4.5, 14, 2, 3.5, '#451a03');
      ob(12.5, 14, 2, 3.5, '#451a03');
      ob(5, 4.5, 5.5, 5, isW ? '#581c87' : '#b45309', isW ? '#a855f7' : '#d97706');
      ob(5.5, 0.5, 4.5, 4, isW ? '#e2e8f0' : '#f3c7a2');
      p(6.5, 2, 1, 1, isW ? '#38bdf8' : OUT);
      p(8.5, 2, 1, 1, isW ? '#38bdf8' : OUT);
      if (isW) {
        ob(1.5, 2, 1.5, 12, '#78350f');
        ob(0.5, 0, 3.5, 3, '#60a5fa', '#fef08a');
      } else {
        ob(1, 3, 1.5, 10, '#cbd5e1');
      }
    } else {
      ob(4.5, 13, 3, 4, '#451a03');
      ob(9, 13, 3, 4, '#451a03');
      ob(3.5, 6, 9.5, 7.5, '#57534e', '#78716c');
      ob(4.5, 1.5, 7.5, 5, '#7c2d12', '#9a3412');
      ob(2, 0.5, 2.5, 2, '#fef08a');
      ob(12, 0.5, 2.5, 2, '#fef08a');
      p(6, 3.5, 1.4, 1.4, '#ef4444');
      p(9.5, 3.5, 1.4, 1.4, '#ef4444');
      ob(1, 5, 2, 9, '#94a3b8', '#e2e8f0');
    }
  }

  function drawHeroPreview(id, opts) {
    const el = document.getElementById(id);
    if (!el) return;
    const c = el.getContext('2d');
    c.imageSmoothingEnabled = false;
    rPx(c, 0, 0, 48, 48, '#121c16');
    drawHero(c, 8, 5, 2.2, opts);
  }

  /* =====================================================================
     5. SCENE STATE, PARTICLES & HITBOXES
  ===================================================================== */
  let aT = 0;
  let shake = 0;
    const hAn = { st: 'idle', t: 0, x: 0, fl: 0 };
    const eAn = { st: 'idle', t: 0, maxT: 16, x: 0, fl: 0 };
  const pAn = {};  // Per-hero dungeon animations: { [heroId]: { st, t, maxT, x, fl } }
  const pPos = {}; // Last drawn canvas coords per hero: { [heroId]: { x, y, topY } }
  let parts = [];
  let floats = [];
  let tavFloats = [];
      let tavZones = { hearth: null, orders: null, board: null, bar: null, door: null };
  let tavHeroHits = [];

  const embers = Array.from({ length: 12 }, () => ({
    x: 26 + Math.random() * 28,
    y: 120 + Math.random() * 30,
    vy: 0.24 + Math.random() * 0.36
  }));

  const motes = Array.from({ length: 16 }, () => ({
    x: Math.random() * 220,
    y: 18 + Math.random() * 110,
    vx: 0.1 + Math.random() * 0.18,
    ph: Math.random() * 6.28
  }));

  function spawnParts(x, y, col, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28;
      const spd = 0.7 + Math.random() * 2.3;
      parts.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 0.5, l: 24, c: col, sz: 3 });
    }
  }

  function addFloat(x, y, t, c, big = false, l = 46) {
    floats.push({ x, y, t, c, big, l });
  }

  function addTavFloat(x, y, t, life = 42) {
    tavFloats.push({ x, y, t, life });
  }

  function animHero(st, t, fl = 0) {
    hAn.st = st;
    hAn.t = t;
    if (fl) hAn.fl = fl;
  }

  function animPartyHero(heroId, st, t = 16, fl = 0) {
    if (!heroId) { animHero(st, t, fl); return; }
    const cur = pAn[heroId] || { st: 'idle', t: 0, maxT: 16, x: 0, fl: 0 };
    cur.st = st;
    cur.t = t;
    cur.maxT = Math.max(1, t);
    if (fl) cur.fl = fl;
    pAn[heroId] = cur;
  }

  function getPartyPos(heroId) {
    return (heroId && pPos[heroId]) || { x: 44, y: 88, topY: 70 };
  }

  function resetPartyAnims() {
    Object.keys(pAn).forEach(k => delete pAn[k]);
  }

    function animEnemy(st, t = 16, fl = 0) {
    eAn.st = st;
    eAn.t = t;
    eAn.maxT = Math.max(1, t);
    if (st === 'idle') {
      eAn.x = 0;
      eAn.fl = 0;
    } else if (fl) {
      eAn.fl = fl;
    }
  }

  function setShake(val) {
    shake = Math.max(shake, val);
  }

  function getTavernHit(x, y) {
    // Check character sprites first (reverse draw order so foreground heroes catch clicks)
    for (let i = tavHeroHits.length - 1; i >= 0; i--) {
      const h = tavHeroHits[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        return { type: 'hero', heroId: h.id };
      }
    }
    const inRect = (z) => z && x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
        if (inRect(tavZones.hearth)) return { type: 'hearth' };
    if (inRect(tavZones.orders)) return { type: 'orders' };
    if (inRect(tavZones.board))  return { type: 'board' };
    if (inRect(tavZones.bar))    return { type: 'bar' };
    if (inRect(tavZones.door))   return { type: 'door' };
    return null;
  }

  /* =====================================================================
     6. CHARACTER CREATION SCENE
  ===================================================================== */
  function drawCreateScene(t, draft) {
    const cv = document.getElementById('cvCreate');
    if (!cv || !cv.width) return;
    const c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    const W = cv.width, H = cv.height;

    rPx(c, 0, 0, W, H, '#38bdf8');
    rPx(c, 0, H * 0.24, W, H * 0.32, '#7dd3fc');
    const cx = (t * 4) % (W + 60);
    rPx(c, cx - 40, 8, 34, 8, '#f8fafc');
    rPx(c, cx - 34, 5, 20, 4, '#f8fafc');
    rPx(c, ((cx + 95) % (W + 60)) - 40, 16, 42, 9, '#f8fafc');

    for (let x = 0; x < W; x += 4) {
      const mh = Math.round(16 + Math.sin(x * 0.04) * 9);
      rPx(c, x, H * 0.48 - mh, 4, mh + 40, '#2d6a4f');
    }
    rPx(c, 0, H * 0.48, W, H * 0.52, '#1e6b34');
    for (let y = Math.round(H * 0.5); y < H; y += 2) {
      rPx(c, W * 0.30 + Math.sin(y * 0.14) * 10, y, 7, 2, '#38bdf8');
    }

    const kx = W - 52, ky = Math.round(H * 0.30);
    rPx(c, kx, ky + 6, 36, 18, '#cbd5e1');
    rPx(c, kx + 8, ky, 8, 12, '#cbd5e1');
    rPx(c, kx + 22, ky + 2, 8, 10, '#cbd5e1');
    rPx(c, kx + 7, ky - 4, 10, 5, '#dc2626');
    rPx(c, kx + 21, ky - 2, 10, 5, '#dc2626');
    rPx(c, kx - 2, ky + 4, 40, 4, '#dc2626');

    const fy = H - 22;
    rPx(c, W / 2 - 46, fy, 92, 22, '#4d7c0f');
    rPx(c, W / 2 - 42, fy, 84, 5, '#84cc16');
    rPx(c, W / 2 - 18, fy - 18, 10, 20, '#94a3b8');
    rPx(c, W / 2 - 18, fy - 18, 4, 18, '#cbd5e1');
    rPx(c, W / 2 + 24, fy + 4, 3, 3, '#facc15');
    rPx(c, W / 2 - 28, fy + 6, 3, 3, '#38bdf8');

    drawHero(c, W / 2 - 6, fy - 33 + Math.sin(t * 3), 2, {
      gender: draft.gender,
      race: draft.race,
      cls: draft.cls,
      tiers: { weapon: 0, armor: 0, helm: 0 }
    });
  }

  /* =====================================================================
     7. MULTI-HERO HOURGLASS TAVERN SCENE (UP TO 4 HEROES)
  ===================================================================== */
  function drawQuestMarker(c, x, y, t, isTurnIn) {
    const bounce = Math.round(Math.sin(t * 5.5) * 3);
    const ex = x, ey = y + bounce;

    if (isTurnIn) {
      // Bouncing Golden '?' (Quest ready to turn in!)
      rPx(c, ex - 2, ey - 1, 11, 14, OUT);
      rPx(c, ex + 1, ey + 14, 6, 6, OUT);
      rPx(c, ex - 1, ey, 9, 3, '#facc15');
      rPx(c, ex + 5, ey + 3, 3, 4, '#facc15');
      rPx(c, ex + 2, ey + 6, 6, 3, '#facc15');
      rPx(c, ex + 2, ey + 9, 3, 3, '#facc15');
      rPx(c, ex + 2, ey + 15, 4, 4, '#facc15');
      rPx(c, ex, ey + 1, 3, 1, '#fef9c3');
    } else {
      // Bouncing Golden '!' (Quests available)
      rPx(c, ex - 1, ey - 1, 9, 14, OUT);
      rPx(c, ex, ey + 14, 7, 6, OUT);
      rPx(c, ex, ey, 7, 12, '#facc15');
      rPx(c, ex + 1, ey + 15, 5, 4, '#facc15');
      rPx(c, ex + 1, ey + 1, 2, 9, '#fef9c3');
      rPx(c, ex + 2, ey + 16, 2, 2, '#fef9c3');
    }
    if (Math.sin(t * 8) > 0.3) {
      rPx(c, ex + 10, ey + 1, 2, 2, '#fff');
      rPx(c, ex - 4, ey + 7, 2, 2, '#fff');
    }
  }

  function drawTavernScene(t, ts) {
    const cv = document.getElementById('cvTavern');
    if (!cv || !cv.width) return;
    const c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    const W = cv.width, H = cv.height;
    const wallH = Math.round(H * 0.52);

    // Walls & timber beams
    rPx(c, 0, 0, W, wallH, '#3b281c');
    for (let x = 8; x < W - 8; x += 34) rPx(c, x, 14, 26, wallH - 22, '#d6c3a1');
    rPx(c, 0, 0, W, 14, '#24160e');
    rPx(c, 0, wallH - 6, W, 8, '#24160e');

    // Plank floor
    rPx(c, 0, wallH, W, H - wallH, '#5c3a21');
    for (let y = wallH + 10; y < H; y += 12) rPx(c, 0, y, W, 2, '#422816');

    // Cozy hearth rug
    const rugY = wallH + 10;
    rPx(c, 10, rugY, 68, 34, '#7f1d1d');
    c.strokeStyle = '#d4a246';
    c.lineWidth = 2;
    c.strokeRect(13, rugY + 3, 62, 28);

    // Center oak tavern table (decorative anchor for party)
    const tx = Math.round(W * 0.52), ty = wallH + 34;
    rPx(c, tx - 14, ty + 6, 30, 5, 'rgba(0,0,0,0.3)');
    outBox(c, tx - 13, ty, 28, 9, '#78350f', '#92400e');
    rPx(c, tx - 10, ty + 9, 3, 6, '#451a03');
    rPx(c, tx + 9, ty + 9, 3, 6, '#451a03');
    rPx(c, tx - 4, ty - 3, 4, 4, '#facc15'); // ale mug on table
    rPx(c, tx + 5, ty - 2, 3, 3, '#cbd5e1');

    // 1. Stone Hearth Fireplace
    const hx = 8, hy = wallH - 60;
    tavZones.hearth = { x: hx, y: hy, w: 62, h: 66 };
    rPx(c, hx, hy, 58, 62, '#475569');
    rPx(c, hx + 3, hy + 3, 52, 8, '#64748b');
    rPx(c, hx + 4, hy + 15, 20, 8, '#64748b');
    rPx(c, hx + 28, hy + 15, 26, 8, '#64748b');
    rPx(c, hx + 9, hy + 24, 40, 38, '#1e293b');
    const fl = Math.round(Math.sin(t * 10) * 3);
    rPx(c, hx + 15, hy + 39 - fl, 28, 23 + fl, '#ea580c');
    rPx(c, hx + 21, hy + 45 - fl, 16, 17 + fl, '#facc15');
    rPx(c, hx + 25, hy + 52, 8, 10, '#fef9c3');
    c.fillStyle = 'rgba(251,146,60,0.16)';
    c.beginPath();
    c.arc(hx + 29, hy + 48, 44 + fl, 0, 6.28);
    c.fill();

    // Sleeping tavern cat by the hearth
    rPx(c, hx + 54, rugY + 4, 10, 6, '#d97706');
    rPx(c, hx + 55, rugY + 5, 2, 2, '#fef08a');

    embers.forEach(e => {
      e.y -= e.vy;
      if (e.y < hy + 18) {
        e.y = hy + 54;
        e.x = hx + 16 + Math.random() * 24;
      }
      rPx(c, e.x, e.y, 2, 2, '#fde047');
    });

        // 2. Wall Orders Board (above) & Quest Board (below) + Bouncing Markers
    const bx = Math.round(W * 0.39);
    const by = wallH - 40;
    const oy = Math.max(22, by - 58);
    const oTop = Math.max(0, oy - 22);
    const splitY = oy + 34;

    tavZones.orders = { x: bx - 4, y: oTop, w: 54, h: splitY - oTop };
    tavZones.board  = { x: bx - 4, y: splitY + 1, w: 54, h: (by + 40) - (splitY + 1) };

    // 2A. Professions / Orders Board (iron-trimmed wood with gold/azure seals)
    rPx(c, bx, oy, 46, 26, '#2b1d12');
    rPx(c, bx, oy, 46, 2, '#d4a246');
    rPx(c, bx + 1, oy + 24, 2, 2, '#d4a246');
    rPx(c, bx + 43, oy + 24, 2, 2, '#d4a246');
    rPx(c, bx + 3, oy + 3, 40, 20, '#5c3d24');
    rPx(c, bx + 6, oy + 5, 10, 12, '#fef3c7');
    rPx(c, bx + 19, oy + 6, 10, 11, '#fef3c7');
    rPx(c, bx + 32, oy + 5, 9, 13, '#fef3c7');
    rPx(c, bx + 8, oy + 9, 6, 1, '#92400e');
    rPx(c, bx + 8, oy + 12, 5, 1, '#92400e');
    rPx(c, bx + 21, oy + 10, 6, 1, '#92400e');
    rPx(c, bx + 21, oy + 13, 4, 1, '#92400e');
    rPx(c, bx + 34, oy + 9, 5, 1, '#92400e');
    rPx(c, bx + 10, oy + 5, 2, 2, '#f59e0b');
    rPx(c, bx + 23, oy + 6, 2, 2, '#38bdf8');
    rPx(c, bx + 35, oy + 5, 2, 2, '#f59e0b');

    if (ts.hasActiveOrders) drawQuestMarker(c, bx + 19, Math.max(4, oy - 21), t + 1.4, false);

    // 2B. Wall Quest Board
    rPx(c, bx, by, 46, 30, '#451a03');
    rPx(c, bx + 3, by + 3, 40, 24, '#92400e');
    rPx(c, bx + 6, by + 5, 11, 11, '#fef3c7');
    rPx(c, bx + 21, by + 6, 12, 10, '#fef3c7');
    rPx(c, bx + 13, by + 16, 15, 9, '#fef3c7');
    rPx(c, bx + 10, by + 5, 2, 2, '#dc2626');
    rPx(c, bx + 26, by + 6, 2, 2, '#dc2626');

    const qMarkY = Math.max(oy + 36, by - 21);
    if (ts.hasReadyQuest) drawQuestMarker(c, bx + 19, qMarkY, t, true);
    else if (ts.hasAvailableQuest) drawQuestMarker(c, bx + 19, qMarkY, t, false);

    // 3. Garrick's Bar
    const sx = W - 70, sy = wallH - 48;
    tavZones.bar = { x: sx - 6, y: sy, w: 74, h: 66 };
    rPx(c, sx + 6, sy, 58, 24, '#3b2110');
    rPx(c, sx + 12, sy + 7, 4, 10, '#22c55e');
    rPx(c, sx + 20, sy + 5, 4, 12, '#ef4444');
    rPx(c, sx + 50, sy + 7, 5, 10, '#f59e0b');
    rPx(c, sx + 30, sy + 15, 10, 10, '#f3c7a2');
    rPx(c, sx + 30, sy + 21, 10, 5, '#78350f');
    rPx(c, sx + 27, sy + 25, 16, 13, '#78350f');
    rPx(c, sx, sy + 35, 66, 28, '#78350f');
    rPx(c, sx - 3, sy + 31, 70, 6, '#b45309');
    rPx(c, sx + 8, sy + 24, 5, 7, '#facc15');

      // Keg barrel
    rPx(c, W - 22, wallH + 14, 16, 18, '#5c3a21');
    rPx(c, W - 22, wallH + 19, 16, 2, '#94a3b8');
    rPx(c, W - 22, wallH + 27, 16, 2, '#94a3b8');

    // 3B. Tavern Exit Doormat (below Garrick's Shop — leaving the Tavern)
    const dw = 54, dh = 18;
    const dx = W - dw - 10;
    const dy = H - dh - 7;
    tavZones.door = { x: dx - 4, y: dy - 14, w: dw + 8, h: dh + 20 };

    // Wooden threshold beam & outdoor glow along bottom edge
    rPx(c, dx - 3, H - 5, dw + 6, 5, '#24160e');
    const draftAlpha = ts.anyAdv ? (0.45 + Math.sin(t * 5) * 0.25) : 0.28;
    rPx(c, dx + 2, H - 2, dw - 4, 2, `rgba(125,211,252,${draftAlpha.toFixed(2)})`);

    // Woven doormat with downward exit chevron
    outBox(c, dx, dy, dw, dh, '#92400e', '#b45309');
    rPx(c, dx + 3, dy + 3, dw - 6, dh - 6, '#78350f');
    rPx(c, dx + 4, dy + 4, dw - 8, dh - 8, '#b45309');
    for (let mx = dx + 6; mx < dx + dw - 7; mx += 6) {
      rPx(c, mx, dy + 6, 3, 1, '#d97706');
      rPx(c, mx + 2, dy + 11, 3, 1, '#d97706');
    }
    const mcx = Math.round(dx + dw / 2);
    const arrowY = dy + 7 + (ts.anyAdv ? Math.round(Math.sin(t * 5)) : 0);
    rPx(c, mcx - 4, arrowY, 8, 2, '#fef08a');
    rPx(c, mcx - 2, arrowY + 2, 4, 2, '#facc15');
    rPx(c, mcx - 1, arrowY + 4, 2, 2, '#eab308');

    // Interactive plaques
    const plaque = (px, py, txt) => {
      const pw = Math.max(40, txt.length * 5 + 8);
      const px0 = Math.max(2, Math.min(W - pw - 2, Math.round(px - pw / 2)));
      rPx(c, px0, py - 8, pw, 11, 'rgba(12,10,8,0.82)');
      c.strokeStyle = '#d4a246';
      c.lineWidth = 1;
      c.strokeRect(px0, py - 8, pw, 11);
      c.fillStyle = '#fef08a';
      c.font = 'bold 7px monospace';
      c.textAlign = 'center';
      c.fillText(txt, px0 + pw / 2, py);
      c.textAlign = 'left';
    };
    plaque(hx + 29, hy - 3, 'HEARTH');
    plaque(bx + 23, oy + 31, 'ORDERS');
    plaque(bx + 23, by + 37, 'QUESTS');
    plaque(sx + 32, sy + 56, 'SHOP');
    plaque(dx + dw / 2, dy - 3, ts.anyAdv ? 'OUT 🧭' : 'ADVENTURE');

    // 4. Populate Tavern with ALL Created Heroes (up to 4)
        const roster = (ts.roster || []).filter(h => !h.adv);
    const restSpots = [
      { x: 16, y: Math.min(H - 46, rugY - 2) },
      { x: 42, y: Math.min(H - 46, rugY + 6) },
      { x: 14, y: Math.min(H - 42, rugY + 26) },
      { x: 44, y: Math.min(H - 42, rugY + 30) }
    ];
    const hangSpots = [
      { x: Math.round(W * 0.34), y: Math.min(H - 44, wallH + 14) },
      { x: Math.round(W * 0.65), y: Math.min(H - 44, wallH + 18) },
      { x: Math.round(W * 0.24), y: Math.min(H - 40, wallH + 40) },
            { x: Math.round(W * 0.48), y: Math.min(H - 44, wallH + 44) }
    ];

    let rIdx = 0, hIdx = 0;
    const placed = roster.map((hero, idx) => {
      const resting = Boolean(hero.rest);
      const sp = resting ? restSpots[rIdx++ % restSpots.length] : hangSpots[hIdx++ % hangSpots.length];
      return {
        hero,
        idx,
        resting,
        x: Math.max(4, Math.min(W - 34, sp.x)),
        y: Math.max(wallH + 2, Math.min(H - 42, sp.y))
      };
    });

    // Depth-sort by y so lower heroes render cleanly in front
    placed.sort((a, b) => a.y - b.y);
    tavHeroHits = [];

    placed.forEach(({ hero, idx, resting, x, y }) => {
      const isAct = hero.id === ts.activeId;
      const bob = Math.sin(t * 3 + idx * 1.4);
      const maxHp = ts.getHeroMaxHp ? ts.getHeroMaxHp(hero) : 100;
      const tiers = ts.getHeroTiers ? ts.getHeroTiers(hero) : { weapon: 0, armor: 0, helm: 0 };

      // Ground shadow or active golden selection ring
      if (isAct) {
        const pulse = 0.55 + Math.sin(t * 6) * 0.3;
        c.strokeStyle = `rgba(254, 240, 138, ${pulse.toFixed(2)})`;
        c.lineWidth = 1.5;
        c.strokeRect(x + 2, y + 30, 26, 7);
      } else {
        rPx(c, x + 5, y + 31, 20, 4, 'rgba(0,0,0,0.35)');
      }

      drawHero(c, x, y + bob, 2, {
        gender: hero.gender,
        race: hero.race,
        cls: hero.cls,
        tiers,
        seated: resting
      });

      // Active hero bouncing '▼' marker
      if (isAct) {
        const ay = Math.round(y - 10 + Math.sin(t * 6) * 2);
        rPx(c, x + 11, ay, 8, 2, '#fef08a');
        rPx(c, x + 13, ay + 2, 4, 2, '#facc15');
        rPx(c, x + 14, ay + 4, 2, 2, '#eab308');
      }

      // Floating Zzz when resting
      if (resting) {
        c.fillStyle = '#fef08a';
        c.font = 'bold 8px monospace';
        c.fillText('Zzz', x + 24, Math.round(y + 4 - ((t * 10 + idx * 4) % 10)));
      }

      // Compact pixel nameplate + mini HP bar under feet
      const lbl = (hero.name || 'Hero').slice(0, 8);
      const cx = x + 15;
      rPx(c, cx - 18, y + 35, 36, 9, isAct ? 'rgba(69,26,3,0.92)' : 'rgba(10,12,18,0.82)');
      if (isAct) {
        c.strokeStyle = '#facc15';
        c.lineWidth = 1;
        c.strokeRect(cx - 18, y + 35, 36, 9);
      }
      c.fillStyle = isAct ? '#fef08a' : '#e2e8f0';
      c.font = 'bold 6px monospace';
      c.textAlign = 'center';
      c.fillText(lbl, cx, y + 41);
      c.textAlign = 'left';

      // Mini HP sliver
      const hpPct = Math.max(0, Math.min(1, hero.hp / Math.max(1, maxHp)));
      rPx(c, cx - 15, y + 45, 30, 3, '#090b10');
      rPx(c, cx - 15, y + 45, Math.round(30 * hpPct), 3, hpPct > 0.35 ? '#22c55e' : '#ef4444');

      tavHeroHits.push({ id: hero.id, x: x - 4, y: y - 8, w: 38, h: 56 });
    });

    // Floating heal numbers
    tavFloats = tavFloats.filter(f => {
      f.y -= 0.4;
      f.life--;
      c.fillStyle = '#000';
      c.font = 'bold 10px monospace';
      c.fillText(f.t, Math.round(f.x) + 1, Math.round(f.y) + 1);
      c.fillStyle = '#4ade80';
      c.fillText(f.t, Math.round(f.x), Math.round(f.y));
      return f.life > 0;
    });
  }

  /* =====================================================================
     8. BATTLE ARENA BACKGROUNDS & ANIMATED COMBAT SCENE
  ===================================================================== */
    function drawBattleBg(c, W, H, z, t) {
    const gY = Math.round(H * 0.62);

    if (z === 'dung_emerald') {
      // Subterranean Hollowroot Cavern
      rPx(c, 0, 0, W, gY, '#081513');
      rPx(c, 0, Math.round(gY * 0.35), W, gY, '#0e241f');
      // Cavern stone arch in background
      const ax = Math.round(W * 0.5) - 34;
      rPx(c, ax, gY - 54, 68, 54, '#1e293b');
      rPx(c, ax + 10, gY - 44, 48, 44, '#050d0c');
      rPx(c, ax, gY - 54, 68, 6, '#334155');
      rPx(c, ax + 4, gY - 54, 22, 4, '#16a34a');
      // Twisted ancient tree roots framing cavern
      [0, W - 26].forEach(rx => {
        rPx(c, rx, 0, 26, gY + 4, '#2e1f14');
        rPx(c, rx + 6, 0, 10, gY + 4, '#422b1b');
        rPx(c, rx + 2, 16, 18, 5, '#15803d');
      });
      // Hanging ceiling stalactites & roots
      for (let x = 28; x < W - 28; x += 22) {
        const rh = 10 + ((x * 7) % 14);
        rPx(c, x, 0, 6, rh, '#2e1f14');
        rPx(c, x + 2, rh, 2, 4, '#22c55e');
      }
      // Glowing bioluminescent cavern mushrooms
      const glow = Math.sin(t * 3.5) > 0 ? '#86efac' : '#4ade80';
      [[18, gY - 10], [W - 36, gY - 12], [Math.round(W * 0.45), gY - 8]].forEach(([mx, my]) => {
        rPx(c, mx + 3, my + 4, 4, 7, '#cbd5e1');
        rPx(c, mx, my, 10, 5, '#6b21a8');
        rPx(c, mx + 2, my + 1, 2, 2, glow);
        rPx(c, mx + 6, my + 2, 2, 2, glow);
      });
      // Mossy flagstone cavern floor
      rPx(c, 0, gY, W, H - gY, '#14261e');
      rPx(c, 0, gY + 12, W, 24, '#1e3a2f');
      for (let x = 6; x < W; x += 24) {
        rPx(c, x, gY + 16, 18, 2, '#0b1713');
        rPx(c, x + 4, gY + 4, 5, 2, glow);
      }
      // Drifting glowing emerald spores
      motes.forEach(m => {
        m.x = (m.x + m.vx) % W;
        rPx(c, m.x, m.y + Math.sin(t * 2.2 + m.ph) * 4, 2, 2, 'rgba(74,222,128,0.65)');
      });
      return;
    }

    if (z === 'dung_sunmane') {
      // Sanctum of the Sun-King Temple Vault
      rPx(c, 0, 0, W, gY, '#261409');
      rPx(c, 0, 18, W, gY - 18, '#3b1e0c');
      // Central celestial sun-disc mural
      const cx = Math.round(W * 0.5);
      rPx(c, cx - 22, 14, 44, 44, '#5c2d0e');
      rPx(c, cx - 16, 20, 32, 32, '#92400e');
      rPx(c, cx - 10, 26, 20, 20, '#d97706');
      rPx(c, cx - 5, 31, 10, 10, Math.sin(t * 3) > 0 ? '#fef08a' : '#38bdf8');
      // Obsidian & gold temple pillars
      [14, W - 32].forEach(px => {
        rPx(c, px, 0, 18, gY + 2, '#1e293b');
        rPx(c, px + 3, 0, 5, gY + 2, '#334155');
        rPx(c, px - 2, 8, 22, 5, '#d4a246');
        rPx(c, px - 2, gY - 8, 22, 6, '#d4a246');
        for (let ry = 20; ry < gY - 16; ry += 12) rPx(c, px + 8, ry, 2, 4, '#38bdf8');
      });
      // Flickering golden braziers
      const fl = Math.round(Math.sin(t * 9) * 2);
      [42, W - 54].forEach(bx => {
        rPx(c, bx, gY - 16, 12, 16, '#92400e');
        rPx(c, bx - 2, gY - 18, 16, 4, '#d4a246');
        rPx(c, bx + 1, gY - 25 - fl, 10, 7 + fl, '#ea580c');
        rPx(c, bx + 3, gY - 23 - fl, 6, 5 + fl, '#fef08a');
      });
      // Polished sandstone & lapis-inlaid temple floor
      rPx(c, 0, gY, W, H - gY, '#854d0e');
      rPx(c, 0, gY, W, 6, '#d4a246');
      rPx(c, 0, gY + 14, W, 22, '#1e3a8a');
      rPx(c, 0, gY + 14, W, 2, '#facc15');
      rPx(c, 0, gY + 34, W, 2, '#facc15');
      for (let x = 10; x < W; x += 22) rPx(c, x, gY + 23, 8, 4, '#38bdf8');
      // Shimmering solar dust motes
      motes.forEach(m => {
        m.x = (m.x + m.vx * 0.9) % W;
        rPx(c, m.x, m.y + Math.sin(t * 2 + m.ph) * 3, 2, 2, 'rgba(254,240,138,0.6)');
      });
      return;
    }

    if (z === 'sunmane') {
      rPx(c, 0, 0, W, H * 0.28, '#0284c7');
      rPx(c, 0, H * 0.28, W, gY - H * 0.28, '#38bdf8');
      rPx(c, W - 32, 12, 16, 16, '#fef08a');
      const cx = (t * 5) % (W + 50);
      rPx(c, cx - 30, 16, 30, 7, '#f8fafc');
      rPx(c, ((cx + 95) % (W + 50)) - 30, 28, 36, 8, '#f8fafc');
      for (let x = 0; x < W; x += 6) {
        const mh = Math.round(12 + Math.sin(x * 0.05) * 8);
        rPx(c, x, gY - mh, 6, mh, '#64748b');
      }
      [22, W - 38].forEach(ox => {
        rPx(c, ox, gY - 38, 14, 40, '#d6b370');
        rPx(c, ox + 10, gY - 38, 4, 40, '#a16207');
        rPx(c, ox + 5, gY - 28, 3, 3, '#38bdf8');
      });
      rPx(c, 0, gY, W, H - gY, '#ca8a04');
      rPx(c, 0, gY, W, 12, '#84cc16');
      rPx(c, 0, gY + 18, W, 24, '#d6b370');
      for (let x = 8; x < W; x += 18) rPx(c, x + Math.sin(t * 2.5 + x), gY + 6, 2, 8, '#fde047');
    } else {
      rPx(c, 0, 0, W, H * 0.26, '#0f3d2e');
      rPx(c, 0, H * 0.26, W, gY - H * 0.26, '#1b5e3a');
      [30, W - 58].forEach(tx => {
        rPx(c, tx, 14, 24, gY - 12, '#4a3222');
        rPx(c, tx + 15, 14, 9, gY - 12, '#362216');
        rPx(c, tx - 22, 0, 68, 28, '#14532d');
        rPx(c, tx - 14, 4, 48, 15, '#16a34a');
        rPx(c, tx - 8, 6, 22, 6, '#4ade80');
      });
      rPx(c, 8, gY - 36, 15, 38, '#64748b');
      rPx(c, W * 0.48, gY - 26, 13, 28, '#64748b');
      rPx(c, 8, gY - 36, 5, 36, '#94a3b8');
      rPx(c, 8, gY - 36, 15, 5, '#22c55e');
      rPx(c, W * 0.48, gY - 26, 13, 4, '#22c55e');
      rPx(c, 0, gY, W, H - gY, '#1e6b34');
      rPx(c, 0, gY + 14, W, 24, '#c29b61');
      for (let x = 10; x < W; x += 24) rPx(c, x, gY + 22, 4, 2, '#a67f48');
      for (let x = 12; x < W; x += 22) rPx(c, x, gY + 4, 3, 6, '#4ade80');
      motes.forEach(m => {
        m.x = (m.x + m.vx) % W;
        rPx(c, m.x, m.y + Math.sin(t * 2 + m.ph) * 3, 2, 2, 'rgba(254,240,138,0.5)');
      });
    }
  }

    function buildPartyFormation(party, W, H, gY) {
    const n = party.length;
    const yTop = Math.max(10, gY - 22);
    const yBot = Math.min(H - 36, gY + 2);
    const xShift = W < 185 ? -4 : 0;
    let slots;

    if (n === 1) {
      slots = [{ x: 28, y: gY - 8 }];
    } else if (n === 2) {
      slots = [
        { x: 46 + xShift, y: Math.min(H - 36, gY - 2) },
        { x: 14 + xShift, y: Math.max(10, gY - 16) }
      ];
    } else if (n === 3) {
      slots = [
        { x: 50 + xShift, y: Math.min(H - 36, gY - 6) },
        { x: 14 + xShift, y: yTop },
        { x: 18 + xShift, y: yBot }
      ];
    } else {
      slots = [
        { x: 46 + xShift, y: Math.max(10, gY - 18) },
        { x: 52 + xShift, y: yBot },
        { x: 10 + xShift, y: yTop },
        { x: 16 + xShift, y: Math.min(H - 36, gY - 2) }
      ];
    }

    const prio = (cls) => (cls === 'vanguard' ? 0 : (cls === 'shadowblade' ? 1 : 2));
    const ordered = party.map((m, idx) => ({ m, idx }))
      .sort((a, b) => prio(a.m.cls) - prio(b.m.cls) || a.idx - b.idx);

    return ordered.map((entry, slotIdx) => {
      const sp = slots[slotIdx] || slots[slots.length - 1];
      return {
        m: entry.m,
        idx: entry.idx,
        bx: Math.max(4, Math.round(sp.x)),
        by: Math.round(sp.y)
      };
    }).sort((a, b) => a.by - b.by);
  }

  function drawBattleScene(t, bs) {
    const cv = document.getElementById('cvBattle');
    if (!cv || !cv.width) return;
    const c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    const W = cv.width, H = cv.height, gY = Math.round(H * 0.62);

    if (hAn.fl > 0) hAn.fl--;
    if (eAn.fl > 0) eAn.fl--;
    if (hAn.t > 0) {
      hAn.t--;
      hAn.x = hAn.st === 'atk' ? Math.sin((hAn.t / 16) * Math.PI) * 36 : -Math.sin((hAn.t / 12) * Math.PI) * 10;
      if (!hAn.t) hAn.x = 0;
    }
        if (bs.enHp > 0 && (eAn.st === 'dead' || eAn.st === 'die')) {
      eAn.st = 'idle';
      eAn.t = 0;
      eAn.x = 0;
      eAn.fl = 0;
    }
    if (eAn.t > 0) {
      eAn.t--;
      if (eAn.st === 'atk') {
        eAn.x = -Math.sin((eAn.t / 16) * Math.PI) * 32;
      } else if (eAn.st === 'hurt') {
        eAn.x = Math.sin((eAn.t / 12) * Math.PI) * 10;
      } else if (eAn.st === 'die') {
        eAn.x = 0;
      }
      if (!eAn.t) {
        eAn.x = 0;
        if (eAn.st === 'die') eAn.st = 'dead';
      }
    }

    Object.keys(pAn).forEach(id => {
      const a = pAn[id];
      if (a.fl > 0) a.fl--;
      if (a.t > 0) {
        a.t--;
        const prog = a.t / Math.max(1, a.maxT);
        a.x = a.st === 'atk' ? Math.sin(prog * Math.PI) * 44 : -Math.sin(prog * Math.PI) * 10;
        if (!a.t) a.x = 0;
      }
      if (a.t <= 0 && a.fl <= 0) delete pAn[id];
    });

    c.save();
    if (shake > 0) {
      shake--;
      c.translate(Math.round((Math.random() - 0.5) * 6), Math.round((Math.random() - 0.5) * 6));
    }

    const en = TB.DATA.ENEMIES[bs.enId] || TB.DATA.ENEMIES.gob_sneak;
    drawBattleBg(c, W, H, en.z, t);

    const ex = Math.round(W - 68 + eAn.x);
    const ey = Math.round(gY - 10 + Math.sin(t * 3.5 + 1) * 1.5);
    const oc = bs.overcook || { pct: 0, col: '#fef08a' };

    if (Array.isArray(bs.party) && bs.party.length > 0) {
      // FULL-PARTY DUNGEON / RAID FORMATION
      const placed = buildPartyFormation(bs.party, W, H, gY);
      const aliveNodes = [];

      placed.forEach(({ m, idx, bx, by }) => {
        const a = pAn[m.id] || { x: 0, fl: 0 };
        const hx = Math.round(bx + a.x);
        const hy = Math.round(by + (m.alive ? Math.sin(t * 3.5 + idx * 1.2) * 1.4 : 0));
        pPos[m.id] = { x: hx + 16, y: hy + 16, topY: hy };
        if (m.alive) aliveNodes.push({ x: hx + 15, y: by + 32 });
      });

      // Draw glowing team combo link between living heroes while channeling/ready
      if ((bs.cast || bs.banked) && aliveNodes.length >= 2) {
        c.save();
        c.strokeStyle = bs.banked ? oc.col : (bs.trinity ? '#fef08a' : '#f59e0b');
        c.globalAlpha = 0.35 + Math.sin(t * 8) * 0.2;
        c.lineWidth = bs.trinity ? 2 : 1.5;
        c.beginPath();
        aliveNodes.forEach((pt, i) => {
          if (i === 0) c.moveTo(pt.x, pt.y);
          else c.lineTo(pt.x, pt.y);
        });
        if (aliveNodes.length >= 3) c.closePath();
        c.stroke();
        c.restore();
      }

      placed.forEach(({ m, idx, bx, by }) => {
        const a = pAn[m.id] || { x: 0, fl: 0 };
        const hx = Math.round(bx + a.x);
        const hy = Math.round(by + (m.alive ? Math.sin(t * 3.5 + idx * 1.2) * 1.4 : 0));

        if (!m.alive) {
          // Compact 16-bit stone marker for KO'd party members
          rPx(c, hx + 6, by + 31, 18, 4, 'rgba(0,0,0,0.32)');
          outBox(c, hx + 9, by + 19, 12, 13, '#475569', '#94a3b8');
          outBox(c, hx + 11, by + 16, 8, 4, '#475569', '#94a3b8');
          rPx(c, hx + 14, by + 20, 2, 7, '#1e293b');
          rPx(c, hx + 12, by + 22, 6, 2, '#1e293b');
          return;
        }

        rPx(c, hx + 4, by + 32, 22, 4, 'rgba(0,0,0,0.36)');

        if (bs.cast || bs.banked) {
          c.strokeStyle = bs.banked ? oc.col : '#f59e0b';
          c.lineWidth = 1.5;
          c.strokeRect(hx + 1, by + 29, 28, 7);
          if (bs.banked && oc.pct > 0 && Math.random() < (oc.pct >= 50 ? 0.3 : 0.14)) {
            parts.push({
              x: hx + 4 + Math.random() * 22,
              y: hy + 26,
              vx: (Math.random() - 0.5) * 0.4,
              vy: -0.7 - Math.random() * 0.8,
              l: 20,
              c: oc.col,
              sz: 2
            });
          }
        }

        if (m.shld > 0) {
          c.strokeStyle = 'rgba(56,189,248,0.88)';
          c.lineWidth = 1.5;
          c.strokeRect(hx - 1, hy - 1, 32, 36);
        }

        drawHero(c, hx, hy, 2, {
          gender: m.gender,
          race: m.race,
          cls: m.cls,
          tiers: m.tiers
        });
        if (a.fl > 0) rPx(c, hx, hy, 30, 34, 'rgba(255,255,255,0.55)');
      });
    } else {
      // SOLO QUEST / ZONE PATROL RENDERING
      const hx = Math.round(28 + hAn.x);
      const hy = Math.round(gY - 8 + Math.sin(t * 3.5) * 1.5);

      rPx(c, hx + 4, gY + 28, 24, 5, 'rgba(0,0,0,0.38)');

      if (bs.cast || bs.banked) {
        c.strokeStyle = bs.banked ? oc.col : '#f59e0b';
        c.lineWidth = 2;
        c.strokeRect(hx, gY + 26, 32, 8);
        if (bs.banked && oc.pct > 0 && Math.random() < (oc.pct >= 50 ? 0.45 : 0.22)) {
          parts.push({
            x: hx + 4 + Math.random() * 24,
            y: hy + 26,
            vx: (Math.random() - 0.5) * 0.4,
            vy: -0.8 - Math.random() * 0.9,
            l: 22,
            c: oc.col,
            sz: 2
          });
        }
      }

      if (bs.shld > 0) {
        c.strokeStyle = 'rgba(56,189,248,0.88)';
        c.lineWidth = 2;
        c.strokeRect(hx - 2, hy - 2, 36, 40);
      }

      drawHero(c, hx, hy, 2, {
        gender: bs.gender,
        race: bs.race,
        cls: bs.cls,
        tiers: bs.tiers
      });
      if (hAn.fl > 0) rPx(c, hx, hy, 32, 36, 'rgba(255,255,255,0.55)');
    }

        const enScale = en.boss ? 2.4 : 2;
    const enBox = en.boss ? 40 : 32;
    const enBaseY = Math.round(gY - 10) - (en.boss ? 6 : 0);

    if (eAn.st === 'die') {
      const prog = 1 - (eAn.t / Math.max(1, eAn.maxT));
      const shudder = prog < 0.35;
      const sinkProg = shudder ? 0 : (prog - 0.35) / 0.65;
      const jx = Math.round(Math.sin(eAn.t * 2.4) * (shudder ? 3 : 1.5 * (1 - sinkProg)));
      const sinkY = Math.round(sinkProg * (en.boss ? 44 : 36));
      const alpha = shudder ? 1 : Math.max(0, 1 - sinkProg * 1.05);

      const fullShW = en.boss ? 34 : 26;
      const shW = Math.round(fullShW * (1 - sinkProg * 0.85));
      if (shW > 2) {
        rPx(c, ex + 4 + Math.round((fullShW - shW) / 2), gY + 28, shW, 5, `rgba(0,0,0,${(0.38 * (1 - sinkProg)).toFixed(2)})`);
      }

      const blinkHide = !shudder && sinkProg > 0.25 && (eAn.t % 4 < 2);
      if (!blinkHide && alpha > 0.02) {
        c.save();
        c.beginPath();
        c.rect(0, 0, W, gY + 29);
        c.clip();
        c.globalAlpha = alpha;
        drawEnemy(c, ex + jx, enBaseY + sinkY, enScale, en.sp);
        if (shudder && (eAn.t % 6 < 3)) {
          rPx(c, ex + jx, enBaseY + sinkY, enBox, enBox, eAn.t % 12 < 6 ? 'rgba(255,255,255,0.65)' : 'rgba(239,68,68,0.45)');
        }
        c.restore();
      }

      if (eAn.t === Math.round(eAn.maxT * 0.65)) {
        spawnParts(ex + enBox / 2, enBaseY + enBox / 2, en.boss ? '#facc15' : '#f8fafc', en.boss ? 22 : 14);
      }
      if (!shudder && eAn.t % 3 === 0) {
        const puffCol = en.boss
          ? (Math.random() < 0.5 ? '#fde047' : '#f8fafc')
          : (Math.random() < 0.5 ? '#cbd5e1' : '#f87171');
        parts.push({
          x: ex + 4 + Math.random() * (enBox - 8),
          y: gY + 24,
          vx: (Math.random() - 0.5) * 0.9,
          vy: -0.8 - Math.random() * 1.1,
          l: 22,
          c: puffCol,
          sz: en.boss ? 3 : 2
        });
      }
      if (eAn.t === 4) {
        spawnParts(ex + enBox / 2, gY + 20, '#fef08a', en.boss ? 26 : 16);
      }
    } else if (eAn.st !== 'dead' && (bs.enHp > 0 || bs.dying)) {
      rPx(c, ex + 4, gY + 28, en.boss ? 34 : 26, 5, 'rgba(0,0,0,0.38)');
      drawEnemy(c, ex, ey - (en.boss ? 6 : 0), enScale, en.sp);
      if (eAn.fl > 0) {
        rPx(c, ex, ey - (en.boss ? 6 : 0), enBox, enBox, 'rgba(255,255,255,0.55)');
      }
    }

    parts = parts.filter(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.06;
      p.l--;
      rPx(c, p.x, p.y, p.sz, p.sz, p.c);
      return p.l > 0;
    });

    floats = floats.filter(f => {
      f.y -= 0.5;
      f.l--;
      c.font = f.big ? 'bold 12px monospace' : 'bold 10px monospace';
      c.fillStyle = '#000';
      c.fillText(f.t, Math.round(f.x) + 1, Math.round(f.y) + 1);
      c.fillStyle = f.c;
      c.fillText(f.t, Math.round(f.x), Math.round(f.y));
      return f.l > 0;
    });

    c.restore();
  }

  /* =====================================================================
     9. MAIN RENDER LOOP
  ===================================================================== */
  function startLoop(getFrameState) {
    function tick() {
      aT += 0.032;
      const fs = getFrameState();
      if (fs.scr === 'create') drawCreateScene(aT, fs.draft);
      else if (fs.scr === 'tavern') drawTavernScene(aT, fs.tavern);
      else if (fs.scr === 'battle') drawBattleScene(aT, fs.battle);
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

    TB.ART = {
    rPx,
    syncCanvasSize,
    syncAllCanvases,
    drawIcon,
    drawHero,
    drawEnemy,
    drawHeroPort,
    drawEnemyPort,
    drawHeroPreview,
    spawnParts,
    addFloat,
    addTavFloat,
    animHero,
    animPartyHero,
    getPartyPos,
    resetPartyAnims,
    animEnemy,
    setShake,
    getTavernHit,
    startLoop
  };
})();