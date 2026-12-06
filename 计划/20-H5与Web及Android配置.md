# H5、Web与Android配置

日期：2026-12-06（北京时间）。用户要求完成三端配置并开始实施。

## 计划与范围

目标：同一套七阶段旅程在桌面Web、手机H5及Android壳运行；完成明确构建入口、隔离产物、后端连接、防误打包、窗口安全区与返回行为，产出可复现的Web/H5包及debug APK。将前轮动作切换页面重排及叠化重影纳入三端布局修复，保留当前已确认的纯聊天和业务隔离。
依赖：现有React/Vite/Capacitor、SDK37、Java25、Gradle9.8.2、可访问HTTPS后端、真实模型配置。服务器现有193.112.22.24/baybridge健康可达，默认SSH凭据未通过，需检查已有本机配置；不记录密钥。
验收：三种构建有明确入口与独立目录；Web根路径及H5子路径资产/API有效；Android必须配置绝对API地址并同步正确的本地资源；浏览器不同视口与键盘缩放窗口聊天操作正常；Android构建成功、验证包配置与签名，设备可用时安装启动并测API/游客/返回/画册；类型检查/生产构建/适用真实HTTP与模型检查通过；独立复核。
风险：构建覆盖、错地址或资源base、Android WebView/API兼容、safe area及软键盘、原生初始化失败丢返回监听、服务器旧版本与新API不匹配、网络/权限不足。使用隔离outDir、明确构建变量、真实网络请求、原生容错初始化、实际包与浏览器验证处理。真实设备或发布能力缺失明确列待核，不能把模拟器或桌面检查说成物理机通过。
协作：主agent负责构建/native/部署配置与整合；布局agent仅可改角色交接及全屏布局相关四文件和布局验收，避免交叉修改；独立监督只读源码/证据。不生成图片，不合未批准的画册步态分支，不自动推GitHub。

## 现状与实际结果

## 构建与运行配置

| 端 | 命令与产物 | 配置 |
| --- | --- | --- |
| Web桌面/根路径 | `pnpm build:web` → `web/dist` | `base=/`，同源`/api`；归档`dist/pet-suitcase-web.zip` |
| 手机H5/共享网页 | `pnpm build:h5` → `web/dist-h5` | 默认`base=/baybridge/`，同源子路径API；归档`dist/pet-suitcase-h5.zip` |
| Android | `pnpm apk:debug` → `web/dist-android`同步Capacitor → `dist/pet-suitcase-debug.apk` | `base=/`，绝对HTTPS API，`web/.env.android`忽略，模板随仓；SDK37/min26、版本1.2.0/code3 |

构建互不覆盖；Android构建缺API、带凭据/片段/查询或非HTTPS时阻止误包，HTTP仅显式ANDROID_ALLOW_HTTP用于局域网debug。Web/H5新增模板.env.production.example、.env.h5prod.example，API与静态base区分。APK使用既有debug证书，不是商店release签名，模拟器覆盖安装后保留同一游客及旅程。

SystemBars采用已安装Capacitor9的native模式与initialViewportFitValueHint=cover，交由插件统一处理系统栏/刘海/键盘；Manifest adjustResize，MainActivity不再额外设置第二套padding。早期手动Insets重复缩小、尝试adjustNothing又覆盖键盘，已废弃并修正。实际软键盘显示证明最终有效；没有把首次未唤起IME的记录作为通过依据。viewport-fit及visualViewport回退用于手机H5，pinch缩放时不误认键盘。返回键独立先注册，装饰插件失败不影响返回处理。

## 页面稳定与布局

完整保留前轮资源就绪交接，加载状态改绝对定位，不再挤压场景；气泡预留两行并允许长文展开，去掉140ms透明叠化，新首帧就绪后直接原位替换。四视口390×844、1100×1360、1280×800、844×390共3292帧，场景/角色/气泡/控件/页脚位置尺寸范围全为0px，每帧仅一层角色可见；原动作闪现7项回归也通过。原图片没有生成/重绘，姿态留白仍沿素材。

## 实际验证

