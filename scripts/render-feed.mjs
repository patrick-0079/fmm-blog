import { mkdir, writeFile } from "node:fs/promises";
import { renderPage } from "./prerender.mjs";
import { readJournal } from "./content-store.mjs";
import { labels } from "../src/collections.js";

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
});
function publicUrl(value, domains) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.port ||
      !domains.some((domain) => url.hostname === domain || url.hostname.endsWith(`.${domain}`))) {
    throw new Error(`不支持的公开链接：${value}`);
  }
  return url.href;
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

// 标题只能提示风险。选稿时仍要看作品本身，不能仅凭纪念事项放行。
export function checkVideo(item) {
  if (typeof item.occasion !== "string" || !item.occasion.trim()) {
    throw new Error(`手记只收录纪念视频。请在 occasion 注明纪念事项，或移除普通投稿（${item.id}）。`);
  }
  const title = item.title.normalize("NFKC").replace(/[\s._·-]/g, "");
  if (/as(?:mr|rm)/i.test(title)) {
    throw new Error(`原始 ASMR 投稿一律不收录。请核实视频内容，拿不准时先询问用户（${item.id}）。`);
  }
}

// 仅展示已结束的单选投票。保留原站公布的比例，不从四舍五入后的比例推算票数。
export function readPoll(type, poll) {
  if (type !== "dynamic" || !Number.isSafeInteger(poll?.participants) || poll.participants < 1 ||
      !Array.isArray(poll.options) || poll.options.length < 2) {
    throw new Error("请核对动态投票的参与人数和选项");
  }
  const options = poll.options.map(option => {
    const { label, percent } = option ?? {};
    if (typeof label !== "string" || !label.trim() || !Number.isFinite(percent) || percent < 0 || percent > 100) {
      throw new Error("请核对投票选项和百分比");
    }
    return { label, percent };
  });
  const total = options.reduce((sum, option) => sum + option.percent, 0);
  if (Math.abs(total - 100) > .05 * options.length + 1e-6) throw new Error("投票百分比之和有误");
  return { participants: poll.participants, options };
}

function readItem(item) {
  const content = item.type === "video" ? item.title : item.excerpt;
  if (typeof item.id !== "string" || !item.id.trim()) throw new Error("手记 ID 必须是非空字符串。");
  if (item.type === "all" || !Object.hasOwn(labels, item.type) || typeof content !== "string" || !content.trim()) {
    throw new Error(`缺少手记类型、原文摘录、视频原标题或 ID：${item.id ?? "未知"}`);
  }
  if (item.type === "video") checkVideo(item);
  else if (/^\/video\//i.test(new URL(item.url).pathname) || /^BV[0-9a-z]+$/i.test(item.id)) {
    throw new Error(`视频不能作为文字动态收录（${item.id}）。`);
  }
  const poll = item.poll === undefined ? undefined : readPoll(item.type, item.poll);
  timestampOf(item.publishedAt);
  const url = publicUrl(item.url, ["bilibili.com", "b23.tv"]);
  const image = item.image ? publicUrl(item.image, ["hdslb.com", "biliimg.com"]) : undefined;
  return { ...item, poll, url, image };
}

export function renderFeed(feed, page) {
  if (!Array.isArray(feed.items) || !feed.items.length) throw new Error("快照中没有可收录的手记。");
  if (page != null && (page.split("<!-- feed:start -->").length !== 2 ||
      page.split("<!-- feed:end -->").length !== 2)) throw new Error("手记页需要一对手记标记。");
  const items = feed.items.map(readItem);
  if (new Set(items.map(item => item.id)).size !== items.length) throw new Error("快照含重复的手记 ID。");
  timestampOf(feed.updatedAt);
  return renderPage("/journal/", { ...feed, items });
}

export async function generateJournal() {
  const { feed } = await readJournal();
  const html = renderFeed(feed);
  await mkdir("public/data", { recursive: true });
  const json = JSON.stringify(feed, null, 2) + "\n";
  await writeFile("public/data/feed.json", json, "utf8");
  await mkdir("public/journal", { recursive: true });
  await writeFile("public/journal/index.html", html, "utf8");
  console.log("已生成 " + feed.items.length + " 条手记。");
}

if (import.meta.main) await generateJournal();
