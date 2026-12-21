# 周年纪念册、花笺与小小芙

[返回文档目录](README.md) · [活动纪事](journal.md) · [来信与投稿](letters.md)

## 周年纪念册

从「活动纪事」中直播一周年条目的「周年纪念册」进入 `/anniversary/`。布局在 [Anniversary.jsx](../src/Anniversary.jsx)，分享信息在 [meta.json](../src/meta.json)。海报 `#celebration` 下方是带邮票插图的三个入口与花笺 `#wishes`。

| 要修改的内容 | 修改位置和联动项 |
| --- | --- |
| 年份与文案 | 页面的标题、描述、Open Graph、两个 `time`、主标题、纪念章、祝福默认值。同步检查 [card.js](../src/card.js) 画出的落款、日期和下载文件名。 |
| 导航与外链 | 海报上的「芙芙的晚安小屋」打开周年游戏，「写张花笺」在当前页定位到编辑器。下方「周年来信」进入 `/letters/first-anniversary/`，「新衣纪念回」指向[活动页](../public/events/index.html)的 `#event-2026-12-01`，「芙芙的直播间」打开 B 站直播间。改动活动 ID 或信册目录时要同步更新入口。 |
| 构图 | [archive.css](../public/skins/default/archive.css) 与 HTML 的 `picture` 都以 660px 为界。宽度 ≤ 660px 使用[竖图](../public/skins/default/images/anniversary-knit-portrait.webp)，更宽时使用[横图](../public/skins/default/images/anniversary-knit-wide.webp)。检查裁切位置、人物发夹、文字对比度和 `og:image`。 |
| 样式与字体 | [journal.css](../public/skins/default/journal.css) 提供主导航、封面、按钮和页脚的共用样式。`archive.css` 调整海报构图、纪念章和邮票，海报标题使用 `poster-serif.woff2` 和 `celebration-glyphs.woff2`，后者的 `unicode-range` 仅覆盖「快乐！」。修改标题后检查新字的回退字体。 |

旧版倒计时的 [anniversary.js](../public/anniversary.js)、[style.css](../public/skins/default/style.css) 和全屏海报的 [celebration.css](../public/skins/default/celebration.css) 仍位于静态目录，当前页面没有加载它们。旧脚本依赖 `.clock` 和 `#anniversary-date` 等节点，直接引入会在访问缺失节点时出错。当前页面没有 `?preview=celebration` 开关。

## 花笺的输入和导出

祝福只在当前页面的 Canvas 上绘制。脚本不保存草稿，也不会把文字提交到留言板。公开投稿见[来信与投稿](letters.md)。

1. **初始化**　周年组件挂载时运行 [mountCard](../src/card.js)。它找到 `[data-wish-card]`，取得 `.wish-preview` 的 2D 上下文并完成首次 `refresh()` 后，解除花笺区域和 `a[href="#wishes"]` 的隐藏状态。离开周年页会清理全局监听器。禁用脚本或拿不到上下文时，海报和其他导航仍可用。
2. **输入**　中文输入法组词期间暂缓刷新，`compositionend` 时处理。保存上限 48 字，空白也计数。优先用 `Intl.Segmenter` 按字素簇计数，缺少此 API 时按 Unicode 码点拆分，复合表情可能占多格。超限时输入框保留全文，预览显示前 48 字和省略号，页面提示需删减的字数。超限或纯空白时禁止下载。浏览器返回页面及保存前会重新检查输入和配色。
3. **排版**　`draw()` 去掉首尾空白，压缩行内空白，以 1020 像素正文宽度测量和换行。超过五行会把换行也合并为空格再排一次。正文使用系统字体，各平台断行可能不同。画布为 1200 × 800 像素，[card.css](../public/skins/default/card.css) 控制预览缩放、投影和旋转，宽度 ≤ 760px 时编辑器与预览上下排列。
4. **保存**　点击「保存花笺 PNG」后，脚本通过 `canvas.toDataURL('image/png')` 和临时下载链接生成 `芙眠眠-一周年花笺.png`。提示「花笺已生成。」只表示脚本已触发下载。验收时打开下载文件核对尺寸和内容，网页上的桌面背景和旋转效果不进入 PNG。

新增信纸时同步调整 HTML 单选项、脚本的 `palettes` 和 CSS 色块，确保单选项的 `value` 对应调色板键。现有三种是 `rose`（蔷薇粉）、`cream`（奶油白）、`lilac`（丁香紫）。调整字数上限时同时修改初始提示和脚本中的 `limit`，再用最长文本检查正文与落款的间距。

## 全站桌宠

### 新页面接入

[App.jsx](../src/App.jsx)在页面外层只挂载一份 `<fufu-pet>` 和页脚 `[data-pet-restore]`，首次挂载后加载桌宠模块。站内切换只替换主内容，桌宠的位置和展开状态可沿用。新增页面复用这套公共布局。

