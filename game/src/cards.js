// cards.js — the full card pool of Emberfall (46 cards).
//
// Four archetypes that combine into plans:
//   Ember  🔥  stack Burn, then detonate it (Fan the Flames, Pyre Dance)
//   Venom  🧪  stack Venom, then cash it in (Venom Fang, Distill)
//   Tide   🌊  gain huge Block, then spend it as damage (Bulwark Bash)
//   Storm  ⚡  0-cost cards and draw chains that refill your hand
// plus neutral tools (Strength, Dexterity, Weak, Vulnerable, healing).
//
// A card is pure data. fx fields the engine understands:
//   dmg, hits, block, draw, energy, heal, gold,
//   burn / venom / weak / vuln   (status applied to the target, or all foes)
//   selfStr / selfDex / selfThorns / selfRegen   (buffs for the keeper)
//   dmgPerBurn / dmgPerVenom / dmgPerBlock        (scaling damage)
//   doubleBurn / doubleVenom     (multiply a foe's stacks)
//   xCost                        (spend all energy, repeat per point)
//   exhaust                      (removed for the rest of the fight)
//   power                        (persistent effect id, see engine.js)
// upFx / upCost describe the upgraded version (rest sites, some events).

const C = (id, name, emoji, type, rarity, arch, cost, target, text, fx, upText, upFx, upCost) =>
  ({ id, name, emoji, type, rarity, arch, cost, target, text, fx, upText, upFx: upFx || {}, upCost });

export const CARDS = {};
function def(...args) { const c = C(...args); CARDS[c.id] = c; return c; }

// ---- Starter deck -----------------------------------------------------------
def('sparkStrike', 'Spark Strike', '✨', 'attack', 'starter', 'ember', 1, 'enemy',
  'Deal 6 damage.', { dmg: 6 }, 'Deal 9 damage.', { dmg: 9 });
def('lanternGuard', 'Lantern Guard', '🏮', 'skill', 'starter', 'tide', 1, 'self',
  'Gain 5 Block.', { block: 5 }, 'Gain 8 Block.', { block: 8 });
def('firstFlare', 'First Flare', '🔥', 'attack', 'starter', 'ember', 1, 'enemy',
  'Deal 4 damage. Apply 3 Burn.', { dmg: 4, burn: 3 },
  'Deal 6 damage. Apply 5 Burn.', { dmg: 6, burn: 5 });

// ---- Common attacks ---------------------------------------------------------
def('cinderSlash', 'Cinder Slash', '🗡️', 'attack', 'common', 'ember', 1, 'enemy',
  'Deal 9 damage.', { dmg: 9 }, 'Deal 13 damage.', { dmg: 13 });
def('twinFlames', 'Twin Flames', '🔥', 'attack', 'common', 'ember', 1, 'enemy',
  'Deal 4 damage twice. Apply 2 Burn.', { dmg: 4, hits: 2, burn: 2 },
  'Deal 6 damage twice. Apply 3 Burn.', { dmg: 6, hits: 2, burn: 3 });
def('gullPeck', 'Gull Peck', '🪶', 'attack', 'common', 'storm', 1, 'enemy',
  'Deal 3 damage 3 times.', { dmg: 3, hits: 3 },
  'Deal 4 damage 3 times.', { dmg: 4, hits: 3 });
def('brineBolt', 'Brine Bolt', '💧', 'attack', 'common', 'tide', 1, 'enemy',
  'Deal 7 damage. Apply 1 Weak.', { dmg: 7, weak: 1 },
  'Deal 10 damage. Apply 2 Weak.', { dmg: 10, weak: 2 });
def('venomDart', 'Venom Dart', '🎯', 'attack', 'common', 'venom', 1, 'enemy',
  'Deal 4 damage. Apply 3 Venom.', { dmg: 4, venom: 3 },
  'Deal 6 damage. Apply 5 Venom.', { dmg: 6, venom: 5 });
def('ashKick', 'Ash Kick', '👢', 'attack', 'common', 'neutral', 1, 'enemy',
  'Deal 8 damage. Draw 1 card.', { dmg: 8, draw: 1 },
  'Deal 11 damage. Draw 1 card.', { dmg: 11, draw: 1 });
def('stormJab', 'Storm Jab', '⚡', 'attack', 'common', 'storm', 0, 'enemy',
  'Deal 4 damage.', { dmg: 4 }, 'Deal 7 damage.', { dmg: 7 });
