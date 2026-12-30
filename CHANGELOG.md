# Changelog

本项目遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

## [0.6.0] - 2026-12-30

### Added

- **`search_skills`**（MCP + `skillhub search <关键词> [--limit N]`）：按名字与描述打分搜索，
  名字精确匹配 > 前缀 > 包含 > 描述，默认 5 条、上限 20 条。
  在 170 个技能的中心里实测：`list_skills` 返回约 9,645 tokens，查 `pdf` 的
  `search_skills` 只要 137 tokens（**省 99%**）。
- MCP `initialize` 的 instructions 改为先 `search_skills` 再 `read_skill`，大目录下不用再整份拉取。

### Changed

- CI：macOS 从默认矩阵移出，改为只在手动 `workflow_dispatch` 时跑（Node 22）。
  12-28 三个 macOS job 全部、12-30 两个（单 job 后仍然）在排队阶段被取消
  （从未分配到 runner），其余 job 都成功——这是 GitHub macOS runner 排队问题，不是测试失败。
  并发组按事件区分，只有 `pull_request` 才 `cancel-in-progress`，定时与 push 不再互相打断。
  默认矩阵 10 → 7 个 job。

## [0.5.0] - 2026-12-21

### Added

- **`skillhub sync`**：把跨设备同步从 4 步合成 1 条命令——commit → `pull --ff-only` → relink → push。
  任一步失败即停并说明原因；历史分叉时停在 pull，不会留下半合并状态。
  `--dry-run` 只报告计划，`--no-push` 只拉不推。
- `git.js` 新增 `gitCommitAll` / `gitPull` / `gitPush`，都返回结构化结果而不是抛异常，
  方便 CLI 与控制台复用。
## [0.4.0] - 2026-11-07

### Added

- **收编游离技能**：`skillhub adopt [--dry-run]` 把被某个 AI 直接装进它自己目录的技能移进中心，
  原地留链接；`skillhub guard` 持续盯着所有工具目录自动收编。只有确认中心副本的文件数与
  字节数完全一致后才删除原目录，失败时原样保留。
- **`.agents/skills` 纳入识别**：这是多工具共用的技能目录，之前完全在探测范围之外。
- **链式链接自动修正**：链接经由另一个工具目录间接指到中心时（`claude → .agents → hub`），
  现在报告为 `chained` 并在 `skillhub link` 时重建为直连，避免中间目录消失后整条链断掉。

## [0.3.0] - 2026-11-06

### Added

- **预算规划器**：`skillhub tune [--budget N] [--apply]` 与控制台「预算规划」卡片。
  给定目标预算，算出该下架哪几个技能（每次砍最贵的，所以下架数量最少），显示每轮省下多少、
  还剩几个在架上，支持一键应用 + 撤销；没超预算时反过来显示「余量够再上架 N 个」。
  API：`POST /api/optimize`。
- **维护制度**：[ROADMAP.md](./ROADMAP.md) 公开接下来要做什么，[docs/maintenance.md](./docs/maintenance.md) 写清每周维护清单、发版流程与**每周一项优化/创新**的规则，README 增加「维护」小节。
- **每周自动体检**：CI 增加 `schedule`（每周一 03:00 UTC），没有提交也会跑一遍矩阵，用来发现 Node 新版本导致的测试失败。
- **Dependabot**：每周一检查 GitHub Actions 的版本，本项目没有运行时依赖，能腐化的只有这些 action。

## [0.2.0] - 2026-11-05

控制台重做，并把「省 token」从一句口号变成可度量的仪表；新增拖拽导入与 git 同步面板。

### Added

- **控制台重做**：侧边栏五视图（概览 / 全部技能 / 来源 / 同步 / 设置），KPI 卡片、预算条、构成环图、最贵技能排行、工具接入状态。
- **全部技能索引**：概览页直接列出中心里的每一个技能（名字一屏看全，虚线表示未上架），点开即看 SKILL.md；空中心会明确提示当前路径与 `--hub` 用法。
- **空中心提示**：`skillhub serve` 在中心为空时打印警告与 `--hub` 建议，避免"打开了但什么都没有"。
- **目录预算**：`budget`（默认 2000 tokens）与 `dailyRequests`（默认 100）写入 `skillhub.json`；超过 80% 变黄、100% 变红。
- **成本预测**：每轮 / 每天 / 每月三档换算；每个技能按开销分 轻 / 中 / 重 / 极重 四档。
- **命令面板**：`Ctrl/⌘ K` 搜索技能、跳转视图、执行动作；`/` 聚焦搜索框。
- **拖拽导入**：把技能文件夹拖进窗口即可安装，服务端用自写 multipart 解析 + 临时目录重建，再走与 `skillhub add` 相同的路径。
- **git 同步**：`skillhub git [init|status]` 与 `POST /api/git/init`，写 `.gitignore`、首提交、展示分支/remote/未提交改动；git 不存在时优雅降级。
- **偏好设置**：`skillhub config [budget|requests] [值]`、`POST /api/preferences`。
- **视图深链**：视图写进 URL hash（`#/skills`），可分享、刷新保持。
- **撤销**：每次上架/下架都有「撤销」按钮。
- **网格 / 表格**双布局，按名称/开销/更新时间排序。
- **打开总目录**：侧边栏「总目录」按钮、概览页路径胶囊、抽屉里的技能路径，点一下在文件管理器中打开（`POST /api/reveal`，仅回环地址会真的打开，远端自动降级为复制路径）。
- **安装即上架**：新装的技能自动进入上架名单（原本下架状态不受影响）。
- **测试**：101 个单元测试（新增 git、multipart、importer、分档与预测）+ 18 项端到端检查。

