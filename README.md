# 🏮 Emberfall — Ashes of the Ninth Lantern

[![License](https://img.shields.io/github/license/TUHIN729/best-roguelike-deckbuilder-01)](LICENSE)
[![Last commit](https://img.shields.io/github/last-commit/TUHIN729/best-roguelike-deckbuilder-01)](https://github.com/TUHIN729/best-roguelike-deckbuilder-01)
[![make.fun bounty](https://img.shields.io/badge/make.fun-roguelike%20deckbuilder%20bounty-f2a541)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/TUHIN729/best-roguelike-deckbuilder-01/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/TUHIN729/best-roguelike-deckbuilder-01/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A complete, original **roguelike deckbuilder** that runs offline in a desktop
browser from static files — no build step, no network, no libraries.

The lighthouse drowned, but its ninth lantern still burns, and it is hungry.
You are the new keeper. Climb **13 floors** of branching stairs, build your
deck card by card, gather relics, read every foe's intent, and snuff the
Ninth Lantern. Death is permanent; the stairs rearrange every run — unless
you enter a seed, in which case the whole run is reproducible.

![Combat: hand, energy, intents](screenshots/1-combat.jpg)

## How to play

Open `game/index.html` through any static server:

```sh
python3 -m http.server -d game 8080
# then visit http://localhost:8080
```

- **Map** — click a glowing room: ⚔️ fights grant card choices, 💀 elites
  grant relics, 🛒 shops sell cards/relics/potions and remove cards from your
  deck, 🔥 rests heal or upgrade a card, ❓ events offer risky bargains,
  🧰 treasure is free power, and 🏮 the boss ends the run, one way or another.
- **Combat** — ⚡3 Energy, draw 5 each turn. The pill above each foe is its
  exact next move (⚔️ attack, 🛡️ block, 💪 buff, 🌫️ debuff, 🔥 charged
  mega-hit), and the banner totals incoming damage after your Block.
- **Statuses** — 🔥 Burn and 🧪 Venom tick for their stacks through Block,
  🌫️ Weak cuts damage dealt by 25%, 🎯 Vulnerable adds 50% damage taken,
  💪 Strength adds to every hit, 🦶 Dexterity to every Block card.

### Four archetypes, endless combinations

| Archetype | Plan |
|---|---|
| 🔥 Ember | Stack Burn, then double it (Fan the Flames) or detonate it (Pyre Dance) |
| 🧪 Venom | Poison patiently, then cash in with Venom Fang / Distill |
| 🌊 Tide | Build huge Block, then spend it as damage (Bulwark Bash) |
| ⚡ Storm | Chain 0-cost cards and draw to play half your deck in a turn |

52 cards (attacks, skills, fight-long powers), 16 relics, 8 potions,
8 events, 12 regular foes with distinct telegraphed patterns, 3 elites, and
a boss that enrages at half health and unlocks new attacks.

### Controls

| Input | Action |
|---|---|
| 🖱️ Click | Play cards, pick targets, choose rooms/rewards |
| `1`–`9` | Play the card in that hand slot |
| `←` / `→` + `Enter` | Choose a target, confirm |
| `Space` | End turn |
| `D` / `H` / `M` / `Esc` | Deck view / help / mute / cancel |

## Structure

```
main.ts                 hands game/ + screenshots/ in, writes dossier.json
vendor/makefun-game.ts  the make.fun kit library (unchanged)
game/
  index.html            shell page
  style.css             drowned-lighthouse theme, fixed 1280×800 stage
  src/
    rng.js              seeded mulberry32 — same seed, same run
    cards.js            the 52-card pool (pure data, 4 archetypes)
    enemies.js          foe patterns, elites, the boss, encounter tables
    items.js            16 relics, 8 potions, 8 events
    map.js              branching 13-floor climb generator
    engine.js           all rules, DOM-free (UI and simulator share it)
    render.js           every screen as HTML strings
    audio.js            WebAudio synth — no audio files
    main.js             input, floaters, screenshot staging (?shot=…)
tests/simulate.mjs      greedy bot plays full runs headlessly for balance
screenshots/            real renders via ?shot=combat|map|reward|boss
```

## Balance testing

`node tests/simulate.mjs 500` plays 500 seeded runs with a deliberately
mediocre greedy bot through the real engine. Current results: the bot wins
**14.4%** of runs, reaches the boss in 41%, and averages floor 10.8/13 —
a human who plans around intents does far better, which is the point of a
roguelike. The simulator also asserts map connectivity, seeded determinism,
and HP bounds on every run.

## License

MIT — see [LICENSE](LICENSE).
