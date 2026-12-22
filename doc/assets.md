# 图片、字体与角色参考

[文档索引](README.md) · [周年花笺与桌宠](interactions.md)

## 按用途查找图片

默认皮肤的首页首屏用花纹和字标，手记、活动和来信页直接展示标题与内容。保留周年专题海报、主动投稿和活动原图，避免重复使用角色插画装饰栏目。默认皮肤预览使用原来的小花图标。曾用的手记、舞台和邮局插画保留在素材目录。节日包另见[圣诞插画与字体](christmas-assets.md)。

默认皮肤的首页拍立得、票根、分享预览、信册和周年页邮票使用 [feed.json](../public/data/feed.json) 已有的 B 站缩略图直链。拍立得为 2026-12-07，票根为 2026-11-16。图片变更时用链接文件名检索 `src/` 和 `content/`，同时检查各处裁切，默认皮肤的首页图片无法加载时显示条纹图案。圣诞皮肤的三张首页卡片改用[本站插画和邮票](christmas-assets.md)，素材入口在[皮肤清单](../src/skins.js)的 `chapters`。

下表是文件本身的像素尺寸。页面上的显示尺寸还取决于容器、断点和裁切规则。

| 素材 | 尺寸 | 使用位置与替换要点 |
| --- | --- | --- |
| [派大星留言配图](../content/guestbook/派大星-20261212/seaside.webp) | 1672 × 941 | 由来信生成器复制到 `public/guestbook-media/`，保留完整画幅。原竖版保存在本机 `references/` |
| [等信小狐狸](../public/skins/default/images/waiting-fox.webp) | 480 × 320 | 日常留言板暂无投稿时使用，保留透明背景 |
| [芙芙头像](../public/skins/default/images/nemu-portrait.webp) | 200 × 200 | B 站头像直链不可用时的本地备用插画 |
| [周年横图](../public/skins/default/images/anniversary-knit-wide.webp) | 1536 × 1024 | 周年页封面与分享图，左侧为标题留白 |
| [周年竖图](../public/skins/default/images/anniversary-knit-portrait.webp) | 858 × 1024 | 周年页宽度 ≤ 660px 时使用 |
| [桌宠三层图](../public/skins/default/fufu-pet/) | 每层 600 × 750 | `body.webp`、`eyes.webp`、`head.webp` 共用坐标系。保留透明边距和层间对齐 |

### 替换流程