def('lanternSwing', 'Lantern Swing', '🏮', 'attack', 'common', 'neutral', 2, 'enemy',
  'Deal 12 damage. Apply 1 Vulnerable.', { dmg: 12, vuln: 1 },
  'Deal 16 damage. Apply 2 Vulnerable.', { dmg: 16, vuln: 2 });
def('sweepingArc', 'Sweeping Arc', '🌊', 'attack', 'common', 'tide', 1, 'all',
  'Deal 5 damage to ALL foes.', { dmg: 5 }, 'Deal 8 damage to ALL foes.', { dmg: 8 });

// ---- Common skills ----------------------------------------------------------
def('brace', 'Brace', '🛡️', 'skill', 'common', 'tide', 1, 'self',
  'Gain 9 Block.', { block: 9 }, 'Gain 13 Block.', { block: 13 });
def('kindle', 'Kindle', '🕯️', 'skill', 'common', 'storm', 1, 'self',
  'Draw 2 cards.', { draw: 2 }, 'Draw 3 cards.', { draw: 3 });
def('oilFlask', 'Oil Flask', '🫙', 'skill', 'common', 'ember', 1, 'enemy',
  'Apply 5 Burn.', { burn: 5 }, 'Apply 8 Burn.', { burn: 8 });
def('venomVial', 'Venom Vial', '🧪', 'skill', 'common', 'venom', 1, 'enemy',
  'Apply 6 Venom.', { venom: 6 }, 'Apply 9 Venom.', { venom: 9 });
def('seaWall', 'Sea Wall', '🧱', 'skill', 'common', 'tide', 2, 'self',
  'Gain 15 Block.', { block: 15 }, 'Gain 20 Block.', { block: 20 });
def('secondWind', 'Second Wind', '🌬️', 'skill', 'common', 'storm', 0, 'self',
  'Gain 1 Energy. Draw 1 card. Exhaust.', { energy: 1, draw: 1, exhaust: true },
  'Gain 1 Energy. Draw 2 cards. Exhaust.', { energy: 1, draw: 2, exhaust: true });
def('sidestep', 'Sidestep', '👟', 'skill', 'common', 'storm', 1, 'self',
  'Gain 6 Block. Draw 1 card.', { block: 6, draw: 1 },
  'Gain 9 Block. Draw 1 card.', { block: 9, draw: 1 });
def('markPrey', 'Mark Prey', '👁️', 'skill', 'common', 'neutral', 1, 'enemy',
  'Apply 2 Vulnerable.', { vuln: 2 }, 'Apply 3 Vulnerable.', { vuln: 3 });
def('dampen', 'Dampen', '🌫️', 'skill', 'common', 'neutral', 1, 'enemy',
  'Apply 2 Weak.', { weak: 2 }, 'Apply 3 Weak.', { weak: 3 });
def('fieldBandage', 'Field Bandage', '🩹', 'skill', 'common', 'neutral', 1, 'self',
  'Heal 5 HP. Exhaust.', { heal: 5, exhaust: true },
  'Heal 9 HP. Exhaust.', { heal: 9, exhaust: true });

// ---- Uncommon ---------------------------------------------------------------
def('infernoBrand', 'Inferno Brand', '♨️', 'attack', 'uncommon', 'ember', 2, 'enemy',
  'Deal 12 damage. Apply 5 Burn.', { dmg: 12, burn: 5 },
  'Deal 16 damage. Apply 7 Burn.', { dmg: 16, burn: 7 });
def('pyreDance', 'Pyre Dance', '💃', 'attack', 'uncommon', 'ember', 1, 'enemy',
  'Deal 3 damage for each Burn on the foe.', { dmgPerBurn: 3 },
  'Deal 4 damage for each Burn on the foe.', { dmgPerBurn: 4 });
def('fanFlames', 'Fan the Flames', '🪭', 'skill', 'uncommon', 'ember', 1, 'enemy',
  'Double a foe\'s Burn.', { doubleBurn: true },
  'Double a foe\'s Burn. Draw 1 card.', { doubleBurn: true, draw: 1 });
def('corrosiveRain', 'Corrosive Rain', '🌧️', 'skill', 'uncommon', 'venom', 1, 'all',
  'Apply 4 Venom to ALL foes.', { venom: 4 },
  'Apply 6 Venom to ALL foes.', { venom: 6 });
def('venomFang', 'Venom Fang', '🐍', 'attack', 'uncommon', 'venom', 1, 'enemy',
  'Deal 2 damage for each Venom on the foe.', { dmgPerVenom: 2 },
  'Deal 3 damage for each Venom on the foe.', { dmgPerVenom: 3 });
