// items.js — relics, potions and stairwell events.
// Relics are run-long passive rules; potions are one-shot combat tools;
// events are the strange choices between floors. Engine hooks live in
// engine.js (hasRelic checks); this file is the catalogue and the flavour.

export const RELICS = {
  brassKey:    { name: 'Brass Key', emoji: '🗝️', text: 'Start each fight with 6 Block.' },
  oilCan:      { name: 'Oil Can', emoji: '🛢️', text: 'Burn you apply is increased by 1.' },
  venomSac:    { name: 'Venom Sac', emoji: '🧫', text: 'Venom you apply is increased by 1.' },
  tideCharm:   { name: 'Tide Charm', emoji: '🐚', text: 'Block from cards is increased by 2.' },
  stormBattery:{ name: 'Storm Battery', emoji: '🔋', text: 'Gain 1 extra Energy on turn 1 of each fight.' },
  wideLens:    { name: 'Wide Lens', emoji: '🔎', text: 'Draw 1 extra card on turn 1 of each fight.' },
  keeperBoots: { name: 'Keeper\'s Boots', emoji: '🥾', text: 'Heal 4 HP after every fight.' },
  ironRim:     { name: 'Iron Rim', emoji: '⛓️', text: 'Start each fight with 3 Thorns.' },
  coinPurse:   { name: 'Coin Purse', emoji: '👛', text: 'Gain 30% more gold from fights.' },
  merchantSeal:{ name: 'Merchant\'s Seal', emoji: '🧾', text: 'Shop prices are 25% lower.' },
  warmBlanket: { name: 'Warm Blanket', emoji: '🧣', text: 'Resting heals 50% more.' },
  secondHeart: { name: 'Second Heart', emoji: '💓', text: 'Gain 12 Max HP. Heal 12 HP now.' },
  luckyGull:   { name: 'Lucky Gull Feather', emoji: '🪶', text: 'Card rewards offer 4 choices instead of 3.' },
  glassVial:   { name: 'Glass Vial', emoji: '🍶', text: 'Potions drop far more often. Gain a random potion.' },
  emberCrown:  { name: 'Ember Crown', emoji: '👑', text: 'Start each fight with 1 Strength.' },
  anchorStone: { name: 'Anchor Stone', emoji: '⚓', text: 'Start each fight with 1 Dexterity.' },
};

export const POTIONS = {
  emberDraught: { name: 'Ember Draught', emoji: '🧪', text: 'Deal 12 damage to a foe.', target: 'enemy', fx: { dmg: 12 } },
  tideTonic:    { name: 'Tide Tonic', emoji: '🫧', text: 'Gain 12 Block.', target: 'self', fx: { block: 12 } },
  stormSip:     { name: 'Storm Sip', emoji: '⚡', text: 'Gain 2 Energy.', target: 'self', fx: { energy: 2 } },
  keeperBroth:  { name: 'Keeper\'s Broth', emoji: '🍲', text: 'Heal 10 HP.', target: 'self', fx: { heal: 10 } },
  giantOil:     { name: 'Giant\'s Oil', emoji: '💪', text: 'Gain 2 Strength this fight.', target: 'self', fx: { selfStr: 2 } },
  clearEyes:    { name: 'Clear Eyes', emoji: '👀', text: 'Draw 3 cards.', target: 'self', fx: { draw: 3 } },
  venomFlask:   { name: 'Venom Flask', emoji: '☠️', text: 'Apply 8 Venom to a foe.', target: 'enemy', fx: { venom: 8 } },
  fireBomb:     { name: 'Fire Bomb', emoji: '💣', text: 'Deal 8 damage to ALL foes.', target: 'all', fx: { dmg: 8 } },
};

