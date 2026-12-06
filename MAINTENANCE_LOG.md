# Maintenance Log — haoan33.agy-beautify

## [v2.2.2-sync.1] - 2026-12-06 13:47

### Summary
- 升级上游自动同步工作流，新增 `scripts/sync-auto-resolve.mjs` 并升级 `.github/workflows/sync-upstream.yml`：
  - 自动清理上游对禁带独立模块（`sidecar.json`、`updater.mjs`、`proxy_bridge.mjs`、`setup_notun.mjs`、`ext_subagent.mjs`、`hooks/`、`mcp/`）带来的删除/修改冲突；
  - 自动同步 `package.json`、`plugin.json`、`agy-plugin.json`、`agy-dock-entry.mjs` 版本号与描述，并自动将上游新增的 `sidecars/beautify_hub/*.mjs` 纳入 `scripts/package.py`；
  - 自动处理 `README.md`、`conflict_detector.mjs`、`settings.mjs`、`injector.mjs`、`telemetry.mjs`、`ui_html.mjs`、`beautify.test.mjs` 的已知差异块；仅在全部 `.mjs` 语法检查、自动化测试与打包校验均通过后才提交自动合入结果，否则仅列明真正未能自动解决的剩余文件。

### Files Changed
- `scripts/sync-auto-resolve.mjs` — 新增上游同步自动适配与冲突解决脚本。
- `.github/workflows/sync-upstream.yml` — 在合并冲突后调用 `scripts/sync-auto-resolve.mjs`，并串联全部测试与打包门禁验证。
- `test/agy-dock.test.mjs` — 新增 `sync-auto-resolve` 版本递增与冲突块处理单测。
- `MAINTENANCE_LOG.md` — 记录本次同步脚本升级与实测验证。

### Verification
- `node --check` 覆盖所有 `.mjs` 文件 -> `SYNTAX_OK`
- `node --test sidecars/beautify_hub/beautify.test.mjs test/agy-dock.test.mjs` -> 32/32 tests passed (`fail: 0`, `skipped: 0`)
- `python scripts/package.py` -> `[OK] haoan33.agy-beautify-v2.2.2.zip | v2.2.2 | files=21`
- 本地模拟上游升级演练（基于 `v2.2.1` 构造含 `plugin.json` / `sidecar.json` 冲突、`TESTED_OFFICIAL_VERSION` 变更及新增 `sample_new_mod.mjs` 的 `v2.2.2`）-> `sync-auto-resolve.mjs` 返回 `ok: true`, `targetVersion: "2.2.3"`, `unresolvedFiles: []`，随后全量测试通过、打包产物 `haoan33.agy-beautify-v2.2.3.zip` 生成成功。

## [v2.2.2] - 2026-12-06 13:31

