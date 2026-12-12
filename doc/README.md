# 芙眠眠手记 · 项目文档

[项目首页](../README.md) · [投稿说明](../content/inbox/README.md) · [编码助手协作指南](../AGENTS.md)

第一次维护时，可从[本地预览](../README.md)开始。Wrangler 启动时会自动生成手记和来信，Python 静态服务可直接读取已有页面。要更新内容，先分清页面中哪些区域由脚本生成，再选择下面的指南。

## 按任务查找

| 我想做的事 | 指南 | 可以查到什么 |
| --- | --- | --- |
| 了解目录、增加页面、改全站导航 | [架构与页面关系](architecture.md) | 路径和脚本映射、生成范围、跨页链接、数据公开范围 |
| 加一篇手记、更换卷首、记录活动 | [手记、卷首选文与活动纪事](journal.md) | 两类条目样例、时区与排序、活动分类和锚点 |
| 审核投稿、添加信册、调整拆信页 | [来信、留言与投稿](letters.md) | 文本格式、JSON 字段、排序规则、模板与排错 |
| 修改周年海报、花笺导出或桌宠 | [周年纪念册、花笺与小小芙](interactions.md) | Canvas、字数计算、组件接入、浏览器偏好与回归用例 |
| 找原图、换封面、检查字体 | [图片、字体与角色参考](assets.md) | 文件尺寸、裁切位置、插画提示词和许可说明 |
| 在本地验证、发布、定位线上问题 | [本地验证与发布](operations.md) | 运行环境、检查命令、预览、Cloudflare 配置与恢复步骤 |

## 一次活动更新会涉及哪些页面

以直播一周年为例，可以沿下面的链接核对一整条阅读路径。

1. [活动纪事](../public/events/index.html)的 `#event-2026-12-01` 提供原始资料、周年纪念册和来信入口。这里的活动简介和链接由维护者手工编写。
2. [信册数据](../content/letters.json)的 `first-anniversary` 保存来信、星语和祝福，`event` 指回上面的活动锚点。运行 `node scripts/render-letters.mjs` 会更新[信册架](../public/letters/index.html)和[详情页](../public/letters/first-anniversary/index.html)。
3. [周年纪念册](../public/anniversary/index.html)有独立的海报与花笺，导航同时链接活动和信册。只有需要专门纪念页的活动才涉及这一步。
4. 若要把活动动态或纪念视频收入手记，在 [feed.json](../public/data/feed.json) 中独立登记。视频的 `occasion` 可填「直播一周年」。运行 `node scripts/render-feed.mjs` 后，从首页点卡片应进入原动态或视频。

只给芙芙投稿时，按[投稿说明](../content/inbox/README.md)提交一份文本即可。
