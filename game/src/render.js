// render.js — turns engine state into the 1280×800 stage.
// Pure string building: main.js owns input and re-renders after each action.
// Screens: title, map, combat, reward, shop, rest, event, treasure,
// victory, defeat — plus deck/help modals over any of them.

import { CARDS, cardDef, ARCH_LABEL } from './cards.js';
import { RELICS, POTIONS } from './items.js';
import { NODE_META, FLOORS, COLS, reachable } from './map.js';
import { intentText, incomingDamage, isPlayable, restHealAmount, MAX_POTIONS } from './engine.js';
import { seedCode } from './rng.js';

const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const pct = (a, b) => Math.max(0, Math.min(100, Math.round((a / b) * 100)));

export function cardHtml(inst, opts = {}) {
  const def = cardDef(inst);
  const classes = ['card', def.arch, def.rarity, opts.mini ? 'mini' : '',
    opts.playable ? 'playable' : '', opts.unplayable ? 'unplayable' : '',
    opts.selected ? 'selected' : '', opts.pickable ? 'pickable' : ''].join(' ');
  const cost = def.fx.xCost ? 'X' : def.cost;
  return `<div class="${classes}" ${opts.attrs || ''} title="${esc(def.name)} — ${esc(ARCH_LABEL[def.arch])} ${def.rarity}">
    <div class="cost">${cost}</div>
    <div class="cname">${esc(def.name)}${inst.up ? '+' : ''}</div>
    <div class="cart">${def.emoji}</div>
    <div class="ctype">${def.type} · ${def.rarity}</div>
    <div class="ctext">${esc(def.text)}</div>
    ${opts.key ? `<div class="keyhint">${opts.key}</div>` : ''}
  </div>`;
}

function statusChips(status, isPlayer) {
  const chips = [];
  if (status.burn) chips.push(`<span class="chip bad">🔥 Burn ${status.burn}</span>`);
  if (status.venom) chips.push(`<span class="chip bad">🧪 Venom ${status.venom}</span>`);
  if (status.weak) chips.push(`<span class="chip bad">🌫️ Weak ${status.weak}</span>`);
  if (status.vuln) chips.push(`<span class="chip bad">🎯 Vuln ${status.vuln}</span>`);
  if (status.str) chips.push(`<span class="chip good">💪 Str ${status.str}</span>`);
  if (isPlayer && status.dex) chips.push(`<span class="chip good">🦶 Dex ${status.dex}</span>`);
  if (isPlayer && status.thorns) chips.push(`<span class="chip good">🌵 Thorns ${status.thorns}</span>`);
  if (isPlayer && status.regen) chips.push(`<span class="chip good">🌅 Regen ${status.regen}</span>`);
  return chips.join('');
}

function topbar(run, ui) {
  const relics = run.relics.map(id =>
    `<span title="${esc(RELICS[id].name)}: ${esc(RELICS[id].text)}">${RELICS[id].emoji}</span>`).join('');
  const potions = run.potions.map((id, i) =>
    `<button class="potionbtn" data-action="potion" data-idx="${i}" ${run.screen !== 'combat' ? 'disabled' : ''}
      title="${esc(POTIONS[id].name)}: ${esc(POTIONS[id].text)}">${POTIONS[id].emoji}</button>`).join('');
  const floor = run.pos.floor < 0 ? '—' : `${run.pos.floor + 1} / ${FLOORS}`;
  return `<div id="topbar">
    <div class="logo">🏮 EMBERFALL<small>ASHES OF THE NINTH LANTERN</small></div>
    <div class="stat hpwrap"><div style="flex:1">
      <div class="hpbar"><div style="width:${pct(run.hp, run.maxHp)}%"></div></div>
      <div class="hptext">❤️ ${run.hp} / ${run.maxHp} HP</div></div></div>
    <div class="stat" title="Gold">🪙 ${run.gold}</div>
    <div class="stat" title="Floor">🗼 Floor ${floor}</div>
    <button class="topbtn" data-action="deck" title="View your deck (D)">🃏 Deck ${run.deck.length}</button>
    <div class="relicrow" title="Relics">${relics}</div>
    <div class="potionrow" title="Potions (${run.potions.length}/${MAX_POTIONS})">${potions}</div>
    <button class="topbtn" data-action="help" title="Help (H)">?</button>
    <button class="topbtn" data-action="mute" title="Sound (M)">${ui.muted ? '🔇' : '🔊'}</button>
  </div>`;
}

