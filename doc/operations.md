# 本地验证与发布

[文档索引](README.md) · [架构与页面关系](architecture.md)

以下命令在仓库根目录执行。**Wrangler 预览、发布检查和正式发布都会触发本地生成，可能改写 HTML 或撤下旧信册。** 只想查看现有文件时，使用下方的 Python 预览方式。

## 准备环境

- 使用 Node.js 24.4 或更新版本及随附的 npm。手记入口使用 `import.meta.main`，测试还会调用 `mkdtempDisposableSync` 创建隔离目录。本地验证使用 Node.js 24.22.0、npm 11.19.1、Wrangler 4.173.1，仓库未锁定这些版本。
- 生成器只用 Node.js 内置模块。仓库没有 `package.json`，无需执行 `npm install`。`npx` 首次获取 Wrangler 时可能需要网络。只预览已有页面也可以使用 Python 3。
- 不需要 B 站 Cookie。不要把登录信息放进数据、脚本或前端文件。[.gitignore](../.gitignore) 已忽略 `node_modules/`、`.wrangler/`、`.env*`、`.dev.vars*` 和根目录下的 `references/`。

```sh
node --version
npm --version
npx wrangler --version
git status --short --branch
```

## 生成与检查

先检查当前未提交内容。运行脚本会直接写入静态页面。若需要比对已有手改，可复制 `public/`、`scripts/`、`content/` 和 `wrangler.jsonc` 到同一临时目录，在那里验证并比较输出。

```sh
node scripts/render-feed.mjs
node scripts/render-letters.mjs
git diff --check
git diff -- public/index.html public/letters/
git status --short --untracked-files=all
```

第一条报告手记篇数，第二条报告日常留言数和信册数。按改动选择其中一条或两条。信册被移除或改名时，先看[旧详情页的撤下规则](letters.md)，核对生成器报告的文件。新增文件看 `git status`，未跟踪文件的正文不会出现在普通 `git diff` 中。对同一组输入连续生成两次，页面内容应保持一致。即使内容相同，来信脚本也会重写各册详情页，比较内容或哈希即可。

在仓库根目录执行以下命令，运行站点和两个技能的全部离线测试。涉及写入的用例使用临时目录，链接测试使用模拟响应，不会修改真实投稿、发送 PR 或发布网站。

```sh
node --test
```

[生成器测试](../tests/render.test.mjs)覆盖原文、作品链接、日期、纪念视频、信册改名与撤回。[交互测试](../tests/interactions.test.mjs)检查花笺和筛选状态，实际绘图、下载和布局仍需浏览器验收。[留言助手测试](../skills/submit-fufu-message/tests/)会把稿件交给真实生成器，[动态助手测试](../skills/update-fufu-feed/tests/)覆盖选稿、更新、链接和首页一致性。

下列 PowerShell 命令检查站点、技能与测试脚本的语法。它不会执行页面逻辑。

```powershell
Get-ChildItem -Path public,scripts,skills,tests -Recurse -File -Include *.js,*.mjs | ForEach-Object {
    node --check $_.FullName
    if ($LASTEXITCODE -ne 0) { throw "语法检查失败 $($_.FullName)" }
}
```

## 预览和路由检查

启动本地服务，保持终端运行。下面明确指定回环地址和端口。端口已被占用时，换一个空闲端口并同步修改检查脚本中的地址。

```sh
npx wrangler dev --local --ip 127.0.0.1 --port 8787
```

