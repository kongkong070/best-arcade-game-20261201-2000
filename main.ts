// VOID BLOOM — entrypoint (Node 22, standard library only). Hands the game
// in: copies game/ and screenshots/ from beside this file into /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with the kit's vendored buildDossier. The grader runs this program twice
// and both runs must write the same bytes, so it is fully deterministic:
// it writes fixed file sets in a fixed order and never embeds timestamps.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for a game entry (see the kit's RULES.txt): the dossier
// text cap plus the binding limits on screenshots and the game tree.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function clearOutputChildren(dir: string): void {
  // The grader mounts /output as a bind mount: never remove the directory
  // itself (rmSync on it throws EBUSY) — clear only its children.
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyGameTree(): void {
  const gameSrc = join(here, 'game');
  const shotsSrc = join(here, 'screenshots');
  if (!existsSync(gameSrc) || !statSync(gameSrc).isDirectory()) {
    throw new Error('main.ts: game/ is missing beside main.ts');
  }
  cpSync(gameSrc, join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(shotsSrc)) {
    cpSync(shotsSrc, join(out, 'screenshots'), { recursive: true });
  }
}

// Pre-flight guard: refuse early with a clear message instead of letting
// buildDossier fail halfway. Checks the two things a broken checkout most
// often gets wrong — the playable page and the screenshot set.
function validate(): void {
  const index = join(here, 'game', 'index.html');
  if (!existsSync(index) || !statSync(index).isFile()) {
    throw new Error('main.ts: game/index.html is missing or not a regular file');
  }
  if (statSync(index).size > 1024 * 1024) {
    throw new Error('main.ts: game/index.html is over the 1 MiB cap');
  }
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir)) {
    throw new Error('main.ts: screenshots/ is missing');
  }
  const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.'));
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`main.ts: screenshots/ holds ${shots.length} image(s), need 3 or 4`);
  }
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!statSync(path).isFile()) throw new Error(`main.ts: screenshots/${name} is not a regular file`);
    if (!/\.(png|jpe?g)$/i.test(name)) throw new Error(`main.ts: screenshots/${name} is not a PNG or JPEG`);
    if (statSync(path).size > 262144) throw new Error(`main.ts: screenshots/${name} is over the 256 KiB cap`);
  }
}

function main(): void {
  validate();
  clearOutputChildren(out);
  copyGameTree();
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.'));
  console.log(`main.ts: wrote ${out} (game/, ${shots.length} screenshot(s), dossier.json)`);
}

main();
