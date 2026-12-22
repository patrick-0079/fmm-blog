# 芙眠眠手记

这里是芙眠眠 nemu 的粉丝博客。「芙芙手记」选录她在 B 站写下的活动回忆、感谢和日常片段。视频只选有纪念意义的作品，保留原标题和出处，原始 ASMR 投稿一律不收录。活动纪事按北京时间收录预告、节目单与回顾，芙妮宝来信则把日常问候和每场活动的祝福分别装订成册。

[博客首页](https://blog.芙眠眠nemu.space/) · [芙眠眠的 B 站主页](https://space.bilibili.com/3546844953054084) · [直播间](https://live.bilibili.com/1923359481) · [项目文档](doc/README.md)

## 从哪里读起

| 站内路径 | 内容 |
| --- | --- |
| `/` | 封面显示芙芙的 B 站粉丝、获赞和投稿总数。点粉丝数查看增长曲线。向下翻看手记、活动票根和来信，可在封面右下角暂停动画 |
| `/journal/#entries` | 按类型和月份筛选手记。点动态卡片在站内读摘录，点「去 B 站看原文」查看完整动态，纪念视频直达播放页 |
| `/events/` | 按时间和类别翻阅活动，从活动资料进入对应的信册 |
| `/letters/` | 留下日常问候，按年份找信册。生日回可读 18 封生日来信，直播一周年收录了[《芙芙的晚安小屋》](https://1-year.芙眠眠nemu.space/)中的署名信与花海寄语 |
| `/anniversary/` | 从「活动纪事」的直播一周年条目进入，看周年海报，选信纸、写祝福，在自己的浏览器里保存花笺 PNG |
| `/christmas-2026/` | 2026圣诞特辑。点树上的礼盒拆祝福，自选卡面、字体和横竖版，下载圣诞贺卡 PNG |

页脚可以切换常用皮肤，也可以打开「时光机」弹窗，选择过去的日期重温限时特辑。按本次访问的北京时间计算，最晚可选前一天的 23:59。时光机只影响当前标签页的皮肤和特辑，手记、来信和账号统计照常更新。

北京时间 2026 年 12 月 20 日 00:00 至 12 月 31 日 00:00 之前，网站优先显示「2026圣诞皮肤」，首页和活动纪事会出现特辑入口。判断时间固定在本次浏览器会话首次打开本站的那一刻。平时可以手动换上圣诞皮肤，活动结束后还能用时光机回去拆礼物、写贺卡。

全站桌宠「小小芙」默认关闭。可在页底「回到页首」旁唤回，拖动换位置，点击调整大小、透明度或隐藏。浏览器分别记住桌面和紧凑布局的偏好。

## 给芙芙留言

每条日常留言在 `content/guestbook/` 下用一个子文件夹，在 `main.json` 里写上标题、公开昵称和日期。正文支持 Markdown，图片可以一并上传。留言板显示标题和摘要，点开卡片就能看全文和配图。给某场活动的祝福，可从对应信册的「我也想留言」入口添加 `.txt` 文件。可复制的样式和网页步骤见[投稿说明](content/inbox/README.md)。

**投稿和 GitHub 账号信息会公开。** 请确认内容可以公开，避免留下联系方式。维护者审核、生成页面并发布后，留言才会出现在站内。周年花笺只在本地生成图片，保存花笺不会投稿。

## 本地预览

网站使用 React 单页应用。站内切换保留当前标签页和桌宠，每个网址都支持直接访问、刷新和无脚本阅读。

安装 Node.js 24.4 或更新版本与 npm，首次在仓库根目录执行以下命令。

```sh
npm ci
npm run dev
```

打开[本地首页](http://127.0.0.1:4173/)。修改 `content/`、`src/` 或 `scripts/` 后，等终端显示构建完成再刷新。已构建的站点可用 `node scripts/serve.mjs` 只读预览。用 `npm run build` 单独构建，用 `npm test` 跑离线测试，使用 Edge 的浏览器回归命令为 `npm run test:browser`。

## 更新网站

| 任务 | 编辑入口 | 单独更新与核对 |
| --- | --- | --- |
| 增加活动 | [活动目录](content/events/) 中每场一个 JSON | `npm run build` |
| 每日记录账号数据 | [账号历史](content/account.json)，由[更新芙芙动态](skills/update-fufu-feed/SKILL.md)维护 | 按 Skill 用浏览器采样，手工记录后运行 `npm run build` |
| 收录动态或纪念视频 | [手记目录](content/journal/) 每篇一个 JSON，整理日与作者在 `_meta.json` | `node scripts/render-feed.mjs` |
| 信册和投稿 | [信册目录](content/letters/) 每册一个目录，另有[日常留言](content/guestbook/)和[活动投稿](content/inbox/) | `node scripts/render-letters.mjs` |
| 调整页面、花笺或桌宠 | [React 组件](src/)、[花笺脚本](src/card.js)、[桌宠组件](public/skins/default/fufu-pet/pet.js) | `npm run build` |
| 调整皮肤、时光机或节日活动 | [皮肤与限时特辑](doc/skins.md)、[皮肤清单](src/skins.js) | `npm run build` |

[内容目录说明](content/README.md)列出文件名和可复制的示例。构建会扫描目录并生成页面及浏览器读取的数据。请把源文件和更新后的已跟踪页面一起交付。Wrangler 按 [wrangler.jsonc](wrangler.jsonc) 构建静态页面并加载[首页账号接口](src/worker.js)。接口暂时不可用时保留最近的记录和更新时间。

[项目文档索引](doc/README.md)收录了各模块的维护步骤、数据示例和排错方法。发布前查看[本地验证与发布](doc/operations.md)。自动化编码助手的协作说明见 [AGENTS.md](AGENTS.md)。

仓库附有两个供助手使用的技能。[给芙芙留言](skills/submit-fufu-message/SKILL.md)帮助读者整理稿件、通过网页投稿，[更新芙芙动态](skills/update-fufu-feed/SKILL.md)帮助维护者筛选原文、核对历史链接并预演更新。

## 许可与素材

网页代码采用 [MITNC-1.0 许可证](LICENSE)。中文标题使用 Noto Serif SC 字体子集，依 [SIL Open Font License 1.1](public/skins/default/fonts/OFL.txt) 分发。B 站原文、配图、视频、投稿及芙眠眠的角色形象等权利归各自权利人所有。

博客封面、小狐狸、周年花束和[圣诞角色图](doc/christmas-assets.md)由 ImageGen 绘制。[素材与字体说明](doc/assets.md)收录了角色参考图的本地位置、插画提示词、图片尺寸和替换时的检查项。
