# 2026 圣诞插画与字体

[皮肤维护](skins.md) · [素材总览](assets.md)

## 插画

首页、换肤预览和贺卡共用一张透明角色图。内置 ImageGen 参考芙眠眠的形象图 `1.png` 和 `4.jpg` 绘制三种姿态，保留粉发、呆毛、爱心发夹和异色瞳。原始 PNG 经 FFmpeg 以质量 93 编码为 WebP。圣诞树、雪地、圣诞帽和图标用 SVG 绘制，雪花和灯光由页面控制。

| 使用位置 | 素材 | 维护要点 |
| --- | --- | --- |
| 首页、换肤预览、贺卡 | [三款芙眠眠](../public/skins/christmas-2026/nemu.webp) | 2172 × 724，三格各占 724 × 724。依次为抱礼盒微笑、抱星星睡觉和抱草莓眨眼 |
| 特辑 | [雪松](../public/skins/christmas-2026/tree.svg)、[雪地](../public/skins/christmas-2026/snowfield.svg) | 雪松使用 540 × 740 的坐标系。[礼盒和灯光](../src/christmas/Christmas.jsx)的位置与树上的金线对齐，动效由 [special.css](../public/skins/christmas-2026/special.css) 管理 |
| 桌宠 | [圣诞帽](../public/skins/christmas-2026/santa-hat.svg) | 使用桌宠的 600 × 750 坐标系。[theme.css](../public/skins/christmas-2026/theme.css) 将帽子叠在原头部上，避开爱心发夹 |
| 首页三张卡片 | [雪花](../public/skins/christmas-2026/snowflake.svg)、[雪松邮票](../public/skins/christmas-2026/stamp.svg) | 手记照片取角色图右格，票根海报取中格。书封和火漆共用雪花。信封内的邮票与信纸一起升起。构图见 [chapters.css](../public/skins/christmas-2026/chapters.css) |
| 站点与导航 | [圣诞图标](../public/skins/christmas-2026/favicon.svg)、[小松枝](../public/skins/christmas-2026/sprig.svg) | 松枝用于页头标志和首页拍立得，保持文章区域简洁 |
| 全站装饰 | [挂饰](../public/skins/christmas-2026/ornaments.svg)、[雪花纸纹](../public/skins/christmas-2026/paper.svg)、[页脚花边](../public/skins/christmas-2026/knit.svg) | 挂饰放在首页右上角和内页标题线末端。纸纹平铺于背景，花边沿水平方向重复。动效由 CSS 控制 |

[贺卡脚本](../src/christmas/card.js)按列取出一格插图。横版放在正文右侧，竖版放在正文下方，始终等比缩放。修改插图后一起检查首页、皮肤选择器、贺卡缩略图和两种版式的 PNG。保持 SVG 独立可用，不引入外站图片和字体。

<details>
<summary>透明角色图的最终提示词</summary>