// --------------------------------------------------------------------- title
function titleScreen(ui) {
  return `<div class="titlewrap">
    <div class="titlelantern">🏮</div>
    <h1 class="title">EMBERFALL</h1>
    <div class="subtitle">Ashes of the Ninth Lantern</div>
    <p class="titleblurb">The lighthouse drowned, but its ninth lantern still burns — and it is
    hungry. You are the new keeper. Climb <b>13 floors</b> of branching stairs, build your deck
    card by card, gather relics, read every foe's intent, and snuff the Ninth Lantern.
    Death is permanent. The stairs rearrange every run.</p>
    <div class="archrow">
      <div class="archchip">🔥 Ember<small>stack Burn, detonate it</small></div>
      <div class="archchip">🧪 Venom<small>poison, then cash in</small></div>
      <div class="archchip">🌊 Tide<small>Block becomes damage</small></div>
      <div class="archchip">⚡ Storm<small>0-cost draw chains</small></div>
    </div>
    <button class="bigbtn" data-action="start">🕯️ Begin the Climb</button>
    <div class="seedrow">Seed (optional, for repeatable runs):
      <input id="seedinput" type="text" placeholder="random" value="${esc(ui.seedText || '')}" maxlength="12">
      <span>same seed = same stairs</span></div>
    <div class="controlsline">🖱️ Click cards &amp; foes · ⌨️ 1–9 play card · ←/→ choose target · Space end turn · D deck · H help · M mute</div>
  </div>`;
}

// ----------------------------------------------------------------------- map
function mapScreen(run) {
  const reach = new Set(reachable(run.map, run.pos));
  const W = 978, H = 746, padX = 90, padTop = 52, padBot = 46;
  const x = col => padX + (col / (COLS - 1)) * (W - padX * 2);
  const y = floor => H - padBot - (floor / (FLOORS - 1)) * (H - padTop - padBot);
  let lines = '';
  run.map.forEach((nodes, floor) => {
    if (floor >= FLOORS - 1) return;
    nodes.forEach(node => {
      node.edges.forEach(nextIdx => {
        const next = run.map[floor + 1][nextIdx];
        const onPath = node.visited && next.visited;
        const open = floor === run.pos.floor && reach.has(nextIdx);
        lines += `<line x1="${x(node.col)}" y1="${y(floor)}" x2="${x(next.col)}" y2="${y(floor + 1)}"
          stroke="${open ? '#ffd166' : onPath ? '#7fb069' : 'rgba(205,191,163,.32)'}"
          stroke-width="${open ? 4 : 2.5}" stroke-dasharray="${open || onPath ? '0' : '5 6'}"/>`;
      });
    });
  });
  let nodesHtml = '';
  run.map.forEach((nodes, floor) => {
    nodesHtml += `<div class="floorlabel" style="top:${y(floor) - 7}px">F${floor + 1}</div>`;
    nodes.forEach((node, idx) => {
      const meta = NODE_META[node.type];
      const isReach = floor === run.pos.floor + 1 && reach.has(idx);
      const isCurrent = floor === run.pos.floor && idx === run.pos.idx;
      const cls = ['mapnode', node.type === 'boss' ? 'boss' : '',
        isCurrent ? 'current' : node.visited ? 'visited' : isReach ? 'reachable' : 'locked'].join(' ');
      nodesHtml += `<button class="${cls}" style="left:${x(node.col)}px;top:${y(floor)}px;border-color:${isReach || isCurrent ? '#ffd166' : meta.color}"
        ${isReach ? `data-action="node" data-idx="${idx}"` : 'disabled'}
        title="Floor ${floor + 1}: ${meta.label}">${meta.emoji}</button>`;
    });
  });
  const legend = Object.values(NODE_META).map(m =>
    `<div style="border-left:4px solid ${m.color}">${m.emoji} ${m.label}</div>`).join('');
  return `<div class="mapwrap">
    <div class="mapside">
      <h2>🗼 The Climb</h2>
      <p>Choose a glowing room. Every route trades safety for power: elites guard relics,
      shops thin your deck, rests heal or upgrade. The <b>Ninth Lantern</b> waits at the top —
      and there is no way back down.</p>
      <div class="legend">${legend}</div>
      <div class="mapstats">
        ❤️ ${run.hp}/${run.maxHp} HP · 🪙 ${run.gold} gold<br>
        🃏 ${run.deck.length} cards · ${run.relics.length} relics · ${run.potions.length} potions<br>
        ⚔️ ${run.stats.fights} fights · 💀 ${run.stats.kills} foes extinguished<br>
        🌱 Seed ${seedCode(run.seed)}
      </div>
    </div>
    <div class="maparea"><svg width="${W}" height="${H}">${lines}</svg>${nodesHtml}</div>
  </div>`;
}

