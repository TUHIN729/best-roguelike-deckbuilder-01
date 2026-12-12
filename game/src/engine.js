// engine.js — Emberfall's rules, with no DOM in sight.
// The browser UI (render.js / main.js) and the headless balance simulator
// (tests/simulate.mjs) both drive this same engine, so what is tested is
// exactly what is played. Every mutating call returns a list of "events"
// (damage numbers, heals, deaths) that the UI turns into floating text.

import { makeRng, rand, randInt, pick, weighted, shuffle } from './rng.js';
import { CARDS, POOL, STARTER_DECK, cardDef } from './cards.js';
import { ENEMIES, ENCOUNTERS } from './enemies.js';
import { RELICS, POTIONS, EVENTS } from './items.js';
import { generateMap, reachable, FLOORS } from './map.js';

export { reachable, FLOORS };
export const MAX_POTIONS = 3;

let uidCounter = 1;
const inst = id => ({ uid: uidCounter++, id, up: false });

export function hasRelic(run, id) { return run.relics.includes(id); }
export function aliveEnemies(run) {
  return run.combat ? run.combat.enemies.filter(e => e.hp > 0) : [];
}

// ---------------------------------------------------------------- run setup
export function createRun(seed) {
  const rng = makeRng(seed);
  const run = {
    seed, rng,
    screen: 'map',
    hp: 72, maxHp: 72, gold: 99,
    deck: STARTER_DECK.map(inst),
    relics: ['brassKey'],
    potions: ['tideTonic'],
    map: generateMap(rng),
    pos: { floor: -1, idx: -1 },
    combat: null, reward: null, shop: null, event: null, treasure: null,
    message: '',
    stats: { fights: 0, kills: 0, cardsPlayed: 0, damageDealt: 0, turns: 0, elites: 0 },
  };
  return run;
}

function randomRelic(run) {
  const owned = new Set(run.relics);
  const pool = Object.keys(RELICS).filter(id => !owned.has(id));
  return pool.length ? pick(run.rng, pool) : null;
}
function randomPotion(run) { return pick(run.rng, Object.keys(POTIONS)); }

export function gainRelic(run, id) {
  if (!id || run.relics.includes(id)) return null;
  run.relics.push(id);
  if (id === 'secondHeart') { run.maxHp += 12; run.hp = Math.min(run.maxHp, run.hp + 12); }
  if (id === 'glassVial' && run.potions.length < MAX_POTIONS) run.potions.push(randomPotion(run));
  return id;
}
export function gainPotion(run, id) {
  if (run.potions.length >= MAX_POTIONS) return false;
  run.potions.push(id || randomPotion(run));
  return true;
}

