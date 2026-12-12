# fmm-blog 协作指南

适用于本仓库。面向读者的介绍见 [README.md](README.md)，各模块的维护步骤见 [doc/README.md](doc/README.md)。

## 开始之前

- 用 `git status --short --branch` 和相关路径的 `git diff` 了解当前工作区。新文件还要单独查看。保留已有修改，尤其注意生成脚本可能覆盖的 HTML。
- `npx wrangler dev` 和 `npx wrangler deploy --dry-run` 都会运行两套生成器。需要只读预览时用 `python -m http.server 8000 --bind 127.0.0.1 --directory public`，或在独立副本运行 Wrangler。
- 项目用原生 HTML、CSS 和 JavaScript。使用 Node.js 24.4 或更新版本，在仓库根目录执行 `node --test` 运行站点和两个技能的离线测试。生成和测试都只用 Node.js 内置模块，无需安装项目依赖。
- 站内文案和维护文档用简体中文，文件保存为 UTF-8。保留原文、投稿署名、标点和段落。日期按北京时间核对。含时间的手记时间戳要带时区，长数字 ID 用字符串保存。
- 首页动态摘录使用连续原句。视频只收录有纪念意义的作品，保留原标题并填写非空的 `occasion`。具体字段与来源域名见[手记指南](doc/journal.md)。
- 帮读者向日常留言板投稿时，先读[给芙芙留言](skills/submit-fufu-message/SKILL.md)。助手负责整理稿件，用日常用语带对方操作网页。
- 更新芙芙动态时，按[更新芙芙动态](skills/update-fufu-feed/SKILL.md)选稿并运行 `node skills/update-fufu-feed/scripts/update-feed.mjs`。带候选文件运行也会全量检查。每次都要核对全部已有原文、图片、视频和封面链接，包括没有新增的情况。访问受限的结果需用浏览器复核。

## 找到应修改的源文件

| 变更 | 从哪里改 | 需要运行的命令 |
| --- | --- | --- |
| 手记内容、排序输入、整理日期 | `public/data/feed.json`，卡片模板在 `scripts/render-feed.mjs` | `node scripts/render-feed.mjs` |
| 留言、信册、投稿、拆信模板 | `content/guestbook.json`、`content/letters.json`、`content/inbox/`、`scripts/render-letters.mjs` | `node scripts/render-letters.mjs` |
| 来信页共用结构、导航、元信息 | `public/letters/index.html` 及生成器的 `detailPage()` | `node scripts/render-letters.mjs` |
| 首页手写区、卷首选文、活动纪事、周年归档 | 对应的 `public/**/index.html` 和页面样式、脚本 | 直接预览，若同时修改数据则执行对应的生成器 |

- 保留首页唯一一对 `feed:start`、`feed:end` 注释以及 `#entry-count`、`#feed-collected`。来信首页保留 `board` 和 `albums` 两对注释，详情模板匹配还依赖 `collection-cover`、`</main>` 的写法和缩进。避免对这些模板做无关的整页格式化。
- `public/letters/<slug>/index.html` 会被完整重写。信册移除或改名后，生成器会撤下标记和摘要均匹配的旧详情页。改路径时同步核对投稿目录、活动锚点、旧链接和文件删除清单，保留 `fmm-album` 生成标记。
- 首页、活动页、来信页各自维护主导航和 SVG 符号。新增页面使用根路径，核对标题、描述、canonical、返回入口和桌宠唤回按钮。当前周年入口为 `public/anniversary/index.html`，旧倒计时脚本未加载。
- 保持无脚本时可阅读正文，保留 `hidden`、键盘焦点、可访问名称、图片替代文字与减少动态效果的处理。样式变动同时检查窄屏和桌面。

## 内容与发布边界

- 读者投稿遵循 [content/inbox/README.md](content/inbox/README.md)，只需提交自己的文本文件。维护者审核公开范围、出处、作品链接和署名后再生成页面。保留输出转义和 URL 检查，避免将未经检查的内容直接插入 HTML、属性或样式。
- [wrangler.jsonc](wrangler.jsonc) 将 `public/` 设为静态目录，包含 `data/feed.json`。公开仓库里的源文件和投稿也可能被访问。`references/` 是 Git 忽略的本地参考目录。不要写入凭据、私人信息或尚未获准公开的素材。
- 提交、推送和部署按用户授权范围执行。仅做本地检查可用 `npx wrangler deploy --dry-run`。不要为了预览修改域名或发布线上版本。

## 交付前

1. 按改动运行上表中的生成器，核对源数据和生成的 HTML。若生成区已有需要保留的手改，先在临时副本验证。仅改文档时核对相对链接、命令和示例即可。
2. 用 `node --check <文件路径>` 检查改过的 JS 或 MJS。修改代码、模板或技能脚本后执行 `node --test`。在仓库根目录运行 `npx wrangler dev`，按[验证清单](doc/operations.md)检查相关页面与交互。
3. 运行 `git diff --check`、`git status --short`，检查新增文件、生成结果和无关差异。行为、数据格式或命令有变动时，同步对应文档。交付时说明验证结果与未覆盖项。