// Events: choices are resolved by engine.resolveEvent using `fx` fields:
// heal, hurt, gold, maxHp, upgradeRandom, removeRandom, gainRelic,
// gainPotion, gainCard (rarity), gamble (50% double-or-nothing gold).
export const EVENTS = [
  {
    id: 'drownedShrine', emoji: '⛩️', title: 'The Drowned Shrine',
    text: 'A shrine to the tide, half under black water. Coins glint below the surface — and something glints back.',
    choices: [
      { label: 'Pray and offer 20 gold', sub: 'Heal 14 HP', fx: { gold: -20, heal: 14 }, needGold: 20 },
      { label: 'Reach in and grab the coins', sub: 'Gain 55 gold, take 6 damage', fx: { gold: 55, hurt: 6 } },
      { label: 'Leave it be', sub: 'Nothing happens', fx: {} },
    ],
  },
  {
    id: 'keepersJournal', emoji: '📖', title: 'A Keeper\'s Journal',
    text: 'The last keeper\'s journal, open to a page of card diagrams in a careful hand. The ink is still wet.',
    choices: [
      { label: 'Study the diagrams', sub: 'Upgrade a random card', fx: { upgradeRandom: true } },
      { label: 'Tear out the last page', sub: 'Gain a rare card, take 5 damage', fx: { gainCard: 'rare', hurt: 5 } },
      { label: 'Close it gently', sub: 'Heal 6 HP', fx: { heal: 6 } },
    ],
  },
  {
    id: 'gullMarket', emoji: '🐦', title: 'The Gull Market',
    text: 'A gull in a tiny scarf guards a pile of shiny things. It accepts one shiny thing in trade.',
    choices: [
      { label: 'Trade 35 gold', sub: 'Gain a random relic', fx: { gold: -35, gainRelic: true }, needGold: 35 },
      { label: 'Trade a card from your deck', sub: 'Remove a random card, gain 40 gold', fx: { removeRandom: true, gold: 40 } },
      { label: 'Bow and back away', sub: 'Nothing happens', fx: {} },
    ],
  },
  {
    id: 'oilCellar', emoji: '🛢️', title: 'The Oil Cellar',
    text: 'Barrels of lamp oil, and a workbench with the keeper\'s tools laid out like a surgeon\'s.',
    choices: [
      { label: 'Refine your technique', sub: 'Upgrade a random card', fx: { upgradeRandom: true } },
      { label: 'Drink the tonic on the bench', sub: 'Gain 6 Max HP', fx: { maxHp: 6, heal: 6 } },
      { label: 'Bottle what you can carry', sub: 'Gain 2 random potions', fx: { gainPotion: 2 } },
    ],
  },
  {
    id: 'mirrorLanding', emoji: '🪞', title: 'The Mirror Landing',
    text: 'Your reflection is holding a card you do not own, and smiling a half-second too late.',
    choices: [
      { label: 'Take the card', sub: 'Gain an uncommon card', fx: { gainCard: 'uncommon' } },
      { label: 'Shatter the mirror', sub: 'Gain 45 gold, take 4 damage', fx: { gold: 45, hurt: 4 } },
      { label: 'Walk past without looking', sub: 'Heal 4 HP', fx: { heal: 4 } },
    ],
  },
  {
    id: 'gamblingGhost', emoji: '🎲', title: 'The Gambling Ghost',
    text: 'A translucent keeper rattles dice made of knucklebones. "Double or nothing, successor."',
    choices: [
      { label: 'Bet 40 gold', sub: '50%: gain 80 gold. 50%: lose the bet', fx: { gamble: 40 }, needGold: 40 },
      { label: 'Ask how he died', sub: 'He tells you. Heal 8 HP', fx: { heal: 8 } },
      { label: 'Decline politely', sub: 'Nothing happens', fx: {} },
    ],
  },
  {
    id: 'woundedSailor', emoji: '🧑‍✈️', title: 'The Wounded Sailor',
    text: 'A sailor washed up the stairs, somehow. She presses a bundle into your hands. "For the light," she says.',
    choices: [
      { label: 'Accept the bundle', sub: 'Gain a random potion and 25 gold', fx: { gainPotion: 1, gold: 25 } },
      { label: 'Tend her wounds first', sub: 'Heal 10 HP, gain a relic', fx: { heal: 10, gainRelic: true } },
    ],
  },
  {
    id: 'crackedLens', emoji: '🔭', title: 'The Cracked Lens',
    text: 'A spare lens, cracked in a perfect spiral. Looking through it, the stairs look shorter.',
    choices: [
      { label: 'Grind it into your lantern', sub: 'Gain 8 Max HP', fx: { maxHp: 8, heal: 8 } },
      { label: 'Sell the shards below', sub: 'Gain 60 gold', fx: { gold: 60 } },
      { label: 'Study the spiral', sub: 'Upgrade a random card', fx: { upgradeRandom: true } },
    ],
  },
];