function rollRarity(run, elite) {
  const floor = Math.max(0, run.pos.floor);
  return weighted(run.rng, [
    ['common', elite ? 30 : 62],
    ['uncommon', elite ? 45 : 30 + floor],
    ['rare', elite ? 25 : 3 + Math.floor(floor / 2)],
  ]);
}
export function rollCardChoices(run, count, elite = false) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard++ < 60) {
    const id = pick(run.rng, POOL[rollRarity(run, elite)]);
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

// ------------------------------------------------------------------- map flow
export function enterNode(run, idx) {
  const floor = run.pos.floor + 1;
  const node = run.map[floor][idx];
  run.pos = { floor, idx };
  node.visited = true;
  run.message = '';
  if (node.type === 'fight' || node.type === 'elite' || node.type === 'boss') {
    startCombat(run, node.type);
  } else if (node.type === 'rest') {
    run.screen = 'rest';
  } else if (node.type === 'shop') {
    run.shop = makeShop(run);
    run.screen = 'shop';
  } else if (node.type === 'event') {
    run.event = { ...pick(run.rng, EVENTS), resolved: null };
    run.screen = 'event';
  } else if (node.type === 'treasure') {
    const gold = randInt(run.rng, 40, 80);
    run.treasure = { relic: randomRelic(run), gold };
    run.screen = 'treasure';
  }
  return node;
}

export function continueToMap(run) {
  run.combat = null; run.reward = null; run.shop = null;
  run.event = null; run.treasure = null;
  run.screen = 'map';
}

// -------------------------------------------------------------------- combat
function makeEnemy(run, key, floor) {
  const def = ENEMIES[key];
  const scale = def.boss || def.elite ? 1 : 1 + floor * 0.028;
  const hp = Math.round(randInt(run.rng, def.hp[0], def.hp[1]) * scale);
  const e = {
    key, name: def.name, emoji: def.emoji, blurb: def.blurb,
    hp, maxHp: hp, block: 0,
    status: { burn: 0, venom: 0, weak: 0, vuln: 0, str: 0 },
    elite: !!def.elite, boss: !!def.boss,
    usedOnce: [], charging: 0, enraged: false, intent: null,
  };
  e.intent = chooseIntent(run, e, floor);
  return e;
}

function chooseIntent(run, e, floor) {
  if (e.charging > 0) {
    return { kind: 'attack', dmg: e.charging, hits: 1, label: 'UNLEASHED!', unleash: true };
  }
  const def = ENEMIES[e.key];
  let moves = def.moves.filter(m => !(m.once && e.usedOnce.includes(m.label)));
  if (e.enraged && def.enrageMoves) moves = moves.concat(def.enrageMoves);
  const move = weighted(run.rng, moves.map(m => [m, m.w || 1]));
  const bonus = def.boss || def.elite ? 0 : Math.floor(floor / 5);
  return { ...move, dmg: move.dmg ? move.dmg + bonus : move.dmg, hits: move.hits || 1 };
}

export function intentText(e) {
  const m = e.intent;
  if (!m) return '';
  const dmg = (m.dmg || 0) + e.status.str;
  switch (m.kind) {
    case 'attack': return `⚔️ ${dmg}${m.hits > 1 ? '×' + m.hits : ''} ${m.label}`;
    case 'charge': return `🔥 charging ${m.dmg + e.status.str} — ${m.label}`;
    case 'block': return `🛡️ ${m.label}`;
    case 'buff': return `💪 ${m.label}`;
    case 'debuff': return `🌫️ ${m.label}`;
    default: return m.label;
  }
}

/** Total damage the foes will deal next enemy phase, before/after Block. */
export function incomingDamage(run) {
  const c = run.combat;
  if (!c) return { gross: 0, net: 0 };
  let gross = 0;
  for (const e of aliveEnemies(run)) {
    const m = e.intent;
    if (!m || m.kind !== 'attack') continue;
    let per = m.dmg + e.status.str;
    if (e.status.weak > 0) per = Math.floor(per * 0.75);
    if (c.status.vuln > 0) per = Math.floor(per * 1.5);
    gross += per * (m.hits || 1);
  }
  return { gross, net: Math.max(0, gross - c.block) };
}

export function startCombat(run, nodeType, forcedKeys = null) {
  const floor = Math.max(0, run.pos.floor);
  let keys = forcedKeys;
  if (!keys) {
    const band = nodeType === 'boss' ? 'boss'
      : nodeType === 'elite' ? 'elite'
      : floor <= 3 ? 'early' : floor <= 7 ? 'mid' : 'late';
    keys = pick(run.rng, ENCOUNTERS[band]);
  }
  const draw = shuffle(run.rng, run.deck.map(c => ({ ...c })));
  run.combat = {
    nodeType, floor,
    enemies: keys.map(k => makeEnemy(run, k, floor)),
    draw, hand: [], discard: [], exhaust: [],
    energy: 3, maxEnergy: 3, turn: 1,
    block: hasRelic(run, 'brassKey') ? 6 : 0,
    status: {
      str: hasRelic(run, 'emberCrown') ? 1 : 0,
      dex: hasRelic(run, 'anchorStone') ? 1 : 0,
      thorns: hasRelic(run, 'ironRim') ? 3 : 0,
      regen: 0, weak: 0, vuln: 0,
    },
    powers: {},
    log: [],
  };
  if (hasRelic(run, 'stormBattery')) run.combat.energy += 1;
  run.stats.fights++;
  if (nodeType === 'elite') run.stats.elites++;
  drawCards(run, 5 + (hasRelic(run, 'wideLens') ? 1 : 0));
  run.screen = 'combat';
  logLine(run, nodeType === 'boss' ? 'The Ninth Lantern turns its lens on you.'
    : `Floor ${floor + 1}: ${run.combat.enemies.map(e => e.name).join(' + ')}`);
  return run.combat;
}

function logLine(run, text) {
  if (run.combat) {
    run.combat.log.push(text);
    if (run.combat.log.length > 6) run.combat.log.shift();
  }
}

export function drawCards(run, n) {
  const c = run.combat;
  for (let i = 0; i < n; i++) {
    if (c.draw.length === 0) {
      if (c.discard.length === 0) return;
      c.draw = shuffle(run.rng, c.discard);
      c.discard = [];
      logLine(run, 'Discard pile shuffled back into the deck.');
    }
    if (c.hand.length < 10) c.hand.push(c.draw.pop());
    else c.discard.push(c.draw.pop());
  }
}

// ------------------------------------------------------------- damage plumbing
function damageEnemy(run, e, amount, events, { ignoreBlock = false, fromAttack = true } = {}) {
  if (e.hp <= 0 || amount <= 0) return 0;
  let dmg = amount;
  if (fromAttack && e.status.vuln > 0) dmg = Math.floor(dmg * 1.5);
  let dealt = dmg;
  if (!ignoreBlock && e.block > 0) {
    const absorbed = Math.min(e.block, dmg);
    e.block -= absorbed;
    dealt = dmg - absorbed;
  }
  e.hp = Math.max(0, e.hp - dealt);
  run.stats.damageDealt += dealt;
  events.push({ type: 'dmg', target: e, amount: dealt, blocked: dmg - dealt });
  if (e.hp <= 0 && !e.countedDead) {
    e.countedDead = true;
    run.stats.kills++;
    events.push({ type: 'death', target: e });
    logLine(run, `${e.name} is extinguished.`);
    const c = run.combat;
    if (c && c.powers.predator) {
      c.status.str += 1;
      drawCards(run, 1);
      if (c.powers.predator > 1) c.energy += 1;
      logLine(run, 'Predator\'s Patience: +1 Strength, draw 1.');
    }
  }
  const def = ENEMIES[e.key];
  if (e.hp > 0 && def.enrageAt && !e.enraged && e.hp <= e.maxHp * def.enrageAt) {
    e.enraged = true;
    e.status.str += 2;
    events.push({ type: 'buff', target: e, text: 'ENRAGED +2💪' });
    logLine(run, `${e.name} cracks — ENRAGED! +2 Strength, new attacks unlocked.`);
  }
  return dealt;
}

function damagePlayer(run, amount, events, source = null) {
  const c = run.combat;
  let dmg = amount;
  if (c.status.vuln > 0) dmg = Math.floor(dmg * 1.5);
  let dealt = dmg;
  if (c.block > 0) {
    const absorbed = Math.min(c.block, dmg);
    c.block -= absorbed;
    dealt = dmg - absorbed;
  }
  run.hp = Math.max(0, run.hp - dealt);
  events.push({ type: 'dmg', target: 'player', amount: dealt, blocked: dmg - dealt });
  if (source && c.status.thorns > 0 && source.hp > 0) {
    damageEnemy(run, source, c.status.thorns, events, { fromAttack: false });
    logLine(run, `Thorns bite ${source.name} for ${c.status.thorns}.`);
  }
  return dealt;
}

function healPlayer(run, amount, events) {
  const healed = Math.min(run.maxHp - run.hp, amount);
  run.hp += healed;
  if (healed > 0) events.push({ type: 'heal', target: 'player', amount: healed });
  return healed;
}

function gainBlock(run, amount, events) {
  run.combat.block += amount;
  events.push({ type: 'block', target: 'player', amount });
}

function applyStatus(run, e, fx, events) {
  const c = run.combat;
  if (fx.burn) {
    const amt = fx.burn + (c.powers.emberHeart || 0) + (hasRelic(run, 'oilCan') ? 1 : 0);
    e.status.burn += amt;
    events.push({ type: 'status', target: e, text: `🔥+${amt}` });
  }
  if (fx.venom) {
    const amt = fx.venom + (c.powers.venomGlands || 0) + (hasRelic(run, 'venomSac') ? 1 : 0);
    e.status.venom += amt;
    events.push({ type: 'status', target: e, text: `🧪+${amt}` });
  }
  if (fx.weak) { e.status.weak += fx.weak; events.push({ type: 'status', target: e, text: `🌫️ Weak ${fx.weak}` }); }
  if (fx.vuln) { e.status.vuln += fx.vuln; events.push({ type: 'status', target: e, text: `🎯 Vuln ${fx.vuln}` }); }
}

// ----------------------------------------------------------------- card play
export function cardCost(run, cardInst) {
  return cardDef(cardInst).cost;
}
export function isPlayable(run, cardInst) {
  const c = run.combat;
  if (!c) return false;
  const def = cardDef(cardInst);
  if (def.fx.xCost) return c.energy >= 1;
  return def.cost <= c.energy;
}

export function playCard(run, handIdx, targetIdx = 0) {
  const c = run.combat;
  const events = [];
  if (!c || handIdx < 0 || handIdx >= c.hand.length) return events;
  const cardInst = c.hand[handIdx];
  const def = cardDef(cardInst);
  if (!isPlayable(run, cardInst)) return events;
  const fx = def.fx;
  const repeats = fx.xCost ? c.energy : 1;
  c.energy -= fx.xCost ? c.energy : def.cost;
  c.hand.splice(handIdx, 1);
  run.stats.cardsPlayed++;

  const alive = aliveEnemies(run);
  const target = def.target === 'enemy'
    ? (alive[targetIdx] && alive[targetIdx].hp > 0 ? alive[targetIdx] : alive[0])
    : null;
  const targets = def.target === 'all' ? alive : target ? [target] : [];

  for (let r = 0; r < repeats; r++) {
    for (const e of targets) {
      if (e.hp <= 0) continue;
      if (fx.doubleBurn) { e.status.burn = Math.min(99, e.status.burn * 2); events.push({ type: 'status', target: e, text: `🔥=${e.status.burn}` }); }
      if (fx.doubleVenom) { e.status.venom = Math.min(99, e.status.venom * 2); events.push({ type: 'status', target: e, text: `🧪=${e.status.venom}` }); }
      let base = (fx.dmg || 0)
        + (fx.dmgPerBurn ? fx.dmgPerBurn * e.status.burn : 0)
        + (fx.dmgPerVenom ? fx.dmgPerVenom * e.status.venom : 0)
        + (fx.dmgPerBlock ? fx.dmgPerBlock * c.block : 0)
        + (fx.dmgPerMissing ? Math.floor((run.maxHp - run.hp) / fx.dmgPerMissing) : 0);
      if (base > 0 || fx.dmgPerBurn || fx.dmgPerVenom || fx.dmgPerBlock) {
        let perHit = base + (def.type === 'attack' ? c.status.str : 0);
        if (c.status.weak > 0 && def.type === 'attack') perHit = Math.floor(perHit * 0.75);
        const hits = fx.hits || 1;
        for (let h = 0; h < hits && e.hp > 0; h++) damageEnemy(run, e, perHit, events);
      }
      if (e.hp > 0) applyStatus(run, e, fx, events);
    }
  }

  if (fx.block) {
    const amt = fx.block + c.status.dex + (c.powers.tideHeart || 0) + (hasRelic(run, 'tideCharm') ? 2 : 0);
    gainBlock(run, amt, events);
  }
  if (fx.selfStr) { c.status.str += fx.selfStr; events.push({ type: 'buff', target: 'player', text: `💪+${fx.selfStr}` }); }
  if (fx.selfDex) { c.status.dex += fx.selfDex; events.push({ type: 'buff', target: 'player', text: `🦶+${fx.selfDex}` }); }
  if (fx.selfThorns) { c.status.thorns += fx.selfThorns; events.push({ type: 'buff', target: 'player', text: `🌵 Thorns ${c.status.thorns}` }); }
  if (fx.selfRegen) { c.status.regen += fx.selfRegen; events.push({ type: 'buff', target: 'player', text: `🌅 Regen ${fx.selfRegen}` }); }
  if (fx.heal) healPlayer(run, fx.heal, events);
  if (fx.energy) c.energy += fx.energy;
  if (fx.power) {
    const amt = fx.powerAmt || (['emberHeart', 'venomGlands', 'tideHeart'].includes(fx.power) ? 2 : 1);
    c.powers[fx.power] = (c.powers[fx.power] || 0) + amt;
    logLine(run, `${def.name} takes hold.`);
  }
  if (fx.draw) drawCards(run, fx.draw);
  if (def.cost === 0 && !fx.xCost && c.powers.stormCoil && def.id !== 'stormCoil') {
    drawCards(run, 1);
    logLine(run, 'Storm Coil sparks: draw 1.');
  }

  if (fx.exhaust || def.type === 'power') c.exhaust.push(cardInst);
  else c.discard.push(cardInst);
  logLine(run, `You play ${def.name}${cardInst.up ? '+' : ''}.`);
  checkCombatEnd(run, events);
  return events;
}

export function usePotion(run, potionIdx, targetIdx = 0) {
  const c = run.combat;
  const events = [];
  if (!c || potionIdx < 0 || potionIdx >= run.potions.length) return events;
  const id = run.potions[potionIdx];
  const potion = POTIONS[id];
  run.potions.splice(potionIdx, 1);
  const fx = potion.fx;
  const alive = aliveEnemies(run);
  const targets = potion.target === 'all' ? alive
    : potion.target === 'enemy' ? [alive[targetIdx] || alive[0]].filter(Boolean) : [];
  for (const e of targets) {
    if (fx.dmg) damageEnemy(run, e, fx.dmg, events, { fromAttack: false });
    if (e.hp > 0) applyStatus(run, e, fx, events);
  }
  if (fx.block) gainBlock(run, fx.block, events);
  if (fx.heal) healPlayer(run, fx.heal, events);
  if (fx.energy) c.energy += fx.energy;
  if (fx.selfStr) c.status.str += fx.selfStr;
  if (fx.draw) drawCards(run, fx.draw);
  logLine(run, `You use ${potion.name}.`);
  checkCombatEnd(run, events);
  return events;
}

// ------------------------------------------------------------------ end turn
export function endTurn(run) {
  const c = run.combat;
  const events = [];
  if (!c) return events;
  run.stats.turns++;
  c.discard.push(...c.hand);
  c.hand = [];
  // Player Weak expires after the player phase it hampered.
  if (c.status.weak > 0) c.status.weak--;

  for (const e of c.enemies) {
    if (e.hp <= 0 || run.hp <= 0) continue;
    // Damage over time ticks before the foe acts; it ignores Block.
    if (e.status.burn > 0) {
      damageEnemy(run, e, e.status.burn, events, { ignoreBlock: true, fromAttack: false });
      e.status.burn = Math.max(0, e.status.burn - 1);
      logLine(run, `${e.name} burns.`);
    }
    if (e.hp > 0 && e.status.venom > 0) {
      damageEnemy(run, e, e.status.venom, events, { ignoreBlock: true, fromAttack: false });
      e.status.venom = Math.max(0, e.status.venom - 1);
      logLine(run, `Venom eats at ${e.name}.`);
    }
    if (e.hp <= 0) continue;
    e.block = 0;
    const m = e.intent;
    if (m.once) e.usedOnce.push(m.label);
    if (m.kind === 'attack') {
      let per = m.dmg + e.status.str;
      if (e.status.weak > 0) per = Math.floor(per * 0.75);
      for (let h = 0; h < (m.hits || 1) && run.hp > 0 && e.hp > 0; h++) {
        damagePlayer(run, per, events, e);
      }
      if (m.weak) c.status.weak += m.weak;
      if (m.vuln) c.status.vuln += m.vuln;
      if (m.unleash) e.charging = 0;
      logLine(run, `${e.name}: ${m.label}.`);
    } else if (m.kind === 'charge') {
      e.charging = m.dmg;
      logLine(run, `${e.name} is charging a huge hit — Block now!`);
    } else if (m.kind === 'block') {
      e.block += m.block || 0;
      if (m.str) e.status.str += m.str;
      logLine(run, `${e.name}: ${m.label} (+${m.block} Block).`);
    } else if (m.kind === 'buff') {
      if (m.str) e.status.str += m.str;
      if (m.block) e.block += m.block;
      if (m.heal) { e.hp = Math.min(e.maxHp, e.hp + m.heal); events.push({ type: 'heal', target: e, amount: m.heal }); }
      logLine(run, `${e.name}: ${m.label}.`);
    } else if (m.kind === 'debuff') {
      if (m.weak) c.status.weak += m.weak;
      if (m.vuln) c.status.vuln += m.vuln;
      logLine(run, `${e.name}: ${m.label}.`);
    }
    if (e.hp > 0) e.intent = chooseIntent(run, e, c.floor);
  }

  // Durations tick down at the end of the round.
  for (const e of c.enemies) {
    if (e.status.weak > 0) e.status.weak--;
    if (e.status.vuln > 0) e.status.vuln--;
  }
  if (c.status.vuln > 0) c.status.vuln--;

  if (checkCombatEnd(run, events)) return events;

  // New player turn.
  c.turn++;
  c.block = 0;
  c.energy = c.maxEnergy;
  if (c.status.regen > 0) healPlayer(run, c.status.regen, events);
  drawCards(run, 5);
  return events;
}

function checkCombatEnd(run, events) {
  const c = run.combat;
  if (!c) return true;
  if (run.hp <= 0) {
    run.screen = 'defeat';
    events.push({ type: 'defeat' });
    return true;
  }
  if (aliveEnemies(run).length > 0) return false;
  // Victory in this fight.
  if (c.nodeType === 'boss') {
    run.screen = 'victory';
    events.push({ type: 'victory' });
    return true;
  }
  const elite = c.nodeType === 'elite';
  let gold = elite ? randInt(run.rng, 35, 55) : randInt(run.rng, 12, 24) + c.floor;
  if (hasRelic(run, 'coinPurse')) gold = Math.round(gold * 1.3);
  run.gold += gold;
  const relic = elite ? gainRelic(run, randomRelic(run)) : null;
  let potion = null;
  const potionChance = hasRelic(run, 'glassVial') ? 0.8 : 0.35;
  if (rand(run.rng) < potionChance && run.potions.length < MAX_POTIONS) {
    potion = randomPotion(run);
    run.potions.push(potion);
  }
  if (hasRelic(run, 'keeperBoots')) healPlayer(run, 4, events);
  run.reward = {
    gold, relic, potion, elite,
    choices: rollCardChoices(run, hasRelic(run, 'luckyGull') ? 4 : 3, elite),
  };
  run.screen = 'reward';
  events.push({ type: 'reward' });
  return true;
}

export function chooseReward(run, cardId) {
  if (cardId) run.deck.push(inst(cardId));
  continueToMap(run);
}

// ---------------------------------------------------------------------- shop
function makeShop(run) {
  const discount = hasRelic(run, 'merchantSeal') ? 0.75 : 1;
  const price = base => Math.max(1, Math.round(base * discount));
  const cards = rollCardChoices(run, 5, false).map(id => {
    const rarity = CARDS[id].rarity;
    const base = rarity === 'rare' ? randInt(run.rng, 130, 170)
      : rarity === 'uncommon' ? randInt(run.rng, 70, 95) : randInt(run.rng, 45, 60);
    return { id, price: price(base), sold: false };
  });
  const relicId = randomRelic(run);
  return {
    cards,
    relic: relicId ? { id: relicId, price: price(randInt(run.rng, 140, 180)), sold: false } : null,
    potions: [0, 1].map(() => ({ id: randomPotion(run), price: price(randInt(run.rng, 45, 60)), sold: false })),
    removePrice: price(75),
    removed: false,
  };
}

export function shopBuy(run, kind, idx) {
  const shop = run.shop;
  if (!shop) return false;
  const item = kind === 'card' ? shop.cards[idx]
    : kind === 'potion' ? shop.potions[idx] : shop.relic;
  if (!item || item.sold || run.gold < item.price) return false;
  if (kind === 'potion' && run.potions.length >= MAX_POTIONS) return false;
  run.gold -= item.price;
  item.sold = true;
  if (kind === 'card') run.deck.push(inst(item.id));
  else if (kind === 'potion') run.potions.push(item.id);
  else gainRelic(run, item.id);
  return true;
}

export function shopRemoveCard(run, deckIdx) {
  const shop = run.shop;
  if (!shop || shop.removed || run.gold < shop.removePrice) return false;
  if (deckIdx < 0 || deckIdx >= run.deck.length) return false;
  run.gold -= shop.removePrice;
  shop.removed = true;
  run.deck.splice(deckIdx, 1);
  return true;
}

// ---------------------------------------------------------------------- rest
export function restHealAmount(run) {
  let amt = Math.round(run.maxHp * 0.3);
  if (hasRelic(run, 'warmBlanket')) amt = Math.round(amt * 1.5);
  return Math.min(amt, run.maxHp - run.hp);
}
export function restHeal(run) {
  run.hp += restHealAmount(run);
  continueToMap(run);
}
export function restUpgrade(run, deckIdx) {
  const card = run.deck[deckIdx];
  if (!card || card.up) return false;
  card.up = true;
  continueToMap(run);
  return true;
}

// -------------------------------------------------------------------- events
export function resolveEvent(run, choiceIdx) {
  const ev = run.event;
  if (!ev || ev.resolved) return null;
  const choice = ev.choices[choiceIdx];
  if (!choice) return null;
  if (choice.needGold && run.gold < choice.needGold) return null;
  const fx = choice.fx;
  const notes = [];
  if (fx.gold) { run.gold = Math.max(0, run.gold + fx.gold); notes.push(`${fx.gold > 0 ? '+' : ''}${fx.gold} gold`); }
  if (fx.gamble) {
    if (rand(run.rng) < 0.5) { run.gold += fx.gamble; notes.push(`The dice love you: +${fx.gamble} gold`); }
    else { run.gold -= fx.gamble; notes.push(`The ghost cackles: −${fx.gamble} gold`); }
  }
  if (fx.heal) { const h = Math.min(run.maxHp - run.hp, fx.heal); run.hp += h; notes.push(`+${h} HP`); }
  if (fx.hurt) { run.hp = Math.max(1, run.hp - fx.hurt); notes.push(`−${fx.hurt} HP`); }
  if (fx.maxHp) { run.maxHp += fx.maxHp; notes.push(`+${fx.maxHp} Max HP`); }
  if (fx.upgradeRandom) {
    const pool = run.deck.filter(c => !c.up);
    if (pool.length) { const c = pick(run.rng, pool); c.up = true; notes.push(`Upgraded ${CARDS[c.id].name}+`); }
  }
  if (fx.removeRandom && run.deck.length > 5) {
    const i = randInt(run.rng, 0, run.deck.length - 1);
    notes.push(`Removed ${CARDS[run.deck[i].id].name}`);
    run.deck.splice(i, 1);
  }
  if (fx.gainRelic) {
    const id = gainRelic(run, randomRelic(run));
    if (id) notes.push(`Relic: ${RELICS[id].emoji} ${RELICS[id].name}`);
  }
  if (fx.gainPotion) {
    for (let i = 0; i < fx.gainPotion; i++) {
      if (gainPotion(run)) notes.push(`Potion: ${POTIONS[run.potions[run.potions.length - 1]].name}`);
    }
  }
  if (fx.gainCard) {
    const id = pick(run.rng, POOL[fx.gainCard]);
    run.deck.push(inst(id));
    notes.push(`Card added: ${CARDS[id].emoji} ${CARDS[id].name}`);
  }
  ev.resolved = notes.length ? notes.join(' · ') : 'The stairs are quiet.';
  return ev.resolved;
}

export function takeTreasure(run) {
  if (!run.treasure) return;
  run.gold += run.treasure.gold;
  if (run.treasure.relic) gainRelic(run, run.treasure.relic);
  continueToMap(run);
}
