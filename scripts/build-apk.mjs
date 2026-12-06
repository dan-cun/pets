#!/usr/bin/env node
/**
 * 构建 Android debug APK。
 * 环境：
 *   ANDROID_HOME  默认 <repo>/.toolchain/android-sdk
 *   VITE_API_BASE 必须为绝对HTTPS后端地址，也可配置于web/.env.android；缺失时构建失败。
 *   局域网HTTP调试需显式设置ANDROID_ALLOW_HTTP=true。
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const WEB = join(ROOT, 'web');
const SDK = process.env.ANDROID_HOME || join(ROOT, '.toolchain', 'android-sdk');

if (!existsSync(SDK)) {
  console.error(`[apk] 找不到 Android SDK：${SDK}`);
  process.exit(1);
}

const env = { ...process.env, ANDROID_HOME: SDK, ANDROID_SDK_ROOT: SDK };
// SDK 路径写入忽略的本机配置，不依赖启动终端预设变量。
writeFileSync(join(WEB, 'android', 'local.properties'), `sdk.dir=${SDK.replaceAll('\\', '/')}\n`);

function run(label, command, args, cwd) {
  console.log(`\n[apk] ${label}`);
  const result = spawnSync(command, args, { cwd, env, stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run('web 构建 + cap sync', 'pnpm', ['--filter', '@baybridge/web', 'build:android'], ROOT);
run('gradle assembleDebug', process.platform === 'win32' ? 'gradlew.bat' : './gradlew', ['assembleDebug'], join(WEB, 'android'));

const apk = join(WEB, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
if (!existsSync(apk)) {
  console.error(`[apk] 未找到产物：${apk}`);
  process.exit(1);
}
const outDir = join(ROOT, 'dist');
mkdirSync(outDir, { recursive: true });
const out = join(outDir, 'pet-suitcase-debug.apk');
copyFileSync(apk, out);
console.log(`\n[apk] 完成：${out}`);
writeFileSync(`${out}.sha256`, `${createHash('sha256').update(readFileSync(out)).digest('hex')}  pet-suitcase-debug.apk\n`);
