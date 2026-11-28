// Turkey Run — a turkey escape game for turkey-run-game-01 (Node 22, standard library only).
// The game lives in game/: plain static files a desktop browser loads offline — game/index.html
// and its ES modules, no library, no network request. It is a side-scrolling runner: a turkey
// sprints from the farmer through three stages (Farmyard, Barnyard, Kitchen), jumping and
// duck-sliding past ovens, swinging carving knives, fences, hay bales and mud, grabbing corn to
// push the farmer back. Three lives, a HUD of score, distance, hearts and the farmer gap bar,
// and an escape at 1500 m or a caught screen, both with restart. Sounds are synthesized WebAudio.
// This program hands the game in: it copies game/ and screenshots/ from beside this file to
// /output and writes /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. Leave vendor/makefun-game.ts untouched: the scorer rebuilds the dossier
// with its own copy and compares the two byte for byte.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of game
// files, in all, or a path under game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
