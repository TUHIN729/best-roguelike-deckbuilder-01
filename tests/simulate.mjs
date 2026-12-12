// simulate.mjs — headless balance test: a greedy bot plays full runs through
// the real engine (game/src/engine.js). Run: node tests/simulate.mjs [runs]
// The bot is deliberately mediocre (no lookahead): if it reaches the late
// floors and sometimes wins, a thinking human can win; if it always wins,
// the game is too easy; if it dies on floor 2, it is too hard.

import {
  createRun, enterNode, playCard, endTurn, usePotion, chooseReward,
  shopBuy, shopRemoveCard, restHeal, restUpgrade, resolveEvent,
  takeTreasure, continueToMap, aliveEnemies, isPlayable, incomingDamage,
} from '../game/src/engine.js';
import { CARDS, cardDef } from '../game/src/cards.js';
import { reachable } from '../game/src/map.js';

const RUNS = Number(process.argv[2] || 300);

// ---- invariant checks -------------------------------------------------------
function checkMap(run) {
  // Every node must be reachable from some floor-0 node by following edges.
  const seen = new Set(run.map[0].map((_, i) => `0:${i}`));
  for (let f = 0; f < run.map.length - 1; f++) {
    run.map[f].forEach((node, i) => {
      if (!seen.has(`${f}:${i}`)) return;
      node.edges.forEach(j => seen.add(`${f + 1}:${j}`));
    });
  }
  const total = run.map.reduce((n, floor) => n + floor.length, 0);
  if (seen.size !== total) throw new Error(`map: ${seen.size}/${total} nodes reachable`);
  if (run.map[12][0].type !== 'boss') throw new Error('map: boss not on top floor');
  if (run.map[11].some(n => n.type !== 'rest')) throw new Error('map: floor 12 is not all rests');
}
const cardCount = Object.keys(CARDS).length;
if (cardCount < 40) throw new Error(`only ${cardCount} cards`);
const a = createRun(424242), b = createRun(424242);
if (JSON.stringify(a.map) !== JSON.stringify(b.map)) throw new Error('same seed, different map');
checkMap(a);
console.log(`invariants ok: ${cardCount} cards, map fully connected, seeded determinism holds`);

// ---- greedy bot -------------------------------------------------------------
function cardScore(run, inst) {
  const def = cardDef(inst);
  const fx = def.fx;
  const c = run.combat;
  const incoming = incomingDamage(run).net;
  let s = 0;
  const alive = aliveEnemies(run);
  const maxBurn = Math.max(0, ...alive.map(e => e.status.burn));
  const maxVenom = Math.max(0, ...alive.map(e => e.status.venom));
  if (fx.dmg) s += fx.dmg * (fx.hits || 1) * (def.target === 'all' ? alive.length : 1);
  if (fx.dmgPerBurn) s += fx.dmgPerBurn * maxBurn;
  if (fx.dmgPerVenom) s += fx.dmgPerVenom * maxVenom;
  if (fx.dmgPerBlock) s += c.block;
  if (fx.dmgPerMissing) s += Math.floor((run.maxHp - run.hp) / fx.dmgPerMissing);
  if (fx.burn) s += fx.burn * 1.6 * (def.target === 'all' ? alive.length : 1);
  if (fx.venom) s += fx.venom * 1.5 * (def.target === 'all' ? alive.length : 1);
  if (fx.doubleBurn) s += maxBurn * 1.6;
  if (fx.doubleVenom) s += maxVenom * 1.5;
  if (fx.block) s += Math.min(fx.block, Math.max(incoming, 4)) * 1.15;
  if (fx.draw) s += fx.draw * 4.5;
  if (fx.energy) s += fx.energy * 7;
  if (fx.heal) s += Math.min(fx.heal, run.maxHp - run.hp) * 1.3;
  if (fx.selfStr) s += fx.selfStr * 6;
  if (fx.selfDex) s += fx.selfDex * 5;
  if (fx.selfThorns) s += fx.selfThorns * 2.5;
  if (fx.selfRegen) s += fx.selfRegen * 3.5;
  if (fx.weak) s += fx.weak * 4;
  if (fx.vuln) s += fx.vuln * 4;
  if (fx.power) s += 13;
  if (fx.xCost) s += fx.dmg * c.energy * alive.length;
  // Prefer free value first so draw/energy chains resolve before spending.
  return s / (1 + (fx.xCost ? c.energy : def.cost) * 0.55);
}

function bestTarget(run, inst) {
  const def = cardDef(inst);
  const alive = aliveEnemies(run);
  if (!alive.length) return 0;
  if (def.fx.doubleBurn || def.fx.dmgPerBurn) {
    return alive.indexOf(alive.reduce((m, e) => (e.status.burn > m.status.burn ? e : m), alive[0]));
  }
  if (def.fx.doubleVenom || def.fx.dmgPerVenom) {
    return alive.indexOf(alive.reduce((m, e) => (e.status.venom > m.status.venom ? e : m), alive[0]));
  }
  // Focus fire: finish the weakest foe to cut incoming damage.
  return alive.indexOf(alive.reduce((m, e) => (e.hp < m.hp ? e : m), alive[0]));
}