// -------------------------------------------------------------------- combat
function combatScreen(run, ui) {
  const c = run.combat;
  const incoming = incomingDamage(run);
  const alive = c.enemies.filter(e => e.hp > 0);
  const selecting = (ui.selectedHand !== null && ui.selectedHand !== undefined)
    || (ui.pendingPotion !== null && ui.pendingPotion !== undefined);
  const foes = c.enemies.map((e, i) => {
    if (e.hp <= 0) return `<div class="foe" style="opacity:.25"><div class="intent calm">extinguished</div>
      <div class="avatar">💨</div><div class="name">${esc(e.name)}</div><div class="sub">gone</div>
      <div class="barwrap"><div class="bar"><div class="hp" style="width:0%"></div><span>0 / ${e.maxHp}</span></div></div>
      <div class="chips"></div></div>`;
    const intentCls = e.intent.kind === 'charge' || e.intent.unleash ? 'charge'
      : e.intent.kind === 'attack' ? '' : 'calm';
    return `<div class="foe ${e.boss ? 'bossfoe' : ''} ${selecting ? 'targetable' : ''}"
        data-action="enemy" data-idx="${i}" data-anchor="enemy-${i}" title="${esc(e.blurb)}">
      <div class="intent ${intentCls}">${esc(intentText(e))}</div>
      <div class="avatar">${e.emoji}</div>
      <div class="name">${esc(e.name)}${e.elite ? ' 💀' : ''}${e.enraged ? ' 😡' : ''}</div>
      <div class="sub">${esc(e.blurb)}</div>
      <div class="barwrap"><div class="bar"><div class="hp" style="width:${pct(e.hp, e.maxHp)}%"></div>
        <span>❤️ ${e.hp} / ${e.maxHp}</span></div></div>
      <div class="chips">${e.block ? `<span class="chip block">🛡️ Block ${e.block}</span>` : ''}${statusChips(e.status, false)}</div>
    </div>`;
  }).join('');
  const hand = c.hand.map((inst, i) => {
    const def = cardDef(inst);
    const playable = isPlayable(run, inst);
    return cardHtml(inst, {
      playable, unplayable: !playable, selected: ui.selectedHand === i,
      key: i + 1, attrs: `data-action="card" data-idx="${i}" title="${esc(def.name)}: ${esc(def.text)}"`,
    });
  }).join('');
  const powers = Object.keys(c.powers).map(id => {
    const card = Object.values(CARDS).find(k => k.fx.power === id);
    return card ? `<span class="chip good" title="${esc(card.text)}">${card.emoji} ${esc(card.name)}</span>` : '';
  }).join('');
  const log = c.log.slice(-2).join(' &nbsp;·&nbsp; ');
  return `
  <div class="arena">
    <div class="keeper" data-anchor="player">
      <div class="intent calm">🕯️ Turn ${c.turn} · Floor ${c.floor + 1}</div>
      <div class="avatar">🧙</div>
      <div class="name">The Lantern Keeper</div>
      <div class="sub">deck of ${run.deck.length} · ${run.relics.length} relics</div>
      <div class="barwrap"><div class="bar"><div class="ph" style="width:${pct(run.hp, run.maxHp)}%"></div>
        <span>❤️ ${run.hp} / ${run.maxHp}</span></div></div>
      <div class="chips">${c.block ? `<span class="chip block">🛡️ Block ${c.block}</span>` : ''}${statusChips(c.status, true)}${powers}</div>
    </div>
    <div class="vs">
      <div class="incoming ${incoming.net === 0 ? 'safe' : ''}">
        ${incoming.gross === 0 ? '🌤️ No incoming damage — strike freely!'
          : `⚠️ Incoming: ${incoming.gross} damage${c.block ? ` − 🛡️${c.block} Block` : ''} = <b>${incoming.net} to your HP</b>`}
      </div>
      ${selecting ? '<div style="margin-top:12px;font-size:16px;font-weight:800;color:#ffd166">🎯 Choose a target (click a foe, or ←/→ then Enter)</div>' : ''}
    </div>
    <div class="foes">${foes}</div>
  </div>
  <div class="logstrip">📜 ${log || 'The stairs creak…'}</div>
  <div class="handzone">
    <div class="pile"><div class="stack">🃏<div style="font-size:15px;font-weight:900">${c.draw.length}</div></div>
      <div class="count">Draw pile</div><div class="plabel">DECK ${run.deck.length}</div></div>
    <div class="energyorb" title="Energy: spend it on cards, refills each turn">
      <div class="num">⚡${c.energy}</div><div class="elabel">ENERGY / ${c.maxEnergy}</div></div>
    <div class="hand">${hand || '<div style="font-size:18px;color:#cdbfa3;padding-bottom:90px">Hand empty — end your turn.</div>'}</div>
    <div class="pile"><div class="stack discard">🗑️<div style="font-size:15px;font-weight:900">${c.discard.length}</div></div>
      <div class="count">Discard</div><div class="plabel">EXHAUST ${c.exhaust.length}</div></div>
    <div class="endturn"><button class="bigbtn" data-action="endturn">End Turn ▶</button>
      <small>Space / Enter · ${alive.length} foe${alive.length === 1 ? '' : 's'} remain</small></div>
  </div>`;
}

