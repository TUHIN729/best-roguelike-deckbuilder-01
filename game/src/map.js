// map.js — the climb: a branching map of 13 floors up the drowned lighthouse.
// Floor 0 is always a fight, floor 11 always a rest before the boss, and
// floor 12 is the Ninth Lantern. Between them the player threads a path
// through fights, elites, shops, rests, events and treasure — every route
// is a trade-off between safety, gold, relics and deck quality.

import { rand, randInt, weighted } from './rng.js';

export const FLOORS = 13;
export const COLS = 7;

export const NODE_META = {
  fight:    { emoji: '⚔️', label: 'Fight',    color: '#e4572e' },
  elite:    { emoji: '💀', label: 'Elite',    color: '#b03060' },
  rest:     { emoji: '🔥', label: 'Rest',     color: '#f2a541' },
  shop:     { emoji: '🛒', label: 'Shop',     color: '#e9c46a' },
  event:    { emoji: '❓', label: 'Event',    color: '#7fb069' },
  treasure: { emoji: '🧰', label: 'Treasure', color: '#ffd166' },
  boss:     { emoji: '🏮', label: 'BOSS',     color: '#ef476f' },
};

function nodeType(rng, floor) {
  if (floor === 0) return 'fight';
  if (floor === FLOORS - 1) return 'boss';
  if (floor === FLOORS - 2) return 'rest';
  if (floor === 6) return weighted(rng, [['treasure', 3], ['event', 2], ['rest', 1]]);
  const pairs = [['fight', 46], ['event', 16], ['rest', 12], ['shop', 10], ['treasure', 5]];
  if (floor >= 4) pairs.push(['elite', 11]);
  if (floor <= 2) return weighted(rng, [['fight', 60], ['event', 20], ['shop', 10], ['rest', 10]]);
  return weighted(rng, pairs);
}

/**
 * Generate the map. Nodes: {floor, col, type, edges:[indices in next floor],
 * visited}. Edges only step to a nearby column, and every node above floor 0
 * is guaranteed at least one incoming edge, so no room is a dead picture.
 */
export function generateMap(rng) {
  const floors = [];
  for (let floor = 0; floor < FLOORS; floor++) {
    if (floor === FLOORS - 1) {
      floors.push([{ floor, col: 3, type: 'boss', edges: [], visited: false }]);
      continue;
    }
    const count = floor === 0 ? randInt(rng, 3, 4) : randInt(rng, 3, 5);
    const cols = new Set();
    while (cols.size < count) cols.add(randInt(rng, 0, COLS - 1));
    const nodes = [...cols].sort((a, b) => a - b).map(col => ({
      floor, col, type: nodeType(rng, floor), edges: [], visited: false,
    }));
    // Avoid a floor of nothing but elites/shops: guarantee a fight or event.
    if (floor > 0 && floor < FLOORS - 2 && !nodes.some(n => n.type === 'fight' || n.type === 'event')) {
      nodes[0].type = 'fight';
    }
    floors.push(nodes);
  }
  // Connect each floor to the next.
  for (let floor = 0; floor < FLOORS - 1; floor++) {
    const cur = floors[floor];
    const next = floors[floor + 1];
    for (const node of cur) {
      const near = next
        .map((n, i) => ({ i, d: Math.abs(n.col - node.col) }))
        .filter(x => x.d <= 2)
        .sort((a, b) => a.d - b.d);
      const targets = near.length ? near : next.map((n, i) => ({ i, d: Math.abs(n.col - node.col) })).sort((a, b) => a.d - b.d).slice(0, 1);
      node.edges.push(targets[0].i);
      if (targets.length > 1 && rand(rng) < 0.55) node.edges.push(targets[1].i);
      if (targets.length > 2 && rand(rng) < 0.2) node.edges.push(targets[2].i);
      node.edges = [...new Set(node.edges)];
    }
    // Guarantee every node above has an incoming edge.
    next.forEach((n, i) => {
      if (!cur.some(c => c.edges.includes(i))) {
        const closest = cur.reduce((best, c) =>
          Math.abs(c.col - n.col) < Math.abs(best.col - n.col) ? c : best, cur[0]);
        closest.edges.push(i);
      }
    });
  }
  return floors;
}

/** Indices of nodes the player may enter next, given position {floor, idx}. */
export function reachable(map, pos) {
  if (pos.floor < 0) return map[0].map((_, i) => i);
  if (pos.floor >= FLOORS - 1) return [];
  return map[pos.floor][pos.idx].edges;
}
