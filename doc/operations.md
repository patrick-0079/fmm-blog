# 本地验证与发布

[文档索引](README.md) · [架构与页面关系](architecture.md)

以下命令在仓库根目录执行。**Wrangler 预览、发布检查和正式发布都会触发本地生成，可能改写 HTML 或撤下旧信册。** 只想查看现有文件时，使用下方的 Python 预览方式。

## 准备环境

- 使用 Node.js 24.4 或更新版本及随附的 npm。手记入口使用 `import.meta.main`，测试还会调用 `mkdtempDisposableSync` 创建隔离目录。本地验证使用 Node.js 24.22.0、npm 11.19.1、Wrangler 4.173.1，仓库未锁定这些版本。
- 首次执行 `npm ci` 安装锁文件指定的 React、esbuild 和浏览器测试依赖。构建需要 devDependencies 中的 esbuild。`.node-version` 选择 Node 24。`npx` 首次获取 Wrangler 时可能需要网络。
- 不需要 B 站 Cookie。不要把登录信息放进数据、脚本或前端文件。[.gitignore](../.gitignore) 已忽略 `node_modules/`、`.wrangler/`、`.env*`、`.dev.vars*` 和根目录下的 `references/`。

```sh
node --version
npm --version
npm ci
npx wrangler --version
git status --short --branch
```

## 生成与检查

先检查当前未提交内容。构建会重写 HTML 和 `public/data/` 中的汇总文件。需要比对时，复制 `content/`、`src/`、`scripts/`、`public/`、`package.json`、`package-lock.json`、`.node-version` 和 `wrangler.jsonc` 到独立目录，安装依赖后比较结果。

```sh
npm run build
git diff --check
git diff -- public/index.html public/journal/index.html public/letters/
git status --short --untracked-files=all
```

构建报告手记、日常留言、信册和活动数量。信册被移除或改名时，先看[旧详情页的撤下规则](letters.md)。新增文件看 `git status`。对同一组输入连续生成两次，页面内容应保持一致。验证脚本会核对手记源文件、汇总数据与页面。

在仓库根目录执行以下命令，运行站点和两个技能的全部离线测试。涉及写入的用例使用临时目录，链接测试使用模拟响应，不会修改真实投稿、发送 PR 或发布网站。

```sh
node --test
npm run test:browser
```

[目录扫描测试](../tests/content-store.test.mjs)和[生成器测试](../tests/render.test.mjs)覆盖原文、链接、日期、稿件限制、信册改名与撤回。[交互测试](../tests/interactions.test.mjs)检查路由、导航、动画、花笺和筛选。[浏览器测试](../scripts/check-browser.mjs)在独立端口运行，默认使用 Microsoft Edge，也可通过 `BROWSER_PATH` 指定 Chromium。测试会拦截远程请求，逐封核对生日来信的标题、时间与正文，另测历史记录和无脚本阅读。[留言助手测试](../skills/submit-fufu-message/tests/)验证投稿。离线核对工具只读取本地文件，不承担 B 站取数或原文查验。

下列 PowerShell 命令检查站点、技能与测试脚本的语法。它不会执行页面逻辑。

```powershell
Get-ChildItem -Path src,public,scripts,skills,tests -Recurse -File -Include *.js,*.mjs | ForEach-Object {
    node --check $_.FullName
    if ($LASTEXITCODE -ne 0) { throw "语法检查失败 $($_.FullName)" }
}
```

## 预览和路由检查

启动本地服务，保持终端运行。下面明确指定回环地址和端口。端口已被占用时，换一个空闲端口并同步修改检查脚本中的地址。

```sh
npx wrangler dev --local --ip 127.0.0.1 --port 8787
```