def('distill', 'Distill', '⚗️', 'skill', 'uncommon', 'venom', 1, 'enemy',
  'Double a foe\'s Venom.', { doubleVenom: true },
  'Double a foe\'s Venom. Gain 1 Energy.', { doubleVenom: true, energy: 1 });
def('bulwarkBash', 'Bulwark Bash', '🏰', 'attack', 'uncommon', 'tide', 1, 'enemy',
  'Deal damage equal to your Block.', { dmgPerBlock: 1 },
  'Deal damage equal to your Block, plus 6.', { dmgPerBlock: 1, dmg: 6 });
def('aegis', 'Aegis of Tides', '🔱', 'skill', 'uncommon', 'tide', 2, 'self',
  'Gain 14 Block. Draw 1 card.', { block: 14, draw: 1 },
  'Gain 19 Block. Draw 1 card.', { block: 19, draw: 1 });
def('riposte', 'Riposte', '🤺', 'skill', 'uncommon', 'tide', 1, 'self',
  'Gain 7 Block and 3 Thorns this fight.', { block: 7, selfThorns: 3 },
  'Gain 10 Block and 4 Thorns this fight.', { block: 10, selfThorns: 4 });
def('stormChain', 'Storm Chain', '⛓️', 'attack', 'uncommon', 'storm', 0, 'enemy',
  'Deal 5 damage. Draw 1 card.', { dmg: 5, draw: 1 },
  'Deal 8 damage. Draw 1 card.', { dmg: 8, draw: 1 });
def('overcharge', 'Overcharge', '🔋', 'skill', 'uncommon', 'storm', 0, 'self',
  'Gain 2 Energy. Exhaust.', { energy: 2, exhaust: true },
  'Gain 2 Energy. Draw 1 card. Exhaust.', { energy: 2, draw: 1, exhaust: true });
def('stoke', 'Stoke the Fire', '💪', 'skill', 'uncommon', 'neutral', 1, 'self',
  'Gain 2 Strength.', { selfStr: 2 }, 'Gain 3 Strength.', { selfStr: 3 });
def('footwork', 'Footwork', '🦶', 'skill', 'uncommon', 'neutral', 1, 'self',
  'Gain 2 Dexterity.', { selfDex: 2 }, 'Gain 3 Dexterity.', { selfDex: 3 });
def('warmGlow', 'Warm Glow', '🌅', 'skill', 'uncommon', 'neutral', 1, 'self',
  'Gain 3 Regeneration.', { selfRegen: 3 }, 'Gain 5 Regeneration.', { selfRegen: 5 });
def('cull', 'Cull', '🪓', 'attack', 'uncommon', 'neutral', 2, 'enemy',
  'Deal 20 damage. Exhaust.', { dmg: 20, exhaust: true },
  'Deal 28 damage. Exhaust.', { dmg: 28, exhaust: true });
def('whirlpool', 'Whirlpool', '🌀', 'attack', 'uncommon', 'tide', 0, 'all',
  'Spend all Energy. Deal 5 damage to ALL foes per Energy spent.',
  { dmg: 5, xCost: true },
  'Spend all Energy. Deal 7 damage to ALL foes per Energy spent.',
  { dmg: 7, xCost: true });
def('seek', 'Seek the Light', '🔭', 'skill', 'uncommon', 'storm', 1, 'self',
  'Draw 3 cards. Exhaust.', { draw: 3, exhaust: true },
  'Draw 3 cards.', { draw: 3 });

// ---- Powers (persistent for the fight) --------------------------------------
def('emberHeart', 'Ember Heart', '❤️‍🔥', 'power', 'uncommon', 'ember', 1, 'self',
  'Power: Burn you apply is increased by 2.', { power: 'emberHeart' },
  'Power: Burn you apply is increased by 3.', { power: 'emberHeart', powerAmt: 3 });
def('venomGlands', 'Venom Glands', '🦂', 'power', 'uncommon', 'venom', 1, 'self',
  'Power: Venom you apply is increased by 2.', { power: 'venomGlands' },
  'Power: Venom you apply is increased by 3.', { power: 'venomGlands', powerAmt: 3 });
def('tideHeart', 'Tide Heart', '🫀', 'power', 'uncommon', 'tide', 1, 'self',
  'Power: Block from cards is increased by 3.', { power: 'tideHeart' },
  'Power: Block from cards is increased by 5.', { power: 'tideHeart', powerAmt: 5 });
