# 架构与页面关系

[文档索引](README.md) · [本地验证与发布](operations.md)

芙眠眠手记是一个多页静态站点。维护者在本地整理数据，用两个 Node.js 脚本把选读、留言和信册写入 HTML。其他页面直接编辑。访客请求页面时就能收到正文，浏览器端 JavaScript 负责筛选、拆信、导出花笺和桌宠交互。

## 从源文件到页面

```mermaid
flowchart LR
    feed["public/data/feed.json"] --> renderFeed["render-feed.mjs"]
    renderFeed --> home["首页的卡片、篇数、日期"]
    data["content/guestbook.json 和 letters.json"] --> renderLetters["render-letters.mjs"]
    inbox["content/inbox 下的投稿"] --> renderLetters
    template["来信首页的手写模板"] --> renderLetters
    renderLetters --> shelf["来信首页的留言板和信册架"]
    renderLetters --> books["各信册详情页"]
    hand["手写的选文、活动和周年页"] --> site["public/ 静态文件"]
    home --> site
    shelf --> site
    books --> site
    site --> reader["浏览器"]
```

两个脚本通过 `import.meta.url` 定位仓库中的文件，直接读写磁盘。它们可独立执行。Wrangler 的 `build.command` 用 `&&` 连接两条命令，手记生成成功后才会生成来信。开发服务的 `watch_dir` 包含 `scripts`、`content`、`public/data`。改动监听范围之外的来信页 HTML 模板时，手动重跑来信脚本。两处首页的手写部分同时承担模板职责，无法只凭 JSON 从空目录还原整个站点。

| 位置 | 职责与边界 |
| --- | --- |
| [public/](../public/) | 网站根目录，含 HTML、CSS、浏览器脚本、字体、图片和公开的 [feed.json](../public/data/feed.json) |
| [content/](../content/) | 信册、留言和投稿源文件。经筛选的内容会写入公开 HTML |
| [scripts/](../scripts/) | 内容生成器，使用 Node.js 内置模块，无数据库或外部内容 API 依赖 |
| [skills/](../skills/) | 投稿与手记更新相关的助手操作说明，网页和生成器不依赖这些文件 |
| `references/` | 本地角色参考图，由 [.gitignore](../.gitignore) 忽略，生成和预览不依赖此目录 |
| [doc/](README.md) | 仓库文档，不随站点静态目录发布 |
| [wrangler.jsonc](../wrangler.jsonc) | Worker 名称、兼容日期、构建命令、监听目录、域名和静态资源目录。当前未指定应用服务端入口 |

## 页面和浏览器脚本

路径从站点根目录开始，`/events/` 对应 `public/events/index.html`。所有页面共用[桌宠模块](../public/fufu-pet/pet.js)和[唤回按钮样式](../public/fufu-pet/restore.css)。下表列出各页特有的依赖。

| 路径与入口 | 样式 | 页面逻辑 |
| --- | --- | --- |
| [首页](../public/index.html) `/` | [journal.css](../public/journal.css) | [journal.js](../public/journal.js) 读取已有卡片，处理导航、类型与月份筛选、顺序及分批显示 |
| [卷首选文](../public/notes/521/index.html) `/notes/521/` | `journal.css` + [note.css](../public/notes/521/note.css) | 静态正文和来源链接 |
| [活动纪事](../public/events/index.html) `/events/` | `journal.css` + [collections.css](../public/collections.css) | [events.js](../public/events/events.js) 按分类隐藏条目、统计与反转顺序 |
| [来信首页](../public/letters/index.html) `/letters/` | `journal.css` + `collections.css` | [albums.js](../public/letters/albums.js) 从封面的 `data-year` 生成筛选项 |
| [信册详情示例](../public/letters/first-anniversary/index.html) `/letters/<slug>/` | `journal.css` + `collections.css` | 有署名信或星语时加载 [letters.js](../public/letters/letters.js)，管理分组、对话框与翻阅。仅有留言的页面使用原生 HTML |
| [周年纪念册](../public/anniversary/index.html) `/anniversary/` | [archive.css](../public/anniversary/archive.css) + [card.css](../public/card.css) + [celebration.css](../public/celebration.css) | [card.js](../public/card.js) 本地绘制花笺并导出图片。此页有独立的导航和样式 |

