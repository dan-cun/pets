#!/usr/bin/env node
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = 'web/dist';
const BUDGET_KB = Number(process.env.BUDGET_KB ?? 300);

const html = readFileSync(join(DIST, 'index.html'), 'utf8');
const initial = new Set(
  [...html.matchAll(/(?:src|href)="\/?(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1])
);

const kb = (bytes) => `${(bytes / 1024).toFixed(2)} KB`;
const gz = (file) => gzipSync(readFileSync(join(DIST, file))).length;

let initialJs = 0;
let initialCss = 0;
for (const file of initial) {
  if (file.endsWith('.js')) initialJs += gz(file);
  else initialCss += gz(file);
}

const lazy = readdirSync(join(DIST, 'assets'))
  .filter((f) => f.endsWith('.js') && !initial.has(`assets/${f}`))
  .map((f) => ({ file: f, gzip: gz(`assets/${f}`), raw: statSync(join(DIST, 'assets', f)).size }))
  .sort((a, b) => b.gzip - a.gzip);

console.log(`首屏 JS (gzip): ${kb(initialJs)}`);
console.log(`首屏 CSS (gzip): ${kb(initialCss)}`);
if (lazy.length) {
  console.log('按需加载 chunk:');
  for (const item of lazy) console.log(`  ${item.file}  ${kb(item.gzip)} gzip / ${kb(item.raw)}`);
}

if (initialJs / 1024 > BUDGET_KB) {
  console.error(`\n✗ 首屏 JS 超出预算：${kb(initialJs)} > ${BUDGET_KB} KB`);
  process.exit(1);
}
console.log(`\n✓ 首屏 JS ${kb(initialJs)} ≤ ${BUDGET_KB} KB 预算`);