function playCombat(run) {
  let guard = 0;
  while (run.screen === 'combat' && guard++ < 80) {
    // Drink a potion when desperate or when it ends the fight.
    const alive = aliveEnemies(run);
    const potionIdx = run.potions.findIndex(id =>
      (id === 'keeperBroth' && run.hp < run.maxHp * 0.35) ||
      (id === 'stormSip' && run.combat.energy === 0 && run.combat.hand.some(h => isPlayable(run, { ...h, id: h.id }) === false && cardDef(h).cost === 1)));
    if (potionIdx >= 0) { usePotion(run, potionIdx, 0); continue; }
    let best = -1, bestScore = 0.5;
    run.combat.hand.forEach((inst, i) => {
      if (!isPlayable(run, inst)) return;
      const s = cardScore(run, inst);
      if (s > bestScore) { bestScore = s; best = i; }
    });
    if (best < 0) { endTurn(run); continue; }
    const before = run.combat.hand.length + run.combat.energy;
    playCard(run, best, bestTarget(run, run.combat.hand[best]));
    if (run.screen === 'combat' && run.combat.hand.length + run.combat.energy === before && guard > 70) break;
    void alive;
  }
  if (run.screen === 'combat') throw new Error('combat did not terminate');
}

function pickNode(run) {
  const floor = run.pos.floor + 1;
  const options = reachable(run.map, run.pos).map(idx => ({ idx, type: run.map[floor][idx].type }));
  const hpFrac = run.hp / run.maxHp;
  const score = ({ type }) => {
    switch (type) {
      case 'boss': return 100;
      case 'rest': return hpFrac < 0.55 ? 90 : 30;
      case 'elite': return hpFrac > 0.7 && floor >= 4 ? 70 : 5;
      case 'treasure': return 65;
      case 'shop': return run.gold >= 90 ? 60 : 25;
      case 'event': return 45;
      default: return 50;
    }
  };
  return options.sort((x, y) => score(y) - score(x))[0].idx;
}

function pickReward(run) {
  const archCount = {};
  run.deck.forEach(c => { const a = CARDS[c.id].arch; archCount[a] = (archCount[a] || 0) + 1; });
  const rarityValue = { common: 10, uncommon: 18, rare: 30 };
  let best = null, bestScore = run.deck.length > 24 ? 16 : 6;
  for (const id of run.reward.choices) {
    const def = CARDS[id];
    const s = rarityValue[def.rarity] + (archCount[def.arch] || 0) * 1.6;
    if (s > bestScore) { bestScore = s; best = id; }
  }
  chooseReward(run, best);
}

function playRun(seed) {
  const run = createRun(seed);
  let guard = 0;
  while (!['victory', 'defeat'].includes(run.screen) && guard++ < 400) {
    if (run.hp < 0 || run.hp > run.maxHp) throw new Error(`hp out of bounds: ${run.hp}/${run.maxHp}`);
    switch (run.screen) {
      case 'map': enterNode(run, pickNode(run)); break;
      case 'combat': playCombat(run); break;
      case 'reward': pickReward(run); break;
      case 'shop': {
        if (run.shop.relic && !run.shop.relic.sold && run.gold >= run.shop.relic.price + 40) shopBuy(run, 'relic', 0);
        const affordable = run.shop.cards
          .map((item, i) => ({ item, i }))
          .filter(({ item }) => !item.sold && run.gold >= item.price)
          .sort((x, y) => y.item.price - x.item.price);
        if (affordable.length && run.gold > 130) shopBuy(run, 'card', affordable[0].i);
        const starterIdx = run.deck.findIndex(c => CARDS[c.id].rarity === 'starter' && !c.up);
        if (!run.shop.removed && starterIdx >= 0 && run.gold >= run.shop.removePrice + 30) {
          shopRemoveCard(run, starterIdx);
        }
        continueToMap(run);
        break;
      }
      case 'rest': {
        if (run.hp < run.maxHp * 0.5) restHeal(run);
        else {
          const order = { rare: 0, uncommon: 1, common: 2, starter: 3 };
          const idx = run.deck
            .map((c, i) => ({ c, i }))
            .filter(({ c }) => !c.up)
            .sort((x, y) => order[CARDS[x.c.id].rarity] - order[CARDS[y.c.id].rarity])[0]?.i;
          if (idx !== undefined) restUpgrade(run, idx); else restHeal(run);
        }
        break;
      }
      case 'event': {
        const choices = run.event.choices;
        let idx = choices.findIndex(ch => ch.fx.gainRelic && (!ch.needGold || run.gold >= ch.needGold));
        if (idx < 0) idx = choices.findIndex(ch => ch.fx.upgradeRandom || ch.fx.maxHp);
        if (idx < 0) idx = choices.findIndex(ch => !ch.needGold || run.gold >= ch.needGold);
        resolveEvent(run, Math.max(0, idx));
        continueToMap(run);
        break;
      }
      case 'treasure': takeTreasure(run); break;
      default: throw new Error(`unknown screen ${run.screen}`);
    }
  }
  if (guard >= 400) throw new Error('run did not terminate');
  return run;
}

let wins = 0, floorSum = 0, deckSum = 0, relicSum = 0, bossReached = 0;
const deathFloor = {};
for (let i = 0; i < RUNS; i++) {
  const run = playRun(1000 + i * 7919);
  if (run.screen === 'victory') wins++;
  else deathFloor[run.pos.floor + 1] = (deathFloor[run.pos.floor + 1] || 0) + 1;
  if (run.pos.floor === 12) bossReached++;
  floorSum += run.pos.floor + 1;
  deckSum += run.deck.length;
  relicSum += run.relics.length;
}
console.log(`runs: ${RUNS}`);
console.log(`greedy-bot wins: ${wins} (${(100 * wins / RUNS).toFixed(1)}%), reached boss: ${bossReached}`);
console.log(`avg floor reached: ${(floorSum / RUNS).toFixed(1)}/13, avg deck: ${(deckSum / RUNS).toFixed(1)} cards, avg relics: ${(relicSum / RUNS).toFixed(1)}`);
console.log('deaths by floor:', Object.entries(deathFloor).sort((x, y) => x[0] - y[0]).map(([f, n]) => `F${f}:${n}`).join(' '));
