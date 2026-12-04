#!/usr/bin/env node
/**
 * 合版一键全量校验：安全扫描 → 类型检查 → 生产构建 → 带宠模块端到端烟雾测试。
 * 用法：pnpm run verify
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import net from 'node:net';

const ROOT = resolve(import.meta.dirname, '..');
const STEPS = [];
let hardFailed = false;

function step(name, ok, detail = '') {
  STEPS.push({ name, ok, detail });
  const mark = ok ? '[OK]  ' : '[FAIL]';
  console.log(`${mark} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) hardFailed = true;
}

function section(title) {
  console.log(`\n=== ${title} ===`);
}

function run(label, command, args, extraEnv = {}) {
  const started = Date.now();
  const result = spawnSync([command, ...args].join(' '), {
    cwd: ROOT,
    stdio: 'inherit',
    shell: true,
    env: { ...process.env, ...extraEnv },
  });
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  const ok = result.status === 0;
  step(label, ok, `${seconds}s`);
  return ok;
}

// ---------- 1. 环境与仓库完整性 ----------
section('1/4 环境与仓库完整性');

const [major, minor] = process.versions.node.split('.').map(Number);
const nodeOk = major > 22 || (major === 22 && minor >= 13);
step('Node.js >= 22.13', nodeOk, `当前 v${process.versions.node}`);

const deployFiles = ['deploy/Dockerfile', 'deploy/docker-compose.yml', 'deploy/Caddyfile'];
const missingDeploy = deployFiles.filter((f) => !existsSync(join(ROOT, f)));
step('部署配置文件齐备', missingDeploy.length === 0, missingDeploy.length ? `缺少 ${missingDeploy.join(', ')}` : deployFiles.join(', '));

const referenceRepo = join(ROOT, '借鉴');
step('主仓未混入参考仓库 借鉴/', !existsSync(referenceRepo));

// ---------- 2. 密钥扫描 ----------
section('2/4 密钥与敏感信息扫描');

const isEnv = (file) => /(^|\/)\.env(?:\.|$)/.test(file);
const isTemplate = (file) => /(^|\/)\.env(?:\.[^/]*)?\.example$/.test(file);
const BINARY_EXT = /\.(png|jpe?g|gif|webp|ico|woff2?|ttf|eot|db|db-wal|db-shm|pdf|zip|gz|jar|mp3|wav|mp4)$/i;

const SECRET_RULES = [
  {
    name: '密钥被赋值',
    re: /(ZHIHU_ACCESS_SECRET|ZHIHU_OAUTH_APP_KEY|FAST_LLM_API_KEY|DEEP_LLM_API_KEY)\s*[:=]\s*['"]?([A-Za-z0-9_\-./+=]{12,})/,
  },
  { name: '疑似 sk- 密钥', re: /['"`]sk-[A-Za-z0-9_-]{20,}['"`]/ },
  { name: '疑似 Bearer Token 常量', re: /Bearer\s+[A-Za-z0-9_-]{30,}/ },
];

const findings = [];

// 扫描实际发布的源码及未忽略新文件，避免把SDK、凭证和本机验收目录当源码。
const sourceFiles = spawnSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: ROOT, encoding: 'utf8' });
step('Git源码清单可读取', sourceFiles.status === 0);
for (const file of new Set((sourceFiles.stdout || '').split('\0').filter(Boolean))) {
    if ((isEnv(file) && !isTemplate(file)) || BINARY_EXT.test(file)) continue;
    const full = join(ROOT, file);
    if (!existsSync(full)) continue;
    const buffer = readFileSync(full);
    if (buffer.includes(0)) continue;
    const text = buffer.toString('utf8');
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i += 1) {
      for (const rule of SECRET_RULES) {
        if (rule.re.test(lines[i])) {
          findings.push(`${file}:${i + 1} ${rule.name}`);
        }
      }
    }
}
step('源码/文档无明文密钥', findings.length === 0, findings.slice(0, 5).join(' | '));

const gitCheck = spawnSync('git rev-parse --is-inside-work-tree', {
  cwd: ROOT,
  encoding: 'utf8',
  shell: true,
});
if (gitCheck.status === 0 && gitCheck.stdout.trim() === 'true') {
  const tracked = spawnSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' });
  const leaked = (tracked.stdout || '')
    .split('\0')
    .filter((f) => isEnv(f) && !isTemplate(f));
  step('Git 未跟踪 .env', tracked.status === 0 && leaked.length === 0, leaked.join(', '));
} else {
  step('Git 未跟踪 .env', true, '当前目录非 Git 仓库，跳过');
}

// ---------- 3. 类型检查与构建 ----------
section('3/4 类型检查与生产构建');

if (!hardFailed) {
  run('类型检查 pnpm -r typecheck', 'pnpm', ['-r', 'typecheck']);
} else {
  step('类型检查 pnpm -r typecheck', false, '前置检查失败，跳过');
}

if (!hardFailed) {
  run('生产构建 pnpm build', 'pnpm', ['build']);
} else {
  step('生产构建 pnpm build', false, '前置检查失败，跳过');
}

const webIndex = join(ROOT, 'web', 'dist', 'index.html');
const serverEntry = join(ROOT, 'server', 'dist', 'index.js');
step('构建产物存在', existsSync(webIndex) && existsSync(serverEntry), 'web/dist + server/dist');

// ---------- 4. 端到端烟雾测试 ----------
section('4/4 端到端烟雾测试（临时端口 + 内存库）');

function getFreePort() {
  return new Promise((resolvePort, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolvePort(port));
    });
  });
}

function killTree(child) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    child.kill('SIGTERM');
  }
}

async function waitForHealth(baseUrl, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return true;
    } catch {
      // server 尚未就绪
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

if (!hardFailed) {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const logs = [];
  const nodeMajor = Number(process.versions.node.split('.')[0]);
  const nodeFlags = nodeMajor >= 24 ? ['--use-system-ca'] : [];
  const child = spawn(process.execPath, [...nodeFlags, 'dist/index.js'], {
    cwd: join(ROOT, 'server'),
    env: {
      ...process.env,
      NODE_ENV: 'development',
      PORT: String(port),
      APP_ORIGIN: baseUrl,
      SQLITE_PATH: ':memory:',
      ENABLE_DEV_MOCK_OAUTH: 'true',
      // 保留真实模型配置；缺配置应明确阻塞模型验收，不能清Key后冒充通过。
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (d) => logs.push(d.toString()));
  child.stderr.on('data', (d) => logs.push(d.toString()));

  try {
    const healthy = await waitForHealth(baseUrl);
    if (!healthy) {
      step('服务启动并响应 /api/health', false, `端口 ${port} 30s 内未就绪`);
      console.log(logs.join('').slice(-3000));
    } else {
      step('服务启动并响应 /api/health', true, `:${port}`);
      const smoke = spawnSync(process.execPath, ['scripts/smoke-test.mjs'], {
        cwd: ROOT,
        stdio: 'inherit',
        env: { ...process.env, SMOKE_BASE_URL: baseUrl },
      });
      step('带宠模块端到端烟雾测试', smoke.status === 0);
    }
  } finally {
    killTree(child);
    await new Promise((r) => setTimeout(r, 300));
  }
} else {
  step('全模块端到端烟雾测试', false, '前置检查失败，跳过');
}

// ---------- 汇总 ----------
const passed = STEPS.filter((s) => s.ok).length;
console.log(`\n===== 验收汇总：${passed}/${STEPS.length} 通过 =====`);
for (const s of STEPS) {
  console.log(`${s.ok ? '  ✔' : '  ✘'} ${s.name}${s.detail ? ` — ${s.detail}` : ''}`);
}

if (hardFailed) {
  console.error('\n[verify] 验收失败，请修复上方标 ✘ 的项。');
  process.exit(1);
}
console.log('\n[verify] 全部通过，可以合版。');