// ------------------------------------------------------- reward / shop / etc
function rewardScreen(run) {
  const r = run.reward;
  const lines = [`🪙 +${r.gold} gold`];
  if (r.relic) lines.push(`${RELICS[r.relic].emoji} Relic gained: <b>${esc(RELICS[r.relic].name)}</b> — ${esc(RELICS[r.relic].text)}`);
  if (r.potion) lines.push(`${POTIONS[r.potion].emoji} Potion gained: <b>${esc(POTIONS[r.potion].name)}</b> — ${esc(POTIONS[r.potion].text)}`);
  const choices = r.choices.map(id => cardHtml({ id, up: false },
    { pickable: true, attrs: `data-action="reward" data-id="${id}"` })).join('');
  return `<div class="centerwrap">
    <h2>${r.elite ? '💀 Elite Extinguished!' : '⚔️ Victory!'}</h2>
    <div class="rewardlines">${lines.join('<br>')}</div>
    <p class="flavour">Choose <b>one card</b> to add to your deck — or skip, and keep it lean.
    A smaller deck draws its best cards more often.</p>
    <div class="choicecards">${choices}</div>
    <button class="ghostbtn" data-action="reward" data-id="">Skip — keep the deck lean</button>
  </div>`;
}

function shopScreen(run, ui) {
  const shop = run.shop;
  if (ui.shopRemoveMode) {
    const cards = run.deck.map((inst, i) => cardHtml(inst,
      { mini: true, pickable: true, attrs: `data-action="shop-remove" data-idx="${i}"` })).join('');
    return `<div class="centerwrap"><h2>🗑️ Remove a Card</h2>
      <p class="flavour">The merchant feeds it to a gull. Cost: 🪙 ${shop.removePrice}. Thinning weak cards makes every draw stronger.</p>
      <div class="deckgrid">${cards}</div>
      <button class="ghostbtn" data-action="shop-remove-mode" style="margin-top:18px">← Back to the shop</button></div>`;
  }
  const cardItems = shop.cards.map((item, i) => `<div class="shopitem">
    ${item.sold ? '<div class="itembox" style="opacity:.45"><div class="iemoji">💨</div><div class="iname">Sold</div></div>'
      : cardHtml({ id: item.id, up: false }, { pickable: run.gold >= item.price, attrs: `data-action="shop-card" data-idx="${i}"` })}
    ${item.sold ? '<div class="soldtag">SOLD</div>' : `<div class="price ${run.gold < item.price ? 'cant' : ''}">🪙 ${item.price}</div>`}
  </div>`).join('');
  const relicItem = shop.relic ? `<div class="shopitem">
    ${shop.relic.sold ? '<div class="itembox" style="opacity:.45"><div class="iemoji">💨</div><div class="iname">Sold</div></div>'
      : `<div class="itembox ${run.gold >= shop.relic.price ? 'pickable' : ''}" data-action="shop-relic" style="cursor:pointer">
         <div class="ctype" style="font-size:11px;font-weight:900;letter-spacing:1.6px">RELIC</div>
         <div class="iemoji">${RELICS[shop.relic.id].emoji}</div>
         <div class="iname">${esc(RELICS[shop.relic.id].name)}</div>
         <div class="itext">${esc(RELICS[shop.relic.id].text)}</div></div>`}
    ${shop.relic.sold ? '<div class="soldtag">SOLD</div>' : `<div class="price ${run.gold < shop.relic.price ? 'cant' : ''}">🪙 ${shop.relic.price}</div>`}
  </div>` : '';
  const potionItems = shop.potions.map((item, i) => `<div class="shopitem">
    ${item.sold ? '<div class="itembox" style="opacity:.45"><div class="iemoji">💨</div><div class="iname">Sold</div></div>'
      : `<div class="itembox" data-action="shop-potion" data-idx="${i}" style="cursor:pointer">
         <div class="ctype" style="font-size:11px;font-weight:900;letter-spacing:1.6px">POTION</div>
         <div class="iemoji">${POTIONS[item.id].emoji}</div>
         <div class="iname">${esc(POTIONS[item.id].name)}</div>
         <div class="itext">${esc(POTIONS[item.id].text)}</div></div>`}
    ${item.sold ? '<div class="soldtag">SOLD</div>' : `<div class="price ${run.gold < item.price ? 'cant' : ''}">🪙 ${item.price}</div>`}
  </div>`).join('');
  return `<div class="centerwrap" style="padding-top:22px">
    <h2>🛒 The Gull Merchant</h2>
    <p class="flavour">"Shiny for shiny, keeper." You carry 🪙 <b>${run.gold}</b> gold · potions ${run.potions.length}/${MAX_POTIONS}</p>
    <div class="shopgrid">${cardItems}</div>
    <div class="shopgrid" style="margin-top:2px">${relicItem}${potionItems}
      <div class="shopitem"><div class="itembox" ${shop.removed ? '' : 'data-action="shop-remove-mode"'} style="cursor:pointer;${shop.removed ? 'opacity:.45' : ''}">
        <div class="ctype" style="font-size:11px;font-weight:900;letter-spacing:1.6px">SERVICE</div>
        <div class="iemoji">🗑️</div><div class="iname">Remove a Card</div>
        <div class="itext">Feed one card from your deck to a gull, forever.</div></div>
      ${shop.removed ? '<div class="soldtag">DONE</div>' : `<div class="price ${run.gold < shop.removePrice ? 'cant' : ''}">🪙 ${shop.removePrice}</div>`}</div>
    </div>
    <button class="bigbtn" data-action="leave">Leave the Shop ▶</button>
  </div>`;
}

