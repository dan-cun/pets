import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'server/src/modules/pet/policy');
const target = resolve(root, 'server/dist/modules/pet/policy');

const packs = readdirSync(source).filter((file) => file.endsWith('.json'));
if (packs.length === 0) {
  console.error('[pet] no policy json found in', source);
  process.exit(1);
}

// target holds compiled loader/schema js; only drop stale .ts sources leaked by earlier copies.
mkdirSync(target, { recursive: true });
for (const file of readdirSync(target)) {
  if (file.endsWith('.ts')) rmSync(resolve(target, file), { force: true });
}
for (const file of packs) {
  copyFileSync(resolve(source, file), resolve(target, file));
}
console.log(`[pet] copied ${packs.length} policy packs to`, target);