[restore.css](../public/skins/default/fufu-pet/restore.css) 控制页脚右侧的两个操作及手机布局。组件内部结构与样式位于 [pet.js](../public/skins/default/fufu-pet/pet.js) 的开放式 Shadow DOM。排查面板样式时在开发者工具里展开 `<fufu-pet>` 下的阴影根节点。

### 布局与存储

皮肤可用 `fufu-pet::part(headwear)` 给桌宠添加头饰。头饰与头部同步移动，保留原版站姿、服装、拖动区域和用户偏好。详见[皮肤与限时特辑](skins.md)。

同源页面通过 `localStorage` 共用偏好。布局由媒体查询决定，宽度和指针类型都可能影响结果。

| 布局 | 命中条件 | 存储键 | 无历史设置时 |
| --- | --- | --- | --- |
| 紧凑 | 宽度 ≤ 760px，或主指针为 `coarse` 且高度 ≤ 600px | `fufu-pet-mobile-v2` | 隐藏，页底可唤回 |
| 桌面 | 其余视口 | `fufu-pet-desktop-v2` | 隐藏，页底可唤回 |

下面是一份拖动后保存的记录示例。未拖动时 `left` 和 `top` 可省略，位置由 CSS 决定。

```json
{
  "placement": { "left": 24, "top": 320, "size": 110 },
  "opacity": 85,
  "hidden": false
}
```

- 坐标以视口左上角为原点，单位为 CSS 像素。大小为 50% 至 500%，步长 5%。透明度滑块为 25% 至 100%，100% 时完全不透明。
- 桌面和紧凑布局都默认关闭。只有当前布局的 v2 记录明确为 `hidden: false` 时才自动显示。没有对应 v2 设置时沿用旧键 `fufu-pet-v1` 的位置、大小和透明度。读写存储失败时仍可操作，刷新后设置可能丢失。
- 组件连接、媒体查询结果切换、从往返缓存恢复页面时会加载设置并关闭面板。普通窗口缩放只重新约束位置和面板，不覆盖已保存的坐标。组件移除时会解绑事件并取消待绘制的动画帧。

### 交互和素材

- 点击桌宠打开设置并聚焦大小滑块。点击外部或将焦点移出组件可关闭面板，按 Esc 可关闭并把焦点还给桌宠。键盘操作「隐藏小小芙」会将焦点转至唤回按钮。
- 主指针按下后由按钮捕获，移动距离超过 4 个 CSS 像素转为拖动，结束捕获时保存位置。边界计算允许部分移出屏幕。若拖动后误开面板，先检查 `moved` 与 `lostpointercapture`。
- 首次显示时加载 [body.webp](../public/skins/default/fufu-pet/body.webp)、[eyes.webp](../public/skins/default/fufu-pet/eyes.webp)、[head.webp](../public/skins/default/fufu-pet/head.webp)。三层全部解码成功后才显示桌宠。加载失败可用页底按钮重试，加载过程中切换布局会使旧请求的显示结果失效。
- 替换图片时保留三层的透明留白和对齐关系。脚本采用 600 × 750 坐标系，拖动区域取自 `rig.visibleBounds`。更改比例后同时校准颈部支点、瞳孔原点与移动幅度。
- 指针跟随使用 `requestAnimationFrame`，呼吸效果使用 CSS 动画。开启系统「减少动态效果」后两者停用，仍可拖动和调整设置。

## 本地回归检查

在仓库根目录运行 `npx wrangler dev`，通过终端显示的 HTTP 地址访问。需要验证初始设置时可用全新的浏览器配置，避免清除现有偏好。

| 操作 | 预期 |
| --- | --- |
| 在 660px 和 661px 宽度打开 `/anniversary/`，分别访问活动与来信 | 海报切换构图，文字和人脸可见，活动跳至对应条目，来信打开一周年信册。 |
| 禁用 JavaScript 后刷新，再启用后刷新 | 前一次仍能阅读海报，花笺入口隐藏。后一次能跳到花笺并查看初始预览。 |
| 使用拼音输入，粘贴超过 48 字的文字，再试空格、六行短句和三种信纸 | 超限时原文完整、预览缩短、下载禁用。删至 48 字可以保存，纯空白不可下载。多行重新排版，导出 PNG 颜色与预览一致。 |
| 用键盘打开面板、调节滑块、按 Esc、隐藏并唤回，再拖动至边缘 | 焦点可追踪，拖动结束不误开设置，缩放视口后仍可操作。 |
| 在普通鼠标环境下从 761px 切到 760px，唤回后切回桌面，再切页并后退 | 两套偏好独立，返回相同布局时读取对应记录。开启减少动态效果后检查跟随、呼吸与拖动。 |
