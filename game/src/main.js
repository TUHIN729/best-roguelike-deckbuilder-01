// main.js — Emberfall's browser shell: input, sound, floating damage numbers,
// stage scaling, and screenshot staging (?shot=combat|map|reward|boss renders
// real game states for the entry screenshots). All rules live in engine.js.

import {
  createRun, enterNode, playCard, endTurn, usePotion, chooseReward,
  shopBuy, shopRemoveCard, restHeal, restUpgrade, resolveEvent,
  takeTreasure, continueToMap, startCombat, aliveEnemies, isPlayable,
} from './engine.js';
import { cardDef } from './cards.js';
import { POTIONS } from './items.js';
import { render } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const stage = document.getElementById('stage');
let run = null;
const ui = {
  screen: 'title', selectedHand: null, targetIdx: 0, pendingPotion: null,
  modal: null, shopRemoveMode: false, restMode: null, toast: '',
  muted: false, seedText: '',
};
let toastTimer = null;
let endRecorded = false;

function draw() {
  stage.innerHTML = render(run, ui);
  if (run && (run.screen === 'victory' || run.screen === 'defeat') && !endRecorded) {
    endRecorded = true;
    try {
      const rec = JSON.parse(localStorage.getItem('emberfall-record') || '{"runs":0,"wins":0,"bestFloor":0}');
      rec.runs++;
      if (run.screen === 'victory') rec.wins++;
      rec.bestFloor = Math.max(rec.bestFloor, run.pos.floor + 1);
      localStorage.setItem('emberfall-record', JSON.stringify(rec));
    } catch { /* storage unavailable: the run still counts in our hearts */ }
  }
}

function toast(text) {
  ui.toast = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { ui.toast = ''; draw(); }, 2600);
}

function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
  stage.style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitStage);
fitStage();

// ---------------------------------------------------------- floating numbers
function spawnFloaters(events) {
  const layer = document.getElementById('floaters');
  if (!layer || !run || !run.combat) return;
  const stageRect = stage.getBoundingClientRect();
  const scale = stageRect.width / 1280;
  events.slice(0, 14).forEach((ev, i) => {
    let anchor = null;
    if (ev.target === 'player') anchor = stage.querySelector('[data-anchor="player"]');
    else if (ev.target && typeof ev.target === 'object') {
      const idx = run.combat.enemies.indexOf(ev.target);
      anchor = stage.querySelector(`[data-anchor="enemy-${idx}"]`);
    }
    if (!anchor) return;
    const r = anchor.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = 'floater';
    if (ev.type === 'dmg') {
      el.textContent = ev.amount > 0 ? `−${ev.amount}` : '🛡️ blocked';
      el.classList.add(ev.target === 'player' ? 'hurt' : '');
      if (ev.amount === 0) el.classList.add('block');
    } else if (ev.type === 'heal') { el.textContent = `+${ev.amount} ❤️`; el.classList.add('heal'); }
    else if (ev.type === 'block') { el.textContent = `🛡️ +${ev.amount}`; el.classList.add('block'); }
    else if (ev.type === 'status' || ev.type === 'buff') { el.textContent = ev.text; el.classList.add('status'); }
    else if (ev.type === 'death') { el.textContent = '💨 extinguished'; el.classList.add('status'); }
    else return;
    el.style.left = `${(r.left - stageRect.left) / scale + r.width / scale / 2 + ((i % 3) - 1) * 44}px`;
    el.style.top = `${(r.top - stageRect.top) / scale + 92 + (i % 2) * 30}px`;
    el.style.animationDelay = `${i * 0.09}s`;
    layer.appendChild(el);
    if (ev.type === 'dmg' && ev.amount > 0) {
      anchor.classList.remove('shake');
      void anchor.offsetWidth;
      anchor.classList.add('shake');
    }
  });
}

function afterAction(events, sound) {
  ui.selectedHand = null;
  ui.pendingPotion = null;
  draw();
  if (events && events.length) spawnFloaters(events);
  if (sound) sound();
  if (run && run.screen === 'victory') sfx.victory();
  if (run && run.screen === 'defeat') sfx.defeat();
  if (run && run.screen === 'reward') sfx.coin();
}

