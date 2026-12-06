# 宠物行李箱 · BayBridge AI

知乎黑客松 S3 · 湾区共创季（赛道 03：社区 × 跨文化创新）参赛作品。
面向粤港澳大湾区跨境携宠人群的 **「官方政策口径 × 知乎真实体感」可行性工作台**。

当前仓库只保留 **带宠跨境** 一条主线：4 条跨境路线、5 份政策包、确定性规则引擎、攻略体检与宠物档案柜。

## 快速启动

```bash
# 1. 安装依赖（Node >= 22.13, pnpm）
pnpm install

# 2. 复制环境变量并按需填入凭证（不填也可在兜底模式下完整跑通 UI 与确定性测算）
cp .env.example .env

# 3. 本地开发（同时启动后端 :3001 与前端 :5173）
pnpm dev

# 4. 合版一键全量校验（安全扫描 + 类型检查 + 生产构建 + 端到端烟雾测试）
pnpm run verify
```

## 目录架构

- `shared/`：全栈共享 Zod 契约与路由常量（Single Source of Truth）
- `server/`：Hono + TypeScript + Node 内置 SQLite (WAL) 后端；带宠模块含政策包、solver、攻略体检 agent 与 MCP 工具
- `web/`：React 19 + Vite + Tailwind + Recharts + `opencc-js`（一键香港繁体）+ `html-to-image`（行动卡长图导出）；含宠物档案柜
- `deploy/`：自有服务器 `Dockerfile` + `docker-compose.yml` + `Caddyfile`（自动 HTTPS）
- `TEAM_CONTRACT.md`：单模块协作契约、API 清单与合版规则

## 一键验收

```bash
pnpm run verify
```

依次执行：环境与部署文件检查 → 明文密钥扫描 → 全仓 `typecheck` → 生产构建 → 临时端口启动服务并跑带宠模块端到端烟雾测试（任一项失败即非零退出）。

## Android APK（debug）

```bash
# 方式一：复制 web/.env.android.example 为 web/.env.android 并填写后端地址
# 方式二：构建时注入（远端演示推荐直接指向已部署的 HTTPS 子路径）
VITE_API_BASE=https://193.112.22.24/baybridge pnpm apk:debug
```

- 产物：`dist/pet-suitcase-debug.apk`及同目录SHA256校验文件。必须配置可信的绝对`VITE_API_BASE`，默认仅HTTPS；局域网HTTP调试需显式`ANDROID_ALLOW_HTTP=true`。
- SDK：默认读取 `.toolchain/android-sdk`（platform 37.0 / build-tools 37.0.0 / platform-tools）；也可用 `ANDROID_HOME` 覆盖
- JDK：21+（当前Capacitor9，Java25已实际构建验证）
- 套壳：Capacitor9 SystemBars统一系统栏/刘海与键盘，启动屏、演示常亮、Android返回键优先关闭最上层面板。状态插件失败不会阻断返回键注册。
- Web资源与暖黄／春日场景随APK打包；内置两条明确标记的路线示例，当前档案的实时测算与AI能力仍需可达的后端。
- APK 的 WebView 来源是 `https://localhost`，无法携带第三方 Cookie：登录态通过 `Authorization: Bearer <token>` 传递（token 与 Cookie 等价，存于 `localStorage`），服务端 CORS 默认放行 `localhost` 来源

## 部署（自有服务器）

仓库根 `deploy/` 有两套方案，按服务器现状二选一。

### 方案一：云服务器（当前演示环境，无需 Docker）

线上地址：`https://193.112.22.24/baybridge/`（与同机其他服务共用 Caddy 与 IP 证书）

```bash
DEPLOY_KEY=~/.ssh/<key> pnpm deploy:h5     # 构建 → 上传 → 装依赖 → 重启 → 健康检查
```

