# 架构与页面关系

[文档索引](README.md) · [本地验证与发布](operations.md)

芙眠眠手记使用预渲染的 React 单页应用。构建时将账号记录、手记、活动和来信写入静态页面。访客请求页面时就能收到正文，浏览器端 JavaScript 负责更新账号读数、筛选、拆信、导出花笺和桌宠交互。

## 从源文件到页面

[构建入口](../scripts/build.mjs)使用 esbuild 打包 [React 客户端](../src/client.jsx)，并由[预渲染模块](../scripts/prerender.mjs)通过 React 服务端渲染同一套组件。产物是静态文件，无需常驻 Node 进程。Cloudflare 托管 `public/`。

| 路径 | 源文件 | 数据与交互 |
| --- | --- | --- |
| `/` | [Home.jsx](../src/Home.jsx)、[AccountStats.jsx](../src/AccountStats.jsx) | [账号记录](../content/account.json)生成首页三项计数和 `/data/account.json`，点粉丝数打开曲线。[motion.js](../src/skins/default/motion.js) 管理滚动场景 |
| `/journal/` | [Journal.jsx](../src/Journal.jsx) | [手记生成器](../scripts/render-feed.mjs) 生成 `/data/feed.json`，支持筛选与站内预览 |
| `/events/` | [Events.jsx](../src/Events.jsx) | [活动目录](../content/events/) 生成 `/data/events.json`，按分类与时间查看 |
| `/letters/` | [Letters.jsx](../src/Letters.jsx)、[Guestbook.jsx](../src/Guestbook.jsx) | [来信生成器](../scripts/render-letters.mjs) 合并日常留言、活动投稿与信册，生成 `/data/letters.json` |
| `/letters/<slug>/` | [Letters.jsx](../src/Letters.jsx) 中的 `Album` 与 `Reader` | 分组、锚点、随机拆信和续信 |
| `/anniversary/` | [Anniversary.jsx](../src/Anniversary.jsx) | [card.js](../src/card.js) 在浏览器里绘制、导出花笺 |
| `/christmas-2026/` | [Christmas.jsx](../src/christmas/Christmas.jsx) | 限时开放圣诞树和贺卡，活动前显示日期和首页链接，结束后可通过时光机重温 |

[Season.jsx](../src/Season.jsx)提供全站共用的换肤和时光机弹窗。页脚、模拟时间栏和特辑结束提示都可以打开时光机。[日期校验](../src/season.js)统一限制输入、快捷入口和已保存的模拟时间，只允许选择本次访问日期之前的北京时间。开关弹窗保留当前页面、网址和浏览历史。

## 首页账号数据

- [每日更新流程](../skills/update-fufu-feed/SKILL.md)用云端浏览器查看官方名片，手工追加采样。构建只验证并读取[已保存记录](../content/README.md#首页账号统计)，不负责联网采集。无需数据库。
- [Worker](../src/worker.js)提供同域 `GET /api/account`，与采集脚本共用[名片读取逻辑](../src/account.js)。只请求固定 UID，不转发访客参数或凭据。边缘节点缓存成功结果 5 分钟，暂不可用时返回 `current: null` 并缓存 1 分钟。其他路径沿用静态资源处理。
- 首屏展示最后一次采样及时间。首页标签可见时每 5 分钟尝试刷新，隐藏时暂停。只接受较新的有效读数，临时替换曲线当日末点或追加新日期。切换范围以最新读数的北京时间日期为准。访问页面不会改写仓库。

## 浏览器如何切换页面

- 每个地址有自己的 `index.html`、标题与 canonical。首次载入时浏览器读取所需 JSON，`hydrateRoot` 接管现有内容。脚本或数据未加载时仍能阅读正文，来信可用原生 `details` 展开。
- [路由](../src/router.js)保留旧书签 `/#entries` 和 `/#about`。普通站内点击使用 History API 及 React 切换组件，浏览器前进、后退恢复筛选和滚动位置。文件下载、图片、修饰键点击沿用浏览器行为。外链另开标签页。
- 同一个标签页首次打开某类内容时按需加载对应 JSON，后续切换复用。更新站点后刷新可加载新数据。切换组件时清理动画和画布监听器，桌宠跟随公共布局保留。

## 如何修改

1. 只加内容时参考[内容目录说明](../content/README.md)。[扫描器](../scripts/content-store.mjs)从项目根目录读取相应文件夹，按日期或文件名稳定排序。手记和信册的生成器继续验证内容。生成结果不要手工编辑。
2. [App.jsx](../src/App.jsx)集中管理导航、页脚和路由组件。[meta.json](../src/meta.json)存放页面元信息，[Icons.jsx](../src/skins/default/Icons.jsx)提供共享图标。新增栏目时同步补充路由、构建入口、预渲染路径和测试。
3. [皮肤清单](../src/skins.js)管理共用样式和页面样式。预渲染和站内切换使用同一份清单。换肤及[限时特辑](skins.md)不更改内容数据。周年页归在活动纪事，跨页进入手记列表用 `/journal/#entries`。
4. 改活动日期、信册目录或信件 ID 时同时检查活动资料、信册 `event`、周年页、投稿目录与书签。信册改名还要核对[旧页面撤下规则](letters.md)。

## 访问与数据范围

| 内容 | 保存或请求位置 |
| --- | --- |
| 手记、活动、信件正文 | 页面随 HTML 交付，阅读手记无需在 B 站登录。打开原动态、视频、直播间或外部图片时，请求会到相应外站 |
| 浏览记录 | `history.state.view` 保存手记筛选与展开数量、活动分类与顺序、年份或信册分组。滚动位置在当前标签页内按历史项保存 |
| 公开投稿 | 日常留言在 GitHub 提交含 `main.json` 的文件夹，可附 Markdown 正文和图片。活动祝福提交 TXT 文件。维护者审核后生成网页 |
| 花笺文字 | 当前页面的输入框与 Canvas，用户可下载 PNG。生成脚本和信册都不读取花笺内容 |
| 桌宠偏好 | 保存在浏览器同源 `localStorage`，桌面与紧凑布局分别记录。不同域名或端口的设置独立 |
| 皮肤与时间 | `localStorage` 记录常用皮肤，浏览器会话 Cookie 记录首次访问时间，`sessionStorage` 记录模拟时间。贺卡只在当前页面绘制和下载 |

`public/` 决定这套静态站点提供哪些文件。文件能否在代码托管平台上看到，取决于仓库及其历史的可见性。公开资料与私人工作材料应分开存放。