function restScreen(run, ui) {
  if (ui.restMode === 'upgrade') {
    const cards = run.deck.map((inst, i) => cardHtml(inst, {
      mini: true, pickable: !inst.up,
      attrs: inst.up ? '' : `data-action="rest-upgrade" data-idx="${i}"`,
    })).join('');
    return `<div class="centerwrap"><h2>🔨 Upgrade a Card</h2>
      <p class="flavour">By lantern-light you sharpen one card forever. Upgraded cards show a <b>+</b>.</p>
      <div class="deckgrid">${cards}</div>
      <button class="ghostbtn" data-action="rest-back" style="margin-top:18px">← Back</button></div>`;
  }
  const heal = restHealAmount(run);
  return `<div class="centerwrap">
    <div class="eventemoji">🔥</div>
    <h2>A Keeper's Rest</h2>
    <p class="flavour">A dry landing, a small fire, the sea muttering far below. The Ninth Lantern
    waits above. Choose one:</p>
    <div class="optionrow">
      <button class="optioncard" data-action="rest-heal" ${heal <= 0 ? 'disabled' : ''}>
        <div class="oemoji">🛏️</div><h3>Rest</h3>
        <p>Heal <b>${heal} HP</b> (30% of max${run.relics.includes('warmBlanket') ? ', +50% from your Warm Blanket' : ''}).<br>Now: ❤️ ${run.hp}/${run.maxHp}</p></button>
      <button class="optioncard" data-action="rest-upgrade-mode">
        <div class="oemoji">🔨</div><h3>Upgrade a Card</h3>
        <p>Permanently strengthen one card in your deck of ${run.deck.length}.<br>Often worth more than healing.</p></button>
    </div>
  </div>`;
}

