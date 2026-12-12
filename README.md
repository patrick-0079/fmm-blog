# 芙眠眠手记

这里是芙眠眠 nemu 的粉丝博客。首页选读她的 B 站动态原文，视频只收录有纪念意义的作品，保留原标题和出处。活动纪事按北京时间收录预告、节目单与回顾，芙妮宝来信则把日常问候和每场活动的祝福分别装订成册。

[博客首页](https://blog.芙眠眠nemu.space/) · [芙眠眠的 B 站主页](https://space.bilibili.com/3546844953054084) · [直播间](https://live.bilibili.com/1923359481) · [项目文档](doc/README.md)

## 从哪里读起

| 站内路径 | 内容 |
| --- | --- |
| `/#entries` | 按月份、动态摘录或纪念视频筛选手记，切换从新到旧或从旧到新的阅读顺序 |
| `/notes/521/` | 卷首选文《写下这些的时候 我确信我是幸福的》，节选自 521 动态，附 B 站原文链接 |
| `/events/` | 按时间和类别翻阅活动，从活动资料进入对应的信册 |
| `/letters/` | 阅读日常留言，按年份找信册。直播一周年信册收录了[《芙芙的晚安小屋》](https://1-year.芙眠眠nemu.space/)中的署名信与花海寄语 |
| `/anniversary/` | 看周年海报，选信纸、写祝福，在自己的浏览器里保存花笺 PNG |

全站都有桌宠「小小芙」。桌面布局默认显示，紧凑布局默认隐藏。可在页底唤回，拖动换位置，点击调整大小、透明度或隐藏。浏览器分别记住两种布局的偏好。

## 给芙芙留言

按[投稿说明](content/inbox/README.md)通过 GitHub Pull Request 提交一个 UTF-8 文本文件。日常问候放在 `content/inbox/everyday/`，活动祝福放在相应信册「我也想留言」指定的目录。第一行写公开署名，第二行写日期，随后写正文，最后可单独附一行公开的 HTTPS 作品链接。

**投稿和 GitHub 账号信息会公开。** 请确认内容可以公开，避免留下联系方式。维护者审核、生成页面并发布后，留言才会出现在站内。周年花笺只在本地生成图片，保存花笺不会投稿。

## 本地预览

准备 Node.js 24.4 或更新版本及 npm。无需安装项目依赖。在仓库根目录执行 `node --test` 可运行离线测试。预览时运行下面的命令，打开终端显示的本地地址。**启动 Wrangler 会自动运行两个生成脚本**，先确认生成区域里没有需要保留的手改内容。

```sh
npx wrangler dev
```

首次使用 `npx` 可能需要联网下载 Wrangler。只想查看现有页面且不改写文件时，可用 Python 3 在仓库根目录运行下列命令，再访问[本地首页](http://127.0.0.1:8000/)。站内资源路径以 `/` 开头，服务根目录应指向 `public/`。

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory public
```

## 更新网站

| 任务 | 编辑入口 | 单独更新与核对 |
| --- | --- | --- |
| 收录动态或纪念视频 | [手记数据](public/data/feed.json)，纪念视频须填写 `occasion` | `node scripts/render-feed.mjs` |
| 更换卷首或新增活动 | [首页](public/index.html)、[卷首选文](public/notes/521/index.html)、[活动纪事](public/events/index.html) | 直接预览手写区域 |
| 整理日常留言、新增信册或收录投稿 | [留言数据](content/guestbook.json)、[信册数据](content/letters.json)、[投稿目录](content/inbox/) | `node scripts/render-letters.mjs` |
| 调整海报、花笺或桌宠 | [周年页](public/anniversary/index.html)、[花笺脚本](public/card.js)、[桌宠组件](public/fufu-pet/pet.js) | 直接预览并检查交互 |

按 [wrangler.jsonc](wrangler.jsonc) 的配置，Wrangler 依次生成手记和来信，再使用 `public/` 中的静态文件。源数据与更新后的页面应一起交付。信册改名或移除时，生成器会检查并撤下符合条件的旧详情页。

[项目文档索引](doc/README.md)收录了各模块的维护步骤、数据示例和排错方法。发布前查看[本地验证与发布](doc/operations.md)。自动化编码助手的协作说明见 [AGENTS.md](AGENTS.md)。

仓库附有两个供助手使用的技能。[给芙芙留言](skills/submit-fufu-message/SKILL.md)帮助读者整理稿件、通过网页投稿，[更新芙芙动态](skills/update-fufu-feed/SKILL.md)帮助维护者筛选原文、核对历史链接并预演更新。

## 许可与素材

网页代码采用 [MIT 许可证](LICENSE)。中文标题使用 Noto Serif SC 字体子集，依 [SIL Open Font License 1.1](public/fonts/OFL.txt) 分发。B 站原文、配图、视频、投稿及芙眠眠的角色形象等权利归各自权利人所有。

博客封面与周年花束插画由 ImageGen 绘制。[素材与字体说明](doc/assets.md)收录了角色参考图的本地位置、插画提示词、图片尺寸和替换时的检查项。