> Create a single extremely wide 3:1 horizontal transparent PNG character sticker sprite strip, three separate adorable soft Japanese anime chibi stickers in ONE straight row. It is an asset sheet for a cozy Nemu winter website. Art direction: a professional Japanese indie VTuber artist's cutest expressive hand-drawn acrylic-charm art, soft, precious and endearing, calm and simple, clean, with the warmth and exquisite eyes and feathery hair of the reference. Give each a tiny cuddly 1.6-head-tall silhouette, a very round squishy mochi-like face, soft white-pink fluffy hair curling in rounded locks around cheeks, subtle pastel rosy cheeks with small blush hatches, tiny shy W catlike smile, a tiny scarf up against the chin and little mitten paws hugging a single simple big prop to cheek. Each appears like a little sitting plush with tiny stubby feet tucked in front and little rounded mitten hands. Do not make an ordinary realistic human body, draw a proper tiny round Japanese chibi character emote with oversized head, tiny body. The faces are the most important feature. Gentle 2D anime detailing with beautifully tapered fine dusty-rose/brown and pastel-colored line art, soft clean restrained two-tone cel shadows, creamy light pastels and subtle blush gradients. Narrow, delicate lashes. Relaxed natural eyes low on the face, a small highlight inside each iris. NO dark thick vector outlines or simple geometric/robotic look. NO unnaturally staring huge round eyeballs, tiny pupils, wide mouth, teeth or tongue. No 3D, no watercolor texture or busy fabrics.
>
> Use the same pink-haired Nemu identity for all three stickers. Image 1 is a reference for identity, distinctive single loop of pink hair curving above the head and the small raspberry-red OUTLINE HEART HAIR CLIP above two little parallel white hairpins on VIEWER'S RIGHT, fluffy pink tufts that flare on both sides, bangs, and heterochromia: as seen on the image, viewer LEFT eye is mint turquoise green, viewer RIGHT is pink-rose. Image 2 is a reference for hair softness and blush/eye style only. Translate to a very tiny chibi. Keep these traits consistent. No animal ears. No hat. Modest cozy winter clothes, fully bundled from neck down. Plain color coats, fluffy cream scarf, no patterns.
> LEFT THIRD: chibi in cranberry red coat hugging a soft simple golden Christmas present with a red bow, head slightly tilted, shiny gently smiling BOTH open heterochromia eyes, very small closed kitten smile. Gift tucked under the chin.
> MIDDLE THIRD: chibi in a soft periwinkle-blue cape snuggled up against a pale warm yellow five-pointed star cushion resting on one cheek. BOTH eyes gently CLOSED in two soft curved sleepy lines, tiny peaceful content smile, a sweet sleepy peeking-out-of-the-scarf cuddling pose.
> RIGHT THIRD: chibi in a strawberry pink coat gently holding an oversized strawberry in both hands, happy wink with one eye CLOSED and one mint eye open, a small pink hair bow in addition to the red heart pin.
> Strict sheet geometry: high resolution very wide landscape. Three stickers each in their OWN equal-width square cell centered exactly at 1/6, 1/2, 5/6 of the canvas. All same scale, all completely visible from the top of hair loop to bottom of feet, fully contained in their own third with breathing room on all sides. IMPORTANT keep true transparent empty vertical gaps between the three characters, no touching, no overlaps. All must be three separate isolated silhouettes on TRANSPARENT alpha. No outlines around sticker edges, no shadows on ground, no surrounding decorations, no external stars, no scenery or background circles or frames or letters or type. No words, no swatches, no grid, no panels.

</details>

## 贺卡用字

三款字体采用 SIL Open Font License 1.1，字体文件和各自的许可一起存放。使用 FontTools 提取字体子集并转为 WOFF2，覆盖 GB 2312 常用字、拉丁字母、标点及部分繁体祝福用字。内部家族名使用 Nemu Card 加文件名。更换时保留版权与许可文件，确认实际导出的字形。

| 字体选项 | 来源 | 本站文件 | 许可 |
| --- | --- | --- | --- |
| 手写体 | [霞鹜文楷 1.530 常规](https://github.com/lxgw/LxgwWenKai/releases/tag/v1.530) | [wenkai.woff2](../public/skins/christmas-2026/fonts/wenkai.woff2) | [OFL](../public/skins/christmas-2026/fonts/wenkai-OFL.txt) |
| 宋体 | [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc)，固定字重 500 | [song.woff2](../public/skins/christmas-2026/fonts/song.woff2) | [OFL](../public/skins/christmas-2026/fonts/song-OFL.txt) |
| 圆体 | [资源圆体 0.990 CN Medium](https://github.com/CyanoHao/Resource-Han-Rounded/releases/tag/v0.990) | [round.woff2](../public/skins/christmas-2026/fonts/round.woff2) | [OFL](../public/skins/christmas-2026/fonts/round-OFL.txt) |
