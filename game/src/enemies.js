// enemies.js — the drowned lighthouse's inhabitants.
// Each foe has a readable move pattern: intents are telegraphed a turn ahead
// (⚔️ attack, 🛡️ block, 💪 buff, 🌫️ debuff, 🔥 charging a big hit), so the
// player plans around them. Patterns are sequences with weights; `once`
// moves fire a single time, `charge` telegraphs then unleashes.

export const ENEMIES = {
  // ---- regular foes ---------------------------------------------------------
  drownedRat: {
    name: 'Drowned Rat', emoji: '🐀', hp: [24, 30], tier: 1,
    blurb: 'It nested in the oil store and never left.',
    moves: [
      { kind: 'attack', dmg: 6, w: 3, label: 'Gnaw' },
      { kind: 'attack', dmg: 4, hits: 2, w: 2, label: 'Double Bite' },
      { kind: 'debuff', weak: 1, w: 1, label: 'Squeal' },
    ],
  },
  lampMoth: {
    name: 'Lamp Moth', emoji: '🦋', hp: [20, 26], tier: 1,
    blurb: 'Drawn to your flame. It wants to wear it.',
    moves: [
      { kind: 'attack', dmg: 7, w: 3, label: 'Wing Buffet' },
      { kind: 'buff', str: 2, w: 1, label: 'Feed on Light' },
      { kind: 'attack', dmg: 5, vuln: 1, w: 2, label: 'Dust Scales' },
    ],
  },
  brineCrab: {
    name: 'Brine Crab', emoji: '🦀', hp: [34, 42], tier: 1,
    blurb: 'Armoured, patient, and always sideways.',
    moves: [
      { kind: 'block', block: 9, w: 2, label: 'Shell Up' },
      { kind: 'attack', dmg: 8, w: 3, label: 'Claw Snap' },
      { kind: 'attack', dmg: 12, w: 1, label: 'Crush' },
    ],
  },
  fogWisp: {
    name: 'Fog Wisp', emoji: '👻', hp: [22, 28], tier: 1,
    blurb: 'The fog learned your name on the stairs.',
    moves: [
      { kind: 'debuff', weak: 2, w: 2, label: 'Chill' },
      { kind: 'attack', dmg: 8, w: 3, label: 'Cold Touch' },
      { kind: 'attack', dmg: 6, vuln: 1, w: 2, label: 'Whisper' },
    ],
  },
  barnacleBrute: {
    name: 'Barnacle Brute', emoji: '🦪', hp: [48, 58], tier: 2,
    blurb: 'A door that grew fists.',
    moves: [
      { kind: 'attack', dmg: 11, w: 3, label: 'Slam' },
      { kind: 'block', block: 12, str: 1, w: 2, label: 'Harden' },
      { kind: 'charge', dmg: 19, w: 1, label: 'Wind Up…' },
    ],
  },
  eelCoil: {
    name: 'Eel Coil', emoji: '🐍', hp: [32, 40], tier: 2,
    blurb: 'It conducts the storm straight into you.',
    moves: [
      { kind: 'attack', dmg: 4, hits: 3, w: 3, label: 'Triple Jolt' },
      { kind: 'attack', dmg: 10, weak: 1, w: 2, label: 'Shock' },
      { kind: 'buff', str: 2, w: 1, label: 'Charge Up' },
    ],
  },
  mirrorKeeper: {
    name: 'Mirror Keeper', emoji: '🪞', hp: [40, 48], tier: 2,
    blurb: 'Your reflection, one floor too early.',
    moves: [
      { kind: 'attack', dmg: 9, w: 3, label: 'Mirrored Strike' },
      { kind: 'block', block: 10, w: 2, label: 'Mirrored Guard' },
      { kind: 'debuff', vuln: 2, w: 1, label: 'Show the Crack' },
    ],
  },
  gullSwarm: {
    name: 'Gull Swarm', emoji: '🕊️', hp: [28, 34], tier: 2,
    blurb: 'Every gull on the rock, at once, offended.',
    moves: [
      { kind: 'attack', dmg: 3, hits: 4, w: 3, label: 'Peck Storm' },
      { kind: 'attack', dmg: 9, w: 2, label: 'Dive' },
      { kind: 'buff', str: 1, w: 1, label: 'Frenzy' },
    ],
  },
  tideCultist: {
    name: 'Tide Cultist', emoji: '🧙‍♀️', hp: [38, 46], tier: 2,
    blurb: 'She prays to the water coming in.',
    moves: [
      { kind: 'buff', str: 3, w: 1, once: true, label: 'Ritual of Tides' },
      { kind: 'attack', dmg: 10, w: 3, label: 'Brine Lash' },
      { kind: 'attack', dmg: 7, vuln: 1, w: 2, label: 'Hex' },
    ],
  },
  rustGolem: {
    name: 'Rust Golem', emoji: '🤖', hp: [62, 74], tier: 3,
    blurb: 'The old foghorn mechanism, still on duty.',
    moves: [
      { kind: 'attack', dmg: 13, w: 3, label: 'Piston Fist' },
      { kind: 'block', block: 14, w: 2, label: 'Iron Plate' },
      { kind: 'charge', dmg: 24, w: 1, label: 'Foghorn Charging…' },
    ],
  },
  widowSpider: {
    name: 'Widow of the Stairs', emoji: '🕷️', hp: [44, 52], tier: 3,
    blurb: 'She keeps the landing between floors 9 and 10.',
    moves: [
      { kind: 'attack', dmg: 8, venomSelf: 0, weak: 1, w: 2, label: 'Venom Bite' },
      { kind: 'attack', dmg: 6, hits: 2, w: 3, label: 'Fang Flurry' },
      { kind: 'buff', str: 2, block: 8, w: 1, label: 'Weave' },
    ],
  },
  stormHarpy: {
    name: 'Storm Harpy', emoji: '🦅', hp: [46, 54], tier: 3,
    blurb: 'She screams in the key of the gale.',
    moves: [
      { kind: 'attack', dmg: 12, w: 3, label: 'Talons' },
      { kind: 'debuff', weak: 2, vuln: 1, w: 1, label: 'Gale Shriek' },
      { kind: 'attack', dmg: 5, hits: 3, w: 2, label: 'Wing Blades' },
    ],
  },

  // ---- elites (grant a relic) ----------------------------------------------
  firstKeeper: {
    name: 'The First Keeper', emoji: '🗿', hp: [96, 108], tier: 4, elite: true,
    blurb: 'He lit the lamp first. He never agreed to stop.',
    moves: [
      { kind: 'attack', dmg: 12, w: 3, label: 'Keeper\'s Blow' },
      { kind: 'block', block: 14, str: 1, w: 2, label: 'Stone Resolve' },
      { kind: 'charge', dmg: 26, w: 1, label: 'Raising the Hammer…' },
      { kind: 'debuff', weak: 2, w: 1, label: 'Old Authority' },
    ],
  },
  krakenArm: {
    name: 'Kraken\'s Arm', emoji: '🦑', hp: [88, 100], tier: 4, elite: true,
    blurb: 'Only the arm fits through the window. It is enough.',
    moves: [
      { kind: 'attack', dmg: 7, hits: 2, w: 3, label: 'Constrict' },
      { kind: 'attack', dmg: 15, vuln: 1, w: 2, label: 'Slam Through Glass' },
      { kind: 'buff', str: 2, w: 1, label: 'Tighten Grip' },
    ],
  },
  ashPhoenix: {
    name: 'Ash Phoenix', emoji: '🦩', hp: [84, 96], tier: 4, elite: true,
    blurb: 'It burns, it returns, it holds a grudge.',
    moves: [
      { kind: 'attack', dmg: 11, w: 3, label: 'Cinder Wing' },
      { kind: 'attack', dmg: 6, hits: 3, w: 2, label: 'Ember Rain' },
      { kind: 'buff', str: 2, heal: 8, w: 1, label: 'Rekindle' },
    ],
  },

  // ---- the boss -------------------------------------------------------------
  ninthLantern: {
    name: 'The Ninth Lantern', emoji: '🏮', hp: [196, 196], tier: 5, boss: true,
    blurb: 'Nine lanterns kept the ships safe. The ninth kept something else.',
    moves: [
      { kind: 'attack', dmg: 14, w: 3, label: 'Searing Beam' },
      { kind: 'attack', dmg: 8, hits: 2, vuln: 1, w: 2, label: 'Twin Rays' },
      { kind: 'buff', str: 2, block: 12, w: 1, label: 'Feed on Oil' },
      { kind: 'debuff', weak: 2, w: 1, label: 'Blinding Glare' },
      { kind: 'charge', dmg: 34, w: 1, label: 'The Lens Turns…' },
    ],
    // Below half health it enrages: +2 Strength once, new move unlocked.
    enrageAt: 0.5,
    enrageMoves: [
      { kind: 'attack', dmg: 10, hits: 3, w: 2, label: 'Fractured Light' },
      { kind: 'attack', dmg: 18, w: 2, label: 'White Heat' },
    ],
  },
};

/** Encounter tables by act of the climb (floor band). */
export const ENCOUNTERS = {
  early: [['drownedRat'], ['lampMoth', 'drownedRat'], ['brineCrab'], ['fogWisp'], ['lampMoth', 'lampMoth']],
  mid: [['barnacleBrute'], ['eelCoil', 'fogWisp'], ['mirrorKeeper'], ['gullSwarm'], ['tideCultist', 'drownedRat'], ['brineCrab', 'lampMoth']],
  late: [['rustGolem'], ['widowSpider', 'fogWisp'], ['stormHarpy'], ['tideCultist', 'eelCoil'], ['barnacleBrute', 'gullSwarm'], ['mirrorKeeper', 'mirrorKeeper']],
  elite: [['firstKeeper'], ['krakenArm'], ['ashPhoenix']],
  boss: [['ninthLantern']],
};
