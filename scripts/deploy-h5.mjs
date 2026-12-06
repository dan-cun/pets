#!/usr/bin/env node
/**
 * 一键部署 H5 + 后端到云服务器（子路径 /baybridge）。
 *
 * 环境变量（均有默认值）：
 *   DEPLOY_HOST   ubuntu@193.112.22.24
 *   DEPLOY_KEY    SSH 私钥路径；留空则使用 ssh-agent / 默认配置
 *   DEPLOY_DIR    /opt/baybridge
 *   PUBLIC_BASE   https://193.112.22.24/baybridge
 */
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync, statSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const HOST = process.env.DEPLOY_HOST ?? 'ubuntu@193.112.22.24';
const KEY = process.env.DEPLOY_KEY;
const DIR = process.env.DEPLOY_DIR ?? '/opt/baybridge';
const PUBLIC_BASE = process.env.PUBLIC_BASE ?? 'https://193.112.22.24/baybridge';
if (!/^[-a-zA-Z0-9_.@]+$/.test(HOST) || !/^\/[a-zA-Z0-9_/-]+$/.test(DIR)) throw new Error('部署主机或目录格式不正确');
const publicBase = new URL(PUBLIC_BASE);
if (publicBase.protocol !== 'https:' || publicBase.username || publicBase.password || publicBase.search || publicBase.hash) throw new Error('PUBLIC_BASE需为不含凭据的HTTPS部署地址');
const deployBase = `${publicBase.pathname.replace(/\/$/, '')}/`;
if (process.env.VITE_BASE_PATH && process.env.VITE_BASE_PATH !== deployBase) throw new Error('VITE_BASE_PATH与PUBLIC_BASE子路径不一致');
const stamp = new Date().toISOString().replace(/[:.]/g, '-');

const SSH_OPTS = [
  '-o', 'BatchMode=yes',
  '-o', 'StrictHostKeyChecking=accept-new',
  '-o', 'ConnectTimeout=15',
  ...(KEY ? ['-i', KEY] : []),
];

function run(label, cmd, args, opts = {}) {
  console.log(`\n[deploy] ${label}`);
  // Windows 下 pnpm 是 .cmd，需要经过 shell 解析
  const shell = process.platform === 'win32' && cmd === 'pnpm';
  execFileSync(cmd, args, { stdio: 'inherit', cwd: ROOT, shell, ...opts });
}

function sh(cmd) {
  execFileSync('ssh', [...SSH_OPTS, HOST, cmd], { stdio: 'inherit' });
}

if (KEY && !existsSync(KEY)) throw new Error(`DEPLOY_KEY 不存在: ${KEY}`);

// 服务器上的 .env 是生产配置的唯一来源，部署不覆盖它
try {
  execFileSync('ssh', [...SSH_OPTS, HOST, `test -f ${DIR}/.env`], { stdio: 'ignore' });
} catch {
  throw new Error(`服务器缺少 ${DIR}/.env：请先按 README「云服务器」一节写入生产环境变量`);
}

run('构建 shared', 'pnpm', ['--filter', '@baybridge/shared', 'build']);
run('构建 server', 'pnpm', ['--filter', '@baybridge/server', 'build']);
run('构建 web（子路径）', 'pnpm', ['--filter', '@baybridge/web', 'build:h5prod'], { env: { ...process.env, VITE_BASE_PATH: deployBase } });

// 发布目录固定叫web/dist，打包时从H5隔离产物复制；不污染本机根路径/Android构建。
const stage = join(ROOT, '.tmp-h5-deploy');
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
const { cpSync } = await import('node:fs');

const FILES = [
  'package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', 'tsconfig.base.json',
  'shared/package.json', 'shared/dist',
  'server/package.json', 'server/dist',
  'web/package.json',
];
for (const file of FILES) cpSync(join(ROOT, file), join(stage, file), { recursive: true });
cpSync(join(ROOT, 'web/dist-h5'), join(stage, 'web/dist'), { recursive: true });

const bundle = join(tmpdir(), 'baybridge-src.tgz');
rmSync(bundle, { force: true });
console.log('\n[deploy] 打包产物');
const gitBash = process.platform === 'win32' && process.env.SHELL && /bash/i.test(process.env.SHELL);
if (gitBash) {
  // Windows 自带 bsdtar 缺少 gzip 子进程，改用 Git Bash 的 tar；
  // GNU tar 会把 "C:" 当成远程主机，需转成 /c/... 形式
  const msysPath = bundle.replace(/^([A-Za-z]):/, (_, d) => `/${d.toLowerCase()}`).replace(/\\/g, '/');
  execFileSync(process.env.SHELL, ['-c', `tar czf "$TARBALL" ${[...FILES, 'web/dist'].join(' ')}`], {
    cwd: stage,
    stdio: 'inherit',
    env: { ...process.env, TARBALL: msysPath },
  });
} else {
  execFileSync('tar', ['czf', bundle, ...FILES, 'web/dist'], { cwd: stage, stdio: 'inherit' });
}
console.log(`[deploy] 包大小 ${(statSync(bundle).size / 1024).toFixed(0)} KB`);

run('上传', 'scp', [...SSH_OPTS, bundle, `${HOST}:/tmp/`]);

sh(
  [
    'set -e',
    `mkdir -p ${DIR}/releases ${DIR}/data`,
    `cd ${DIR} && tar czf releases/before-${stamp}.tgz --ignore-failed-read package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json shared/package.json server/package.json web/package.json shared/dist server/dist web/dist`,
    `python3 -c "import sqlite3; src=sqlite3.connect('${DIR}/data/baybridge.db'); dst=sqlite3.connect('${DIR}/releases/data-${stamp}.db'); src.backup(dst); dst.close(); src.close()"`,
    `tar xzf /tmp/baybridge-src.tgz -C ${DIR}`,
    `cd ${DIR} && pnpm install --prod --frozen-lockfile`,
    'sudo systemctl restart baybridge',
    'sleep 2',
    'systemctl is-active baybridge',
  ].join(' && '),
);

const response = await fetch(`${PUBLIC_BASE}/api/health`, { signal: AbortSignal.timeout(20000) });
if (!response.ok) throw new Error(`发布后健康检查HTTP ${response.status}`);
const health = await response.json();
if (health.ok !== true) throw new Error('发布后健康检查未就绪');
console.log(`\n[deploy] 完成：${PUBLIC_BASE}/`);
console.log(`[deploy] health: ${JSON.stringify(health)}`);
rmSync(stage, { recursive: true, force: true });
