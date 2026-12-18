// Lanternfall hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ to /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes dossier.json with
// the vendored make.fun library, exactly as the kit requires. Both
// grader runs write identical bytes: no clocks, no randomness here.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Lanternfall handed in: game/, screenshots/ and dossier.json written.');
} catch (err) {
  console.error(`dossier refused: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}