function eventScreen(run) {
  const ev = run.event;
  const body = ev.resolved
    ? `<div class="rewardlines" style="margin-top:22px">✨ ${esc(ev.resolved)}</div>
       <button class="bigbtn" data-action="leave" style="margin-top:26px">Climb On ▶</button>`
    : `<div class="optionrow" style="flex-direction:column;gap:14px;margin-top:24px">
        ${ev.choices.map((ch, i) => `<button class="optioncard" style="width:640px;padding:16px 26px;text-align:left"
            data-action="event-choice" data-idx="${i}" ${ch.needGold && run.gold < ch.needGold ? 'disabled' : ''}>
          <h3 style="margin:0;font-size:20px">${esc(ch.label)}${ch.needGold && run.gold < ch.needGold ? ` (need 🪙${ch.needGold})` : ''}</h3>
          <p>${esc(ch.sub)}</p></button>`).join('')}
      </div>`;
  return `<div class="centerwrap">
    <div class="eventemoji">${ev.emoji}</div>
    <h2>${esc(ev.title)}</h2>
    <p class="flavour">${esc(ev.text)}</p>
    ${body}
  </div>`;
}

function treasureScreen(run) {
  const t = run.treasure;
  return `<div class="centerwrap">
    <div class="eventemoji">🧰</div>
    <h2>A Keeper's Cache</h2>
    <p class="flavour">Behind a loose stone: supplies left by a keeper who climbed before you.</p>
    <div class="rewardlines" style="margin-top:16px">🪙 +${t.gold} gold
      ${t.relic ? `<br>${RELICS[t.relic].emoji} Relic: <b>${esc(RELICS[t.relic].name)}</b> — ${esc(RELICS[t.relic].text)}` : ''}</div>
    <button class="bigbtn" data-action="treasure" style="margin-top:28px">Take Everything ▶</button>
  </div>`;
}

function endScreen(run, victory) {
  const s = run.stats;
  return `<div class="centerwrap" style="padding-top:56px">
    <div class="endemoji">${victory ? '🌅' : '💀'}</div>
    <h2 style="font-size:54px">${victory ? 'THE LIGHT IS YOURS' : 'THE LANTERN GOES OUT'}</h2>
    <p class="flavour">${victory
      ? 'The Ninth Lantern cracks, sighs, and becomes only a lamp again. Ships you will never see turn safely home. You are the keeper now — until the next climber comes.'
      : `The stairs keep your cards. Somewhere below, a new keeper is already lighting a lantern. (Permadeath: this run is over — but the seed ${seedCode(run.seed)} can be retried.)`}</p>
    <div class="endstats">
      <div class="endstat"><b>${run.pos.floor + 1}/13</b><span>FLOOR REACHED</span></div>
      <div class="endstat"><b>${s.kills}</b><span>FOES EXTINGUISHED</span></div>
      <div class="endstat"><b>${s.cardsPlayed}</b><span>CARDS PLAYED</span></div>
      <div class="endstat"><b>${run.deck.length}</b><span>DECK SIZE</span></div>
      <div class="endstat"><b>${run.relics.length}</b><span>RELICS</span></div>
      <div class="endstat"><b>${seedCode(run.seed)}</b><span>SEED</span></div>
    </div>
    <button class="bigbtn" data-action="newrun">🕯️ New Run</button>
  </div>`;
}