### 哪些 HTML 会被覆盖

- [render-feed.mjs](../scripts/render-feed.mjs) 替换 `<!-- feed:start -->` 与 `<!-- feed:end -->` 之间的内容，并填写 `#entry-count` 和 `#feed-collected`。封面、选文入口、侧栏资料、导航等保留在 HTML 中。只有内容发生变化时才写入首页。
- [render-letters.mjs](../scripts/render-letters.mjs) 替换来信首页中 `board` 与 `albums` 的注释区块。详情页由来信首页派生，脚本通过文字匹配更新 `<head>` 中的标题、描述和 canonical，再将 `<header class="collection-cover">` 到主内容结束标签前的部分整体换成信册主体。修改缩进、类名、文案或域名时要同步核对这些匹配。
- 信册脚本先计算所有页面并检查待撤下的旧详情页，再逐本写入详情页，按需更新来信首页，最后移除校验通过的旧详情文件。文件写入中断时，修复后重跑并对照整个输出目录。

字段、示例和排序规则见[手记与活动](journal.md)和[信册与投稿](letters.md)。

## 跨页修改

### 改主导航或加一个栏目

1. 参考版式相近的页面，在 `public/<路径>/index.html` 放置页面，补齐 `lang="zh-CN"`、标题、描述、canonical、图标和样式。站内路径以 `/` 开头。若有分享图，核对 Open Graph 使用的绝对地址。
2. 首页、活动页和来信首页各有一套主导航和内联 SVG 符号。逐页更新链接和当前页的 `aria-current`。首页内部锚点由 `journal.js` 单独处理，跨页返回选读要写 `/#entries`。卷首选文和周年页单独维护返回链接。
3. 新页面接入[桌宠和唤回按钮](interactions.md)。复用图标时确认当前页面定义了对应的 `symbol`。保留跳转正文链接和唯一的目标 ID。
4. 如果改动了来信首页的共用结构，重跑来信脚本，抽查含阅读器和仅含留言两种详情页。最后从首页点击进入新页面，再直接访问其 URL 并刷新。

### 改动已有路径

活动的 `id`、信册的 `slug` 和目录名承担不同职责。用旧值搜索源文件、投稿目录、手写页面和生成器。活动页到信册的链接由 HTML 维护，信册到活动的反向链接由 `event` 字段生成。周年归档另有两处导航，详情页返回信册架用 `/letters/#albums`。调整路径前确定旧地址如何处理，再复查所有入口。

## 访问与数据范围

| 内容 | 保存或请求位置 |
| --- | --- |
| 手记、活动、信件正文 | 页面随 HTML 交付，阅读选文无需在 B 站登录。打开原动态、视频、直播间或外部图片时，请求会到相应外站 |
| 浏览记录 | 手记筛选与展开数量、活动分类与顺序、信册分组分别通过 `history.state` 的 `journal`、`archive`、`letterSection` 记录在当前历史项 |
| 公开投稿 | 在 GitHub 提交文本，维护者审核并生成网页。项目没有在线写入留言的后端接口 |
| 花笺文字 | 当前页面的输入框与 Canvas，用户可下载 PNG。生成脚本和信册都不读取花笺内容 |
| 桌宠偏好 | 保存在浏览器同源 `localStorage`，桌面与紧凑布局分别记录。不同域名或端口的设置独立 |

`public/` 决定这套静态站点提供哪些文件。文件能否在代码托管平台上看到，取决于仓库及其历史的可见性。公开资料与私人工作材料应分开存放。
