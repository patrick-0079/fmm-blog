// 在仓库根目录运行 node skills/update-fufu-feed/scripts/verify-page.mjs。
// 只在内存中核对，不写入文件，也不联网检查 B 站原文。
import { isDeepStrictEqual } from "node:util";
import { readJournal } from "../../../scripts/content-store.mjs";
import { readFile } from "node:fs/promises";
import { renderFeed, timestampOf } from "../../../scripts/render-feed.mjs";

// 先逐项核对字段，便于定位具体错误。必须只命中一次，避免重复节点中只有一份正确。
function one(text, pattern, label) {
  const matches = [...text.matchAll(pattern)];
  if (matches.length !== 1) throw new Error(`${label} 应有 1 处，实际有 ${matches.length} 处。`);
  return matches[0];
}

function check(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(`${label} 不一致。应为 ${JSON.stringify(expected)}，实际为 ${JSON.stringify(actual)}。`);
  }
}

// 与页面源码比对时先转义预期值。这样能区分原文里的字面量 &amp; 和 &，
// 也能检查网址中多个参数之间的 &。统一换行以兼容 Windows 的签出设置。
function escaped(text) {
  return text.replace(/\r\n/g, "\n").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

// 仅日期的条目按北京时间零点排序。有时区时先比较真实时刻，再换算
// 北京日期。直接截取前十位会把 05-31T16:00:00Z 错放到五月。
const calendar = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
});
const monthName = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Shanghai", month: "short" });

function verifyCard(card, item, time, author) {
  // 属性只从指定标签取值，防止引用地址或 SVG 图标的 href 被当成卡片链接。
  const attr = (tag, name) => one(tag, new RegExp(`\\s${name}="([^"]*)"`, "g"), name)[1];
  const article = one(card, /<article\b[^>]*>/g, "卡片")[0];
  check(attr(article, "class"), "entry-card", "卡片样式类");
  check(attr(article, "data-type"), item.type, "筛选类型");
  const video = item.type === "video";
  const label = one(card, /<span class="type">(?:<svg\b[^>]*>.*?<\/svg>)?([^<]*)<\/span>/gs, "类型文字");
  check(label[1], video ? "纪念视频" : "动态摘录", "类型文字");
  check(one(card, /<span class="entry-author">([^<]*)<\/span>/g, "作者")[1], escaped(author), "作者");

  const day = calendar.format(time);
  check(attr(article, "data-month"), day.slice(0, 7), "筛选月份");
  const date = one(card, /(<time\b[^>]*>)(?:<svg\b[^>]*>.*?<\/svg>)?([^<]*)<\/time>/gs, "发布时间");
  check(attr(date[1], "datetime"), item.publishedAt, "发布时间");
  check(date[2], day.replaceAll("-", "."), "北京时间");
  // 图片下载失败也会露出日期页，因此有图时同样要核对月份和日号。
  const dateline = one(card, /<small>([^<]*)<\/small>\s*<b>([^<]*)<\/b>/g, "日期页");
  check(dateline[1], `${monthName.format(time).toUpperCase()} · ${day.slice(0, 4)}`, "日期页年月");
  check(dateline[2], day.slice(8), "日期页日号");

  const url = escaped(new URL(item.url).href);
  check(attr(one(card, /<a\b[^>]*>/g, "原文链接")[0], "href"), url, "原文链接或卡片顺序");
  const body = one(card, /<(blockquote|h2)\b([^>]*)>([^<]*)<\/\1>/g, "正文");
  check(body[1], video ? "h2" : "blockquote", "正文标签");
  if (!video) check(attr(body[2], "cite"), url, "摘录出处");
  check(body[3], escaped(video ? item.title : item.excerpt), video ? "视频原标题" : "动态原句");

  const images = [...card.matchAll(/<img\b[^>]*>/g)];
  check(images.length, item.image ? 1 : 0, "配图数量");
  if (item.image) {
    check(attr(images[0][0], "src"), escaped(new URL(item.image).href), "图片地址");
    check(attr(images[0][0], "alt"), escaped(item.imageAlt || ""), "图片描述");
  }
}

/** 可直接传入尚未写入磁盘的对象和 HTML。成功返回统计，失败抛出带位置的错误。 */
export function verifyPage(feed, html) {
  if (!Array.isArray(feed?.items) || !feed.items.length) throw new Error("没有可核对的手记。");
  html = html.replace(/\r\n/g, "\n");
  const start = one(html, /<!-- feed:start -->/g, "手记开始标记");
  const end = one(html, /<!-- feed:end -->/g, "手记结束标记");
  if (start.index >= end.index) throw new Error("手记起止标记顺序错误。");
  const region = html.slice(start.index + start[0].length, end.index);
  const pattern = /<article\b[^>]*>[\s\S]*?<\/article>/g;
  const cards = region.match(pattern) || [];
  if (region.replace(pattern, "").trim()) throw new Error("手记生成区有残缺的卡片或额外内容。");
  check(cards.length, feed.items.length, "生成区卡片数量");

  // 排序时不改动调用方传入的数据。同一时刻按原数组顺序排列。
  const sorted = feed.items.map(item => ({ item, time: timestampOf(item.publishedAt) }))
    .sort((a, b) => b.time - a.time);
  sorted.forEach(({ item, time }, index) => {
    try {
      verifyCard(cards[index], item, time, feed.author.name);
    } catch (error) {
      throw new Error(`第 ${index + 1} 张卡片（${item.id}）${error.message}`, { cause: error });
    }
  });

  // 这两个数字在标记之外，单独检查，防止只替换了卡片、遗漏页头和页尾。
  const collected = calendar.format(timestampOf(feed.updatedAt));
  for (const [id, expected] of [
    ["entry-count", `共 ${cards.length} 篇`],
    ["feed-collected", `整理于 ${collected.replaceAll("-", ".")}`],
  ]) {
    const label = new RegExp(`<(small|span|p)\\b[^>]*\\sid="${id}"[^>]*>([^<]*)</\\1>`, "g");
    check(one(html, label, id)[2], expected, id);
  }
  // 无新增也要检查不会直接出现在卡片上的约束，如纪念事项和链接域名。
  // 按实际模板重建，发现上面逐项比对未覆盖的手工修改，兼容 Git 的换行转换。
  if (renderFeed(feed, html).replaceAll("\r\n", "\n") !== html) {
    throw new Error("手记页生成区与现有数据或模板不同，请先比对并保留手工修改。");
  }
  return { count: cards.length, collected };
}

// 只有作为命令直接运行时才读取工作区。其他脚本导入 verifyPage 不会触发 I/O。
if (import.meta.main) {
  try {
    const [json, html] = await Promise.all([
      readFile("public/data/feed.json", "utf8"), readFile("public/journal/index.html", "utf8"),
    ]);
    const { feed } = await readJournal();
    if (!isDeepStrictEqual(feed, JSON.parse(json))) throw new Error("手记目录与 feed.json 不一致，请先核对源文件和构建结果");
    const { count, collected } = verifyPage(feed, html);
    console.log(`手记页与数据一致，共 ${count} 篇，整理于 ${collected}。`);
  } catch (error) {
    console.error(`手记页核对失败：${error.message}`);
    process.exitCode = 1;
  }
}
