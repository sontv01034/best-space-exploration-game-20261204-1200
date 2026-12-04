// Starward Survey — the hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ beside it into the
// output directory and writes /output/dossier.json, the summary the judge
// reads, with the vendored make.fun library (vendor/makefun-game.ts).
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program is deterministic: two runs over the same repository write
// the same bytes. It never deletes the output directory itself — it only
// clears the directory's contents, so a re-run cannot leave stale files
// from an earlier hand-in behind.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (the gate's game.json): only text_max_bytes shapes
// the dossier's bytes; the others refuse an entry the scorer would refuse
// (more than 4 screenshots or one over 256 KiB; game/ past 993 entries or
// 48 MiB, or a path over 1000 bytes). Passing them here makes this program
// fail locally where the scorer would fail it on the server.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function clearContents(dir: string): void {
  // Clear only the directory's contents, never the directory itself:
  // the grader owns /output, and deleting it fails there (EPERM).
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function handIn(): void {
  mkdirSync(out, { recursive: true });
  clearContents(out);
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    console.error('main.ts: fix the entry (caps above name what the scorer refuses) and run again.');
    process.exitCode = 1;
    return;
  }
  const dossierBytes = statSync(join(out, 'dossier.json')).size;
  console.log(`main.ts: handed in ${join(out, 'game')} + screenshots/ + dossier.json (${dossierBytes} bytes)`);
}

handIn();