### Changed

- 控制台由单页列表改为侧边栏多视图；设计变量统一到 `web/styles.css` 顶部，暗色模式只做一次覆盖。
- `publicState` 增加 `budget`、`dailyRequests`、`projection`、`savings`、`spenders`、`tiers`、`git`、`version`，每个技能增加 `tier` 与 `onShelf`。
- `skillhub add` 与安装 API 会把新技能加入上架名单。

### Fixed

- `skillhub.json` 保存时丢失 `budget` / `dailyRequests`。
- 前端测试用的 DOM shim 支持 `replaceChildren`、后代选择器与 `textContent` 拼接，能真正跑通新控制台。
- 没有 git 身份的新机器上 `skillhub git init` 建了仓库却提交不了（`Please tell me who you are`）；现在回落到仓库级 `SkillHub <skillhub@localhost>`，并在返回值里标出 `identity`。
- `test/tools.test.js` 在非 Windows 平台断言失败：它硬编码了 Windows 绝对路径，而 `C:\...` 在 Linux 上不是绝对路径。
- CI 在 Node 18/20 上跑不起测试：`node --test` 对「目录」和「glob」的解释在不同版本间变过。改用 `scripts/test.js` 自己找文件再显式传参，4 个版本行为一致。

## [0.1.0] - 2026-11-05

首个可用版本。

### Added

- **中心与链接**：技能只存一份，通过 Windows junction / POSIX symlink 接入各 AI 工具目录。
- **上架 / 下架**：`shelf` 名单控制哪些技能出现在模型目录中，下架不影响技能本体。
- **安装**：`skillhub add` 支持 `owner/repo`、GitHub URL（含 `/tree/分支/子目录`）和本地文件夹；走 codeload zip，无需 git 与 token。
- **可视化控制台**：搜索、筛选（全部/已上架/未上架/斜杠命令）、开关、SKILL.md 预览、一键安装；浅色/深色跟随系统。
- **REST API**：`/api/state`、`/api/plan`、`/api/skills/:name`、`/api/skills/:name/{enable,disable,remove}`、`/api/link`、`/api/install`、`/api/shelf`。
- **MCP 服务**：`skillhub mcp`（stdio）与 `POST /mcp`（HTTP），提供 `list_skills`、`read_skill`、`enable_skill`、`disable_skill`、`install_skill`、`link_tools` 与 `skill://<name>` 资源。
- **token 估算**：按 CJK/拉丁字符加权估算目录开销，控制台与 CLI 均展示。
- **安全默认值**：仅监听回环；绑定局域网时自动生成写操作 token；移除链接前校验 `lstat`；zip 解压防目录穿越。
- **自检**：`skillhub doctor` 检查中心、工具、断链与冲突；`scripts/check.js` 做语法与元信息自检。
- **测试**：67 个 `node:test` 单元测试（含前端 DOM 渲染测试）+ 13 项端到端冒烟检查。

[Unreleased]: https://github.com/xingaorpw/skillhub/compare/v0.6.0...HEAD
[0.6.0]: https://github.com/xingaorpw/skillhub/releases/tag/v0.6.0
[0.5.0]: https://github.com/xingaorpw/skillhub/releases/tag/v0.5.0
[0.4.0]: https://github.com/xingaorpw/skillhub/releases/tag/v0.4.0
[0.3.0]: https://github.com/xingaorpw/skillhub/releases/tag/v0.3.0
[0.2.0]: https://github.com/xingaorpw/skillhub/releases/tag/v0.2.0
[0.1.0]: https://github.com/xingaorpw/skillhub/releases/tag/v0.1.0
