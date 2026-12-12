# 更新活动、手记和来信

每份内容使用 UTF-8 编码的单个 JSON 对象。首次在仓库根目录运行 `npm ci`。平时用 `npm run dev` 预览，保存文件后等构建结束再刷新。也可以一次性执行 `npm run build`。扫描发生在构建时，网页不会访问电脑上的目录。

| 想添加什么 | 放在哪里 | 示例 |
| --- | --- | --- |
| 一场活动 | `events/日期.json` | [生日回](events/2026-10-24.json) |
| 首页账号统计 | `account.json` | [每日采样和历史粉丝数](account.json) |
| 一篇手记 | `journal/日期-原文ID.json` | [纪念视频](journal/2026-12-02-BV1dp1CzLELU.json) |
| 一本信册 | `letters/信册名/main.json` | [生日信册封面](letters/birthday-2026/main.json) |
| 一封来信 | `letters/信册名/mail/序号-信件名.json` | [一封生日来信](letters/birthday-2026/mail/02-birthday-letter-02.json) |
| 一段星语 | `letters/信册名/stars/序号-星语名.json` | [一周年星语](letters/first-anniversary/stars/) |
| 一条活动祝福 | `letters/信册名/messages/序号.json` | [生日祝福](letters/birthday-2026/messages/01.json) |
| 日常留言 | `guestbook/昵称-日期/main.json`，必填标题、公开昵称和日期 | [留言示例](inbox/README.md#日常留言) |
| 活动投稿 | `inbox/信册名/昵称.txt` | [活动祝福](inbox/README.md#活动祝福) |

## 首页账号统计

[account.json](account.json) 中的 `uid` 使用数字字符串。`samples` 按北京时间从早到晚排列，一天最多一条。`at` 包含时区 `+08:00`，`followers`、`likes`、`posts` 分别是粉丝、获赞和投稿总数。每日运行[更新芙芙动态](../skills/update-fufu-feed/SKILL.md)保存公开计数，文件中不放原始接口响应或账号凭据。

2026 年 6 月 22 日至 12 月 7 日的 26 条记录来自 [06 数据观测站](https://zeroroku.com/bilibili/author/3546844953054084)，标为 `zeroroku`，只有粉丝数。其后用 [B 站名片](https://api.bilibili.com/x/web-interface/card?mid=3546844953054084)采样，标为 `bilibili`。缺少记录的日期留空。构建时生成首页和 `public/data/account.json`，随仓库保存源文件和首页。

## 活动

在 `events/` 放入一个 JSON，`date` 决定排序和活动锚点。同一天的活动资料归在同一条记录里。可在一条 B 站原动态链接中填写 `excerpt`，只摘录芙芙本人的连续原句。没有可核对的原文就省略此字段，不写顶层 `text`。摘录超过两行时，卡片自动显示省略号。要添加图片，参考[生日回](events/2026-10-24.json)的 `image` 和 `alt`，图片默认指向第一条资料。

```json
{
  "date": "2026-10-24",
  "kind": "纪念回",
  "title": "芙芙生日回",
  "links": [
    { "label": "芙芙的生日愿望", "href": "https://www.bilibili.com/opus/1262450270281924617", "excerpt": "所以今天，我不想许什么宏大的愿望。" },
    { "label": "生日来信", "href": "/letters/birthday-2026/#mail" }
  ]
}
```

## 手记

每篇一份文件，按 `publishedAt` 排序。[整理信息](journal/_meta.json)单独保存作者与整理日期。手工收录时一起更新 `updatedAt`。使用[更新芙芙动态](../skills/update-fufu-feed/SKILL.md)会自动创建新稿及更新整理日期。上传前先核对完整变更清单并等待批准。

只放确认收录的原句或纪念视频信息。候选原文、核对材料和私人信息留在仓库之外。原始 ASMR 投稿和普通视频不收录。字段见[手记与活动指南](../doc/journal.md)。

## 来信

新建信册时复制现有 `main.json`，修改日期、封面、标题和活动入口，按需创建 `mail`、`stars` 或 `messages`。文件夹名就是网址的一部分，例如 `birthday-2026`。每册至少要有一份内容。信件按文件名排列，推荐序号补零。以下是可独立保存的信件。

```json
{
  "id": "winter-tree",
  "author": "小树",
  "text": "芙芙晚安！\n\n谢谢今晚的歌。"
}
```

完整格式、续信和撤下操作见[来信指南](../doc/letters.md)。来源目录不要放草稿、备份、快捷方式或原片。构建结果放在 `public/`，无须手动改汇总文件、卡片或总数。