- `pnpm run verify`11/11、HTTP15/15通过，含源码密钥扫描、全仓类型检查、全量生产构建、临时内存库真实接口。guide模型`deepseek-v4.1-flash+direct`1次、chat模型`deepseek-v4.1-flash`1次；情报degraded与行动卡deterministic-fallback仅响应契约，不代表知乎或深度联网能力通过。
- `Web根路径回归.log`：真实web/dist经Hono4173服务，首次入屋/引导/回退/跨游客等15项通过；模型0。Web根路径静态压缩包必须配HTTP与API，不可直接双击index。
- 公网H5/Web Chrome验收5项通过：320/390/768/1280/1920屏宽、真实合成游客建档、纯聊天、类型化确认保存、私人画册。真实公网自由对话`deepseek-v4.1-flash`1次、HTTP200，缺项暂不评分，保存不推进；与verify合计本轮实际模型3次，无模型网络/额度/解析失败。前述本机或原生非模型连接超时另列，不混淆。
- 最终APK安装于Android13模拟器、WebView109，实际5项通过：已有游客/旅程恢复、三种角色动作、真实IME弹出输入框可见、路线面板原生返回、私人画册原生返回。IME=true时高度778→499px，输入/表单底484px小于visualViewport499px；避免之前重复缩小至196px或未唤起IME的误判。
- 模拟器早期直连公网发生Failed to fetch/请求超时，脚本也修正了按钮文本与草稿恢复条件；最终通过adb reverse转发主机HTTP CONNECT代理访问同一真实HTTPS接口，无mock、无证书放松。仅为本机网络路由，未写入APK或生产配置。纯原生部分模型0次，公网模型验收另有上述1次。
- APK1.2.0/code3约12.36MiB、应用IDcom.baybridge.pet、minSDK26/target37；apksigner验证开发签名成功，证书SHA256为65babe065c5a7f818ac149922b9965346f8c1f319e15059e808c87685d1a5d52。最终APK SHA256为51b79dd222a1c003dc7267e2f50660eca2aec9e3bfc6f6477eb60615d9028b84。

## 公网交付

现有H5/Web共用地址：`https://193.112.22.24/baybridge/`。旧服务器缺少旅程/照片接口，已发布同版本server与H5，保留生产.env、用户data/照片/旧downloads；上线前用SQLite backup API保存一致数据库副本，程序备份为`/opt/baybridge/releases/before-2026-12-06T14-05-18-041Z.tgz`，数据备份为同目录`data-2026-12-06T14-05-18-041Z.db`。脚本进一步补齐包manifest备份、部署base一致性及health HTTP/ok断言；这几项后续工具改进未再次重启线上服务，当前线上健康200/ok已真实核验。

下载：`/baybridge/downloads/pet-suitcase-1.2.0-debug.apk`、`pet-suitcase-web.zip`、`pet-suitcase-h5.zip`。三个文件已实际HTTPS下载并逐字节SHA256与本地一致，校验信息见下载文件核验.json，APK校验文件公开下载。首次Android构建manifest重复声明失败已修正；最终SystemBars统一包重建成功，中间包不作为交付。

## 复现与证据边界

Windows、Node24.15.0、pnpm10.0.0、Java25.0.4.1、Gradle9.8.2、SDK37及锁文件；有D:/APP/Android/Sdk的既有Android13模拟器。API/模型/SSH环境凭据只留本机，未写日志或仓库。运行`pnpm dev`，分别上述三种build；布局专项`node scripts/动作布局稳定验收.cjs`。APK需SDK与有效HTTPS后端；deployment需DEPLOY_KEY指向本机私钥。模拟器检查脚本及原始记录位于本机忽略的`验收记录/三端配置-20261206/`；失败/中间误判在原始日志及说明保留，不以最终通过掩盖。

本次未创建/合并GitHub PR或推送代码。实际物理Android/Safari/其他WebView/厂商键盘、应用商店release签名、所有相机选图流程、政策时效与素材权属未验，不把模拟器扩大成真机。原动作闪现计划19描述的是上一轮历史，三端最终交接策略以本文件为准。

## 2026-12-07 GitHub同步前复核

用户要求将当前工作上传GitHub，本节补充本次校验，不覆盖上文12月6日历史模型及部署记录。Node24.15.0、pnpm10.0.0，执行`pnpm run verify`：11/11检查通过，接口烟雾测试15/15通过；真实模型调用为guide阶段`deepseek-flash+direct`1次、chat阶段`deepseek-flash`1次，未出现模型网络、额度或解析失败。compare-intel仍为degraded、action-card为deterministic-fallback，只验证响应契约，不表示知乎实时检索或深度模型验收通过。密钥扫描、全仓类型检查和生产构建通过；构建仍提示大体积chunk，未阻断构建。

本次同步包含三端配置、动作切换与布局修复、验收脚本、README及计划19—21，共29文件；不上传实际.env、密钥、APK、构建产物或本机验收目录。线上与真机能力不因GitHub同步扩大验收范围。原始日志保存在本机忽略目录`验收记录/GitHub上传-20261207/上传前校验.log`，独立只读监督确认验证数字、模型标识、降级边界和暂存范围无重大阻塞；此记录不代表已完成赛事作品提报。
