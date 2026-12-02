# assets MANIFEST

资源台账。依据 `资源.md` §3.5：登记文件名、尺寸、体积、作者、生成方式、许可。

分发时本文件随 `assets/` 一同复制到 `web/public/assets/MANIFEST.md`。

## 色板来源（重要）

全部 SVG 取色**不是自创**，而是对齐 `baybridge-ai/web/src/pet-cabinet/ui.tsx` 第 10–16 行的导出常量——那是当前唯一已接入 `App.tsx:581`、观感已验证的暖色实现：

```ts
CABINET_BG = '#F7F0E3'   CARD_BG = '#EEE7D8'   INK   = '#3B342C'
MUTED     = '#7E7466'   ACCENT  = '#E8752B'   GREEN = '#2FA84F'
RED       = '#D64545'
```

另有三个补充值取自同目录既有用法：`#B7A99A`（空态提示色，用作 idle 状态点）、`#D97706`（`tokens.css` 的 `--bb-warning`，用作 checking / alert 状态点）、`#FFFFFF`（纸张与反白）。

**为什么必须对齐**：`web/src/styles/tokens.css` 的 `--bb-warm-*` 原本是 `#f9eedc / #d8ab61 / #78480f`，与上表并不一致。若再引入第三套暖色，同一个 pet 页会出现两种底色，观感当场穿帮。

## 总览

| 分组 | 数量 | 原始体积 | 单张最大 | 预算上限 |
|---|---|---|---|---|
| `pet/` | 5 | 7,155 B | 1,887 B | 20KB / 张 |
| `bg/` | 4 | 4,086 B | 1,588 B | 20KB / 张（地面 6KB） |
| `icons/` | 7 | 2,239 B | 430 B | 2KB / 张 |
| `logo/` | 1 | 597 B | 597 B | 8KB |
| **合计** | **17** | **14,077 B（13.7 KB）** | — | 120KB 原始 / 60KB gzip |

全部 17 个文件通过 XML well-formed 校验（0 错误）。gzip 后预计 6–8KB。

作者统一为「本项目自绘」，生成方式为「手写 SVG，AI 辅助起草 + 人工审校」，许可为「本项目原创，随仓库发布」。

## pet/ — 五态（240×240，平面填充 + 3px `#3B342C` 描边）

| 文件 | 内容 | 状态点 |
|---|---|---|
| `pet-idle.svg` | 正面坐姿，眼圆睁，尾巴绕前 | `--bb-state-idle` #B7A99A |
| `pet-checking.svg` | 头歪 9°，右爪持清单，瞳孔看向清单 | `--bb-state-checking` #D97706 |
| `pet-pass.svg` | 弯月眼，头顶绿色勾章 | `--bb-state-pass` #2FA84F |
| `pet-alert.svg` | 双耳后压，眼微垂，头顶琥珀感叹 | `--bb-state-alert` #D97706 |
| `pet-celebrate.svg` | 身体上跃，前肢张开，彩纸 6 片 | `--bb-state-pass` #2FA84F |

约束落实：

- 无外链、无 `<image>`、无滤镜与蒙版，可安全内联。
- `celebrate` 彩纸 6 片（上限 8）；`prefers-reduced-motion` 由 `tokens.css` 统一降为静态，无需单独处理。
- 绿色仅出现在状态点与勾章，不作大面积铺色。
- `alert` 不制造恐慌表情：眼形为下垂横椭圆，非惊悚圆睁。

**与既有实现的关系**：`pet-cabinet/icons.tsx` 已有 `CatAvatar / DogAvatar / PetAvatar / MascotPeek`，那是**静态头像**，用于列表与导航。本组五态是**状态机视觉**，由 `extra.pet.feasibility.status` 驱动，两者并存不替代——头像回答「这是谁」，五态回答「现在怎么样」。

## bg/ — 双城背景与地面

| 文件 | 尺寸 | 说明 |
|---|---|---|
| `bg-mainland.svg` | 750×900 | 内地侧，暖色温（天 #F7F0E3 / 楼 #D4C4AC / 塔 #B99C79 / 地 #A8845C） |
| `bg-hk.svg` | 750×900 | 香港侧，同构图冷色温（天 #EDF1F2 / 楼 #B0C3C5 / 塔 #86A0A4 / 地 #5C7A80） |
| `ground-mainland.svg` | 750×120 | 可平铺，`pattern` 90px 步长无缝 |
| `ground-hk.svg` | 750×120 | 同上，冷色 |

- 双侧同构图、只改色温，切城观感连续，不产生第二种透视。
- 画面内无任何文字，文字全部由前端渲染。
- 未使用真实商标或地标细节；中央塔为抽象三节收窄几何体。

## icons/ — 模块级导航图标（24×24，`stroke="currentColor"`，2.5px 圆头）

| 文件 | 图标 | 文件 | 图标 |
|---|---|---|---|
| `ic-pet.svg` | 携宠（爪印） | `ic-chat.svg` | 对话（气泡） |
| `ic-me.svg` | 我的（人像） | `ic-plan.svg` | 方案库（清单） |
| `ic-alert.svg` | 警示（三角感叹） | `ic-offline.svg` | 离线（云 + 斜线） |
| `ic-send.svg` | 发送（纸飞机） |  |  |

**与既有实现的关系**：`pet-cabinet/icons.tsx` 的 24 个图标是**宠物用品语义**（`FoodBag / Fish / Litter / Pill / Syringe / Deworm / Ball…`），本组是**模块与全局动作语义**（`pet / me / chat / plan / send…`）。语义域不重叠，可共存。

约束落实：统一 2.5px 描边与圆头端点；只用 `currentColor`，换色由父级 `color` 驱动；不使用 emoji。

## logo/

| 文件 | 尺寸 | 说明 |
|---|---|---|
| `logo-mark.svg` | 64×64 | 行李箱 + 双城高低楼块 + 连接线；单色 `currentColor`，可缩放 |

## 未收录

- **字体 `bb-digits.woff2`**：需合法许可的源字体做子集，当前无源文件，见 `../README.md`。缺省回退系统字体 + `font-variant-numeric: tabular-nums`。
- **音效**：`资源.md` §3.4 定为 WebAudio 合成、零文件，本目录不含任何 `.mp3 / .wav`。
- **三张关键屏设计稿**：属设计交付物（Figma / 线框），非运行时资源。