// --------------------------------------------------------------------- modal
function modal(run, ui) {
  if (ui.modal === 'deck') {
    const sorted = [...run.deck].sort((a, b) => CARDS[a.id].name.localeCompare(CARDS[b.id].name));
    const cards = sorted.map(inst => cardHtml(inst, { mini: true })).join('');
    const relics = run.relics.map(id => `${RELICS[id].emoji} <b>${esc(RELICS[id].name)}</b> — ${esc(RELICS[id].text)}`).join('<br>');
    return `<div class="modalback" data-action="close-modal"><div class="modal panel">
      <h2>🃏 Your Deck (${run.deck.length} cards)</h2>
      <p>${relics}</p>
      <div class="deckgrid" style="width:100%;max-height:430px;overflow-y:auto;padding:6px">${cards}</div>
      <button class="ghostbtn" data-action="close-modal" style="margin-top:14px">Close (Esc)</button>
    </div></div>`;
  }
  if (ui.modal === 'help') {
    return `<div class="modalback" data-action="close-modal"><div class="modal panel" style="width:860px">
      <h2>🏮 How to Play Emberfall</h2>
      <ul>
        <li><b>Goal:</b> climb 13 floors of the drowned lighthouse and defeat the <b>Ninth Lantern</b>. Death ends the run.</li>
        <li><b>Map:</b> click a glowing room. ⚔️ fights give cards, 💀 elites give relics, 🛒 shops sell and remove cards, 🔥 rests heal or upgrade, ❓ events gamble, 🧰 treasure is free power.</li>
        <li><b>Combat:</b> you have ⚡3 Energy and draw 5 cards each turn. Click a card (or press 1–9); targeted cards then ask you to click a foe. <b>Space</b> ends the turn.</li>
        <li><b>Intents:</b> the pill above each foe is exactly what it will do next — ⚔️ attack, 🛡️ block, 💪 buff, 🌫️ debuff, 🔥 a charged mega-hit. The banner totals incoming damage after your Block.</li>
        <li><b>Statuses:</b> 🔥 Burn and 🧪 Venom tick for their stacks each enemy turn (ignoring Block) then fade by 1. 🌫️ Weak = −25% damage dealt. 🎯 Vulnerable = +50% damage taken. 💪 Strength adds to every hit; 🦶 Dexterity to every Block card.</li>
        <li><b>Builds:</b> 🔥 Ember stacks Burn then doubles/detonates it · 🧪 Venom poisons then cashes in · 🌊 Tide turns Block into damage · ⚡ Storm chains 0-cost draw. Powers and relics bend the rules all fight/run.</li>
        <li><b>Deck advice:</b> skipping card rewards and removing starters at shops makes your best cards show up far more often.</li>
      </ul>
      <button class="ghostbtn" data-action="close-modal">Close (Esc)</button>
    </div></div>`;
  }
  return '';
}

export function render(run, ui) {
  if (!run || ui.screen === 'title') {
    return titleScreen(ui) + (ui.modal ? modal(run || { deck: [], relics: [] }, ui) : '');
  }
  let body = '';
  switch (run.screen) {
    case 'map': body = mapScreen(run); break;
    case 'combat': body = combatScreen(run, ui); break;
    case 'reward': body = rewardScreen(run); break;
    case 'shop': body = shopScreen(run, ui); break;
    case 'rest': body = restScreen(run, ui); break;
    case 'event': body = eventScreen(run); break;
    case 'treasure': body = treasureScreen(run); break;
    case 'victory': body = endScreen(run, true); break;
    case 'defeat': body = endScreen(run, false); break;
    default: body = mapScreen(run);
  }
  return topbar(run, ui) + body
    + (ui.toast ? `<div class="toast">${esc(ui.toast)}</div>` : '')
    + '<div id="floaters"></div>'
    + modal(run, ui);
}
