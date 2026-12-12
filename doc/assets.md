# 图片、字体与角色参考

[文档索引](README.md) · [周年花笺与桌宠](interactions.md)

## 按用途查找图片

下表是文件本身的像素尺寸。页面上的显示尺寸还取决于容器、断点和裁切规则。

| 素材 | 尺寸 | 使用位置与替换要点 |
| --- | --- | --- |
| [手记桌面封面](../public/images/journal-desk.webp) | 1800 × 750 | 首页主图和 `og:image`。人物靠右，左侧留出标题与按钮的位置 |
| [手记手机封面](../public/images/journal-desk-mobile.webp) | 900 × 470 | 首页 `picture` 在宽度 ≤ 620px 时选用。检查标题、发梢与手账是否完整 |
| [芙芙头像](../public/images/nemu-portrait.webp) | 200 × 200 | 首页简介和部分信册的邮票。预览圆形、竖版两种裁切 |
| [活动题图](../public/images/events-stage.webp)、[来信题图](../public/images/letters-post.webp) | 各 1620 × 540 | 活动和来信首页。窄屏会改变图文布局，详情页沿用来信首页的分享图 |
| [周年横图](../public/images/anniversary-knit-wide.webp) | 1536 × 1024 | 周年海报、分享图和首页侧栏纪念册入口，检查每一处的构图 |
| [周年竖图](../public/images/anniversary-knit-portrait.webp) | 858 × 1024 | 周年页宽度 ≤ 660px 时使用，亦作一周年信册邮票 |
| [桌宠三层图](../public/fufu-pet/) | 每层 600 × 750 | `body.webp`、`eyes.webp`、`head.webp` 共用坐标系。保留透明边距和层间对齐 |

### 替换流程

1. 从 [images 目录](../public/images/)找到原文件，并用文件名全仓库搜索引用。信册缩略图从 [letters.json](../content/letters.json) 生成，生成后的 HTML 仅用于核对。
2. 文件名或比例变化时同步检查 `src`、`srcset`、`width`、`height`、替代文字和分享元信息。保留有意义的图片描述，纯装饰用空 `alt`。修改信册数据或来信页模板后重跑 `node scripts/render-letters.mjs`。
3. 在实际页面查看裁切。首页看 [journal.css](../public/journal.css) 的 `.cover-art` 和 `.archive-card img`，活动与来信看 [collections.css](../public/collections.css) 的 `.collection-cover img` 和 `.stamp img`，周年页看 [celebration.css](../public/celebration.css) 的 `.celebration-art`。重点检查人物眼睛、心形发夹、标题对比度和按钮可读性。
4. 手记与活动的部分缩略图来自 B 站，部分火漆印来自周年站。保留外部图片的 `referrerpolicy="no-referrer"`，检查图片加载失败时文字和链接仍可阅读。站点图标另见 [favicon.svg](../public/favicon.svg)。

## 字体与署名

| 字体文件 | CSS 字体名 | 入口 |
| --- | --- | --- |
| [journal-headings.ttf](../public/fonts/journal-headings.ttf) | `Journal Serif` | `journal.css`，手记及共用布局的中文标题 |
| [poster-serif.woff2](../public/fonts/poster-serif.woff2) | `Nemu Poster` | [archive.css](../public/anniversary/archive.css)，周年页面 |
| [celebration-glyphs.woff2](../public/fonts/celebration-glyphs.woff2) | `Nemu Celebration Glyphs` | `celebration.css`，仅为「快乐！」指定字符范围 |

项目使用 Noto Serif SC 子集。换标题后，先在浏览器检查实际渲染字体和断行。子集没有覆盖的文字会使用后备字体。花笺画布另有自己的字体列表，修改页面 CSS 后还要核对 [card.js](../public/card.js) 导出的 PNG。

保留字体随附的 [OFL.txt](../public/fonts/OFL.txt)。[MIT 许可证](../LICENSE)适用于网页代码。使用角色参考、插画、原文、视频、投稿和外站素材时，分别核对来源及可公开范围。

## 角色参考

芙眠眠形象参考图的本地目录为 `references/芙眠眠形象/`，包含正面、背面及发型细节。[.gitignore](../.gitignore) 已忽略根目录下的 `references/`，新克隆的仓库可能没有原图。预览网站只需 `public/` 中的成品。

<details>
<summary>博客封面的生成提示词</summary>

