# fmm-blog 协作指南

适用于本仓库。面向读者的介绍见 [README.md](README.md)，各模块的维护步骤见 [doc/README.md](doc/README.md)。

## 开始之前

- 用 `git status --short --branch` 和相关路径的 `git diff` 了解当前工作区。新文件还要单独查看。保留已有修改，尤其注意生成脚本可能覆盖的 HTML。
- 项目使用 React、esbuild 和 Node.js 24.4 或更新版本。首次执行 `npm ci`。`npm run dev` 监听代码和内容目录，已有构建可用 `node scripts/serve.mjs` 只读预览。
- `npm run build`、`npx wrangler dev` 和 `npx wrangler deploy --dry-run` 都会重新生成公开文件。先核对工作区，保留需要迁移的手工修改。
- 站内文案和维护文档用简体中文，文件保存为 UTF-8。保留原文、投稿署名、标点和段落。日期按北京时间核对。含时间的手记时间戳要带时区，长数字 ID 用字符串保存。
- 「芙芙手记」可选活动、感谢、纯文字或带图的日常，以及独立写成的制作幕后。日常和幕后择优收录。原始 ASMR 投稿及其自动分享一律不收。拿不准的附原文链接和疑点先问用户，确认前不新增。
- 动态摘录使用连续原句，不加 AI 点评。视频只收录有纪念意义的作品，保留原标题并填写非空的 `occasion`。具体标准与字段见[手记指南](doc/journal.md)。
- 帮读者向日常留言板投稿时，先读[给芙芙留言](skills/submit-fufu-message/SKILL.md)。助手负责整理稿件，用日常用语带对方操作网页。
- 更新芙芙动态时，按[更新芙芙动态](skills/update-fufu-feed/SKILL.md)选稿并运行 `node skills/update-fufu-feed/scripts/update-feed.mjs`。每天查新并核对新增或变更的引用；存量链接按 Skill 每周三（北京时间）全量复核一次，即使当天没有新增。访问受限的结果需用浏览器复核。

## 找到应修改的源文件

| 变更 | 从哪里改 | 需要运行的命令 |
| --- | --- | --- |
| 手记、作者及整理日期 | `content/journal/`，每篇一个 JSON，作者与日期在 `_meta.json` | `node scripts/render-feed.mjs` |
| 首页粉丝、获赞、投稿与曲线 | `content/account.json`，按北京时间每日一条。每日执行更新芙芙动态时，无新稿也要处理 | `node skills/update-fufu-feed/scripts/update-account.mjs --write` 后运行 `npm run build` |
| 活动纪事 | `content/events/`，每场一个 JSON | `npm run build` |
| 日常留言、信册、投稿 | `content/guestbook/`、`content/letters/<slug>/`、`content/inbox/` | `node scripts/render-letters.mjs` |
| 组件、导航、元信息、路由、构建 | `src/`、`scripts/`、`wrangler.jsonc` | `npm run build` |

- [内容目录说明](content/README.md)和 `scripts/content-store.mjs` 说明扫描约定。所有站点 HTML 和 `public/data/*.json` 均为生成结果。手记快照 `public/data/feed.json` 随源文件提交，用于线上差异核对。`public/app.js`、活动和来信的 JSON 以及投稿配图副本由构建生成，已忽略。
- `scripts/prerender.mjs` 使用同一套 React 组件生成直达页。手记页保留一对 `feed:start`、`feed:end` 注释、`#entry-count` 和 `#feed-collected`。来信首页保留 `board` 和 `albums` 两对注释。
- `public/letters/<slug>/index.html` 会被完整重写。信册移除或改名后，生成器会撤下标记和摘要均匹配的旧详情页。改路径时同步核对投稿目录、活动锚点、旧链接和文件删除清单，保留 `fmm-album` 生成标记。
- 主导航与页脚在 `src/App.jsx`，图标在 `src/Icons.jsx`。站内链接和锚点在当前标签页打开。站外链接加 `target="_blank" rel="noopener noreferrer"`。新增页面同步核对路由、标题、描述、canonical、返回入口和桌宠唤回按钮。周年纪念页 `/anniversary/` 仅从活动纪事进入。
- 保持无脚本时可阅读正文，保留 `hidden`、键盘焦点、可访问名称、图片替代文字与减少动态效果的处理。样式变动同时检查窄屏和桌面。

## 内容与发布边界

- 日常留言板只收主动投稿，不摘录动态评论。无投稿时保留等信插画和 GitHub PR 入口。活动信册单独维护。

- 每条日常留言使用 `content/guestbook/<目录>/main.json`，同目录可放 Markdown 正文和图片。活动投稿按信册提交 TXT 文件，样式见[投稿说明](content/inbox/README.md)。维护者审核公开范围、出处、图片、作品链接和署名后再生成页面。保留正文转义、URL 检查和附件文件校验。
- [wrangler.jsonc](wrangler.jsonc) 将 `public/` 设为静态目录，包含 `data/feed.json`。公开仓库里的源文件和投稿也可能被访问。`references/` 是 Git 忽略的本地参考目录。不要写入凭据、私人信息或尚未获准公开的素材。
- 使用[更新芙芙动态](skills/update-fufu-feed/SKILL.md)时，先逐条核对待发布清单。维护者已授权的常规日更仅在所有检查最终通过（含重试恢复）、验收通过并符合 Skill 第 6 步时自动推送；其他情况按 Skill 留在本地等审批。
- 提交、推送和部署按用户授权范围执行。仅做本地检查可用 `npx wrangler deploy --dry-run`。不要为了预览修改域名或发布线上版本。

## 交付前

1. 按改动运行上表中的生成器，核对源数据和生成的 HTML。若生成区已有需要保留的手改，先在临时副本验证。仅改文档时核对相对链接、命令和示例即可。
2. 用 `node --check <文件路径>` 检查改过的 JS 或 MJS，用 `npm run build` 检查 JSX。运行 `node --test` 和 `npm run test:browser`。常规芙芙手记更新、补录和账号采样按[手记更新 Skill](skills/update-fufu-feed/SKILL.md)做本地构建与页面验收，跳过 Wrangler。其他需要 Worker 验证的改动，在仓库根目录运行 `npx wrangler dev`，按[验证清单](doc/operations.md)检查相关页面与交互。
3. 运行 `git diff --check`、`git status --short`，检查新增文件、生成结果和无关差异。行为、数据格式或命令有变动时，同步对应文档。交付时说明验证结果与未覆盖项。