### Summary
- Merged upstream `hongyanmo/agy-beautify` `v2.2.1` (bringing Module #14 IM Remote Bridge with Feishu/Lark & WeCom WS onboarding, pure-JS QR SVG generator, interactive project/conversation cards, completion gate, and official Antigravity `2.37.0` DOM adaptation) into AGY Dock `v2.2.2`.
- Removed upstream `sidecars/beautify_hub/sidecar.json` and stripped `External CLI Subagent`, standalone `updater`, `proxy_bridge`, `noTunProxy`, `performSafeUninstall`, and `startSelfReloadWatcher` per AGY Dock hosting rules.
- Restored `getLatestConversationReply` in `telemetry.mjs` and verified `settings.mjs`, `server.mjs`, `injector.mjs`, `ui_html.mjs`, `conflict_detector.mjs`, `agy-dock-entry.mjs`, `settings.html`, and `scripts/package.py`.

### Files Changed
- `agy-plugin.json`, `package.json`, `plugin.json`, `README.md`, `README_EN.md`, `agy-dock-entry.mjs` — bumped version to `2.2.2`, wired `imBridge.syncFromSettings` / `stopAll` and `stopAllBackgroundWatches` in daemon lifecycle.
- `settings.html` — added Module #14 (`imBridgeEnabled`) coexistence toggle and safe-mode control in AGY Dock settings.
- `scripts/package.py` — included `im_bridge.mjs` and `qr_svg.mjs` in AGY Dock release package and removed forbidden `sidecar.json`.
- `sidecars/beautify_hub/im_bridge.mjs`, `sidecars/beautify_hub/qr_svg.mjs`, `sidecars/beautify_hub/ui_script.mjs` — imported upstream Module #14 IM Remote Bridge, QR SVG generator, and UI controls.
- `sidecars/beautify_hub/telemetry.mjs`, `sidecars/beautify_hub/injector.mjs`, `sidecars/beautify_hub/ui_html.mjs`, `sidecars/beautify_hub/server.mjs`, `sidecars/beautify_hub/settings.mjs`, `sidecars/beautify_hub/conflict_detector.mjs`, `sidecars/beautify_hub/beautify.test.mjs` — merged upstream `v2.2.1` remote/DOM improvements while keeping AGY Dock isolation and tests green.

### Verification
- `Get-ChildItem -Path agy-dock-entry.mjs, sidecars\beautify_hub\*.mjs, test\*.mjs | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }; Write-Output "SYNTAX_OK"` -> `SYNTAX_OK`
- `node --test sidecars/beautify_hub/beautify.test.mjs test/agy-dock.test.mjs` -> 31/31 tests passed (`fail: 0`, `skipped: 0`)
- `python scripts/package.py` -> `[OK] haoan33.agy-beautify-v2.2.2.zip | v2.2.2 | files=21 | size=513130 | sha256=f29c0d5ff2eb3e5bd6dca7283c58067ea155bc99f01f62cefde70db359a3cead`
- `node "D:\Documents\codex\agy plugins mannager\scripts\scan-plugin.mjs" "dist\haoan33.agy-beautify-v2.2.2.zip" --json` -> `riskLevel: "low"`, `blocked: false`, `scannedFiles: 15`

## [v2.1.2-ci.1] - 2026-12-06 12:27

### Summary
- 修复 `.github/workflows/sync-upstream.yml` 上游自动同步工作流潜在标签冲突与推送前引用同步问题：
  - 将 `git fetch upstream --tags --prune` 改为隔离命名空间拉取（`+refs/heads/*:refs/remotes/upstream/*` 与 `+refs/tags/*:refs/upstream-tags/*`），并以 `refs/upstream-tags/$UPSTREAM_TAG` 进行祖先判断与合并，防止出现同名标签覆盖冲突；
  - 在 `--force-with-lease` 推送前补充 `git fetch origin "$BRANCH" || true`。
- 诊断确认本次 `Sync Upstream AGY Beautify #5` 失败原因为仓库 Actions 权限 `can_approve_pull_request_reviews: false` 导致 `gh pr create` 被 GitHub 拒绝（待用户确认后在 GitHub 仓库开启权限并推送工作流修复）。

### Files Changed
- `.github/workflows/sync-upstream.yml` — 隔离上游标签命名空间并强化分支推送前置刷新。

### Verification
- `python -c "import yaml; yaml.safe_load(open('.github/workflows/sync-upstream.yml', encoding='utf-8'))"` -> YAML 语法校验通过。
- `node --test sidecars/beautify_hub/beautify.test.mjs test/agy-dock.test.mjs` -> `25/25` 全部通过（0 失败，0 跳过）。

## [v2.1.2] - 2026-12-03 01:03

### Summary
- 依据最新 `PLUGIN_INTEGRATION.md` 插件接入规范完成合规升级并发布补丁版本 `2.1.2`（保留官方兼容 ID `haoan33.agy-beautify`）：
  - **标准化分类字段 (`categories`)**：在 `agy-plugin.json` 中补齐 `"categories": ["ui", "monitor", "i18n", "docs"]`，并在 `scripts/package.py` 与 `test/agy-dock.test.mjs` 加入分类枚举校验；
  - **独立社区仓库主页对齐**：将 `agy-plugin.json`、`package.json` 及 `settings.html` 中的托管仓库链接更新为 `https://github.com/antigravity-dock-plugins-community/agy-beautify`（继续保留原作者 `hongyanmo/agy-beautify` 署名与链接）；
  - **打包校验与上游同步防护强化**：`scripts/package.py` 补充校验分发包不包含已禁止的独立模块（`updater.mjs` / `proxy_bridge.mjs` / `setup_notun.mjs` / `sidecar.json` / `ext_subagent.mjs` / `hooks.json` / `mcp_config.json`）；`.github/workflows/sync-upstream.yml` 将定时检查时间调整为每天北京时间 `23:07`（`7 15 * * *`，避开整点及每 5/15 分钟调度高峰），并补全禁用模块自动剥离清单；
  - 版本号同步升级 `2.1.1` -> `2.1.2`（`package.json`、`agy-plugin.json`、`plugin.json`、`agy-dock-entry.mjs`、`README.md`）。

### Files Changed
- `agy-plugin.json`、`package.json`、`plugin.json`、`agy-dock-entry.mjs`、`README.md`、`settings.html` — 新增 `categories`、对齐 `antigravity-dock-plugins-community/agy-beautify` 仓库链接，版本号同步升级为 `2.1.2`。
- `scripts/package.py` — 新增 `categories` 合法性校验与禁用独立文件拦截，生成 `dist/haoan33.agy-beautify-v2.1.2.zip`（19 个文件，454,587 字节）。
- `test/agy-dock.test.mjs` — 新增 `categories`、`homepage` 与禁用模块清单断言。
- `.github/workflows/sync-upstream.yml` — 将定时检查调整为每天北京时间 `23:07`（`7 15 * * *`），并补齐 `ext_subagent.mjs` / `hooks.json` / `mcp_config.json` 剥离列表。

### Verification
- `python -c "import yaml; yaml.safe_load(open('.github/workflows/sync-upstream.yml', encoding='utf-8'))"` -> YAML 语法校验通过。
- `node --test sidecars/beautify_hub/beautify.test.mjs test/agy-dock.test.mjs` -> `25/25` 全部通过（0 失败，0 跳过）。
- `python scripts/package.py` -> `[OK] haoan33.agy-beautify-v2.1.2.zip | v2.1.2 | files=19 | size=454587 | sha256=a5bd5c166aab4d19a7017b0a88847021cccc399113df68b2ba505c5048e6e13e`。
- `node "D:\Documents\codex\agy plugins mannager\scripts\scan-plugin.mjs" "dist\haoan33.agy-beautify-v2.1.2.zip" --json` -> `riskLevel: "low"`，`blocked: false`，`externalDomains: ["fonts.googleapis.com", "cdn.jsdelivr.net"]`（仅主题字体样式表外链），`findings: 2`，`scannedFiles: 13`。

## [v2.1.1] - 2026-12-02 01:00

### Summary
- 同步上游 `hongyanmo/agy-beautify` `v2.1.0`（MIT License）核心功能与修复至 AGY Dock 托管版 `v2.1.1`：
  - **氛围主题与高清壁纸（6 套预设）**：同步 `⚡ 赛博霓虹 · 夜城`（含新增内置壁纸 `assets/wallpapers/cyberpunk-neon-city.jpg`）与 `🌿 森屿自然 · 浅色` 两套氛围预设与专属配色，移除旧版像素掌机与极简磨砂（旧设置自动平滑迁移），并同步更新独立设置页 `settings.html` 与打包清单 `scripts/package.py`；
  - **8 档主题排版字体包**：支持跟随氛围自动配对、原生默认、赛博机甲、森屿人文、霞鹜文楷、书卷衬线、极客等宽与自定义字体清洗，同步在 `settings.html` 开放字体选择器；
  - **Issue #8 输出速率统计修复**：`telemetry.mjs` 引入 `computeDecodeSpeed()` 排除 TTFT、过滤 `<50 tok` 或 `<0.35s` 短步工具调用与 `>800 tok/s` 缓冲突刺，按有效输出加权计算各模型纯解码 `tok/s` 与 `cacheHitPct`；
  - **Linux 与本地环回通信加固**：引入 `loopback_fetch.mjs`（绕过 `HTTP_PROXY` / `NODE_USE_ENV_PROXY=1` 与 Undici `BAD_PORTS`）、`/proc` 进程树 CDP 端口发现及 `$TERMINAL` 优先启动。
- **AGY Dock 安全与托管裁剪**：依据插件安全扫描与生命周期隔离规范，继续剥离不兼容的外部 CLI 子代理编排（`ext_subagent.mjs`、`hooks.json`、`hooks/`、`mcp_config.json`、`mcp/`，强制 `extSubagentEnabled: false`）、免 TUN 代理接管（`proxy_bridge.mjs`）、内置自更新器（`updater.mjs`）及独立自卸载模块，并将外部安全扫描确认保持 `blocked: false`（仅 `low` 级字体样式表外链提示：`fonts.googleapis.com`、`cdn.jsdelivr.net`）。
- 保留 AGY Dock 专属生命周期扩展：`agy-plugin.json`、`agy-dock-entry.mjs`、`daemon/hub_*.json` 配额发现、`getUsageDashboardAsync()` 异步分片与 `v2.0.3` 欢迎向导零报错关闭修复。
- 版本号同步升级 `2.0.3` -> `2.1.1`。

### Files Changed
- `agy-plugin.json`、`package.json`、`agy-dock-entry.mjs`、`plugin.json`、`README.md` — 同步 `v2.1.0` 更新说明、作者归属与版本号 `2.1.1`。
- `settings.html` — 新增 `cyberpunk-neon-city` / `organic-biophilic-grove` 内置壁纸、6 套氛围预设及 `themeFont` 主题字体包选项。
- `scripts/package.py` — 补充打包 `assets/wallpapers/cyberpunk-neon-city.jpg` 并纳入 ZIP 校验清单，生成 `dist/haoan33.agy-beautify-v2.1.1.zip`（19 个文件，454,517 字节）。
- `sidecars/beautify_hub/telemetry.mjs`、`settings.mjs`、`injector.mjs`、`server.mjs`、`ui_html.mjs`、`ui_script.mjs`、`loopback_fetch.mjs`、`path_utils.mjs`、`conflict_detector.mjs`、`assets/wallpapers/cyberpunk-neon-city.jpg` — 合并 `v2.1.0` 核心功能与加固，移除受限/托管冲突模块，保留 AGY Dock `cdpPort`/`hub_*.json`/`settings.json` 与异步仪表盘逻辑。
- `sidecars/beautify_hub/beautify.test.mjs` — 合并 `v2.1.0` 氛围预设、字体包、Linux 加固与 Issue #8 纯解码速率回归测试（移除已裁剪的 `ext_subagent`/`proxy_bridge`/`updater` 测试）。

### Verification
- `node --check` 全部 `.mjs` 文件 -> `0` 错误。
- `node --test sidecars/beautify_hub/beautify.test.mjs test/agy-dock.test.mjs` -> `25/25` 全部通过（0 失败，0 跳过）。
- `python scripts/package.py` -> `[OK] haoan33.agy-beautify-v2.1.1.zip | v2.1.1 | files=19 | size=454517 | sha256=31a505c20d24de1e6d53f98d5576e761f8edcb6597704b99e3e72cf11e3343af`。
- `node "D:\Documents\codex\agy plugins mannager\scripts\scan-plugin.mjs" "dist\haoan33.agy-beautify-v2.1.1.zip" --json` -> `riskLevel: "low"`，`blocked: false`，`externalDomains: ["fonts.googleapis.com", "cdn.jsdelivr.net"]`（仅主题字体 CSS 外链），`findings: 2`，`scannedFiles: 13`。

## [v2.0.3] - 2026-11-30 22:16

### Summary
- 修复 `v2.0.2` 首次欢迎向导（Onboarding Wizard）点击右上角 `✕`、`跳过（使用默认全部功能）`、`完成配置并立即生效` 或 `一键安全模式` 时完全无法退出界面的致命问题：
  - 根因：在 AGY Dock 适配剥离免 TUN 模块时，`sidecars/beautify_hub/injector.mjs` 内的 `syncNoTunNoticeBanner` 定义已被移除，但 `commitWizardSelection()` 内第 6362 行仍残留调用 `syncNoTunNoticeBanner()`，导致点击任何确认/跳过/关闭按钮均在关闭弹窗和保存 `onboardingCompleted: true` 之前抛出 `ReferenceError`，且向导期间 `Esc` 与背景点击被禁用，从而卡死在首次欢迎弹窗。
  - 修复：移除残留的 `syncNoTunNoticeBanner()` 调用，并调整 `commitWizardSelection()` 执行顺序——先保存内存状态、立即关闭向导弹窗并向后端发送 `completeOnboarding` / `applyModules` 持久化配置，再以 `try / catch` 保护各界面模块同步刷新。
- 新增 `test/agy-dock.test.mjs` 回归测试：在隔离 `vm` + DOM 环境中加载 `buildRuntimeBundle()`，验证首次安装弹出向导后点击跳过按钮可无报错关闭弹窗并触发 `completeOnboarding`。
- 版本号同步升级 `2.0.2` -> `2.0.3`。

### Files Changed
- `sidecars/beautify_hub/injector.mjs` — 移除 `commitWizardSelection()` 内已删除的 `syncNoTunNoticeBanner()` 调用并前置关闭弹窗与持久化触发、补充异常兜底；导出 `buildRuntimeBundle` 供自动化测试使用。
- `test/agy-dock.test.mjs` — 新增 `onboarding wizard closes cleanly on Skip / Close without dangling ReferenceError` 回归测试。
- `package.json`、`agy-plugin.json`、`agy-dock-entry.mjs`、`README.md` — 版本号同步升级至 `2.0.3`。
- `dist/haoan33.agy-beautify-v2.0.3.zip` — 重新打包并校验 `v2.0.3` 安装包（18 个文件，204,197 字节）。

### Verification
- `node --check` 全部 `.mjs` 文件 -> `SYNTAX_OK`。
- `node --test sidecars/beautify_hub/beautify.test.mjs test/agy-dock.test.mjs` -> `21/21` 全部通过（0 失败）。
- `python scripts/package.py` -> `[OK] haoan33.agy-beautify-v2.0.3.zip | v2.0.3 | files=18 | size=204197 | sha256=571a0c2a0fd7ee3ef8fad6ebc3102955d6db3e981d93126bb74faf4914ebdb8c`。
- `node "D:\Documents\codex\agy plugins mannager\scripts\scan-plugin.mjs" "dist\haoan33.agy-beautify-v2.0.3.zip" --json` -> `riskLevel: "none"`，`blocked: false`，`findings: []`，`scannedFiles: 13`。

## [v2.0.2] - 2026-11-30 21:20

### Summary
- 同步上游 `hongyanmo/agy-beautify`（`v2.0.0` + `v2.0.1` 热修，MIT License）全部核心特性至 `haoan33.agy-beautify` `v2.0.2`：
  - 新增 10 项全模块化 DIY 独立开关与 3 步首次欢迎向导（含一键安全模式、模块预设组合）；
  - 新增三层插件冲突检测中心（静态插件扫描 + 实时页面 DOM 探针 + 官方客户端 `app.asar` 版本状态识别 + 停用/卸载插件内存残留一键清理），并兼容扫描 AGY Dock 同级 `plugins/` 目录内的插件；
  - 新增全屏监控台「调用明细」面板（每次请求的模型、供应商、估算成本、输出速率 `tok/s`、首字延迟 `TTFT` 及 `P95` 统计）、运行中实时思维链与心跳脉冲，以及异步子智能体与排队消息场景防重复 `/compact` 保护（Fixes #4 / #6）；
  - 优化 `telemetry.mjs` 仪表盘统计为非阻塞异步分片读取（`getUsageDashboardAsync`），确保插件启动和扫码本地对话库期间 `/health` 端点稳定在 `1.2s` 内响应；修复 `agy-dock-entry.mjs` `--stop`/`--status` 在 Windows 下退出句柄竞争问题。
- 严格遵守 AGY Dock 托管规范：剥离上游新增的自卸载脚本（`performSafeUninstall`）、免 TUN 代理与快捷方式接管（`proxy_bridge.mjs` / `setup_notun.mjs`）及内置更新器（`updater.mjs`）；将 `conflict_detector.mjs` 所需的客户端可执行路径探测改为本地只读实现，并同步更新内置设置页 `settings.html` 与打包校验脚本 `scripts/package.py`。

### Files Changed
- `agy-plugin.json`、`package.json`、`agy-dock-entry.mjs`、`README.md`、`README_EN.md`、`plugin.json`、`skills/agy-beautify/SKILL.md` — 版本号同步升级至 `2.0.2`，更新功能描述、适配说明及 `--stop`/`--status` 干净退出逻辑。
- `settings.html` — 新增 `appearanceEnabled`（外观总开关）、`showLiveThoughtChain`（实时思维链）、`contextCompactEnabled`（压缩总开关）及「安全模式（全关）」按钮。
- `scripts/package.py` — 将 `conflict_detector.mjs` 加入打包与 ZIP 完整性校验清单，构建产物 `dist/haoan33.agy-beautify-v2.0.2.zip`（`18` 个文件，`204208` 字节）。
- `sidecars/beautify_hub/conflict_detector.mjs` — 新增冲突检测与官方版本探测模块（移除对 `proxy_bridge.mjs` 的依赖，支持跨盘符路径及 AGY Dock 同级插件目录扫描）。
- `sidecars/beautify_hub/telemetry.mjs`、`sidecars/beautify_hub/server.mjs`、`sidecars/beautify_hub/settings.mjs`、`sidecars/beautify_hub/path_utils.mjs`、`sidecars/beautify_hub/injector.mjs`、`sidecars/beautify_hub/ui_html.mjs`、`sidecars/beautify_hub/ui_script.mjs` — 合并上游 `v2.0.1` 全部功能与修复，保留 AGY Dock `cdpPort`/`hub_*.json` 接入和根目录 `settings.json` 持久化，移除免 TUN/更新器/自卸载入口，并新增 `getUsageDashboardAsync`。
- `sidecars/beautify_hub/beautify.test.mjs`、`test/agy-dock.test.mjs` — 合并 `v2.0.1` 回归测试并隔离守护进程生命周期测试环境变量。

### Verification
- `Get-ChildItem -Path agy-dock-entry.mjs, sidecars\beautify_hub\*.mjs, test\*.mjs | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }; Write-Output "SYNTAX_OK"` -> `SYNTAX_OK`。
- `node --test sidecars/beautify_hub/beautify.test.mjs test/agy-dock.test.mjs` -> `20/20` 全部通过（0 失败）。
- `python scripts/package.py` -> `[OK] haoan33.agy-beautify-v2.0.2.zip | v2.0.2 | files=18 | size=204208 | sha256=7d807d05a2596ab10935954866db726f50062dcb09ef90e8def348d60bdd0f94`。
- `node "D:\Documents\codex\agy plugins mannager\scripts\scan-plugin.mjs" "dist\haoan33.agy-beautify-v2.0.2.zip" --json` -> `riskLevel: "none"`，`blocked: false`，`findings: []`，`scannedFiles: 13`。
- 未验证项说明：未在真实运行中的 Antigravity 主窗口内做界面注入端到端目视验收，页面注入行为通过单元测试与守护进程生命周期测试验证。

## [v1.7.1] - 2026-11-29 21:21

### Summary
- 基于上游开源仓库 `hongyanmo/agy-beautify`（`v1.7.0`，MIT License）拉取代码并在独立目录 `haoan33.agy-beautify/` 内完成 AGY Dock 外置插件规范化改造（方案 A：保留全部外观/监控/自动压缩/汉化/右键定位/Office 预览功能，并可在设置页按需开关避免与现有插件冲突）。
- 严格遵循 `AGY-Dock/PLUGIN_INTEGRATION.md` 第 2 部分剥离清单：移除独立免 TUN 快捷方式/进程重启模块（`proxy_bridge.mjs`、`setup_notun.mjs`）、内置 GitHub Release 自动更新器（`updater.mjs`）及原版侧边栏声明（`sidecar.json`），并清理 `server.mjs`、`injector.mjs`、`settings.mjs`、`ui_html.mjs`、`ui_script.mjs`、`path_utils.mjs` 中对应入口与引用。
- 新增 AGY Dock 托管入口 `agy-dock-entry.mjs`（支持 `--daemon`、`--stop`、`--status`、`--cdp-port`、`127.0.0.1:12412/health` 与单实例 PID 保护）、`agy-plugin.json`（`schemaVersion: 1`、`id: "haoan33.agy-beautify"`）、`package.json`、`settings.html`（集成 `window.AGYPluginSettings` 与亮/暗主题变量，支持与现有插件共存开关）及打包脚本 `scripts/package.py`。
- 适配 AGY Dock 无侧边栏环境变量的运行模式：在 `telemetry.mjs` 与 `injector.mjs` 中新增 `daemon/hub_*.json` 活体发现与端口匹配逻辑，同时支持 `--cdp-port` 与 `DevToolsActivePort` 回退，并将 `settings.json` 读写默认对齐至插件根目录以支持 AGY Dock 跨升级保留配置。

### Files Changed
- `agy-plugin.json`、`package.json`、`agy-dock-entry.mjs`、`settings.html`、`scripts/package.py`、`test/agy-dock.test.mjs` — 新增 AGY Dock 清单、生命周期守护入口、内置设置页、ZIP 打包校验脚本与自动化测试。
- `sidecars/beautify_hub/proxy_bridge.mjs`、`sidecars/beautify_hub/setup_notun.mjs`、`sidecars/beautify_hub/updater.mjs`、`sidecars/beautify_hub/sidecar.json` — 已删除（避免与 AGY Dock 生命周期冲突及触发安全扫描高危拦截）。
- `sidecars/beautify_hub/injector.mjs`、`sidecars/beautify_hub/server.mjs`、`sidecars/beautify_hub/telemetry.mjs`、`sidecars/beautify_hub/settings.mjs`、`sidecars/beautify_hub/path_utils.mjs`、`sidecars/beautify_hub/ui_html.mjs`、`sidecars/beautify_hub/ui_script.mjs`、`sidecars/beautify_hub/beautify.test.mjs` — 移除更新与免 TUN 代码，新增 `hub_*.json` 发现与 `cdpPort` 接入，调整 `settings.json` 存储位置并更新单元测试。
- `README.md`、`.gitignore` — 补充 AGY Dock 适配说明与原作者署名，忽略本地运行时临时文件。
- `dist/haoan33.agy-beautify-v1.7.1.zip` — 构建生成本地分发安装包（`17` 个文件，`150279` 字节）。

### Verification
- `Get-ChildItem -Path agy-dock-entry.mjs, sidecars\beautify_hub\*.mjs, test\*.mjs | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }; Write-Output "SYNTAX_OK"` -> `SYNTAX_OK`（全部脚本语法检查通过）。
- `node --test sidecars/beautify_hub/beautify.test.mjs test/agy-dock.test.mjs` -> `12/12` 全部通过（0 失败，含 `--daemon`/`/health`/`--status`/`--stop` 守护进程生命周期、清单与 `settings.html` 校验、汉化/壁纸/Office 预览/遥测/压缩计算单元测试）。
- `python scripts/package.py` -> `[OK] haoan33.agy-beautify-v1.7.1.zip | v1.7.1 | files=17 | size=150279 | sha256=9b56263a767d633cee3d7ff484e699f181ad84ef12d5936f2d4bdf607f8b8d59`。
- `node "D:\Documents\codex\agy plugins mannager\scripts\scan-plugin.mjs" "dist\haoan33.agy-beautify-v1.7.1.zip" --json` -> `riskLevel: "none"`，`blocked: false`，`findings: []`，`scannedFiles: 12`（安全筛查零告警通过）。
- 未验证项说明：当前本机无运行中的带调试端口 Antigravity 实例（`DevToolsActivePort` 端口 `11215` 不可达），因此未做真实 Antigravity 窗口内的界面注入端到端实测。
