// When the Mountain Calls — the entrypoint the grader runs (Node 22, standard
// library only). It hands the game in: copies game/ to /output, decodes the
// screenshots (stored in the repository as base64 text, because the push
// path carries UTF-8 text only) into real PNGs under /output/screenshots/,
// and writes /output/dossier.json with the vendored make.fun library.
// Deterministic: two runs write the same bytes.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });

// Screenshots ship as base64 text (screenshots/*.png.b64) and are decoded
// here into the real PNG files the dossier is built from.
const shotsIn = join(here, 'screenshots');
const shotsOut = join(out, 'screenshots');
mkdirSync(shotsOut, { recursive: true });
if (existsSync(shotsIn)) {
  for (const name of readdirSync(shotsIn).sort()) {
    if (!name.endsWith('.png.b64') && !name.endsWith('.jpg.b64')) continue;
    const pngName = name.replace(/\.b64$/, '');
    const text = readFileSync(join(shotsIn, name), 'utf8').replace(/\s+/g, '');
    writeFileSync(join(shotsOut, pngName), Buffer.from(text, 'base64'));
  }
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