打开[本地站点](http://127.0.0.1:8787/)。启动日志的 `[custom build]` 区域应显示两套生成结果。开发服务监听 `scripts/`、`content/` 和 `public/data/`。修改来信首页的手写模板后，要另行运行 `node scripts/render-letters.mjs` 更新详情页。

使用下列命令可在 [8000 端口](http://127.0.0.1:8000/) 直接查看磁盘上的页面。Python 只提供文件服务，修改数据后须手动生成 HTML，Cloudflare 路由配置仍需用 Wrangler 检查。

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory public
```

在另一个 PowerShell 终端从仓库根目录运行下列检查。它遍历现有 HTML，按目录地址访问并核对页面标题。新增信册后请再对照 `content/letters.json` 检查是否漏生成或遗留了旧目录。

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
| `/#entries` | 核对最新条目、整理日期、类型和月份联动。切换时间顺序，翻看更多，确认数量与焦点正确 |
| `/notes/521/` | 从卷首入口进入，核对引用、来源、返回选读和来信链接 |
| `/events/` | 切换分类和顺序，检查场数。进入关联信册再返回，确认定位到同一场活动 |
| `/letters/` | 核对投稿目录和年份筛选。查看含信件和仅含祝福的两类信册，检查分组、长文、翻信及关闭操作 |
| `/anniversary/` | 检查横竖海报、活动和信册入口。输入中文、表情和长文本，切换信纸，打开下载的 1200 × 800 PNG |
| 多页面 | 拖动、隐藏、唤回桌宠，换页并切换紧凑布局。禁用 JavaScript 后确认手记、活动和信件正文仍可读 |

细节见[手记与活动](journal.md)、[来信与投稿](letters.md)、[花笺与桌宠](interactions.md)和[图片与字体](assets.md)。路由检查通过仅能证明服务返回了对应页面，仍需单独验证交互和外部来源。

## 核对部署目标

以 [wrangler.jsonc](../wrangler.jsonc) 为准。下表描述仓库中的目标配置，线上实际版本需在发布时核对。

| 配置 | 当前值 |
| --- | --- |
| Worker 名称 | `fmm-blog` |
| 资源目录 | `./public` |
| 兼容日期 | `2026-10-31` |
| 自定义域名 | `blog.xn--nemu-k77ja176r.space`，对应 [blog.芙眠眠nemu.space](https://blog.芙眠眠nemu.space/) |
| `workers_dev` | `false` |

先执行本地发布检查。此命令按 `build.command` 依次运行手记和信册生成器，并检查静态资源。完成后核对工作区差异，命令不会上传版本。

```sh
npx wrangler deploy --dry-run
```

### 正式发布

1. 核对待发布的版本、账户和域名，记录上一份可恢复的完整版本。确认 `public/` 内的新增文件、尚未提交的改动和旧信册目录都符合发布意图。Wrangler 读取工作区内的静态目录。
2. 推送代码后，先核对 Cloudflare 是否已为本次提交启动构建。没有关联构建时，使用已授权的 `npx wrangler deploy` 或 Cloudflare Workers API 将同一提交的静态产物发布到目标 Worker。记录提交号及线上版本，避免重复发布。仅更新仓库文档时无需部署。
3. 访问正式域名，核对本次修改的代表性内容、深层页面和本地资源。若更新了信册，分别检查信册架、详情页及活动反向链接。记录验证范围。
4. 若需恢复，先确认受影响的版本和可用的上一版本。使用已核实的上一个部署版本恢复，或在独立目录准备对应的完整静态文件，先预览、检查，再按相同流程发布。避免覆盖当前工作区的未提交修改。恢复后核对同一组页面。

## 常见问题

| 现象 | 优先检查 |
| --- | --- |
| 双击 HTML 后样式缺失或桌宠不出现 | 用 HTTP 服务打开，根目录应指向 `public/`，路径中无需再加 `/public/` |
| JSON 改了，刷新仍是旧内容 | 运行对应生成器，检查终端退出状态和磁盘上的 HTML，再核对正在预览的目录 |
| 生成时报模板错误 | 对照[生成范围](architecture.md)检查标记、ID、缩进和标签。修复后重新生成 |
| 本地正文可读，个别配图不显示 | 在网络面板区分本地路径错误和外部缩略图失效，核对来源地址与图片回退显示 |
| 本地有页面，线上缺失 | 检查发布版本实际包含的文件、大小写、目录中的 `index.html`、访问域名和缓存。来自 Git 的构建还要确认新增文件已经纳入该版本 |
| 改域名后分享仍指向旧站 | 检查各页 canonical、Open Graph 绝对地址、来信生成器中的匹配字符串及文档链接，重新生成信册 |
