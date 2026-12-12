// Emberfall — Ashes of the Ninth Lantern: entrypoint for the make.fun
// roguelike deckbuilder bounty. The game itself is the static site under
// game/ (plain HTML/CSS/ES modules, no build step, no network). This program
// hands it in: it copies game/ and screenshots/ beside this file into
// /output (or MAKEFUN_OUTPUT_DIR outside the grader) and writes
// /output/dossier.json with the vendored make.fun library, under the
// scorer's caps.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//   python3 -m http.server -d game 8080   # then open http://localhost:8080
//
// Revision note: stale files from a previous local run must not leak into the
// dossier, so the contents of the output's game/ and screenshots/ folders
// are cleared before copying — but the output directory itself is never
// removed, since the grader mounts it root-owned.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps from the bounty kit: text budget for the dossier, at most 4
// screenshots of 256 KiB, and the game tree limits (files, bytes, paths).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function clearContents(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

if (!existsSync(join(here, 'game', 'index.html'))) {
  console.error('Emberfall: game/index.html is missing — nothing to hand in.');
  process.exit(1);
}
const shots = existsSync(join(here, 'screenshots'))
  ? readdirSync(join(here, 'screenshots')).filter(name => !name.startsWith('.'))
  : [];
if (shots.length < 3 || shots.length > caps.screenshots.max) {
  console.error(`Emberfall: screenshots/ holds ${shots.length} images, the bounty wants 3 or 4.`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
clearContents(join(out, 'game'));
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
clearContents(join(out, 'screenshots'));
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(
    `Emberfall: game/ + ${shots.length} screenshots copied, dossier.json written to ${out}`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('Emberfall: dossier refused:', err.message);
  process.exitCode = 1;
}
