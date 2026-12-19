# 芙芙手记与活动纪事

[文档索引](README.md) · [来信与投稿](letters.md)

| 要更新的内容 | 从这里改 | 如何生效 |
| --- | --- | --- |
| 首页封面与滚动场景 | [Home.jsx](../src/Home.jsx)、[home.css](../public/home.css)、[motion.js](../src/motion.js) | `npm run build` 后核对暂停与减少动态效果 |
| 手记页 `/journal/#entries` | [手记目录](../content/journal/) | 在仓库根目录运行 `node scripts/render-feed.mjs` |
| 手记标题、侧栏及导航 | [Journal.jsx](../src/Journal.jsx)、[App.jsx](../src/App.jsx) | `npm run build` |
| 活动纪事 `/events/` | [活动目录](../content/events/)、[Events.jsx](../src/Events.jsx) | `npm run build` |

## 收录一篇手记

先核对作者、发布时间、原文和图片出处，再按下面的顺序取舍。

1. **原始 ASMR 投稿一律不收。** 即使作品与活动、周年或感谢有关，也不能收录作品本身、自动分享或单纯为它引流的动态。普通视频同样跳过。
2. 活动回顾、开播前后的感受、里程碑和感谢都可以选。预告里独立成篇的心意也可以摘录。日期、节目单和参与方式等资料放在活动纪事。
3. 日常动态可以是纯文字或图文，优先选有具体生活细节、离开上下文也能读懂的原文。独立写成的制作幕后也可酌情收录，如分享解决录音底噪的近况，即便正文顺带提到投稿。相似内容选有代表性的几条。
4. 拿不准时，附上原文链接、相关原句和疑点问用户。确认前不把这条加入候选文件，其他已确定的稿件可以继续处理。

摘录使用连续原句，不加 AI 点评。对照原动态的可见正文，尤其核对感谢对象的 `@昵称`、换行和标点。纯文本导出可能漏掉作为链接显示的昵称。

每篇手记保存成一个 JSON，构建时生成公开的 `public/data/feed.json` 和完整 HTML。只放可公开的信息。更新脚本和生成器会拦下标题带 ASMR 或 ASRM 标记的视频。还需人工核对作品本身、作者和纪念事项。

用[更新芙芙动态](../skills/update-fufu-feed/SKILL.md)整理手记时，按技能说明预演候选并核对新旧链接。即使没有新稿，也要按 Skill 核对本地数据和页面。每周三全量检查存量链接；其他日常更新使用 `node skills/update-fufu-feed/scripts/update-feed.mjs --skip-existing-link-audit`，仍检查新增候选的链接。退出码 2 表示有链接需要逐条复核。用浏览器检查可见正文和实际配图，避免把登录提示误判为原文下架。单独运行 `node skills/update-fufu-feed/scripts/verify-page.mjs` 可离线比对手记页和数据。

上传前以目标版本为基线，逐条列出本次会新增、修改或移除的动态及纪念视频，附日期、原文链接和改动说明。经维护者授权且所有检查最终通过（含重试恢复）、验收通过的常规日更可按 Skill 第 6 步直接推送到 main；其他情况先发清单，等用户明确批准。

### 数据格式

在 [`_meta.json`](../content/journal/_meta.json) 填写本次整理日期 `updatedAt`。`author.name` 出现在所有卡片上，`author.uid` 和 `author.url` 用于记录来源。各条手记单独放在同目录的 `日期-ID.json` 中。个人空间和直播间入口由组件维护。

