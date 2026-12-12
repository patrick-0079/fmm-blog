# 手记、卷首选文与活动纪事

[文档索引](README.md) · [来信与投稿](letters.md)

| 要更新的内容 | 从这里改 | 如何生效 |
| --- | --- | --- |
| 首页 `/#entries` 的卡片、总篇数、整理日期 | [feed.json](../public/data/feed.json) | 在仓库根目录运行 `node scripts/render-feed.mjs` |
| 首页封面、卷首入口、侧栏及导航 | [首页 HTML](../public/index.html) | 直接修改手写区域 |
| 卷首选文 `/notes/521/` | [选文 HTML](../public/notes/521/index.html) 和 [note.css](../public/notes/521/note.css) | 直接修改文章和样式 |
| 活动纪事 `/events/` | [活动 HTML](../public/events/index.html) | 手工按开始时间倒序插入活动 |

## 收录一篇手记

先核对作者、发布时间、原文和图片出处。优先选有生活细节、创作过程或个人感受的内容。首页显示整理后的选读，浏览器直接读取 HTML。生成器不会抓取 B 站，也不会核实链接所指的作品或作者。`feed.json` 位于公开目录，只放可公开的信息。

摘录时对照原动态的可见正文，尤其核对感谢对象的 `@昵称`、换行和标点。纯文本导出可能漏掉作为链接显示的昵称。

用[更新芙芙动态](../skills/update-fufu-feed/SKILL.md)整理手记时，按技能说明预演候选并核对新旧链接。即使没有新稿，也要运行 `node skills/update-fufu-feed/scripts/update-feed.mjs`。退出码 2 表示有链接需要逐条复核。用浏览器检查可见正文和实际配图，避免把登录提示误判为原文下架。单独运行 `node skills/update-fufu-feed/scripts/verify-page.mjs` 可离线比对首页和数据。

### 数据格式

顶层 `updatedAt` 填本次整理日期，`items` 是非空数组。`author.name` 出现在所有卡片上，`author.uid` 和 `author.url` 用于记录来源。页面中的个人空间、直播间和「到 B 站查看全部动态」链接独立维护。

| 条目字段 | 填写方式 |
| --- | --- |
| `id` | 原动态 ID 或视频 BV 号，必须是唯一的非空字符串。数字也要用引号包住，避免丢失精度。 |
| `type` | 文字或图文动态填 `dynamic`。视频只选有纪念意义的作品，填 `video`，普通投稿不收录。 |
| `occasion` | 纪念视频必填。写明纪念事项，如「直播一周年」。选录时人工核对，页面保留视频原标题。 |
| `excerpt` / `title` | 动态用 `excerpt` 填连续原文，视频用 `title` 填原标题。写纯文本，脚本会转义 HTML 特殊字符。 |
| `publishedAt` | 原文发布时间。仅知日期时用 `YYYY-MM-DD`，脚本按北京时间零点处理。含时间时需带时区，例如 `2026-05-21T15:58:00+08:00`。日期必须有效，折算到北京时间后不能晚于今天。`updatedAt` 也遵循此规则。 |
| `url` | B 站原文链接，允许 `bilibili.com`、`b23.tv` 及其子域。 |
| `image`、`imageAlt` | 配图可省略。有图时使用 `hdslb.com`、`biliimg.com` 或其子域的公开缩略图，并补充图片描述。 |

原文与配图都使用 HTTPS，链接中不要包含用户名、密码或非默认端口。以下两条来自现有数据，示范同一个 `items` 数组中两种条目的写法。新增时替换全部资料，避免重复 ID。

```json
[
  {
    "id": "1204789428095025175",
    "type": "dynamic",
    "publishedAt": "2026-05-21T15:58:00+08:00",
    "url": "https://www.bilibili.com/opus/1204789428095025175",
    "excerpt": "有你们在的每一天，我都觉得自己挺幸运的。"
  },
  {
    "id": "BV1dp1CzLELU",
    "type": "video",
    "occasion": "直播一周年",
    "publishedAt": "2026-12-02T16:51:30+08:00",
    "url": "https://www.bilibili.com/video/BV1dp1CzLELU/",
    "title": "【感谢视频】纪念回的感谢ovo"
  }
]
```

### 生成并核对首页

```sh
node scripts/render-feed.mjs
git status --short -- public/data/feed.json public/index.html
git diff -- public/data/feed.json public/index.html
```

