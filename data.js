window.TB = window.TB || {};

TB.DATA = {
  SAVE_KEY: 'timerBattles_v12_roster',
  LEGACY_SAVE_KEY: 'timerBattles_v11',
  LEVEL_CAP: 60,
  MAX_PARTY: 4,
  RECRUIT_LVLS: [1, 3, 6, 9],
  SLOTS: ['weapon', 'armor', 'legs', 'helm', 'trinket'],

  NAMES: {
    male: {
      human:  ['Aldric', 'Gareth', 'Roland', 'Cedric'],
      dwarf:  ['Thane', 'Torin', 'Bram', 'Durin'],
      elf:    ['Kaelen', 'Theron', 'Aelar', 'Faelar'],
      orc:    ['Grommash', 'Durok', 'Kragg', 'Nazgrel'],
      undead: ['Morgath', 'Vesper', 'Malakor', 'Dorian']
    },
    female: {
      human:  ['Elara', 'Isolde', 'Rowena', 'Aveline'],
      dwarf:  ['Helga', 'Astrid', 'Freya', 'Brynja'],
      elf:    ['Lyra', 'Sylva', 'Elowen', 'Lirael'],
      orc:    ['Draka', 'Garona', 'Shagra', 'Geyah'],
      undead: ['Sylvanas', 'Lilith', 'Nyx', 'Vespera']
    }
  },

  RACES: {
    human: {
      id: 'human', name: 'Human', ic: '🧑',
      pass: 'Versatile',
      desc: '+10% XP & Gold earned from battles & quests.',
      skin: '#f3c7a2', skinS: '#cf9972', hair: '#6e3b16', eye: '#140f1c'
    },
    dwarf: {
      id: 'dwarf', name: 'Dwarf', ic: '🧔',
      pass: 'Stoneform',
      desc: '+15% Max HP & +2 Base DEF.',
      skin: '#eab085', skinS: '#c28458', hair: '#b45309', eye: '#140f1c'
    },
    elf: {
      id: 'elf', name: 'Elf', ic: '🧝',
      pass: 'Quickstep',
      desc: '+4 Speed (Init) & +8% Crit Chance.',
      skin: '#fce5c8', skinS: '#d9b68f', hair: '#fde047', eye: '#38bdf8'
    },
    orc: {
      id: 'orc', name: 'Orc', ic: '👹',
      pass: 'Blood Fury',
      desc: '+12% Attack Power on all strikes.',
      skin: '#65a30d', skinS: '#3f6212', hair: '#1c1917', eye: '#ef4444'
    },
    undead: {
      id: 'undead', name: 'Undead', ic: '💀',
      pass: 'Will of the Forsaken',
      desc: '+5% Lifesteal on attacks & 30% less ambush DMG.',
      skin: '#cbd5e1', skinS: '#94a3b8', hair: '#334155', eye: '#fef08a'
    }
  },

  CLASSES: {
    shadowblade: {
      id: 'shadowblade', name: 'Shadowblade',
      role: 'Combo Points (5) • Bleed',
      desc: 'Starts with Quick Jab & Feint; evolves into Shadowstep Strike & Crimson Flurry.',
      hp: 115, atk: 16, def: 2, crit: 15, spd: 2,
      armor: '#334155', trim: '#b91c1c', cloak: '#4c1d24'
    },
    vanguard: {
      id: 'vanguard', name: 'Vanguard',
      role: 'Shields & Thorns • -40% Hvy',
      desc: "Starts with Pommel Tap & Brace; evolves into Titan Slam & Avatar's Judgment.",
      hp: 150, atk: 14, def: 5, crit: 10, spd: 0,
      armor: '#475569', trim: '#d4a246', cloak: '#1e3a8a'
    },
        archmage: {
      id: 'archmage', name: 'Archmage',
      role: 'Arcane Surge (3) • Burn',
      desc: 'Starts with Spark & Minor Ward; evolves into Pyroblast & Time Warp Nova.',
      hp: 100, atk: 19, def: 1, crit: 13, spd: 1,
      armor: '#312e81', trim: '#a855f7', cloak: '#4c1d95'
    },
    priest: {
      id: 'priest', name: 'Priest',
      role: 'Faith (3) • Party Heals & Shields',
      desc: 'Starts with Smite & Minor Mend; evolves into Holy Nova & Divine Hymn.',
      hp: 120, atk: 15, def: 3, crit: 12, spd: 1,
      armor: '#f1f5f9', trim: '#eab308', cloak: '#b45309'
    }
  },

  STARTER_BY_CLS: {
    shadowblade: [
      { id: 'st_w', slot: 'weapon',  name: 'Rusty Shiv',         rar: 'common', tier: 0, price: 10, atk: 2, def: 0, crit: 1, hp: 0 },
      { id: 'st_a', slot: 'armor',   name: 'Patched Jerkin',     rar: 'common', tier: 0, price: 10, atk: 0, def: 2, crit: 0, hp: 8 },
      { id: 'st_l', slot: 'legs',    name: 'Worn Trousers',      rar: 'common', tier: 0, price: 10, atk: 0, def: 1, crit: 0, hp: 6 },
      { id: 'st_h', slot: 'helm',    name: 'Frayed Hood',        rar: 'common', tier: 0, price: 10, atk: 0, def: 1, crit: 1, hp: 4 },
      { id: 'st_t', slot: 'trinket', name: 'Cracked Pebble',     rar: 'common', tier: 0, price: 10, atk: 1, def: 0, crit: 0, hp: 4 }
    ],
    vanguard: [
      { id: 'st_w', slot: 'weapon',  name: 'Chipped Shortsword', rar: 'common', tier: 0, price: 10, atk: 2, def: 0, crit: 0, hp: 0 },
      { id: 'st_a', slot: 'armor',   name: 'Dented Hauberk',     rar: 'common', tier: 0, price: 10, atk: 0, def: 3, crit: 0, hp: 10 },
      { id: 'st_l', slot: 'legs',    name: 'Stitched Greaves',   rar: 'common', tier: 0, price: 10, atk: 0, def: 2, crit: 0, hp: 6 },
      { id: 'st_h', slot: 'helm',    name: 'Iron Cap',           rar: 'common', tier: 0, price: 10, atk: 0, def: 1, crit: 0, hp: 5 },
      { id: 'st_t', slot: 'trinket', name: 'Tin Medallion',      rar: 'common', tier: 0, price: 10, atk: 0, def: 1, crit: 0, hp: 5 }
    ],
        archmage: [
      { id: 'st_w', slot: 'weapon',  name: 'Gnarled Twig',       rar: 'common', tier: 0, price: 10, atk: 3, def: 0, crit: 0, hp: 0 },
      { id: 'st_a', slot: 'armor',   name: 'Threadbare Robe',    rar: 'common', tier: 0, price: 10, atk: 0, def: 1, crit: 0, hp: 8 },
      { id: 'st_l', slot: 'legs',    name: 'Linen Slacks',       rar: 'common', tier: 0, price: 10, atk: 0, def: 1, crit: 0, hp: 5 },
      { id: 'st_h', slot: 'helm',    name: 'Apprentice Cowl',    rar: 'common', tier: 0, price: 10, atk: 1, def: 1, crit: 1, hp: 4 },
      { id: 'st_t', slot: 'trinket', name: 'Dull Glass Bead',    rar: 'common', tier: 0, price: 10, atk: 1, def: 0, crit: 1, hp: 3 }
    ],
    priest: [
      { id: 'st_w', slot: 'weapon',  name: 'Wooden Crozier',     rar: 'common', tier: 0, price: 10, atk: 2, def: 0, crit: 1, hp: 0 },
      { id: 'st_a', slot: 'armor',   name: 'Acolyte Vestments',  rar: 'common', tier: 0, price: 10, atk: 0, def: 2, crit: 0, hp: 9 },
      { id: 'st_l', slot: 'legs',    name: 'Simple Cassock',     rar: 'common', tier: 0, price: 10, atk: 0, def: 1, crit: 0, hp: 7 },
      { id: 'st_h', slot: 'helm',    name: 'Cloth Circlet',      rar: 'common', tier: 0, price: 10, atk: 0, def: 1, crit: 1, hp: 5 },
      { id: 'st_t', slot: 'trinket', name: 'Carved Prayer Bead', rar: 'common', tier: 0, price: 10, atk: 1, def: 0, crit: 0, hp: 5 }
    ]
  },

  TIMERS: {
    workout: [
      { s: 30,   fs: 3,  m: 1.0 },
      { s: 45,   fs: 5,  m: 1.0 },
      { s: 60,   fs: 8,  m: 1.0 },
      { s: 90,   fs: 12, m: 1.0 }
    ],
    focus: [
      { s: 300,  fs: 3,  m: 2.0 },
      { s: 900,  fs: 5,  m: 2.5 },
      { s: 1500, fs: 8,  m: 3.1 },
      { s: 2700, fs: 12, m: 3.8 }
    ]
  },

  EVOLUTIONS: {
    shadowblade: [
      [
        { name: 'Quick Jab',         sh: 'Jab',    ic: 'shiv',   mult: 1.05, cp: 1, desc: 'Simple poke. +1 Combo Pt.' },
        { name: 'Serrated Slash',    sh: 'Slash',  ic: 'dagger', mult: 1.28, cp: 1, bleed: 2, desc: '+1 CP & applies Bleed (2 rnds).' },
        { name: 'Shadowstep Strike', sh: 'ShdStp', ic: 'sblade', mult: 1.62, cp: 2, bleed: 3, desc: '+2 CP, heavy Bleed & shadow burst!' }
      ],
      [
        { name: 'Feint',             sh: 'Feint',  ic: 'sand',   mult: 0.78, cp: 1, weak: 1, desc: '+1 CP. Weakens foe (-20% DMG).' },
        { name: 'Smoke Veil',        sh: 'Smoke',  ic: 'smoke',  mult: 0.98, cp: 1, weak: 2, shld: 28, desc: '+1 CP, Shield & Weaken (2 rnds).' },
        { name: 'Phantom Cloak',     sh: 'Phantm', ic: 'smoke',  mult: 1.25, cp: 2, weak: 2, shld: 54, desc: '+2 CP, heavy Shield & Weaken!' }
      ],
      [
        { name: 'Low Blow',          sh: 'LowBlw', ic: 'dagger', mult: 1.45, finCp: 0.25, desc: 'Spends CP for solid damage.' },
        { name: 'Kidney Gouge',      sh: 'Gouge',  ic: 'dagger', mult: 1.80, finCp: 0.35, weak: 2, desc: 'Spends CP + Weakens foe!' },
        { name: 'Eviscerate',        sh: 'Evisc',  ic: 'sblade', mult: 2.25, finCp: 0.46, exec: true, desc: 'Lethal Execute (+30% <40% HP)!' }
      ],
      [
        { name: 'Focus Breath',      sh: 'Breath', ic: 'shiv',   mult: 1.75, heal: 14, finCp: 0.25, desc: 'Spends CP + minor Heal.' },
        { name: 'Poisoned Edge',     sh: 'Poison', ic: 'dagger', mult: 2.20, finCp: 0.38, bleed: 3, desc: 'Spends CP + toxic Bleed (3 rnds).' },
        { name: 'Crimson Flurry',    sh: 'Flurry', ic: 'sblade', mult: 2.75, finCp: 0.50, bleed: 3, healPct: 0.12, desc: 'Vampiric shadow barrage!' }
      ]
    ],
    vanguard: [
      [
        { name: 'Pommel Tap',        sh: 'Pommel', ic: 'sword',   mult: 1.05, shld: 18, desc: 'Basic tap + small Shield.' },
        { name: 'Shield Bash',       sh: 'Bash',   ic: 'buckler', mult: 1.32, shld: 36, weak: 1, desc: 'Bash + Shield + Weakens foe.' },
        { name: 'Titan Slam',        sh: 'Titan',  ic: 'aegis',   mult: 1.65, shld: 58, weak: 2, desc: 'Earth-rattling slam + heavy Shield!' }
      ],
      [
        { name: 'Brace',             sh: 'Brace',  ic: 'buckler', mult: 0.65, shld: 36, desc: 'Defensive stance + Shield.' },
        { name: 'Iron Guard',        sh: 'Guard',  ic: 'buckler', mult: 0.90, shld: 64, heal: 16, desc: 'Heavy Shield + self Heal.' },
        { name: 'Bulwark Aegis',     sh: 'Aegis',  ic: 'aegis',   mult: 1.15, shld: 96, heal: 36, desc: 'Golden Aegis Shield + big Heal!' }
      ],
      [
        { name: 'Heavy Chop',        sh: 'Chop',   ic: 'sword',   mult: 1.45, shld: 14, desc: 'Reliable chop + light Shield.' },
        { name: 'Cleave',            sh: 'Cleave', ic: 'gsword',  mult: 1.85, shld: 26, bleed: 2, desc: 'Brutal cleave + Bleed (2 rnds).' },
        { name: "Executioner's Arc", sh: 'Exec',   ic: 'gsword',  mult: 2.30, shld: 42, exec: true, desc: 'Execute arc (+30% <40% HP)!' }
      ],
      [
        { name: 'Catch Breath',      sh: 'Breath', ic: 'buckler', mult: 1.75, heal: 20, desc: 'Steady strike + Heal.' },
        { name: 'Second Wind',       sh: '2ndWnd', ic: 'gsword',  mult: 2.25, shld: 42, healPct: 0.15, desc: 'Heavy strike + 15% Max HP Heal.' },
        { name: "Avatar's Judgment", sh: 'Avatar', ic: 'aegis',   mult: 2.82, shld: 70, healPct: 0.22, desc: 'Colossal titan smash + 22% Heal!' }
      ]
    ],
    archmage: [
      [
        { name: 'Spark',             sh: 'Spark',  ic: 'spark', mult: 1.05, surge: 1, desc: 'Tiny spark. +1 Arcane Surge.' },
        { name: 'Arcane Bolt',       sh: 'Bolt',   ic: 'bolt',  mult: 1.34, surge: 1, desc: 'Focused bolt. +1 Arcane Surge.' },
        { name: 'Starfall Lance',    sh: 'Starfl', ic: 'bolt',  mult: 1.68, surge: 2, desc: 'Celestial lance! +2 Surge!' }
      ],
      [
        { name: 'Minor Ward',        sh: 'Ward',   ic: 'frost', mult: 0.82, surge: 1, shld: 24, desc: 'Light Ward + 1 Surge.' },
        { name: 'Frost Barrier',     sh: 'Frost',  ic: 'ward',  mult: 1.05, surge: 1, shld: 52, weak: 1, desc: 'Ice Shield + Chill (-20% DMG).' },
        { name: 'Prismatic Shield',  sh: 'Prism',  ic: 'ward',  mult: 1.42, surge: 2, shld: 84, weak: 2, desc: 'Radiant barrier + 2 Surge!' }
      ],
      [
        { name: 'Ember',             sh: 'Ember',  ic: 'ember', mult: 1.40, surge: 1, desc: 'Small flame toss. +1 Surge.' },
        { name: 'Fireball',          sh: 'Firebl', ic: 'fire',  mult: 1.85, surge: 1, burn: 2, desc: 'Fiery blast + Burn (2 rnds).' },
        { name: 'Pyroblast',         sh: 'Pyro',   ic: 'pyro',  mult: 2.40, surge: 2, burn: 3, critB: 15, desc: 'Cataclysmic blazing crit!' }
      ],
      [
        { name: 'Meditate',          sh: 'Medit',  ic: 'spark', mult: 1.75, finSurge: 0.28, heal: 14, desc: 'Spends Surge + light Heal.' },
        { name: 'Mana Surge',        sh: 'Surge',  ic: 'bolt',  mult: 2.28, finSurge: 0.40, shld: 36, desc: 'Spends Surge + Arcane Shield.' },
        { name: 'Time Warp Nova',    sh: 'Nova',   ic: 'pyro',  mult: 2.88, finSurge: 0.54, burn: 3, critB: 18, desc: 'Reality-warping arcane nova!' }
      ]
    ],
    priest: [
      [
        { name: 'Smite',               sh: 'Smite',  ic: 'smite',   mult: 1.05, faith: 1, desc: 'Radiant bolt. +1 Faith.' },
        { name: 'Holy Fire',           sh: 'HlyFir', ic: 'hfire',   mult: 1.32, faith: 1, burn: 2, desc: '+1 Faith & searing Burn (2 rnds).' },
        { name: 'Penance',             sh: 'Penanc', ic: 'holy',    mult: 1.64, faith: 2, burn: 2, heal: 24, desc: '+2 Faith, Burn & Party Heal!' }
      ],
      [
        { name: 'Minor Mend',          sh: 'Mend',   ic: 'mend',    mult: 0.78, faith: 1, shld: 24, heal: 12, desc: '+1 Faith, Holy Shield & light Heal.' },
        { name: 'Sacred Ward',         sh: 'SWard',  ic: 'hshield', mult: 1.00, faith: 1, shld: 56, heal: 22, weak: 1, desc: '+1 Faith, Party Shield, Heal & Weaken.' },
        { name: 'Divine Sanctuary',    sh: 'Sanct',  ic: 'hshield', mult: 1.30, faith: 2, shld: 92, heal: 40, weak: 2, desc: '+2 Faith, massive Party Shield & Heal!' }
      ],
      [
        { name: 'Radiant Flash',       sh: 'Flash',  ic: 'smite',   mult: 1.42, faith: 1, heal: 10, desc: 'Bright burst. +1 Faith & minor Heal.' },
        { name: 'Searing Light',       sh: 'Sear',   ic: 'hfire',   mult: 1.82, faith: 1, burn: 2, weak: 1, desc: '+1 Faith, Burn & Weakens foe!' },
        { name: 'Holy Nova',           sh: 'HlyNov', ic: 'holy',    mult: 2.30, faith: 2, healPct: 0.14, critB: 12, desc: '+2 Faith, radiant crit & 14% Party Heal!' }
      ],
      [
        { name: 'Prayer of Light',     sh: 'Prayer', ic: 'mend',    mult: 1.72, finFaith: 0.25, heal: 22, shld: 18, desc: 'Spends Faith for DMG, Heal & Shield.' },
        { name: 'Radiant Benediction', sh: 'Bened',  ic: 'holy',    mult: 2.20, finFaith: 0.36, healPct: 0.16, shld: 40, desc: 'Spends Faith for big Party Heal & Shield!' },
        { name: 'Divine Hymn',         sh: 'Hymn',   ic: 'holy',    mult: 2.75, finFaith: 0.48, healPct: 0.25, shld: 68, desc: 'Spends Faith: 25% Party Heal & grand Shield!' }
      ]
    ]
  },

  TALENTS: {
    shadowblade: [
      { id: 'sb_e0a', t: 1, req: 0, max: 1, slot: 0, evo: 1, ic: '🗡️', name: 'Serrated Slash',    desc: 'Quick Jab → Serrated Slash (+Bleed).' },
      { id: 'sb_e1a', t: 1, req: 0, max: 1, slot: 1, evo: 1, ic: '🌫️', name: 'Smoke Veil',        desc: 'Feint → Smoke Veil (+Shield).' },
      { id: 'sb_p1',  t: 1, req: 0, max: 2, ic: '🎯', name: 'Keen Edge',         desc: '+6% ATK & +3% Crit / rank.' },
      { id: 'sb_e2a', t: 2, req: 2, max: 1, slot: 2, evo: 1, ic: '🩸', name: 'Kidney Gouge',      desc: 'Low Blow → Kidney Gouge.' },
      { id: 'sb_e3a', t: 2, req: 2, max: 1, slot: 3, evo: 1, ic: '☠️', name: 'Poisoned Edge',     desc: 'Focus Breath → Poisoned Edge.' },
      { id: 'sb_p2',  t: 2, req: 2, max: 2, ic: '🎲', name: 'Quick Reflexes',    desc: '+3 Speed & +8% Max HP / rank.' },
      { id: 'sb_e0b', t: 3, req: 4, max: 1, slot: 0, evo: 2, pre: 'sb_e0a', ic: '⚡', name: 'Shadowstep Strike', desc: 'CAPSTONE: Serrated Slash → Shadowstep.' },
      { id: 'sb_e1b', t: 3, req: 4, max: 1, slot: 1, evo: 2, pre: 'sb_e1a', ic: '💨', name: 'Phantom Cloak',     desc: 'CAPSTONE: Smoke Veil → Phantom Cloak.' },
      { id: 'sb_e2b', t: 4, req: 6, max: 1, slot: 2, evo: 2, pre: 'sb_e2a', ic: '💀', name: 'Eviscerate',        desc: 'CAPSTONE: Kidney Gouge → Eviscerate.' },
      { id: 'sb_e3b', t: 4, req: 6, max: 1, slot: 3, evo: 2, pre: 'sb_e3a', ic: '🔥', name: 'Crimson Flurry',    desc: 'CAPSTONE: Poisoned Edge → Crimson Flurry.' }
    ],
    vanguard: [
      { id: 'vg_e0a', t: 1, req: 0, max: 1, slot: 0, evo: 1, ic: '🛡️', name: 'Shield Bash',       desc: 'Pommel Tap → Shield Bash.' },
      { id: 'vg_e1a', t: 1, req: 0, max: 1, slot: 1, evo: 1, ic: '🔰', name: 'Iron Guard',        desc: 'Brace → Iron Guard (+Heal).' },
      { id: 'vg_p1',  t: 1, req: 0, max: 2, ic: '❤️', name: 'Toughness',         desc: '+10% Max HP & +2 DEF / rank.' },
      { id: 'vg_e2a', t: 2, req: 2, max: 1, slot: 2, evo: 1, ic: '🪓', name: 'Cleave',            desc: 'Heavy Chop → Cleave (+Bleed).' },
      { id: 'vg_e3a', t: 2, req: 2, max: 1, slot: 3, evo: 1, ic: '💚', name: 'Second Wind',       desc: 'Catch Breath → Second Wind.' },
      { id: 'vg_p2',  t: 2, req: 2, max: 2, ic: '💪', name: 'Battle Hardened',   desc: '+8% ATK & +2 Speed / rank.' },
      { id: 'vg_e0b', t: 3, req: 4, max: 1, slot: 0, evo: 2, pre: 'vg_e0a', ic: '⚜️', name: 'Titan Slam',        desc: 'CAPSTONE: Shield Bash → Titan Slam.' },
      { id: 'vg_e1b', t: 3, req: 4, max: 1, slot: 1, evo: 2, pre: 'vg_e1a', ic: '✨', name: 'Bulwark Aegis',     desc: 'CAPSTONE: Iron Guard → Bulwark Aegis.' },
      { id: 'vg_e2b', t: 4, req: 6, max: 1, slot: 2, evo: 2, pre: 'vg_e2a', ic: '⚔️', name: "Executioner's Arc", desc: "CAPSTONE: Cleave → Executioner's Arc." },
      { id: 'vg_e3b', t: 4, req: 6, max: 1, slot: 3, evo: 2, pre: 'vg_e3a', ic: '👑', name: "Avatar's Judgment", desc: "CAPSTONE: Second Wind → Avatar's Judgment." }
    ],
    archmage: [
      { id: 'am_e0a', t: 1, req: 0, max: 1, slot: 0, evo: 1, ic: '✨', name: 'Arcane Bolt',       desc: 'Spark → Arcane Bolt.' },
      { id: 'am_e1a', t: 1, req: 0, max: 1, slot: 1, evo: 1, ic: '❄️', name: 'Frost Barrier',     desc: 'Minor Ward → Frost Barrier.' },
      { id: 'am_p1',  t: 1, req: 0, max: 2, ic: '🔮', name: 'Arcane Mind',       desc: '+7% ATK & +4% Crit / rank.' },
      { id: 'am_e2a', t: 2, req: 2, max: 1, slot: 2, evo: 1, ic: '🔥', name: 'Fireball',          desc: 'Ember → Fireball (+Burn).' },
      { id: 'am_e3a', t: 2, req: 2, max: 1, slot: 3, evo: 1, ic: '💫', name: 'Mana Surge',        desc: 'Meditate → Mana Surge.' },
      { id: 'am_p2',  t: 2, req: 2, max: 2, ic: '⏳', name: 'Arcane Haste',      desc: '+3 Speed & +8% Max HP / rank.' },
      { id: 'am_e0b', t: 3, req: 4, max: 1, slot: 0, evo: 2, pre: 'am_e0a', ic: '🌟', name: 'Starfall Lance',    desc: 'CAPSTONE: Arcane Bolt → Starfall Lance.' },
      { id: 'am_e1b', t: 3, req: 4, max: 1, slot: 1, evo: 2, pre: 'am_e1a', ic: '🧊', name: 'Prismatic Shield',  desc: 'CAPSTONE: Frost Barrier → Prismatic Shield.' },
      { id: 'am_e2b', t: 4, req: 6, max: 1, slot: 2, evo: 2, pre: 'am_e2a', ic: '☀️', name: 'Pyroblast',         desc: 'CAPSTONE: Fireball → Pyroblast.' },
            { id: 'am_e3b', t: 4, req: 6, max: 1, slot: 3, evo: 2, pre: 'am_e3a', ic: '🌀', name: 'Time Warp Nova',    desc: 'CAPSTONE: Mana Surge → Time Warp Nova.' }
    ],
    priest: [
      { id: 'pr_e0a', t: 1, req: 0, max: 1, slot: 0, evo: 1, ic: '🔥', name: 'Holy Fire',           desc: 'Smite → Holy Fire (+Burn).' },
      { id: 'pr_e1a', t: 1, req: 0, max: 1, slot: 1, evo: 1, ic: '🛡️', name: 'Sacred Ward',         desc: 'Minor Mend → Sacred Ward (+Party Shield).' },
      { id: 'pr_p1',  t: 1, req: 0, max: 2, ic: '✨', name: 'Devotion',            desc: '+7% ATK & +8% Max HP / rank.' },
      { id: 'pr_e2a', t: 2, req: 2, max: 1, slot: 2, evo: 1, ic: '☀️', name: 'Searing Light',       desc: 'Radiant Flash → Searing Light (+Weaken).' },
      { id: 'pr_e3a', t: 2, req: 2, max: 1, slot: 3, evo: 1, ic: '💛', name: 'Radiant Benediction', desc: 'Prayer of Light → Radiant Benediction.' },
      { id: 'pr_p2',  t: 2, req: 2, max: 2, ic: '🕊️', name: 'Grace',               desc: '+3 Speed & +2 DEF / rank.' },
      { id: 'pr_e0b', t: 3, req: 4, max: 1, slot: 0, evo: 2, pre: 'pr_e0a', ic: '⚡', name: 'Penance',             desc: 'CAPSTONE: Holy Fire → Penance (+Heal).' },
      { id: 'pr_e1b', t: 3, req: 4, max: 1, slot: 1, evo: 2, pre: 'pr_e1a', ic: '⛪', name: 'Divine Sanctuary',    desc: 'CAPSTONE: Sacred Ward → Divine Sanctuary.' },
      { id: 'pr_e2b', t: 4, req: 6, max: 1, slot: 2, evo: 2, pre: 'pr_e2a', ic: '🌟', name: 'Holy Nova',           desc: 'CAPSTONE: Searing Light → Holy Nova.' },
      { id: 'pr_e3b', t: 4, req: 6, max: 1, slot: 3, evo: 2, pre: 'pr_e3a', ic: '👑', name: 'Divine Hymn',         desc: 'CAPSTONE: Radiant Benediction → Divine Hymn.' }
    ]
  },

  FOOD: [
    { id: 'ale',   name: 'Spiced Ale',         ic: '🍺', price: 10, heal: 15,   desc: 'Restores +15 HP' },
    { id: 'bread', name: 'Hearth Bread',       ic: '🍞', price: 18, heal: 30,   desc: 'Restores +30 HP' },
    { id: 'boar',  name: 'Roast Boar Haunch',  ic: '🍖', price: 34, heal: 60,   desc: 'Restores +60 HP' },
    { id: 'mead',  name: 'Elven Honey Mead',   ic: '🍯', price: 52, heal: 100,  desc: 'Restores +100 HP' },
    { id: 'feast', name: 'Grand Tavern Feast', ic: '🍗', price: 85, full: true, desc: 'Restores 100% Max HP' }
  ],

  POTIONS: [
    { id: 'minor_hp',   name: 'Minor Health Potion',   sh: 'MinHP', ic: 'pot_r', price: 25, desc: 'Heal 35% Max HP in battle' },
    { id: 'greater_hp', name: 'Greater Health Potion', sh: 'GrtHP', ic: 'pot_g', price: 60, desc: 'Heal 70% Max HP in battle' },
    { id: 'fury',       name: 'Elixir of Fury',        sh: 'Fury',  ic: 'pot_o', price: 45, desc: '+25% ATK for this battle' },
    { id: 'ironbark',   name: 'Ironbark Tonic',        sh: 'Iron',  ic: 'pot_b', price: 45, desc: '+Shield (30% Max HP) in battle' }
  ],

  // Strict Rarity Rule: No Rare (Blue) items below Level 20
  SHOP_GEAR: [
    { id: 'sg_w1', slot: 'weapon',  name: 'Tempered Iron Blade', rar: 'common',   tier: 1, req: 1,  price: 45,  atk: 6,  def: 0,  crit: 2,  hp: 0 },
    { id: 'sg_a1', slot: 'armor',   name: 'Boiled Leather Vest', rar: 'common',   tier: 1, req: 1,  price: 55,  atk: 0,  def: 4,  crit: 0,  hp: 25 },
    { id: 'sg_l1', slot: 'legs',    name: 'Briarhide Leggings',  rar: 'common',   tier: 1, req: 2,  price: 50,  atk: 0,  def: 3,  crit: 1,  hp: 20 },
    { id: 'sg_h1', slot: 'helm',    name: 'Ranger Hood',         rar: 'uncommon', tier: 1, req: 4,  price: 85,  atk: 3,  def: 2,  crit: 4,  hp: 18 },
    { id: 'sg_t1', slot: 'trinket', name: 'Lucky Fang Charm',    rar: 'uncommon', tier: 1, req: 5,  price: 95,  atk: 4,  def: 1,  crit: 5,  hp: 15 },
    { id: 'sg_w2', slot: 'weapon',  name: 'Emeraldwood Steel',   rar: 'uncommon', tier: 1, req: 6,  price: 125, atk: 12, def: 0,  crit: 4,  hp: 10 },
    { id: 'sg_a2', slot: 'armor',   name: 'Garrick Chainmail',   rar: 'uncommon', tier: 2, req: 10, price: 180, atk: 2,  def: 8,  crit: 2,  hp: 55 },
    { id: 'sg_l2', slot: 'legs',    name: 'Steppe Rider Chaps',  rar: 'uncommon', tier: 2, req: 12, price: 195, atk: 3,  def: 7,  crit: 3,  hp: 50 },
    { id: 'sg_w3', slot: 'weapon',  name: 'Sunmane Greatsword',  rar: 'uncommon', tier: 2, req: 14, price: 250, atk: 21, def: 0,  crit: 6,  hp: 20 },
    { id: 'sg_t2', slot: 'trinket', name: 'Sunstone Talisman',   rar: 'uncommon', tier: 2, req: 16, price: 270, atk: 8,  def: 4,  crit: 6,  hp: 40 },
    // Level 20+ Rare (Blue) Tier
    { id: 'sg_w4', slot: 'weapon',  name: 'Cobalt Runeblade',    rar: 'rare',     tier: 3, req: 20, price: 480, atk: 34, def: 2,  crit: 12, hp: 45 },
    { id: 'sg_a4', slot: 'armor',   name: 'Azure Warplate',      rar: 'rare',     tier: 3, req: 20, price: 520, atk: 6,  def: 18, crit: 4,  hp: 130 },
    { id: 'sg_l4', slot: 'legs',    name: 'Sapphire Legplates',  rar: 'rare',     tier: 3, req: 20, price: 460, atk: 5,  def: 14, crit: 5,  hp: 95 }
  ],

  ENEMIES: {
    gob_sneak: { id: 'gob_sneak', z: 'emeraldwood', name: 'Goblin Sneak',           sh: 'GOBLIN',    lvl: 1,  hp: 72,   atk: 22,  spd: 2, xp: 45,   gold: 16,  boss: false, sp: 'goblin',   hvy: 'WICKED STAB' },
    gob_arch:  { id: 'gob_arch',  z: 'emeraldwood', name: 'Goblin Archer',          sh: 'ARCHER',    lvl: 3,  hp: 112,  atk: 30,  spd: 3, xp: 75,   gold: 25,  boss: false, sp: 'archer',   hvy: 'BARBED SHOT' },
    bog_slime: { id: 'bog_slime', z: 'emeraldwood', name: 'Bog Slime',              sh: 'SLIME',     lvl: 5,  hp: 160,  atk: 38,  spd: 2, xp: 115,  gold: 36,  boss: false, sp: 'slime',    hvy: 'ACID SPLASH' },
    gob_brute: { id: 'gob_brute', z: 'emeraldwood', name: 'Goblin Brute',           sh: 'BRUTE',     lvl: 7,  hp: 225,  atk: 50,  spd: 3, xp: 170,  gold: 50,  boss: false, sp: 'brute',    hvy: 'CRUSHING BLOW' },
    gob_king:  { id: 'gob_king',  z: 'emeraldwood', name: 'King Grak, Goblin King', sh: 'KING GRAK', lvl: 9,  hp: 430,  atk: 72,  spd: 4, xp: 380,  gold: 140, boss: true,  sp: 'gob_king', hvy: 'ROYAL SMASH' },
    outrider:  { id: 'outrider',  z: 'sunmane',     name: 'Centaur Outrider',       sh: 'OUTRIDER',  lvl: 10, hp: 320,  atk: 64,  spd: 5, xp: 250,  gold: 72,  boss: false, sp: 'centaur',  hvy: 'TRAMPLE' },
    minotaur:  { id: 'minotaur',  z: 'sunmane',     name: 'Plains Minotaur',        sh: 'MINOTAUR',  lvl: 13, hp: 460,  atk: 80,  spd: 3, xp: 370,  gold: 105, boss: false, sp: 'minotaur', hvy: 'GORE CHARGE' },
    lancer:    { id: 'lancer',    z: 'sunmane',     name: 'Stormhoof Lancer',       sh: 'LANCER',    lvl: 16, hp: 610,  atk: 98,  spd: 6, xp: 510,  gold: 148, boss: false, sp: 'centaur',  hvy: 'STORM LANCE' },
    witch:     { id: 'witch',     z: 'sunmane',     name: 'Veyra, Centaur Witch',   sh: 'VEYRA',     lvl: 20, hp: 1180, atk: 140, spd: 6, xp: 1200, gold: 420, boss: true,  sp: 'witch',    hvy: 'SPIRIT HEX' },

    // ---- DUNGEON 1: HOLLOWROOT DEPTHS (LV 10 — UNCOMMON GREEN LOOT ONLY) ----
    d1_mossjaw: {
      id: 'd1_mossjaw', z: 'dung_emerald', dung: 'hollowroot',
      name: 'Mossjaw the Stalker', sh: 'MOSSJAW', lvl: 10,
      hp: 480, atk: 74, spd: 5, xp: 340, gold: 130, boss: true,
      sp: 'd_spider', hvy: 'VENOM FANG',
      loot: [
        { id: 'd1_l1', slot: 'weapon',  name: 'Fangblade Shiv',     rar: 'uncommon', tier: 2, price: 240, atk: 21, def: 1, crit: 8, hp: 22 },
        { id: 'd1_l2', slot: 'legs',    name: 'Silkweave Leggings', rar: 'uncommon', tier: 2, price: 240, atk: 5,  def: 8, crit: 5, hp: 62 },
        { id: 'd1_l3', slot: 'trinket', name: 'Venomfang Charm',    rar: 'uncommon', tier: 2, price: 240, atk: 11, def: 3, crit: 9, hp: 36 }
      ]
    },
    d1_blightcap: {
      id: 'd1_blightcap', z: 'dung_emerald', dung: 'hollowroot',
      name: 'Blightcap Shroomlord', sh: 'BLIGHTCAP', lvl: 10,
      hp: 580, atk: 80, spd: 3, xp: 420, gold: 160, boss: true,
      sp: 'd_shroom', hvy: 'SPORE BURST',
      loot: [
        { id: 'd1_l4', slot: 'armor',   name: 'Mycelium Hauberk',  rar: 'uncommon', tier: 2, price: 250, atk: 5,  def: 11, crit: 3, hp: 76 },
        { id: 'd1_l5', slot: 'helm',    name: 'Capguard Helm',     rar: 'uncommon', tier: 2, price: 250, atk: 9,  def: 7,  crit: 7, hp: 56 },
        { id: 'd1_l6', slot: 'trinket', name: 'Glowing Sporecore', rar: 'uncommon', tier: 2, price: 250, atk: 12, def: 4,  crit: 8, hp: 44 }
      ]
    },
    d1_kragtooth: {
      id: 'd1_kragtooth', z: 'dung_emerald', dung: 'hollowroot',
      name: 'Warchief Kragtooth', sh: 'KRAGTOOTH', lvl: 10,
      hp: 720, atk: 88, spd: 5, xp: 560, gold: 220, boss: true,
      sp: 'd_warlord', hvy: 'EARTHBREAKER',
      loot: [
        { id: 'd1_l7', slot: 'weapon', name: 'Kragtooth Cleaver',  rar: 'uncommon', tier: 2, price: 265, atk: 23, def: 2,  crit: 8, hp: 30 },
        { id: 'd1_l8', slot: 'armor',  name: 'Ironbark Warplate',  rar: 'uncommon', tier: 2, price: 265, atk: 6,  def: 12, crit: 4, hp: 84 },
        { id: 'd1_l9', slot: 'legs',   name: 'Hollowroot Greaves', rar: 'uncommon', tier: 2, price: 265, atk: 6,  def: 10, crit: 5, hp: 70 }
      ]
    },

    // ---- DUNGEON 2: SANCTUM OF THE SUN-KING (LV 20 — RARE BLUE RAID LOOT) ----
    d2_khorak: {
      id: 'd2_khorak', z: 'dung_sunmane', dung: 'sanctum',
      name: 'Khorak the Gatekeeper', sh: 'KHORAK', lvl: 20,
      hp: 1280, atk: 145, spd: 5, xp: 950, gold: 360, boss: true,
      sp: 'd_khorak', hvy: 'OBSIDIAN CLEAVE',
      loot: [
        { id: 'd2_l1', slot: 'weapon', name: 'Gatekeeper Halberd', rar: 'rare', tier: 3, price: 580, atk: 39, def: 4,  crit: 13, hp: 65 },
        { id: 'd2_l2', slot: 'legs',   name: 'Obsidian Legplates', rar: 'rare', tier: 3, price: 580, atk: 9,  def: 17, crit: 7,  hp: 115 },
        { id: 'd2_l3', slot: 'helm',   name: 'Sentinel Hornhelm',  rar: 'rare', tier: 3, price: 580, atk: 15, def: 12, crit: 11, hp: 90 }
      ]
    },
    d2_aurelia: {
      id: 'd2_aurelia', z: 'dung_sunmane', dung: 'sanctum',
      name: 'Aurelia, Solar Weaver', sh: 'AURELIA', lvl: 20,
      hp: 1420, atk: 155, spd: 7, xp: 1150, gold: 420, boss: true,
      sp: 'd_aurelia', hvy: 'SOLAR FLARE',
      loot: [
        { id: 'd2_l4', slot: 'armor',   name: 'Sunweaver Vestments', rar: 'rare', tier: 3, price: 610, atk: 13, def: 20, crit: 9,  hp: 155 },
        { id: 'd2_l5', slot: 'helm',    name: 'Corona Circlet',      rar: 'rare', tier: 3, price: 610, atk: 17, def: 11, crit: 13, hp: 88 },
        { id: 'd2_l6', slot: 'trinket', name: 'Solar Prism',         rar: 'rare', tier: 3, price: 610, atk: 20, def: 8,  crit: 15, hp: 80 }
      ]
    },
    d2_anubrek: {
      id: 'd2_anubrek', z: 'dung_sunmane', dung: 'sanctum',
      name: 'Anub-Rek, Sand Colossus', sh: 'ANUB-REK', lvl: 20,
      hp: 1640, atk: 165, spd: 4, xp: 1350, gold: 480, boss: true,
      sp: 'd_colossus', hvy: 'DUNE CRUSH',
      loot: [
        { id: 'd2_l7', slot: 'weapon', name: 'Colossus Greatsword',  rar: 'rare', tier: 3, price: 640, atk: 42, def: 5,  crit: 14, hp: 75 },
        { id: 'd2_l8', slot: 'armor',  name: 'Sandstone Warplate',   rar: 'rare', tier: 3, price: 640, atk: 12, def: 24, crit: 7,  hp: 175 },
        { id: 'd2_l9', slot: 'legs',   name: 'Dune-Strider Greaves', rar: 'rare', tier: 3, price: 640, atk: 11, def: 18, crit: 9,  hp: 125 }
      ]
    },
    d2_solarius: {
      id: 'd2_solarius', z: 'dung_sunmane', dung: 'sanctum',
      name: 'Pharaoh Solarius', sh: 'SOLARIUS', lvl: 20,
      hp: 1950, atk: 178, spd: 7, xp: 1800, gold: 650, boss: true,
      sp: 'd_pharaoh', hvy: 'ECLIPSE NOVA',
      loot: [
        { id: 'd2_l10', slot: 'weapon',  name: 'Scepter of the Eclipse', rar: 'rare', tier: 3, price: 680, atk: 45, def: 5,  crit: 16, hp: 85 },
        { id: 'd2_l11', slot: 'helm',    name: 'Crown of Solarius',      rar: 'rare', tier: 3, price: 680, atk: 20, def: 14, crit: 14, hp: 105 },
        { id: 'd2_l12', slot: 'trinket', name: 'Heart of the Sun-King',  rar: 'rare', tier: 3, price: 680, atk: 23, def: 10, crit: 16, hp: 95 }
      ]
    }
  },

  QUESTS: [
    {
      id: 'q1', z: 'emeraldwood', lvl: 1, title: 'Roadside Goblins', desc: 'Slay 2 Goblin Sneaks',
      en: 'gob_sneak', req: 2, xp: 85, gold: 35,
      choices: [
        { id: 'q1_w', slot: 'weapon', name: 'Scout Shortsword',    rar: 'common', tier: 1, price: 40, atk: 6, def: 0, crit: 2, hp: 0 },
        { id: 'q1_l', slot: 'legs',   name: 'Briarweave Leggings', rar: 'common', tier: 1, price: 40, atk: 0, def: 3, crit: 1, hp: 18 },
        { id: 'q1_h', slot: 'helm',   name: 'Leather Scout Hood',  rar: 'common', tier: 1, price: 40, atk: 1, def: 2, crit: 2, hp: 12 }
      ]
    },
    {
      id: 'q2', z: 'emeraldwood', lvl: 3, title: 'Arrows in the Brush', desc: 'Slay 2 Goblin Archers',
      en: 'gob_arch', req: 2, xp: 160, gold: 55,
      choices: [
        { id: 'q2_a', slot: 'armor',   name: 'Moss-Weave Tunic', rar: 'uncommon', tier: 1, price: 75, atk: 2, def: 5, crit: 2, hp: 30 },
        { id: 'q2_t', slot: 'trinket', name: 'Fletcher Feather', rar: 'uncommon', tier: 1, price: 75, atk: 4, def: 0, crit: 5, hp: 10 }
      ]
    },
    {
      id: 'q3', z: 'emeraldwood', lvl: 5, title: 'Mire of the Bog', desc: 'Slay 2 Bog Slimes',
      en: 'bog_slime', req: 2, xp: 245, gold: 85,
      choices: [
        { id: 'q3_l', slot: 'legs', name: 'Ooze-Treated Greaves', rar: 'uncommon', tier: 1, price: 95, atk: 2, def: 5, crit: 1, hp: 34 },
        { id: 'q3_h', slot: 'helm', name: 'Bogwalker Cap',        rar: 'uncommon', tier: 1, price: 95, atk: 4, def: 3, crit: 3, hp: 24 }
      ]
    },
    {
      id: 'q4', z: 'emeraldwood', lvl: 7, title: 'Brutes of the Glade', desc: 'Slay 2 Goblin Brutes',
      en: 'gob_brute', req: 2, xp: 345, gold: 120,
      choices: [
        { id: 'q4_w', slot: 'weapon', name: 'Brute Cleaver',      rar: 'uncommon', tier: 1, price: 130, atk: 13, def: 0, crit: 4, hp: 12 },
        { id: 'q4_a', slot: 'armor',  name: 'Glade Iron Hauberk', rar: 'uncommon', tier: 1, price: 130, atk: 3,  def: 7, crit: 2, hp: 46 }
      ]
    },
    {
      id: 'q5', z: 'emeraldwood', lvl: 9, title: 'Crown of the Underbrush', desc: 'Defeat King Grak (BOSS)',
      en: 'gob_king', req: 1, xp: 700, gold: 250, boss: true,
      choices: [
        { id: 'q5_w', slot: 'weapon',  name: "Goblin King's Mace",  rar: 'uncommon', tier: 2, price: 210, atk: 18, def: 1, crit: 7, hp: 20 },
        { id: 'q5_h', slot: 'helm',    name: 'Grak Iron Crown',     rar: 'uncommon', tier: 2, price: 210, atk: 8,  def: 6, crit: 6, hp: 48 },
        { id: 'q5_t', slot: 'trinket', name: 'Royal Goblin Signet', rar: 'uncommon', tier: 2, price: 210, atk: 10, def: 3, crit: 8, hp: 30 }
      ]
    },
    {
      id: 'q6', z: 'sunmane', lvl: 10, title: 'Hooves on the Steppe', desc: 'Slay 2 Centaur Outriders',
      en: 'outrider', req: 2, xp: 520, gold: 155,
      choices: [
        { id: 'q6_w', slot: 'weapon', name: 'Steppe Warblade',    rar: 'uncommon', tier: 2, price: 225, atk: 20, def: 0, crit: 6, hp: 18 },
        { id: 'q6_l', slot: 'legs',   name: 'Outrider Legguards', rar: 'uncommon', tier: 2, price: 225, atk: 4,  def: 8, crit: 4, hp: 60 }
      ]
    },
    {
      id: 'q7', z: 'sunmane', lvl: 13, title: 'Stampede of Iron', desc: 'Slay 2 Plains Minotaurs',
      en: 'minotaur', req: 2, xp: 720, gold: 215,
      choices: [
        { id: 'q7_a', slot: 'armor', name: 'Hornplate Chest', rar: 'uncommon', tier: 2, price: 280, atk: 6,  def: 12, crit: 3, hp: 85 },
        { id: 'q7_h', slot: 'helm',  name: 'Bullhorn Helm',   rar: 'uncommon', tier: 2, price: 280, atk: 10, def: 7,  crit: 7, hp: 55 }
      ]
    },
    {
      id: 'q8', z: 'sunmane', lvl: 16, title: 'Storm on the Ridge', desc: 'Slay 2 Stormhoof Lancers',
      en: 'lancer', req: 2, xp: 960, gold: 290,
      choices: [
        { id: 'q8_w', slot: 'weapon',  name: 'Stormhoof Pike',     rar: 'uncommon', tier: 2, price: 340, atk: 26, def: 0, crit: 9, hp: 30 },
        { id: 'q8_t', slot: 'trinket', name: 'Tempest Hoof Charm', rar: 'uncommon', tier: 2, price: 340, atk: 12, def: 5, crit: 9, hp: 45 }
      ]
    },
    {
      id: 'q9', z: 'sunmane', lvl: 18, title: 'Thinning the Herd', desc: 'Slay 3 Plains Minotaurs',
      en: 'minotaur', req: 3, xp: 1150, gold: 340,
      choices: [
        { id: 'q9_l', slot: 'legs',  name: 'Sunmane War-Greaves',  rar: 'uncommon', tier: 2, price: 370, atk: 7, def: 11, crit: 5, hp: 80 },
        { id: 'q9_a', slot: 'armor', name: 'Steppe Champion Mail', rar: 'uncommon', tier: 2, price: 370, atk: 8, def: 14, crit: 4, hp: 95 }
      ]
    },
    {
      id: 'q10', z: 'sunmane', lvl: 20, title: 'Curse of the Witch', desc: 'Defeat Veyra (LV 20 BOSS)',
      en: 'witch', req: 1, xp: 2000, gold: 680, boss: true,
      choices: [
        { id: 'q10_w', slot: 'weapon',  name: "Veyra's Azure Staff",  rar: 'rare', tier: 3, price: 560, atk: 36, def: 3,  crit: 14, hp: 60 },
        { id: 'q10_a', slot: 'armor',   name: 'Spiritweaver Raiment', rar: 'rare', tier: 3, price: 560, atk: 10, def: 19, crit: 6,  hp: 145 },
        { id: 'q10_t', slot: 'trinket', name: 'Eye of the Centaur',   rar: 'rare', tier: 3, price: 560, atk: 18, def: 8,  crit: 14, hp: 70 }
      ]
    }
  ],

  DUNGEONS: {
    hollowroot: {
      id: 'hollowroot',
      z: 'emeraldwood',
      bg: 'dung_emerald',
      name: 'Hollowroot Depths',
      sub: 'Lv 10 Party Dungeon • 3 Bosses',
      lvl: 10,
      rarLabel: 'Uncommon (Green) Dungeon Gear',
      rarCls: 'rar-uncommon',
      reqQuests: ['q1', 'q2', 'q3', 'q4', 'q5'],
      bosses: ['d1_mossjaw', 'd1_blightcap', 'd1_kragtooth'],
      clearGold: 150
    },
    sanctum: {
      id: 'sanctum',
      z: 'sunmane',
      bg: 'dung_sunmane',
      name: 'Sanctum of the Sun-King',
      sub: 'Lv 20 Party Raid • 4 Bosses',
      lvl: 20,
      rarLabel: 'Rare (Blue) Raid Gear',
      rarCls: 'rar-rare',
      reqQuests: ['q6', 'q7', 'q8', 'q9', 'q10'],
      bosses: ['d2_khorak', 'd2_aurelia', 'd2_anubrek', 'd2_solarius'],
            clearGold: 400
    }
  },

  /* ---- PROFESSIONS (TO-DO LIST, SOFT CALENDAR & DAILIES) ---- */
  PROF_DEFAULTS: [
    { name: 'Blacksmithing', ic: '⚒️' },
    { name: 'Alchemy',       ic: '⚗️' }
  ],

  PROF_ICONS: [
    '⚒️', '⚗️', '📜', '🌿', '🏹', '📚', '💪', '💻',
    '🎨', '🧹', '🍳', '💰', '🧘', '🎵', '🛠️', '⭐'
  ],

  PROF_REWARDS: {
    minorXp:    (lvl) => 6 + Math.round(lvl * 1.2),
    majorXp:    (lvl) => 20 + Math.round(lvl * 3.5),
    minorDaily: (lvl) => 4 + Math.floor(lvl * 0.5),
    majorDaily: (lvl) => 12 + Math.floor(lvl * 1.2)
  },

  PROF_BOUNTY: {
    req: 3,
    xp:   (lvl) => 35 + lvl * 12,
    gold: (lvl) => 25 + lvl * 5
  },

  // Strict Rarity Rule: pq5 (Rare/Blue) requires Level 20 to claim
  PROF_QUESTS: [
    {
      id: 'pq1', lvl: 1, kind: 'major', req: 3,
      title: "Apprentice's First Works",
      desc: 'Complete 3 Major Profession Tasks',
      xp: 90, gold: 40,
      choices: [
        { id: 'pq1_h', slot: 'helm',    name: "Tinker's Loupe",    rar: 'common', tier: 1, price: 45, atk: 2, def: 1, crit: 3, hp: 10 },
        { id: 'pq1_a', slot: 'armor',   name: 'Sturdy Work Apron', rar: 'common', tier: 1, price: 45, atk: 0, def: 3, crit: 1, hp: 20 },
        { id: 'pq1_t', slot: 'trinket', name: "Craftsman's Charm", rar: 'common', tier: 1, price: 45, atk: 2, def: 1, crit: 2, hp: 10 }
      ]
    },
    {
      id: 'pq2', lvl: 3, kind: 'daily', req: 5,
      title: 'The Daily Grind',
      desc: 'Complete 5 Daily Profession Tasks',
      xp: 150, gold: 75,
      choices: [
        { id: 'pq2_l', slot: 'legs',    name: "Journeyman's Workpants", rar: 'uncommon', tier: 1, price: 80, atk: 2, def: 4, crit: 2, hp: 26 },
        { id: 'pq2_t', slot: 'trinket', name: 'Clockwork Pocketwatch',  rar: 'uncommon', tier: 1, price: 80, atk: 4, def: 1, crit: 5, hp: 14 }
      ]
    },
    {
      id: 'pq3', lvl: 5, kind: 'major', req: 8,
      title: "Journeyman's Ledger",
      desc: 'Complete 8 Major Profession Tasks',
      xp: 250, gold: 110,
      choices: [
        { id: 'pq3_w', slot: 'weapon', name: 'Masterwork Mallet',   rar: 'uncommon', tier: 1, price: 110, atk: 11, def: 1, crit: 4, hp: 12 },
        { id: 'pq3_a', slot: 'armor',  name: "Artisan's Brigandine", rar: 'uncommon', tier: 1, price: 110, atk: 3,  def: 6, crit: 2, hp: 42 },
        { id: 'pq3_h', slot: 'helm',   name: 'Gilded Forge Visor',  rar: 'uncommon', tier: 1, price: 110, atk: 4,  def: 4, crit: 4, hp: 26 }
      ]
    },
    {
      id: 'pq4', lvl: 10, kind: 'major', req: 15,
      title: "Guildmaster's Commission",
      desc: 'Complete 15 Major Profession Tasks',
      xp: 560, gold: 230,
      choices: [
        { id: 'pq4_w', slot: 'weapon',  name: 'Runed Artisan Blade',   rar: 'uncommon', tier: 2, price: 235, atk: 21, def: 2, crit: 7, hp: 20 },
        { id: 'pq4_l', slot: 'legs',    name: "Guildmaster's Greaves", rar: 'uncommon', tier: 2, price: 235, atk: 5,  def: 9, crit: 4, hp: 62 },
        { id: 'pq4_t', slot: 'trinket', name: 'Hourglass Signet',      rar: 'uncommon', tier: 2, price: 235, atk: 10, def: 4, crit: 8, hp: 38 }
      ]
    },
    {
      id: 'pq5', lvl: 20, kind: 'major', req: 30, boss: true,
      title: "Grandmaster's Magnum Opus",
      desc: 'Complete 30 Major Profession Tasks (Lv 20+)',
      xp: 1700, gold: 560,
      choices: [
        { id: 'pq5_w', slot: 'weapon',  name: "Grandmaster's Chronoblade", rar: 'rare', tier: 3, price: 580, atk: 38, def: 4,  crit: 14, hp: 65 },
        { id: 'pq5_a', slot: 'armor',   name: 'Aegis of the Mastercraft',  rar: 'rare', tier: 3, price: 580, atk: 11, def: 21, crit: 7,  hp: 150 },
                { id: 'pq5_t', slot: 'trinket', name: "Chronomancer's Astrolabe",  rar: 'rare', tier: 3, price: 580, atk: 19, def: 9,  crit: 15, hp: 75 }
      ]
    }
  ],

  /* ---- ADVENTURE MODE (STOPWATCH EXPEDITIONS) ---- */
  ADVENTURE: {
    MIN_MINS: 5,
    DAILY_CAP_MINS: 120,
    HARD_CAP_MINS: 180,
    MILESTONES: [15, 40, 75],
    SHORT_LINES: [
      'Stepped onto the cobblestone porch, realized your boots were unlaced, and ducked back inside.',
      'Checked the wind outside Garrick’s door, decided it smelled like rain, and returned to the fire.',
      'Walked ten paces down the lane, forgot your trail pack by the bar, and hurried back in.'
    ],
    CLASS_VERBS: {
      shadowblade: {
        explore: ['Slipped quietly through', 'Scouted the shadowed edge of', 'Tracked faint footprints near'],
        fight:   ['Ambushed', 'Outflanked', 'Silenced']
      },
      vanguard: {
        explore: ['Marched steadily past', 'Cleared fallen timber near', 'Stood watch overlooking'],
        fight:   ['Held the line against', 'Shield-bashed', 'Drove off']
      },
      archmage: {
        explore: ['Studied ancient runes at', 'Traced faint ley-lines through', 'Mapped arcane echoes around'],
                fight:   ['Singed', 'Blasted back', 'Outwitted']
      },
      priest: {
        explore: ['Walked serenely past', 'Blessed an ancient shrine near', 'Lit a lantern along'],
        fight:   ['Smote', 'Banished', 'Purified']
      }
    },
    ZONES: {
      emeraldwood: {
        name: 'Emeraldwood Forest',
        roads: ['the Mossy King’s Road', 'the Briarwood Trail', 'the Old Mill Path'],
        landmarks: [
          'the Sunken Watchtower', 'Whispering Brook', 'the Hollow Oak Shrine',
          'Mossbridge Crossing', 'an overgrown goblin campsite', 'the Fernstone Arch'
        ],
        foes: ['gob_sneak', 'gob_arch', 'bog_slime', 'gob_brute'],
        skirmishTail: ['lurking behind a mossy boulder', 'guarding a stolen supply crate', 'prowling the brush'],
        events: [
          'Shared trail rations with a wandering cartographer who marked a shortcut.',
          'Followed a lantern-moth swarm to a quiet sunlit clearing.',
          'Found an old adventurer’s cairn stacked beside a gnarled pine.'
        ],
        curios: [
          { name: 'Cracked Goblin Tooth', ic: '🦷', val: 12 },
          { name: 'Mossy Stone Idol',     ic: '🗿', val: 16 },
          { name: 'Tarnished Copper Ring', ic: '💍', val: 14 },
          { name: 'Fletcher’s Lost Arrow', ic: '🏹', val: 11 }
        ],
        foodDrops: ['ale', 'bread', 'boar'],
        potDrops:  ['minor_hp', 'ironbark', 'fury']
      },
      sunmane: {
        name: 'Sunmane Plains',
        roads: ['the Golden Steppe Road', 'the Windcarved Ridge', 'the Caravan Track'],
        landmarks: [
          'the Sunstone Obelisk', 'Redrock Canyon', 'the Dry Well Oasis',
          'Thunderhoof Pass', 'an abandoned watch-beacon', 'the Whispering Grasses'
        ],
        foes: ['outrider', 'minotaur', 'lancer'],
        skirmishTail: ['charging across the tall grass', 'patrolling a sun-baked ridge', 'blocking the canyon bend'],
        events: [
          'Spotted a distant dust-devil swirling over the ancient temple ruins.',
          'Rested briefly in the shade of a carved sandstone monolith.',
          'Traded news with a passing spice caravan bound for the tavern.'
        ],
        curios: [
          { name: 'Sun-Bleached Coin',   ic: '🪙', val: 22 },
          { name: 'Centaur Spearhead',   ic: '🔱', val: 26 },
          { name: 'Amber Steppe Shard',  ic: '🔶', val: 28 },
          { name: 'Carved Horn Whistle', ic: '📯', val: 24 }
        ],
        foodDrops: ['bread', 'boar', 'mead'],
        potDrops:  ['minor_hp', 'greater_hp', 'fury', 'ironbark']
      }
    }
  }
};