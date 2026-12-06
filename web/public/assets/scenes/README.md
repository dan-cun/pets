# assets/scenes —— 七阶段场景图 ③⑤⑥

用于 `FullscreenScene` 的 ③ 办理手续、⑤ 出境办理、⑥ 入境办理。
六张图已经就位（宽/竖各三张），组件已接线，说明文字常驻「场景示意 · 非实景」。

| 文件 | 场景 | 画幅 | 体积 |
| --- | --- | --- | --- |
| `scene-procedures-wide.webp` | ③ 办理手续 | 1920×1080 | 52 KB |
| `scene-procedures-tall.webp` | ③ 办理手续 | 1080×1920 | 62 KB |
| `scene-exit-wide.webp` | ⑤ 出境办理 | 1920×1080 | 47 KB |
| `scene-exit-tall.webp` | ⑤ 出境办理 | 1080×1920 | 40 KB |
| `scene-arrival-wide.webp` | ⑥ 入境办理 | 1920×1080 | 36 KB |
| `scene-arrival-tall.webp` | ⑥ 入境办理 | 1080×1920 | 25 KB |

来源与许可见同目录 `素材台账.json`（`sourceType: generate_image (watermark=false)`、sha256、完整提示词）。
**不能凭文件名或匿名化推断授权**——这是清单要求和赛事提交检查（第三方素材须注明来源并符合授权）的共同要求。

## 构图约定

- 竖版是**重新排版**，不是拉伸：物件收在上下两条窄带，中间约 700×900 留空给宠物与气泡。
- 横版中间三分之一留给宠物，关键物件在左右三分。
- 全屏场景中的图片按 `object-fit: cover` 等比裁切，组件支持按站取景：
  `focus: "mid-left" | "center" | "mid-right"` → 对应 `data-focus` 的 `object-position`。
  ⑥ 的行李转盘在画面右侧，取景 `mid-right`；手机端改用竖版并自动回正 `center 60%`。
- 描边统一 `#7d624a`、配色对齐 `--j-*`；⑤ 偏薄荷、⑥ 偏蜜桃，与 ②⑦ 的蓝色诊室场景区分。

## 禁止项（做新图时同样适用）

- 不得出现官方印章、已填写证书、真人证件信息，不得出现具体口岸名。
- `rooms/room-hk.webp`、`rooms/room-macau.webp` 是城市主题小屋，**不得**在这条线上冒充口岸。
- 不得出现动物墙画、图标式纹样，避免和 UI 图标混淆。

## 换图流程

1. 新图沿用同名（或改 `web/src/pet-journey/全屏场景.tsx` 里 `SCENE_ART` 的 `wide` / `tall` 字段，并同步 `web/public/sw.js` 预缓存列表及版本）。
2. 单张建议 ≤ 256 KB，WebP q84。
3. 在 `素材台账.json` 追加 `file / width / height / bytes / sha256 / sourceType / generatedAt / prompt`。
4. 跑 `node scripts/七阶段画册验收.cjs`（需运行实际后端与前端，默认 `http://localhost:5173`，可用 `JOURNEY_BROWSER_URL` 指定）。
   脚本通过实际 UI 推进阶段，检查横竖版加载、899/900px 断点、示意标注及夜间模式。
5. 生产构建后启动 `vite preview`，跑 `node scripts/场景缓存验收.cjs`（默认 `http://localhost:4174`，可用 `SCENE_PREVIEW_URL` 指定），核对缓存中的六张场景图和两张房间图的 SHA-256。