1. [生成器](../scripts/render-feed.mjs)按发布时间从新到旧排列，使用北京时间生成日期和 `data-month`。例如 `2026-05-31T16:00:00Z` 归到 6 月。检查原始时区和公历日期，尤其注意跨月条目。
2. 首页要保留一对独占行的 `<!-- feed:start -->` 和 `<!-- feed:end -->`。两者之间的卡片会整体替换。要改卡片模板，请改脚本的 `renderItem()`。要调样式，请改 [journal.css](../public/journal.css)。
3. 生成器还会更新 `#entry-count` 和 `#feed-collected` 的纯文本。若提示缺少元素，检查对应 ID 是否唯一、是否使用双引号、标签是否为 `small`、`span` 或 `p`，内部有无嵌套标签。
4. 同步交付数据和 HTML。`git diff` 不显示未跟踪文件的内容，首次新增时结合 `git status` 和文件本身检查。

### 验证选读交互

[journal.js](../public/journal.js)读取已生成的卡片，按 `data-type` 和 `data-month` 筛选。启动 `npx wrangler dev` 后，打开终端给出的本地地址并进入 `/#entries`。

- 首次最多显示 5 篇。「翻看更多手记」每次增加 5 篇，焦点移至本批第一条链接，显示完后按钮隐藏。
- 切换类型后月份仅列出该类型有内容的月份。之前选中的月份仍可用时继续保留，否则回到「全部月份」。只有一种内容时只生成「全部手记」按钮。
- 切换类型、月份或排序都会重置显示上限。「最早在前」反转生成顺序。`#entry-count` 默认显示总篇数，按类型或月份筛选后显示「匹配数 / 总篇数」。`#feed-status` 为读屏用户报告匹配数与已显示数。
- 选择筛选条件或翻看更多后，进入另一页再用浏览器后退。核对类型、月份、排序和已展开的篇数。页面通过 `history.state.journal` 保存当前历史项的阅读状态。
- 无配图时应显示日期页。临时阻止缩略图加载，确认脚本隐藏失败的图片，日期与原文链接依然可用。禁用 JavaScript 后应能直接阅读所有卡片，筛选工具与更多按钮隐藏。

## 更换卷首选文

当前首页「读卷首选文」通过 `.feature-link` 进入 `/notes/521/`。即使选文也收录在 `feed.json`，手记卡片仍直接链接 B 站，站内选文需单独维护。

1. 新增选文时可参考 [521 页面](../public/notes/521/index.html)，在 `public/notes/<slug>/` 下创建 `index.html`。保留原有选文地址，核对样式表路径、标题、描述、规范链接 `canonical`、署名及 `time`。
2. 让 `blockquote[cite]` 与文末可点击的来源指向同一原文。分段节选时用现有 `<p class="omission" aria-label="中间有省略">……</p>` 标出省略处。
3. 更新首页 `.feature-link`，从首页进入新文章，验证跳到正文、返回 `/#entries`、前往原文与 `/letters/` 的链接。窄屏检查标题断行和正文边距。

## 收录一场活动

在 [活动页](../public/events/index.html) 的 `.events-list` 内复制相近的 `article.event`。图文可参考 `#event-2026-12-01`，投票可参考 `#event-2026-04-21`。

1. 以活动实际开始的北京时间确定插入位置，从新到旧排列。同步更新 `time[datetime]`、年份、月日和可选的 `small` 时刻。跨年场次按开播日归档。
2. 设唯一锚点 `event-YYYY-MM-DD`。同日多场可加短后缀区分。保持已有锚点稳定，[周年页](../public/anniversary/index.html)与[信册数据](../content/letters.json)都可能引用它。
3. 让 `data-kind` 和 `.event-kind` 文字一致。现有类别为「纪念回」「节日企划」「互动」。新增类别时在 `.collection-tools .filters` 同步添加同值按钮，空值留给「全部活动」。类别样式在 [collections.css](../public/collections.css)。
4. 更新标题、简介和 `.event-resources` 中的预告、节目单、回顾等来源。图文替换缩略图、尺寸、`alt` 和链接的 `aria-label`，保留懒加载与 `referrerpolicy="no-referrer"`。投票同步修改数字、条宽及无障碍描述。
5. 有对应信册时，活动页手工添加 `/letters/<slug>/`，信册的 `event` 填 `/events/#event-YYYY-MM-DD` 并按[来信指南](letters.md)重新生成。双向点击确认能定位到正确活动。

[events.js](../public/events/events.js)将列表的每个直接子元素都计作一场活动，按 `data-kind` 精确匹配。说明文字放在列表外。排序只反转初始顺序，若「最近在前」显示不对，先检查 HTML 中的排列。逐个点击分类并切换顺序，确认场数和可见条目相符，再用手机宽度检查图片裁切和资料链接换行。

分类和排序保存在当前浏览器历史项的 `history.state.archive` 中。进入信册后用浏览器后退，确认控件选中状态与可见活动一致。直接打开活动的锚点链接时，检查目标场次可以定位。
