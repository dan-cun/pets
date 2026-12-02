# BayBridge AI 团队开发契约与合版校验规范（TEAM_CONTRACT）

> 适用对象：带宠跨境模块开发者 + 合版校验官。
> 核心原则：**单模块纵深 + 强类型编译校验 + 共享底座零重复造轮子**。

---

## 1. 角色与文件修改边界（严禁越界防冲突）

| 角色 | 负责范围 | 专属可写目录 | 禁止直接修改目录 |
|---|---|---|---|
| **模块开发** | 携宠跨境：政策包、solver、前端页面、宠物档案柜 | `server/src/modules/pet/**`<br>`web/src/modules/pet/**`<br>`web/src/pet-cabinet/**` | `shared/**`、`server/src/core/**`、`server/src/routes/**`、`web/src/components/shared/**` |
| **合版官** | 底座框架、OAuth、方案 PK、攻略体检接入、合版校验、部署、计划书统筹 | 全仓库 | 每次合入 `main` 前必须通过 `pnpm run verify` |

> 若模块开发需要扩展 `shared/src/contracts.ts` 字段，先向合版官提出，由合版官更新并推至 `main`，其余成员执行 `git rebase main` 同步。

---

## 2. 后端插件契约（`ScenarioBackendModule`）

带宠模块在 `server/src/modules/pet/index.ts` 中导出一个实现 `ScenarioBackendModule` 的对象，并由 `server/src/core/registry.ts` 注册：

1. `meta: ModuleMeta`：模块元信息、数据口径时间 `dataAsOf`、真实预设剧本 `presets`、可选 `referenceData`。
2. `calculate(rawInput, context): StandardCalcResult`：纯确定性计算（毫秒级、无外部网络阻塞、`zod` 校验并补全默认值）。
3. `buildSearchQueries(rawInput, focusTopic?)`：生成知乎全网搜索与站内搜索查询词。
4. `buildCardPrompt(rawInput, calcResult, style, seniorFriendly)`：生成粤普/繁简跨文化行动卡提示词。
5. `fallbackIntel`：外网限流或离线时的 2026 真实精选兜底数据，保证演示不白屏。
6. `fallbackActionCard(rawInput, calcResult, style, seniorFriendly)`：大模型不可用时的结构化兜底行动卡。

**严禁规则**：
- 业务模块**不得**直接调用 `fetch('https://developer.zhihu.com/...')` 或直接实例化 OpenAI SDK；所有外调统一由 `server/src/core/*` 完成。
- 业务模块**不得**在代码或日志中出现任何明文 API Key、`Access Secret` 或测试账号真实隐私。

---

## 3. 前端模块契约（`FrontendModule`）

带宠模块在 `web/src/modules/pet/PetModule.tsx` 中实现，并注册到 `web/src/modules/registry.ts`：
- **禁止**模块自行修改全局顶栏、全局配色主题、繁体转换逻辑或适老模式 CSS 变量；
- **必须**复用 `InputForm`、`ResultPanels`、`ResultCharts`、`DualIntelPanel`、`ActionCardDrawer`、`ChatAdvisorDrawer`；
- 差异化可视化（五态宠物、材料清单、四道手续、热线）放在 `PetExtraPanel` 内，通过 `calcResult.extra.pet` 取值。

---

## 4. 全部 REST & SSE 接口清单（已锁定）

| 方法 | 路径 | 用途 | 鉴权 |
|---|---|---|---|
| `GET` | `/api/health` | 健康检查与已注册模块列表 | 公开 |
| `GET` | `/api/live-status` | 汇率 + 香港天文台警告 + 口岸状态（`data.gov.hk`，自动降级） | 公开 |
| `GET` | `/api/modules` | 获取带宠模块元数据、预设剧本与基准选项 | 公开 |
| `POST` | `/api/calculate` | 确定性测算 + 规则红灯 + 5 维雷达 + 推荐项 | 公开 |
| `POST` | `/api/compare-intel` | 并发知乎双搜 + SQLite 缓存 + 温差提炼 | 公开 |
| `POST` | `/api/action-card` | 生成粤普/繁简/适老跨文化行动卡 | 公开 |
| `POST` | `/api/guide/check` | 攻略体检：抽取—核验—护栏（direct / MCP） | 公开 |
| `POST` | `/api/chat/stream` | SSE 流式追问（支持 `fast` / `deep` / `zhida`） | 公开 |
| `GET` | `/api/auth/me` | 读取当前登录用户（无登录返回 `user: null`） | Cookie |
| `GET` | `/api/auth/zhihu/login` | 跳转知乎 OAuth 授权页 | 公开 |
| `GET` | `/api/auth/zhihu/callback` | 接收 `authorization_code`/`code`，后端换 Token 建会话 | 公开 |
| `POST` | `/api/auth/mock-login` | 本地开发模式 Mock 登录（生产环境自动关闭） | 仅 Dev |
| `POST` | `/api/auth/logout` | 清除会话 Cookie 与服务端 Session | Cookie |
| `GET/POST/DELETE` | `/api/plans` | 登录用户个人方案库读写删 | 需登录 |
| `POST` | `/api/plans/compare` | 勾选 2 个方案，生成横向 PK 裁决 | 需登录 |

---

## 5. Git 分支与合版验收流程

1. 分支命名：`feat/pet-*`、`feat/core-*`；`main` 仅合版官可合入。
2. 提交前本地自检：`pnpm run typecheck`。
3. 合版官 Merge 前必须运行 `pnpm run verify`，自动依次执行：
   - 密钥泄露扫描（拦截 `.env` 或硬编码 Token/Secret）；
   - `shared` + `server` + `web` 全量 TypeScript 编译校验；
   - 全量生产构建（`pnpm run build`）；
   - 启动服务并对带宠模块跑端到端烟雾测试（`scripts/smoke-test.mjs`）。
