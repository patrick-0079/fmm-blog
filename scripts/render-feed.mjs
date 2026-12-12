import { readFile, writeFile } from "node:fs/promises";

const labels = { dynamic: "动态摘录", video: "纪念视频" };
const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
});
const escapes = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => escapes[char]);
const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;

function publicUrl(value, domains) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.port ||
      !domains.some((domain) => url.hostname === domain || url.hostname.endsWith(`.${domain}`))) {
    throw new Error(`不支持的公开链接：${value}`);
  }
  return escape(url.href);
}

export function timestampOf(iso) {
  if (typeof iso !== "string" || !/^(?!0000)\d{4}-\d{2}-\d{2}(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(iso)) {
    throw new Error(`请指定日期或含时区的时间戳：${iso}`);
  }
  // Check the written calendar day before applying its timezone offset.
  const day = iso.slice(0, 10);
  const timestamp = Date.parse(iso === day ? `${day}T00:00:00+08:00` : iso);
  if (!Number.isFinite(timestamp) || new Date(day).toISOString().slice(0, 10) !== day) {
    throw new Error(`无效的日期：${iso}`);
  }
  if (dateFormat.format(timestamp) > dateFormat.format()) throw new Error(`请核对未来的手记日期：${iso}`);
  return timestamp;
}

function readItem(item) {
  if (item.type === "video" && (typeof item.occasion !== "string" || !item.occasion.trim())) {
    throw new Error(`手记只收录纪念视频。请在 occasion 注明纪念事项，或移除普通投稿（${item.id}）。`);
  }
  const content = item.type === "video" ? item.title : item.excerpt;
  if (typeof item.id !== "string" || !item.id.trim()) throw new Error("手记 ID 必须是非空字符串。");
  if (!Object.hasOwn(labels, item.type) || typeof content !== "string" || !content.trim()) {
    throw new Error(`缺少手记类型、原文摘录、视频原标题或 ID：${item.id ?? "未知"}`);
  }
  return { ...item, timestamp: timestampOf(item.publishedAt) };
}

function renderItem(item, author) {
  const day = dateFormat.format(item.timestamp);
  const [year, month, date] = day.split("-");
  const image = item.image
    ? `<img src="${publicUrl(item.image, ["hdslb.com", "biliimg.com"])}" alt="${escape(item.imageAlt || "")}" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
    : "";
  const url = publicUrl(item.url, ["bilibili.com", "b23.tv"]);
  const body = item.type === "video"
    ? `<h3>${escape(item.title)}</h3>`
    : `<blockquote cite="${url}">${escape(item.excerpt)}</blockquote>`;
  return `          <article class="entry-card" data-type="${item.type}" data-month="${day.slice(0, 7)}">
            <a href="${url}">
              <div class="entry-media">
                <span class="entry-dateline" aria-hidden="true"><small>${months[Number(month) - 1]} · ${year}</small><b>${date}</b>${icon("flower")}</span>${image}
              </div>
              <div class="entry-copy">
                <div class="entry-meta"><span class="type">${icon(item.type === "video" ? "video" : "feather")}${labels[item.type]}</span><time datetime="${escape(item.publishedAt)}">${icon("calendar")}${day.replaceAll("-", ".")}</time><span class="entry-author">${escape(author)}</span></div>
                ${body}
                <span class="entry-read">${item.type === "video" ? "观看视频" : "阅读原动态"} ${icon("out")}</span>
              </div>
            </a>
          </article>`;
}

function replaceLabel(html, id, label) {
  const marker = new RegExp(`(<(span|small|p)\\b[^>]*\\bid="${id}"[^>]*>)[^<]*(</\\2>)`, "g");
  if ([...html.matchAll(marker)].length !== 1) throw new Error(`首页需要一个 ${id} 元素。`);
  return html.replace(marker, (_, start, tag, end) => start + label + end);
}

export function renderFeed(feed, page) {
  if (!Array.isArray(feed.items) || !feed.items.length) throw new Error("快照中没有可收录的手记。");
  const items = feed.items.map(readItem).sort((a, b) => b.timestamp - a.timestamp);
  if (new Set(items.map(item => item.id)).size !== items.length) throw new Error("快照含重复的手记 ID。");
  const entries = items.map(item => renderItem(item, feed.author.name)).join("\n");
  const markers = /(<!-- feed:start -->)[\s\S]*?(^[ \t]*<!-- feed:end -->)/m;
  if (!markers.test(page) || page.split("<!-- feed:start -->").length !== 2 ||
      page.split("<!-- feed:end -->").length !== 2) throw new Error("首页需要一对手记标记。");
  const collectedDay = dateFormat.format(timestampOf(feed.updatedAt)).replaceAll("-", ".");
  let nextPage = page.replace(markers, (_, start, end) => `${start}\n${entries}\n${end}`);
  nextPage = replaceLabel(nextPage, "entry-count", `共 ${items.length} 篇`);
  return replaceLabel(nextPage, "feed-collected", `整理于 ${collectedDay}`);
}

if (import.meta.main) {
  const dataFile = new URL("../public/data/feed.json", import.meta.url);
  const pageFile = new URL("../public/index.html", import.meta.url);
  const feed = JSON.parse(await readFile(dataFile, "utf8"));
  const page = await readFile(pageFile, "utf8");
  const nextPage = renderFeed(feed, page);
  if (nextPage !== page) await writeFile(pageFile, nextPage, "utf8");
  console.log(`已生成 ${feed.items.length} 条手记。`);
}
