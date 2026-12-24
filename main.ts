// Emberfall Vale — hand-in program.
//
// Copies the playable game and its screenshots into the output
// directory (MAKEFUN_OUTPUT_DIR when set, /output in the grader),
// then writes dossier.json using the kit library in vendor/.
// Node 22 standard library only; running it twice writes the
// same bytes both times.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(outDir, { recursive: true });

for (const part of ['game', 'screenshots']) {
  const from = join(here, part);
  if (!existsSync(from)) {
    throw new Error(`missing ${part}/ beside main.ts — nothing to hand in`);
  }
  cpSync(from, join(outDir, part), { recursive: true });
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);

console.log(`Emberfall Vale handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${outDir}`);