内置 ImageGen 使用正面参考图 `references/芙眠眠形象/1.png` 绘制了[桌面封面](../public/images/journal-desk.webp)。[手机封面](../public/images/journal-desk-mobile.webp)和[侧栏头像](../public/images/nemu-portrait.webp)使用同一张画的不同裁切。

> Use case: illustration-story, a brand-new picture-book cover for a Chinese fan journal. Image 1 is Nemu's character identity reference only. Keep her candyfloss light pink long hair, feathered/flipped side locks, double looping ahoge at crown, recognizable hollow rose-pink heart hairclip above her viewer-right eye with two tiny pins just below, mint-green viewer-left iris and raspberry-pink viewer-right iris. Redesign her in a truly adorable compact super-deformed chibi collectible-stationery illustration style, big round head, small mitten-like hands, plump rosy cheeks, little open smile, both warm sparkling eyes visible. Modest fully clothed outfit: ivory round-neck blouse, oversize pink and cream gingham cardigan, small pink ribbon. She is excitedly drawing in her open illustrated diary, one hand holding a strawberry-topped pencil upright beside her cheek, with the other she steadies the open notebook. A tiny ginger fox plush with pointy ears and a cream muzzle peeks shyly over the desk at far right. Finely crafted hand-drawn Japanese colored pencil and matte gouache children's book art printed on gently textured paper, precise warm-brown ink contour, cream highlights, plant greens, raspberry pink and apricot. A cozy bamboo-green sash window, a few big daisy blossoms, sunny hanging leaves, a strawberry milk mug and washi tape on an oak tabletop. Landscape extra-wide panoramic 2.4:1 banner, head and silhouette clearly visible around 72 percent from the left, face center at 70 percent across, 43 percent down. Frame character from above the hair tuft to the desktop and her hands, keep safe top margin for crop. Keep the leftmost 38 percent a softly lit pale cream wall with only subtle dappled diagonal sunlight, for a website headline overlaid later. Crisp lively character expression, recognizable even as a small avatar. A warm handmade diary vibe with a few tiny heart doodles around her only. Edge-to-edge illustration, no writing or letters anywhere, no watermark, no speech bubbles, no interface, no borders.

</details>

<details>
<summary>新页面题图的生成提示词</summary>

内置 ImageGen 以[手记封面](../public/images/journal-desk-mobile.webp)为角色和画风参考。两张图共用以下开头，各自追加场景描述。

> Use case: illustration-story. Create one VERY WIDE horizontal 3:1 banner for a Japanese stationery style illustrated fan blog. Use the reference to keep EXACTLY the same fluffy round chibi pink-haired Nemu, especially her mint-green eye on viewer's left, raspberry pink eye on viewer's right, looped strand above the hair, hollow raspberry heart clip and tiny two pins above her pink eye, and the little orange fox plush. Keep the same warm colored pencil outlines and matte watercolor/gouache picture-book print grain on washi, warm delicate edges, expressive face. Recompose for a new scene. Full bleed. No text or typography or letters anywhere, no graphic frame or interface, no written marks. Reserve LEFT 35 percent as quiet near-empty, very pale ivory paper background, fading into the scene, for later title overlay. Concentrate character and detail at right two thirds, with her face near 67% across, complete head visible and space above the hair tuft. Cropped in at waist.

[活动纪事](../public/images/events-stage.webp)

> Scene: Nemu shines on a tiny theater stage with sage velvet side curtains and a single looping strand of triangle bunting, little golden four-point paper stars and pink ribbons, a handful of confetti, in warm rosy spotlight. She is smiling delightfully with an open mouth, wearing an adorable fully clothed flouncy cherry pink stage dress with puff sleeves, cream lace and a big bow at the collar, holding a tiny silver and pink microphone and waving her other hand to the audience. Orange fox plush wearing a little paper party hat clapping at far right. Merry, colorful and intimate, diary watercolor, pale pistachio cream and coral pink.

[芙妮宝来信](../public/images/letters-post.webp)

> Scene: the delight of getting mail. A cozy wooden cottage post office desk with a little vintage red mailbox and greenery at right. Nemu in the same pink gingham cardigan and cream blouse holding up a single open pale pink heart-sealed envelope and admiring it, tender gentle smile, with a little painted heart floating above the envelope. Several differently colored envelopes tied with baker's twine and some daisies and stamps on the desk. Tiny ginger fox plush wearing a cute navy mail carrier cap peeks in from the far right carrying a little white envelope in its mouth. Soft blush and buttery white pink tones, warm evocative hand-drawn picture book mood.

</details>