| 条目字段 | 填写方式 |
| --- | --- |
| `id` | 原动态 ID 或视频 BV 号，必须是唯一的非空字符串。数字也要用引号包住，避免丢失精度。 |
| `type` | 文字或图文动态填 `dynamic`。视频只选有纪念意义的作品，填 `video`，普通投稿不收录。 |
| `occasion` | 纪念视频必填。写明纪念事项，如「直播一周年」。选录时人工核对，页面保留视频原标题。 |
| `excerpt` / `title` | 动态用 `excerpt` 填连续原文，视频用 `title` 填原标题。写纯文本，脚本会转义 HTML 特殊字符。 |
| `publishedAt` | 原文发布时间。仅知日期时用 `YYYY-MM-DD`，脚本按北京时间零点处理。含时间时需带时区，例如 `2026-05-21T15:58:00+08:00`。日期必须有效，折算到北京时间后不能晚于今天。`updatedAt` 也遵循此规则。 |
| `url` | B 站原文链接，允许 `bilibili.com`、`b23.tv` 及其子域。 |
| `image`、`imageAlt` | 配图可省略。有图时使用 `hdslb.com`、`biliimg.com` 或其子域的公开缩略图，并补充图片描述。 |
| `poll` | 可选，只在动态中收录已结束的投票。`participants` 是正整数。`options` 按原顺序填写至少两组 `label` 和 `percent`，百分比使用 0 到 100 的数字。例如[4 月 21 日的投票](https://www.bilibili.com/opus/1193413300973469701)共 118 人，依次为「是的」68.6% 和「yes」31.4%。列表和站内预览共用这组结果。 |

原文和配图使用 HTTPS，链接中不要包含账号、密码或非默认端口。以下两种条目分别保存成独立的文件，新增时替换全部资料并避免重复 ID。

```json
{
  "id": "1204789428095025175",
  "type": "dynamic",
  "publishedAt": "2026-05-21T15:58:00+08:00",
  "url": "https://www.bilibili.com/opus/1204789428095025175",
  "excerpt": "有你们在的每一天，我都觉得自己挺幸运的。"
}
```

```json
{
  "id": "BV1dp1CzLELU",
  "type": "video",
  "occasion": "直播一周年",
  "publishedAt": "2026-12-02T16:51:30+08:00",
  "url": "https://www.bilibili.com/video/BV1dp1CzLELU/",
  "title": "【感谢视频】纪念回的感谢ovo"
}
```

### 生成并核对手记页

```sh
node scripts/render-feed.mjs
node skills/update-fufu-feed/scripts/verify-page.mjs
git status --short -- content/journal public/data/feed.json public/journal/index.html
git diff -- content/journal public/data/feed.json public/journal/index.html
```

1. [生成器](../scripts/render-feed.mjs)按发布时间从新到旧排列，使用北京时间生成日期和 `data-month`。例如 `2026-05-31T16:00:00Z` 归到 6 月。检查原始时区和公历日期，尤其注意跨月条目。
2. 卡片在 [Journal.jsx](../src/Journal.jsx) 中维护，样式见 [journal.css](../public/journal.css)。预渲染时会写入唯一一对 `<!-- feed:start -->` 和 `<!-- feed:end -->`，供独立核对。
3. `verify-page.mjs` 对比目录内容与快照，逐卡检查原文、配图和链接。`#entry-count` 与 `#feed-collected` 分别显示总数和整理日。
4. 同步交付数据和 HTML。`git diff` 不显示未跟踪文件的内容，首次新增时结合 `git status` 和文件本身检查。

### 验证手记交互

[筛选逻辑](../src/collections.js)使用条目类型与北京时间月份。启动 `npm run dev` 后，进入 `/journal/#entries`。

- 首次最多显示 5 篇。「翻看更多手记」每次增加 5 篇，焦点移至本批第一条链接，显示完后按钮隐藏。
- 切换类型后月份仅列出该类型有内容的月份。之前选中的月份仍可用时继续保留，否则回到「全部月份」。只有一种内容时只生成「全部手记」按钮。
- 切换类型、月份或排序都会重置显示上限。「最早在前」反转生成顺序。`#entry-count` 默认显示总篇数，按类型或月份筛选后显示「匹配数 / 总篇数」。`#feed-status` 为读屏用户报告匹配数与已显示数。
- 选择筛选条件或翻看更多后，打开原文并关闭新标签页。再切换到活动纪事，点击浏览器后退。核对类型、月份、排序和已展开的篇数。当前历史项的阅读状态保存在 `history.state.view`。
- 动态卡片保留完整的连续摘录。支持弹窗时列表最多显示 3 行，宽度不超过 620px 时最多 4 行。点击卡片或按 Enter 在站内预览全部摘录及配图，长文在弹窗内滚动，底部的「去 B 站看原文」在新标签页打开原动态。核对长文滚动、关闭后的焦点与列表位置。禁用脚本时卡片显示完整摘录并在新标签页打开 B 站。纪念视频始终在新标签页打开播放页。
- 无配图时应显示日期页。临时阻止缩略图加载，确认脚本隐藏失败的图片，日期与原文链接依然可用。禁用 JavaScript 后应能直接阅读所有卡片，筛选工具与更多按钮隐藏。

## 收录一场活动

在[活动目录](../content/events/)新建一个 JSON，参照[生日回](../content/events/2026-10-24.json)或[活动示例](../content/README.md#活动)。日常投票收在手记里。

1. `date` 填活动开始的北京时间日期，`time` 可填 `HH:mm`。跨年场次按开播日归档。每个日期只能生成一个 `event-YYYY-MM-DD` 锚点。
2. `kind` 填分类，现有「纪念回」「节日企划」。分类按钮、场数和排序由组件生成。样式见 [collections.css](../public/collections.css)。
3. 填写 `title` 和 `links`。每条链接有 `label` 和 `href`。可在一条 B 站原动态链接（`https://www.bilibili.com/opus/动态ID`）上填写 `excerpt`，只用芙芙本人在该动态里的连续原句，保留标点、换行和表情。无可靠原文时省略摘录，不写整理者简介或顶层 `text`。卡片最多显示两行，超出自动显示省略号，无需改动原文。
   配图可选，提供 `image` 时要写 `alt`。缩略图尺寸默认 468 × 352，`pictureHref` 和 `pictureLabel` 默认取首条资料的链接及名称。
4. 有信册时在 `links` 添加 `/letters/<slug>/`，也可直达 `#mail` 或 `#messages`。信册的 `main.json` 用 `event` 指回 `/events/#event-YYYY-MM-DD`。
5. 运行 `npm run build`。核对资料和信册双向跳转，切换分类和顺序，检查场数、图片裁切、资料链接换行及浏览器后退。

分类和排序保存在当前浏览器历史项的 `history.state.view` 中。进入信册后用浏览器后退，确认控件选中状态与可见活动一致。直接打开活动的锚点链接时，检查目标场次可以定位。