- 服务：`deploy/systemd/baybridge.service`（`/opt/baybridge`，`127.0.0.1:3001`，`MemoryMax=700M`）
- 路由：`deploy/caddy/baybridge-path.caddy` 投放到 ACLI 托管 Caddy 的当前 generation 的 `routes/` 下；ACLI 轮换目录后需重新投放并重启 Caddy
- 生产变量：`APP_ORIGIN=https://193.112.22.24`、`ALLOW_MOCK_LOGIN=true`、`CORS_ORIGINS=https://localhost`、`SQLITE_PATH=/opt/baybridge/data/baybridge.db`
- 子路径构建：`pnpm --filter @baybridge/web build:h5prod`（`base=/baybridge/`，前端自动以 base 作为 API 前缀）
- 日志：`sudo journalctl -u baybridge -f`

### 方案二：Docker Compose（自有域名时更省事）

```bash
cp .env.example deploy/.env        # 填入生产凭证；deploy/.env 已被 git/docker 忽略
docker compose -f deploy/docker-compose.yml up -d --build
```

- 设置 `SITE_DOMAIN=your.domain` 与 `ACME_EMAIL` 时，Caddy 自动申请 HTTPS；不设置则回落 `localhost` 走 HTTP。
- SQLite 持久化在 `baybridge-data` 数据卷。
- 健康检查：`GET /api/health`；Caddy 反代仅暴露 80/443，应用端口不对外。


## 三端构建与配置（2026-12-06）

```powershell
pnpm build:web       # web/dist，根路径/，配合同源/api后端
pnpm build:h5        # web/dist-h5，默认/baybridge/子路径
# 将web/.env.android.example复制为web/.env.android，核对HTTPS后端地址
pnpm apk:debug       # web/dist-android → cap sync → debug APK
```

三套产物相互隔离，Android只同步dist-android，不会将H5子路径包误装进APK。H5和Web共用响应式页面及后端，分别适配手机与电脑；同一公网地址可供两者访问。不能直接双击index.html，需HTTP服务及API代理。

- H5/Web：[在线打开](https://193.112.22.24/baybridge/)
- Android 1.2.0（versionCode3，debug）：[下载安装包](https://193.112.22.24/baybridge/downloads/pet-suitcase-1.2.0-debug.apk)
- [Web根路径静态包](https://193.112.22.24/baybridge/downloads/pet-suitcase-web.zip) · [H5子路径静态包](https://193.112.22.24/baybridge/downloads/pet-suitcase-h5.zip)
- APK仍是开发签名，用于测试；不是商店release签名。与原包使用同一本机debug签名，模拟器覆盖安装后原游客与旅程保留。
- 新版后端和H5已同步公网，服务端环境变量、数据库与照片保留，上线前创建程序及SQLite一致备份。部署脚本使用DEPLOY_KEY指定本机私钥路径，不写入仓库。
- 已实际验证桌面/手机五种屏宽、Web生产根路径、真实公网自由对话、Android13模拟器/WebView109入屋恢复、实际软键盘及返回；未覆盖物理机/Safari/全部Android厂商。模型与失败边界见[配置计划](计划/20-H5与Web及Android配置.md)。

## 历史公网与APK（2026-12-02）

- H5：https://193.112.22.24/baybridge/
- APK 1.1.0（versionCode 2，debug）：https://193.112.22.24/baybridge/downloads/pet-suitcase-1.1.0-debug.apk
- 本地产物：`dist/pet-suitcase-debug.apk`。
- APK与旧版使用同一debug签名，可覆盖安装；新版本不要求清空本机档案。
- 已实际完成公网13项浏览器验收、Android13模拟器安装启动及APK访问公网测算；真实物理设备未测。
- 修复旧Android WebView缺少AbortSignal.any导致测算失败的问题，使用AbortController和计时器兼容。
- 线上程序回退备份：`/opt/baybridge/releases/before-dual-room-20261202.tgz`，不包含.env或用户数据库。
- 发布记录：`验收记录/发布-20261202/`。知乎实时搜索因缺少凭证仍使用明确标记的预置包。