def('stormCoil', 'Storm Coil', '🌩️', 'power', 'rare', 'storm', 1, 'self',
  'Power: whenever you play a 0-cost card, draw 1 card.', { power: 'stormCoil' },
  'Power: 0-cost cards draw 1. Gain 1 Energy now.', { power: 'stormCoil', energy: 1 });
def('ironLantern', 'Iron Lantern', '⚓', 'power', 'uncommon', 'tide', 1, 'self',
  'Power: gain 4 Thorns.', { power: 'ironLantern', selfThorns: 4 },
  'Power: gain 6 Thorns.', { power: 'ironLantern', selfThorns: 6 });
def('predator', 'Predator\'s Patience', '🦉', 'power', 'rare', 'neutral', 1, 'self',
  'Power: whenever a foe dies, gain 1 Strength and draw 1 card.', { power: 'predator' },
  'Power: on a kill, gain 1 Strength, draw 1, gain 1 Energy.',
  { power: 'predator', powerAmt: 1 });

// ---- Rare -------------------------------------------------------------------
def('novaLantern', 'Nova Lantern', '🌟', 'attack', 'rare', 'ember', 2, 'all',
  'Deal 16 damage to ALL foes. Apply 3 Burn to ALL foes.', { dmg: 16, burn: 3 },
  'Deal 22 damage to ALL foes. Apply 5 Burn to ALL foes.', { dmg: 22, burn: 5 });
def('executioner', 'Executioner', '⚔️', 'attack', 'rare', 'neutral', 3, 'enemy',
  'Deal 32 damage.', { dmg: 32 }, 'Deal 44 damage.', { dmg: 44 });
def('phoenix', 'Phoenix Down', '🦚', 'skill', 'rare', 'ember', 2, 'self',
  'Heal 12 HP. Gain 1 Strength. Exhaust.', { heal: 12, selfStr: 1, exhaust: true },
  'Heal 18 HP. Gain 2 Strength. Exhaust.', { heal: 18, selfStr: 2, exhaust: true });
def('grandAegis', 'Grand Aegis', '🏯', 'skill', 'rare', 'tide', 2, 'self',
  'Gain 24 Block.', { block: 24 }, 'Gain 32 Block.', { block: 32 });
def('timeDilation', 'Time Dilation', '⏳', 'skill', 'rare', 'storm', 1, 'self',
  'Draw 4 cards. Gain 1 Energy. Exhaust.', { draw: 4, energy: 1, exhaust: true },
  'Draw 5 cards. Gain 1 Energy. Exhaust.', { draw: 5, energy: 1, exhaust: true });
def('lastLight', 'Last Light', '🌇', 'attack', 'rare', 'ember', 2, 'enemy',
  'Deal 10 damage, plus 1 for every 4 HP you are missing.', { dmg: 10, dmgPerMissing: 4 },
  'Deal 14 damage, plus 1 for every 3 HP you are missing.', { dmg: 14, dmgPerMissing: 3 });
def('serpentKiss', 'Serpent\'s Kiss', '💋', 'attack', 'rare', 'venom', 2, 'enemy',
  'Deal 10 damage. Apply 8 Venom.', { dmg: 10, venom: 8 },
  'Deal 14 damage. Apply 12 Venom.', { dmg: 14, venom: 12 });

export const STARTER_DECK = [
  'sparkStrike', 'sparkStrike', 'sparkStrike', 'sparkStrike',
  'lanternGuard', 'lanternGuard', 'lanternGuard', 'lanternGuard',
  'firstFlare', 'firstFlare',
];

export const POOL = {
  common: Object.values(CARDS).filter(c => c.rarity === 'common').map(c => c.id),
  uncommon: Object.values(CARDS).filter(c => c.rarity === 'uncommon').map(c => c.id),
  rare: Object.values(CARDS).filter(c => c.rarity === 'rare').map(c => c.id),
};

/** Effective definition of a card instance {id, up}. */
export function cardDef(inst) {
  const base = CARDS[inst.id];
  if (!inst.up) return { ...base, fx: base.fx, up: false };
  return {
    ...base,
    cost: base.upCost !== undefined ? base.upCost : base.cost,
    text: base.upText,
    fx: { ...base.fx, ...base.upFx },
    up: true,
  };
}

export const ARCH_LABEL = {
  ember: '🔥 Ember', venom: '🧪 Venom', tide: '🌊 Tide',
  storm: '⚡ Storm', neutral: '🏮 Keeper',
};