打开[本地站点](http://127.0.0.1:8787/)。Wrangler 的自定义构建运行 `npm run build`，监听 `scripts/`、`src/` 和 `content/`。也可运行 `npm run dev`，默认只在本机 4173 端口提供预览。

使用下列命令可在 [8000 端口](http://127.0.0.1:8000/) 直接查看磁盘上的页面。Python 只提供文件服务，修改数据后须手动生成 HTML，Cloudflare 路由配置仍需用 Wrangler 检查。

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory public
```

在另一个 PowerShell 终端运行下列检查，按目录地址访问并核对页面标题。新增信册后同时检查 `content/letters/` 中的目录名与生成结果。

```powershell
$base = 'http://127.0.0.1:8787'
$root = (Resolve-Path -LiteralPath public).Path
Get-ChildItem -LiteralPath $root -Recurse -Filter index.html -File | ForEach-Object {
    $path = $_.DirectoryName.Substring($root.Length).Replace('\', '/') + '/'
    $response = Invoke-WebRequest -Uri ($base + $path) -UseBasicParsing
    $expected = [regex]::Match((Get-Content -Raw -Encoding utf8 -LiteralPath $_.FullName), '<title>.*?</title>').Value
    if ($response.StatusCode -ne 200 -or !$expected -or !$response.Content.Contains($expected)) {
        throw "页面不匹配 $path"
    }
    Write-Output "OK $path $expected"
}
```

## 浏览器验收

按改动选择相关项。用桌面宽度和手机宽度各检查一次。关注页面有无横向溢出、链接能否用键盘访问、控制台错误和本地资源 404。

| 入口 | 操作和通过条件 |
| --- | --- |
| `/` | 检查花纹封面、B 站配图和加载失败的备用图案、滚动时的手记、票根、开信效果。暂停后检查三个入口，再用系统减少动态效果和禁用脚本的浏览器查看静态页面 |
| 首页账号统计 | 用 Wrangler 查看 `/api/account`。有新数据时核对粉丝、获赞、投稿和采样时间，断网或 `current` 为空时保留有效记录。点击粉丝数，切换四个时间范围，点按或用方向键查看数据，按 Esc 关闭。无脚本时应显示仓库末条的三个计数 |
| `/journal/#entries` | 验证旧书签 `/#entries`，核对最新条目、整理日期、类型和月份联动。切换时间顺序，翻看更多，确认数量与焦点正确。打开动态预览，核对原句、配图、已结束的投票结果和原文按钮，关闭后仍可继续阅读 |
| `/events/` | 切换纪念回、节日企划和顺序，检查场数。在当前页进入关联信册，后退时确认筛选和位置保留 |
| `/letters/` | 无日常投稿时显示等信小狐狸，有投稿时显示标题和摘要，均可展开 GitHub 投稿指引。核对投稿示例和必填标题。点击卡片检查详情中的署名、长文、作品链接和多图，关闭后检查焦点。用大量留言检查翻页，停用脚本后仍能展开全部往期留言。检查年份筛选、活动信册分组、翻信及关闭操作 |
| `/anniversary/` | 主导航不再单列周年页。从活动纪事进入。检查横竖海报、活动和信册入口。输入中文、表情和长文本，切换信纸，打开下载的 1200 × 800 PNG |
| 页脚和时光机弹窗 | 验证常用皮肤跨标签同步。活动期间及重温时，换肤弹窗只选中当期皮肤，所有选项禁用。离开活动时段后恢复常用设置和切换功能。检查访问当天、未来日期及未到期的快捷入口均不可用，前一天 23:59 可选。从 2027 年的新会话回到 2026 年 12 月 20 日 00:00 和 27 日 00:00，检查限时入口与退出。核对网址、历史记录、焦点、滚动位置与标签隔离 |
| `/christmas-2026/` | 直接访问核对开关。验证礼盒键盘操作、动画暂停、桌宠圣诞帽、字体加载失败重试、横竖贺卡导出与空白姓名。具体用例见[浏览器回归](../scripts/check-season.mjs) |
| 2027 元旦特辑 | 用独立会话验证北京时间 2026 年 12 月 27 日 00:00 从圣诞切到元旦、2027 年 1 月 7 日 00:00 恢复偏好。检查烟花暂停、桌宠派对帽、窄屏票根和实机图。首页、活动纪事和时光机的游戏版本标记和地址应一致，链接在新标签页打开，保留博客时间。活动期外手选皮肤不会开启特辑 |
| 多页面 | 站内导航、锚点和本地留言配图在当前页打开。B 站原文、远程配图、GitHub 投稿和周年游戏等外链在新标签页打开，原页面保留。新访客桌宠默认关闭，页脚唤回后可拖动和隐藏，刷新及切换布局检查各自偏好。禁用 JavaScript 后确认手记、活动和信件正文仍可读 |

细节见[手记与活动](journal.md)、[来信与投稿](letters.md)、[花笺与桌宠](interactions.md)和[图片与字体](assets.md)。路由检查通过仅能证明服务返回了对应页面，仍需单独验证交互和外部来源。

## 核对部署目标

以 [wrangler.jsonc](../wrangler.jsonc) 为准。下表描述仓库中的目标配置，线上实际版本需在发布时核对。

| 配置 | 当前值 |
| --- | --- |
| Worker 名称 | `fmm-blog` |
| Worker 入口 | [src/worker.js](../src/worker.js)，静态资源绑定为 `ASSETS` |
| 资源目录 | `./public` |
| 兼容日期 | `2026-10-31` |
| 自定义域名 | `blog.xn--nemu-k77ja176r.space`，对应 [blog.芙眠眠nemu.space](https://blog.芙眠眠nemu.space/) |
| `workers_dev` | `false` |

### 自动构建与部署

Cloudflare Workers Builds 已连接 [patrick-0079/fmm-blog](https://github.com/patrick-0079/fmm-blog)。在 `fmm-blog` 的「设置 → 构建」中维护以下触发器。更新 `main` 前请完成内容审核，合并 PR 也会触发正式发布。

| 配置 | 当前值 |
| --- | --- |
| 触发器 | `fmm-blog main` |
| 生产分支 | 仅 `main`，包含所有路径（`*`），无排除项。只改文档也会触发 |
| 根目录 | `/`，使用 `.node-version` 指定的 Node 24 和 `package-lock.json` 安装依赖 |
| 构建命令 | `npm test`，单元测试失败时停止发布 |
| 部署命令 | `npx wrangler deploy`，Wrangler 先按 `wrangler.jsonc` 运行 `npm run build`，再发布 `public/` |

构建凭据由 Cloudflare 管理。若更换凭据，在触发器中检查配置，勿将密钥写入仓库。参考 [Workers Builds 环境](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/)和[构建配置](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)。

先执行本地发布检查，命令会构建并检查静态资源，不上传版本。

```sh
npx wrangler deploy --dry-run
```

### 正式发布

1. 核对待发布的版本、账户和域名，记录上一份可恢复的完整版本。确认 `public/` 内的新增文件、尚未提交的改动和旧信册目录都符合发布意图。Wrangler 读取工作区内的静态目录。
2. 推送到 `main` 后，在 Cloudflare 核对本次提交号、构建结果及线上版本。若没有对应构建，检查 GitHub 应用的仓库访问权限、分支和路径规则。若构建失败，查看日志，修复后重新构建。避免重复发布。
3. 访问正式域名，核对本次修改的代表性内容、深层页面和本地资源。若更新了信册，分别检查信册架、详情页及活动反向链接。记录验证范围。
4. 若需恢复，先确认受影响的版本和可用的上一版本。使用已核实的上一个部署版本恢复，或在独立目录准备对应的完整静态文件，先预览、检查，再按相同流程发布。避免覆盖当前工作区的未提交修改。恢复后核对同一组页面。

自动构建不可用时，可在授权范围内从同一提交执行 `npm ci` 和 `npx wrangler deploy`。若通过 Workers API 发布，先执行 `npm run build`，上传 Worker 及绑定的完整 `public/`，包括 Git 忽略的 `app.js`、`data/account.json`、`data/events.json`、`data/letters.json` 和留言配图。只有静态文件的预览使用每日快照。

## 常见问题

| 现象 | 优先检查 |
| --- | --- |
| 双击 HTML 后样式缺失或桌宠不出现 | 用 HTTP 服务打开，根目录应指向 `public/`，路径中无需再加 `/public/` |
| JSON 改了，刷新仍是旧内容 | 运行对应生成器，检查终端退出状态和磁盘上的 HTML，再核对正在预览的目录 |
| 生成时报模板错误 | 对照[生成范围](architecture.md)检查标记、ID、缩进和标签。修复后重新生成 |
| 本地正文可读，个别配图不显示 | 在网络面板区分本地路径错误和外部缩略图失效，核对来源地址与图片回退显示 |
| 本地有页面，线上缺失 | 检查发布版本实际包含的文件、大小写、目录中的 `index.html`、访问域名和缓存。来自 Git 的构建还要确认新增文件已经纳入该版本 |
| 改域名后分享仍指向旧站 | 检查 `src/shared.jsx`、`src/meta.json`、`scripts/work-url.mjs`、Wrangler 路由和文档链接，再完整构建 |
