# 架构与页面关系

[文档索引](README.md) · [本地验证与发布](operations.md)

芙眠眠手记是一个多页静态站点。维护者在本地整理数据，用两个 Node.js 脚本把选读、留言和信册写入 HTML。其他页面直接编辑。访客请求页面时就能收到正文，浏览器端 JavaScript 负责筛选、拆信、导出花笺和桌宠交互。

## 从源文件到页面

[构建入口](../scripts/build.mjs)使用 esbuild 打包 [React 客户端](../src/client.jsx)，并由[预渲染模块](../scripts/prerender.mjs)通过 React 服务端渲染同一套组件。产物是静态文件，无需常驻 Node 进程。Cloudflare 托管 `public/`。

| 路径 | 源文件 | 数据与交互 |
| --- | --- | --- |
| `/` | [Home.jsx](../src/Home.jsx) | [motion.js](../src/motion.js) 管理滚动场景和减少动态效果 |
| `/journal/` | [Journal.jsx](../src/Journal.jsx) | [手记生成器](../scripts/render-feed.mjs) 生成 `/data/feed.json`，支持筛选与站内预览 |
| `/events/` | [Events.jsx](../src/Events.jsx) | [活动目录](../content/events/) 生成 `/data/events.json`，按分类与时间查看 |
| `/letters/` | [Letters.jsx](../src/Letters.jsx)、[Guestbook.jsx](../src/Guestbook.jsx) | [来信生成器](../scripts/render-letters.mjs) 合并日常留言、活动投稿与信册，生成 `/data/letters.json` |
| `/letters/<slug>/` | [Letters.jsx](../src/Letters.jsx) 中的 `Album` 与 `Reader` | 分组、锚点、随机拆信和续信 |
| `/anniversary/` | [Anniversary.jsx](../src/Anniversary.jsx) | [card.js](../src/card.js) 在浏览器里绘制、导出花笺 |

## 浏览器如何切换页面

- 每个地址有自己的 `index.html`、标题与 canonical。首次载入时浏览器读取所需 JSON，`hydrateRoot` 接管现有内容。脚本或数据未加载时仍能阅读正文，来信可用原生 `details` 展开。
- [路由](../src/router.js)保留旧书签 `/#entries` 和 `/#about`。普通站内点击使用 History API 及 React 切换组件，浏览器前进、后退恢复筛选和滚动位置。文件下载、图片、修饰键点击沿用浏览器行为。外链另开标签页。
- 同一个标签页首次打开某类内容时按需加载对应 JSON，后续切换复用。更新站点后刷新可加载新数据。切换组件时清理动画和画布监听器，桌宠跟随公共布局保留。

## 如何修改

1. 只加内容时参考[内容目录说明](../content/README.md)。[扫描器](../scripts/content-store.mjs)从项目根目录读取相应文件夹，按日期或文件名稳定排序。手记和信册的生成器继续验证内容。生成结果不要手工编辑。
2. [App.jsx](../src/App.jsx)集中管理导航、页脚、样式和路由组件。[meta.json](../src/meta.json)存放页面元信息，[Icons.jsx](../src/Icons.jsx)提供共享图标。新增栏目时同步补充路由、构建入口、预渲染路径和测试。
3. `public/journal.css` 和 `public/fufu-pet/restore.css` 全站共用。首页、活动及来信、周年页样式按当前路径启用。周年页归在活动纪事，跨页进入手记列表用 `/journal/#entries`。
4. 改活动日期、信册目录或信件 ID 时同时检查活动资料、信册 `event`、周年页、投稿目录与书签。信册改名还要核对[旧页面撤下规则](letters.md)。

## 访问与数据范围

| 内容 | 保存或请求位置 |
| --- | --- |
| 手记、活动、信件正文 | 页面随 HTML 交付，阅读手记无需在 B 站登录。打开原动态、视频、直播间或外部图片时，请求会到相应外站 |
| 浏览记录 | `history.state.view` 保存手记筛选与展开数量、活动分类与顺序、年份或信册分组。滚动位置在当前标签页内按历史项保存 |
| 公开投稿 | 日常留言在 GitHub 提交含 `main.json` 的文件夹，可附 Markdown 正文和图片。活动祝福提交 TXT 文件。维护者审核后生成网页 |
| 花笺文字 | 当前页面的输入框与 Canvas，用户可下载 PNG。生成脚本和信册都不读取花笺内容 |
| 桌宠偏好 | 保存在浏览器同源 `localStorage`，桌面与紧凑布局分别记录。不同域名或端口的设置独立 |

`public/` 决定这套静态站点提供哪些文件。文件能否在代码托管平台上看到，取决于仓库及其历史的可见性。公开资料与私人工作材料应分开存放。