1. 从 [images 目录](../public/skins/default/images/)找到原文件，并用文件名全仓库搜索引用。信册缩略图从 [信册目录](../content/letters/) 生成，生成后的 HTML 仅用于核对。
2. 文件名或比例变化时同步检查 `src`、`srcset`、`width`、`height`、替代文字和分享元信息。保留有意义的图片描述，纯装饰用空 `alt`。修改信册数据或组件后重跑 `npm run build`。
3. 在实际页面查看裁切。首页看 [home.css](../public/skins/default/home.css) 的 `.snapshot img` 与 `.stage img`，手记页看 [journal.css](../public/skins/default/journal.css) 的 `.entry-media img`，活动与来信看 [collections.css](../public/skins/default/collections.css) 的 `.event-picture img`、`.wish-image img` 和 `.stamp img`，周年页看 [archive.css](../public/skins/default/archive.css) 的 `.celebration-art` 和 `.cover-art`。重点检查人物眼睛、心形发夹、标题对比度和按钮可读性。
4. 手记与活动的部分缩略图来自 B 站，部分火漆印来自周年站。保留外部图片的 `referrerpolicy="no-referrer"`，检查图片加载失败时文字和链接仍可阅读。站点图标另见 [favicon.svg](../public/skins/default/favicon.svg)。
5. 芙芙的头像来自 [B 站主页](https://space.bilibili.com/3546844953054084)，页面直接加载 `/bfs/face/` 缩略图，由 [RemoteImage](../src/shared.jsx) 处理加载失败。换头像后需要手动核对手记资料、动态预览、周年页及 [信册数据](../content/letters/) 中的链接。活动专属邮票使用相应的动态配图。

## 元旦跨年花火

元旦皮肤的静态资源放在 [new-year-2027](../public/skins/new-year-2027/)。首页与换肤预览使用同一张 [1774 × 887 湖畔插画](../public/skins/new-year-2027/lake.webp)。小屏优先保留右下角的长椅。烟花、余烬、星光、邮票和原版桌宠的派对帽为独立 SVG。

游戏素材取自本机 `fmm-2027-new-year` 的《芙芙的跨年夜》。选用 `artifacts/stills/` 中没有调试界面的实机画面，经 FFmpeg 等比转成 960 × 540 WebP。只需本仓库中的副本即可构建博客。

| 游戏原文件 | 博客用途 |
| --- | --- |
| `midnight.jpg` | [首页游戏入口](../public/skins/new-year-2027/midnight.webp)，芙芙与零点烟花 |
| `town-show.jpg` | [活动纪事票根](../public/skins/new-year-2027/town-show.webp)，钟楼和爱心烟花 |
| `finale.jpg` | [活动纪事横幅](../public/skins/new-year-2027/finale.webp)，花园大屏 |
| `public/star.svg` | [像素爱心](../public/skins/new-year-2027/star.svg)，用于游戏入口与时光机 |

<details>
<summary>湖畔插画的内置 ImageGen 提示词</summary>

> Use case: illustration-story. Make a single full-bleed panoramic 2:1 landscape illustration for a cozy Japanese illustrated journal's New Year's Eve home page. Cinematic ultra-wide establishing shot, immersive and tender. A spectacular silent starry winter night above a tiny snow-covered lakeside hillside town. Crucial composition for web layout: the upper 70 percent of the entire image is deep clear ink indigo night sky, dark and open all across, especially the very center where a heading will later go. Subtle scattered twinkling pinprick stars, several small glinting gold four-point stars, very faint gauzy wisps at the edges only. No moon, no fireworks (will be animated separately), no milky way. Horizon very low, around y=78%. Far below across the bottom quarter, rich luminous blue-violet hills and a magical miniature European town, a charming snow-capped clock tower on the LEFT, honey-lit windows and twinkling streetlamps, warm reflections on dark water. Sparse feathery snow-dusted fir trees along far left and right edges, low warm glow on the horizon.
>
> On the snowy overlook in the lower RIGHT corner only, about x=82%, a small adorable chibi girl and her even smaller plump orange fox with a fluffy white tipped tail are sitting side by side on a wooden bench, seen from BEHIND, gazing up towards the left at the immense sky, backs to us. Girl has an iconic silhouette of fluffy candyfloss light pink long hair with slightly flipped outward side locks and one loopy stray hair at the crown, a tiny hollow raspberry heart barrette on the side, rosy red scarf blowing gently to the right, warm ivory winter coat, dark little boots. Amber glow of a little vintage lantern in the snow beside them, sparkling warm rimlight on her pink hair and fox. Keep this group on the right, their height about one third of canvas height, both heads fully in frame. No faces looking at camera. Charming warmth against the deep ultramarine. Fine handcrafted gouache and colored pencil on subtly grainy smooth paper, exquisite storybook anime background painting, delicate detailed brushstrokes, layered depth, saturated jewel blues and purples with glowing apricot contrasts, high quality art print. The scene spans edge to edge. Absolutely no lettering, numerals, watermark, UI, frame or border.

</details>

## 字体与署名

| 字体文件 | CSS 字体名 | 入口 |
| --- | --- | --- |
| [journal-headings.ttf](../public/skins/default/fonts/journal-headings.ttf) | `Journal Serif` | `journal.css`，手记及共用布局的中文标题 |
| [poster-serif.woff2](../public/skins/default/fonts/poster-serif.woff2) | `Nemu Poster` | [archive.css](../public/skins/default/archive.css)，周年页面 |
| [celebration-glyphs.woff2](../public/skins/default/fonts/celebration-glyphs.woff2) | `Nemu Celebration Glyphs` | `archive.css`，仅为「快乐！」指定字符范围 |

项目使用 Noto Serif SC 子集。换标题后，先在浏览器检查实际渲染字体和断行。子集没有覆盖的文字会使用后备字体。花笺画布另有自己的字体列表，修改页面 CSS 后还要核对 [card.js](../src/card.js) 导出的 PNG。

保留字体随附的 [OFL.txt](../public/skins/default/fonts/OFL.txt)。[MITNC-1.0 许可证](../LICENSE)适用于网页代码。使用角色参考、插画、原文、视频、投稿和外站素材时，分别核对来源及可公开范围。

## 角色参考

芙眠眠形象参考图的本地目录为 `references/芙眠眠形象/`，包含正面、背面及发型细节。[.gitignore](../.gitignore) 已忽略根目录下的 `references/`，新克隆的仓库可能没有原图。预览网站只需 `public/` 中的成品。

<details>
<summary>博客封面的生成提示词</summary>

内置 ImageGen 使用正面参考图 `references/芙眠眠形象/1.png` 绘制了[桌面封面](../public/skins/default/images/journal-desk.webp)。[手机封面](../public/skins/default/images/journal-desk-mobile.webp)和[备用头像](../public/skins/default/images/nemu-portrait.webp)使用同一张画的不同裁切。

> Use case: illustration-story, a brand-new picture-book cover for a Chinese fan journal. Image 1 is Nemu's character identity reference only. Keep her candyfloss light pink long hair, feathered/flipped side locks, double looping ahoge at crown, recognizable hollow rose-pink heart hairclip above her viewer-right eye with two tiny pins just below, mint-green viewer-left iris and raspberry-pink viewer-right iris. Redesign her in a truly adorable compact super-deformed chibi collectible-stationery illustration style, big round head, small mitten-like hands, plump rosy cheeks, little open smile, both warm sparkling eyes visible. Modest fully clothed outfit: ivory round-neck blouse, oversize pink and cream gingham cardigan, small pink ribbon. She is excitedly drawing in her open illustrated diary, one hand holding a strawberry-topped pencil upright beside her cheek, with the other she steadies the open notebook. A tiny ginger fox plush with pointy ears and a cream muzzle peeks shyly over the desk at far right. Finely crafted hand-drawn Japanese colored pencil and matte gouache children's book art printed on gently textured paper, precise warm-brown ink contour, cream highlights, plant greens, raspberry pink and apricot. A cozy bamboo-green sash window, a few big daisy blossoms, sunny hanging leaves, a strawberry milk mug and washi tape on an oak tabletop. Landscape extra-wide panoramic 2.4:1 banner, head and silhouette clearly visible around 72 percent from the left, face center at 70 percent across, 43 percent down. Frame character from above the hair tuft to the desktop and her hands, keep safe top margin for crop. Keep the leftmost 38 percent a softly lit pale cream wall with only subtle dappled diagonal sunlight, for a website headline overlaid later. Crisp lively character expression, recognizable even as a small avatar. A warm handmade diary vibe with a few tiny heart doodles around her only. Edge-to-edge illustration, no writing or letters anywhere, no watermark, no speech bubbles, no interface, no borders.

</details>

<details>
<summary>新页面题图的生成提示词</summary>

内置 ImageGen 以[手记封面](../public/skins/default/images/journal-desk-mobile.webp)为角色和画风参考。两张图共用以下开头，各自追加场景描述。

> Use case: illustration-story. Create one VERY WIDE horizontal 3:1 banner for a Japanese stationery style illustrated fan blog. Use the reference to keep EXACTLY the same fluffy round chibi pink-haired Nemu, especially her mint-green eye on viewer's left, raspberry pink eye on viewer's right, looped strand above the hair, hollow raspberry heart clip and tiny two pins above her pink eye, and the little orange fox plush. Keep the same warm colored pencil outlines and matte watercolor/gouache picture-book print grain on washi, warm delicate edges, expressive face. Recompose for a new scene. Full bleed. No text or typography or letters anywhere, no graphic frame or interface, no written marks. Reserve LEFT 35 percent as quiet near-empty, very pale ivory paper background, fading into the scene, for later title overlay. Concentrate character and detail at right two thirds, with her face near 67% across, complete head visible and space above the hair tuft. Cropped in at waist.

[活动纪事](../public/skins/default/images/events-stage.webp)

> Scene: Nemu shines on a tiny theater stage with sage velvet side curtains and a single looping strand of triangle bunting, little golden four-point paper stars and pink ribbons, a handful of confetti, in warm rosy spotlight. She is smiling delightfully with an open mouth, wearing an adorable fully clothed flouncy cherry pink stage dress with puff sleeves, cream lace and a big bow at the collar, holding a tiny silver and pink microphone and waving her other hand to the audience. Orange fox plush wearing a little paper party hat clapping at far right. Merry, colorful and intimate, diary watercolor, pale pistachio cream and coral pink.

[芙妮宝来信](../public/skins/default/images/letters-post.webp)

> Scene: the delight of getting mail. A cozy wooden cottage post office desk with a little vintage red mailbox and greenery at right. Nemu in the same pink gingham cardigan and cream blouse holding up a single open pale pink heart-sealed envelope and admiring it, tender gentle smile, with a little painted heart floating above the envelope. Several differently colored envelopes tied with baker's twine and some daisies and stamps on the desk. Tiny ginger fox plush wearing a cute navy mail carrier cap peeks in from the far right carrying a little white envelope in its mouth. Soft blush and buttery white pink tones, warm evocative hand-drawn picture book mood.

</details>

## 留言配图与等信插画

以下三张插画由内置 ImageGen 生成。海边横图用于派大星的留言，竖图保留作本地参考，小狐狸只在没有日常留言时显示。

<details>
<summary>海边横图的生成提示词</summary>

> Use case: illustration-story. Create a single new finished, borderless 16:9 horizontal key visual for the opening scene of a Chinese virtual streamer's personal fan website. High-budget cinematic Japanese animation illustration with exquisite light, tender classic picture-book watercolor texture and fine colored pencil linework. Use the supplied first image ONLY as character identity model. The camera is outside in a windswept high field of small white cosmos flowers and blush wildflowers over a sparkling ocean. Just before sunset a warm sun on the LEFT low horizon sends a path of light across the calm turquoise sea. Sculptural towering soft pink, peach and cream glowing clouds rise on the right, graduating into a clear turquoise blue sky above, a hint of headland at the horizon. In the RIGHT half of the canvas only, large elegant waist-up close medium portrait of one adult young woman Nemu, looking toward us over her shoulder with a small sweet smile and wide luminous heterochromic eyes. Her face center near x=72%, y=38%, face itself should fill at least 24% of the picture height, ample air above her head. She has silky long pale candy-floss pink hair, flipped side tufts, double loop ahoge, hollow glossy rose-pink HEART barrette with two tiny parallel pins below it on the viewer RIGHT of her bangs. Irises mint green on viewer left and deep raspberry pink on viewer right. Retro cream blouse with delicate gathered high collar and a soft pink ribbon bow, pale rose cardigan, sleeves. She hugs a beautiful dark sage clothbound journal with ribbon bookmark and gold botanical filigree against her chest. Wind carries her hair and loose ribbons outward to the right edge, golden sunlight along the strands. A few delicate white petals in the air. Foreground flowers frame the very bottom. Inviting, nostalgic, luminous, a slightly bittersweet summer memory. Gorgeous tasteful color separation, richly detailed soft shadows, fashion editorial silhouette, stunning richly painted atmospheric depth like a fine art print. COMPOSITION IS CRUCIAL: leave the left 45% quiet and luminous for dark HTML text added later, with pale buttercream peach sky, subtle wisps high above, distant ocean and calm visible horizon at 65%. Never put the girl, hands, journal or a large object on the left half. Continuous detailed scenery edge to edge. No literal divider or vignette. No text, no logos, no letters or stamps, no borders, no UI. No chibi, no animal ears, no other characters.

</details>

<details>
<summary>海边竖图的生成提示词</summary>

> Use case: identity-preserve. Recompose the supplied existing illustration of Nemu with the green journal on the left side of her body into a beautiful VERTICAL 9:16 phone wallpaper, for a website with HTML headline overlay at upper left. Show exactly the same character, appearance, expression, palette, moment and painterly cinematic style, her tiny smile, mint eye viewer left, raspberry eye viewer right, heart hairclip and two small pins viewer right and looped ahoge, rose cardigan cream blouse with pink bow, journal hugged to her chest. Change only the layout for tall portrait: pull back a little, her entire head, air above ahoge. Her face is prominent with its CENTER at x=67%, y=57% of the canvas height, the crown of her head starts just below the 36% mark. Her torso sits at bottom right, foreground flowers along bottom, journal in bottom third, the sun and turquoise sea on left at y=72%. Hair streaming right. The top 35 percent of the canvas must be only luminous pale blue to pale cream-peach open sky, soft watercolor clouds at the edges, to place dark text onto later. Create really big airy empty space for that text in the upper left and upper center. Softly glowing daylight, summery, sparkling dreamy ocean light, preserve delicate warmth. Full bleed edge-to-edge finished art. No text or marks, no border, no interface, no additional characters.

</details>

<details>
<summary>等信小狐狸的生成提示词</summary>

> Use case: illustration-story. New spot illustration for the empty state of a handwritten fan guestbook. Wide horizontal compact composition at least 3:2 aspect ratio. Image 1 is a style reference and reference for the little orange fox mail mascot at far right ONLY. Draw the same tiny plump ginger and cream fox wearing a slightly oversized navy postman's cap with a gold envelope badge, chin and both small paws resting on one large sealed ivory envelope with a blush pink heart-shaped wax seal. The fox has an exquisitely fluffy curled tail with white tip to the right, rosy cheeks, big shiny brown eyes gazing up hopefully, and is patiently waiting for the very first message. A single little pink heart floats above its head, two little daisies near the paws. Sweet, high-end Japanese illustrated stationery, fine colored pencil linework and gentle gouache washes, warm and expressive, simple unmistakable silhouette even at a small size. Show the entire fox and tail in frame with comfortable margin on all sides. Transparent background with clean edges. Only fox, envelope, cap, heart and small flowers. No other scenery, people, window, character, text, mailbox, border, typography, drop shadow or flat background.

</details>