// ------------------------------------------------------------------- actions
function parseSeed(text) {
  const t = (text || '').trim();
  if (!t) return Math.floor(Math.random() * 1e9);
  if (/^\d+$/.test(t)) return Number(t) % 2147483647;
  let h = 2166136261;
  for (const ch of t) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function startRun() {
  const input = document.getElementById('seedinput');
  ui.seedText = input ? input.value : '';
  run = createRun(parseSeed(ui.seedText));
  ui.screen = 'game';
  ui.modal = null; ui.shopRemoveMode = false; ui.restMode = null;
  endRecorded = false;
  sfx.turn();
  draw();
}

function playHandCard(handIdx, targetAliveIdx = 0) {
  const inst = run.combat.hand[handIdx];
  if (!inst || !isPlayable(run, inst)) { toast('Not enough ⚡ Energy for that card.'); draw(); return; }
  const events = playCard(run, handIdx, targetAliveIdx);
  const def = cardDef(inst);
  afterAction(events, () => (def.type === 'attack' ? sfx.attack() : def.fx.block ? sfx.block() : sfx.playCard()));
}

function onCardClick(handIdx) {
  const inst = run.combat.hand[handIdx];
  if (!inst) return;
  if (!isPlayable(run, inst)) { toast('Not enough ⚡ Energy for that card.'); draw(); return; }
  const def = cardDef(inst);
  const alive = aliveEnemies(run);
  if (def.target === 'enemy' && alive.length > 1 && ui.selectedHand !== handIdx) {
    ui.selectedHand = handIdx;
    ui.targetIdx = 0;
    sfx.select();
    draw();
    return;
  }
  playHandCard(handIdx, ui.targetIdx);
}

function onEnemyClick(enemyArrayIdx) {
  const alive = aliveEnemies(run);
  const enemy = run.combat.enemies[enemyArrayIdx];
  const aliveIdx = alive.indexOf(enemy);
  if (aliveIdx < 0) return;
  if (ui.pendingPotion !== null) {
    const events = usePotion(run, ui.pendingPotion, aliveIdx);
    afterAction(events, sfx.playCard);
  } else if (ui.selectedHand !== null) {
    playHandCard(ui.selectedHand, aliveIdx);
  }
}

stage.addEventListener('click', ev => {
  const el = ev.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const action = el.dataset.action;
  const idx = el.dataset.idx !== undefined ? Number(el.dataset.idx) : null;
  switch (action) {
    case 'start': startRun(); break;
    case 'newrun': ui.screen = 'title'; run = null; draw(); break;
    case 'node': enterNode(run, idx); sfx.turn(); draw(); break;
    case 'card': onCardClick(idx); break;
    case 'enemy': onEnemyClick(idx); break;
    case 'endturn': afterAction(endTurn(run), sfx.turn); break;
    case 'potion': {
      const potion = POTIONS[run.potions[idx]];
      if (potion.target === 'enemy' && aliveEnemies(run).length > 1) {
        ui.pendingPotion = idx;
        toast(`${potion.emoji} ${potion.name}: click a foe to target it.`);
        draw();
      } else {
        afterAction(usePotion(run, idx, 0), sfx.heal);
      }
      break;
    }
    case 'reward': chooseReward(run, el.dataset.id || null); sfx.coin(); draw(); break;
    case 'shop-card': if (shopBuy(run, 'card', idx)) sfx.coin(); else toast('Not enough gold.'); draw(); break;
    case 'shop-potion': if (shopBuy(run, 'potion', idx)) sfx.coin(); else toast('Cannot buy that potion (gold or slots).'); draw(); break;
    case 'shop-relic': if (shopBuy(run, 'relic', 0)) sfx.coin(); else toast('Not enough gold.'); draw(); break;
    case 'shop-remove-mode': ui.shopRemoveMode = !ui.shopRemoveMode; draw(); break;
    case 'shop-remove': if (shopRemoveCard(run, idx)) { ui.shopRemoveMode = false; sfx.coin(); } draw(); break;
    case 'leave': continueToMap(run); draw(); break;
    case 'rest-heal': restHeal(run); sfx.heal(); draw(); break;
    case 'rest-upgrade-mode': ui.restMode = 'upgrade'; draw(); break;
    case 'rest-back': ui.restMode = null; draw(); break;
    case 'rest-upgrade': if (restUpgrade(run, idx)) { ui.restMode = null; sfx.coin(); } draw(); break;
    case 'event-choice': resolveEvent(run, idx); sfx.select(); draw(); break;
    case 'treasure': takeTreasure(run); sfx.coin(); draw(); break;
    case 'deck': ui.modal = 'deck'; draw(); break;
    case 'help': ui.modal = 'help'; draw(); break;
    case 'close-modal': if (ev.target === el || el.tagName === 'BUTTON') { ui.modal = null; draw(); } break;
    case 'mute': ui.muted = !ui.muted; setMuted(ui.muted); draw(); break;
  }
});

window.addEventListener('keydown', ev => {
  if (ev.target && ev.target.tagName === 'INPUT') {
    if (ev.key === 'Enter') startRun();
    return;
  }
  const key = ev.key.toLowerCase();
  if (key === 'm') { ui.muted = !ui.muted; setMuted(ui.muted); draw(); return; }
  if (key === 'escape') { ui.modal = null; ui.selectedHand = null; ui.pendingPotion = null; draw(); return; }
  if (!run) { if (key === 'enter' || key === ' ') startRun(); return; }
  if (key === 'd') { ui.modal = ui.modal === 'deck' ? null : 'deck'; draw(); return; }
  if (key === 'h') { ui.modal = ui.modal === 'help' ? null : 'help'; draw(); return; }
  if (run.screen !== 'combat' || ui.modal) return;
  if (/^[1-9]$/.test(key)) { onCardClick(Number(key) - 1); return; }
  if (key === 'arrowleft' || key === 'arrowright') {
    const alive = aliveEnemies(run);
    if (alive.length) {
      ui.targetIdx = (ui.targetIdx + (key === 'arrowright' ? 1 : -1) + alive.length) % alive.length;
      toast(`🎯 Target: ${alive[ui.targetIdx].name}`);
      draw();
    }
    return;
  }
  if (key === ' ' || key === 'enter') {
    ev.preventDefault();
    if (ui.selectedHand !== null) playHandCard(ui.selectedHand, ui.targetIdx);
    else afterAction(endTurn(run), sfx.turn);
  }
});

// ------------------------------------------------------- screenshot staging
// ?shot=combat|map|reward|boss builds a real mid-run state through the same
// engine the player uses, so screenshots are honest renders of the game.
function stagedRun() {
  const r = createRun(20261212);
  const add = (...ids) => ids.forEach(id => r.deck.push({ uid: 9000 + r.deck.length, id, up: false }));
  add('infernoBrand', 'fanFlames', 'brace', 'venomDart', 'stormJab', 'kindle', 'cinderSlash');
  r.relics = ['brassKey', 'oilCan', 'wideLens', 'keeperBoots'];
  r.potions = ['emberDraught', 'tideTonic', 'stormSip'];
  r.gold = 137;
  return r;
}
function stageShot(name) {
  const r = stagedRun();
  if (name === 'combat') {
    r.pos = { floor: 5, idx: 0 };
    r.hp = 57;
    startCombat(r, 'fight', ['eelCoil', 'tideCultist']);
    const c = r.combat;
    c.hand = ['infernoBrand', 'fanFlames', 'brace', 'stormJab', 'venomDart']
      .map((id, i) => ({ uid: 7000 + i, id, up: id === 'venomDart' }));
    c.draw = r.deck.slice(0, 9).map(x => ({ ...x }));
    c.discard = r.deck.slice(9, 12).map(x => ({ ...x }));
    c.exhaust = [{ uid: 7100, id: 'secondWind', up: false }];
    c.block = 9; c.energy = 3; c.turn = 3;
    c.status.str = 1;
    c.enemies[0].hp = 26; c.enemies[0].status.burn = 6; c.enemies[0].status.venom = 4;
    c.enemies[0].intent = { kind: 'attack', dmg: 4, hits: 3, label: 'Triple Jolt' };
    c.enemies[1].hp = 34; c.enemies[1].block = 6; c.enemies[1].status.vuln = 1;
    c.enemies[1].intent = { kind: 'attack', dmg: 10, hits: 1, label: 'Brine Lash' };
    c.log = ['Tide Cultist: Ritual of Tides.', 'You play First Flare. Eel Coil burns.'];
  } else if (name === 'map') {
    r.hp = 49; r.gold = 86;
    let idx = 0;
    for (let floor = 0; floor < 5; floor++) {
      const nodes = r.map[floor];
      idx = floor === 0 ? Math.floor(nodes.length / 2) : r.map[floor - 1][r.pos.idx].edges[0];
      nodes[idx].visited = true;
      r.pos = { floor, idx };
    }
    r.stats = { fights: 4, kills: 6, cardsPlayed: 31, damageDealt: 212, turns: 14, elites: 0 };
    r.screen = 'map';
  } else if (name === 'reward') {
    r.pos = { floor: 7, idx: 0 };
    r.hp = 44;
    r.reward = {
      gold: 48, relic: 'emberCrown', potion: 'fireBomb', elite: true,
      choices: ['novaLantern', 'stormCoil', 'bulwarkBash'],
    };
    r.screen = 'reward';
  } else if (name === 'boss') {
    r.deck.push(...['executioner', 'grandAegis', 'timeDilation', 'pyreDance', 'secondWind', 'aegis', 'stoke']
      .map((id, i) => ({ uid: 8000 + i, id, up: id === 'pyreDance' })));
    r.relics = ['brassKey', 'oilCan', 'wideLens', 'keeperBoots', 'emberCrown', 'tideCharm'];
    r.maxHp = 84; r.hp = 43; r.gold = 64;
    r.pos = { floor: 12, idx: 0 };
    startCombat(r, 'boss', ['ninthLantern']);
    const c = r.combat;
    c.hand = ['executioner', 'grandAegis', 'timeDilation', 'pyreDance', 'secondWind']
      .map((id, i) => ({ uid: 7200 + i, id, up: id === 'pyreDance' }));
    c.draw = r.deck.slice(0, 11).map(x => ({ ...x }));
    c.discard = r.deck.slice(11, 16).map(x => ({ ...x }));
    c.block = 14; c.energy = 3; c.turn = 6;
    c.status.str = 2; c.status.dex = 1; c.status.thorns = 3;
    const boss = c.enemies[0];
    boss.hp = 98; boss.enraged = true; boss.block = 12;
    boss.status.burn = 9; boss.status.venom = 6; boss.status.str = 2;
    boss.intent = { kind: 'attack', dmg: 10, hits: 3, label: 'Fractured Light' };
    c.log = ['The Ninth Lantern cracks — ENRAGED!', 'You play Inferno Brand.'];
  } else {
    return false;
  }
  run = r;
  ui.screen = 'game';
  endRecorded = true;
  draw();
  return true;
}

const shot = new URLSearchParams(location.search).get('shot');
if (!shot || !stageShot(shot)) draw();
