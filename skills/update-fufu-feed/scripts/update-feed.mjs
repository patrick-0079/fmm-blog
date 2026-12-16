/**
 * 在 fmm-blog 根目录运行。无参数检查现有手记，带候选 JSON 数组预演更新，
 * 只有额外传入 --write 才会写入本地数据和手记页。默认检查旧链接；日常增量用 --skip-existing-link-audit。
 * 选文、原文核实和异常页面复核由编辑完成。这里不登录、不发布，也不删除旧稿。
 */
import { link, mkdtemp, readFile, rename, rm, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { journalOrder, journalMeta, journalPath, readJournal } from "../../../scripts/content-store.mjs";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { checkVideo, readPoll, renderFeed, timestampOf } from "../../../scripts/render-feed.mjs";
import { auditAndReport, publicUrl } from "./audit-links.mjs";
import { verifyPage } from "./verify-page.mjs";

const dataPath = "public/data/feed.json";
const pagePath = "public/journal/index.html";
const renderSources = [
  "scripts/render-feed.mjs", "scripts/content-store.mjs", "scripts/prerender.mjs", "src/App.jsx", "src/shared.jsx",
  "src/Icons.jsx", "src/Journal.jsx", "src/collections.js", "src/meta.json",
].map(file => new URL("../../../" + file, import.meta.url));
const read = path => readFile(path, "utf8");
const beijing = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
});

// 只用字符串处理原站 ID。将常见动态分享入口和视频入口归到同一作品，去掉跟踪参数。
// 不猜测尚未展开的短链落点，先通过正常页面核准最终作品与作者。
function source(value) {
  const { hostname, pathname } = publicUrl(value);
  if (!/(^|\.)bilibili\.com$/.test(hostname)) return null;
  const dynamic = hostname === "t.bilibili.com" ? /^\/(\d+)\/?$/.exec(pathname)
    : /^\/(?:opus|dynamic)\/(\d+)\/?$/.exec(pathname);
  if (dynamic) return { id: dynamic[1], type: "dynamic", url: "https://www.bilibili.com/opus/" + dynamic[1] };
  const video = /^\/video\/(BV[0-9A-Za-z]+)\/?$/.exec(pathname);
  if (video) return { id: video[1], type: "video", url: "https://www.bilibili.com/video/" + video[1] + "/" };
  return null;
}

function required(text, name) {
  if (typeof text !== "string" || !text.trim()) throw new Error("请核对 " + name);
  return text;
}

// original 是从原站核对的连续段落或完整视频标题。显式组装公开字段，避免原文全文、
// 选稿说明、作者核验材料等临时信息随 feed.json 一起发布。只统一操作系统换行。
function candidate(raw, uid) {
  if (typeof uid !== "string" || !/^\d+$/.test(uid) || raw?.authorUid !== uid) {
    throw new Error("作者 UID 须为与手记一致的数字字符串");
  }
  const item = source(raw.url);
  if (!item) throw new Error("请提供展开后的动态或 BV 视频详情页");
  if ((raw.id != null && raw.id !== item.id) || (raw.type != null && raw.type !== item.type)) {
    throw new Error("填写的 ID 或类型与原文链接不符");
  }
  item.publishedAt = required(raw.publishedAt, "publishedAt");
  timestampOf(item.publishedAt);
  const original = required(raw.original, "original").replace(/\r\n?/g, "\n");
  if (item.type === "video") {
    item.occasion = raw.occasion;
    item.title = original;
    if (raw.title != null && raw.title !== original) throw new Error("视频标题有改动");
    checkVideo(item);
    item.occasion = item.occasion.trim();
  } else {
    item.excerpt = required(raw.excerpt, "excerpt").replace(/\r\n?/g, "\n");
    if (!original.includes(item.excerpt)) throw new Error("摘录须为连续原句，请核对 @昵称、标点和换行");
  }
  if (raw.poll !== undefined) {
    item.poll = readPoll(item.type, raw.poll);
    const results = item.poll.options.flatMap(({ label, percent }) => [label, percent + "%"]);
    if (!original.includes([...results, item.poll.participants + "人参与", "投票已结束"].join("\n"))) {
      throw new Error("投票结果须与已结束的原投票一致");
    }
  }
  if (raw.image != null || raw.imageAlt != null) {
    item.image = publicUrl(required(raw.image, "image"), true).href;
    item.imageAlt = required(raw.imageAlt, "imageAlt");
  }
  return item;
}


export function mergeCandidates(feed, batch) {
  if (!Array.isArray(batch)) throw new Error("候选文件须为 JSON 数组");
  const known = new Set();
  for (const item of feed.items) {
    if (typeof item.id !== "string" || known.has(item.id)) throw new Error("已有 ID 须为不重复的字符串");
    const origin = source(item.url);
    if (origin && (origin.id !== item.id || origin.type !== item.type)) throw new Error("已有条目与链接不符 " + item.id);
    known.add(item.id);
  }
  const added = [], skipped = [];
  for (const [index, raw] of batch.entries()) {
    try {
      const item = candidate(raw, feed.author.uid);
      // 旧稿优先，同批次重复也只保留第一份。不把候选中的不同文字当成改稿授权。
      if (known.has(item.id)) skipped.push(item.id);
      else {
        known.add(item.id);
        added.push(item);
      }
    } catch (error) {
      throw new Error(`第 ${index + 1} 个候选有误，${error.message}`);
    }
  }
  // 没有新稿时保留原始顺序和整理日，避免每次检查都产生一次空更新。
  const next = added.length ? {
    ...feed, updatedAt: beijing.format(),
    items: [...feed.items, ...added].sort(journalOrder),
  } : feed;
  return { next, added, skipped };
}

async function snapshot() {
  const [{ feed, files }, json, html, ...sources] = await Promise.all([
    readJournal(), ...[dataPath, pagePath, ...renderSources].map(read),
  ]);
  return { feed, files, json, html, sources };
}

// 新条目独立落盘。替换旧文件之前重新检查输入，失败时仅回滚仍与本次写入相同的文件。
async function saveBatch(before, next, added, json, html) {
  const dir = await mkdtemp(join(process.cwd(), ".fufu-feed-"));
  const { items, ...meta } = next;
  const targets = [
    ...added.map(item => [journalPath(item), JSON.stringify(item, null, 2) + "\n"]),
    [journalMeta, JSON.stringify(meta, null, 2) + "\n", new Map(before.files).get(journalMeta)],
    [dataPath, json, before.json],
    [pagePath, html, before.html],
  ];
  const written = [];
  try {
    for (const [index, [, text, original]] of targets.entries()) {
      await writeFile(join(dir, "new-" + index), text);
      if (original !== undefined) await writeFile(join(dir, "old-" + index), original);
    }
    if (!isDeepStrictEqual(await snapshot(), before)) throw new Error("检查期间文件有变化，未写入，请重新读取");
    for (const [index, [path, text, original]] of targets.entries()) {
      const temp = join(dir, "new-" + index);
      if (original === undefined) {
        // 硬链接不会覆盖意外重名的文件，且读者看不到半份 JSON。
        await link(temp, path);
      } else {
        if (await read(path) !== original) throw new Error("检查期间文件有变化 " + path);
        await rename(temp, path);
      }
      written.push({ index, path, text, original });
    }
    const saved = await snapshot();
    if (!isDeepStrictEqual(saved.feed, next)) throw new Error("写入后手记目录与预演不一致");
    verifyPage(saved.feed, saved.html);
  } catch (error) {
    for (const { index, path, text, original } of written.reverse()) {
      if (await read(path).catch(() => null) !== text) continue;
      if (original === undefined) await unlink(path);
      else await rename(join(dir, "old-" + index), path);
    }
    throw error;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function main() {
  const { values, positionals } = parseArgs({ options: { write: { type: "boolean" }, "skip-existing-link-audit": { type: "boolean" } }, allowPositionals: true });
  if (positionals.length > 1 || (values.write && !positionals.length)) {
    throw new Error("用法为 node skills/update-fufu-feed/scripts/update-feed.mjs [候选文件.json] [--write] [--skip-existing-link-audit]");
  }
  const before = await snapshot();
  const { feed } = before;
  // 先查旧稿，即使没有候选、候选格式有误或手记页不同步，也能拿到本次全量检查结果。
  if (values["skip-existing-link-audit"]) console.log("本轮跳过旧链接联网全查；仍校验本地页面和新增候选链接。");
  else await auditAndReport(feed);
  if (!isDeepStrictEqual(feed, JSON.parse(before.json))) throw new Error("手记目录与 feed.json 不一致，请核对并重新构建");
  verifyPage(feed, before.html);
  for (const type of ["dynamic", "video"]) {
    const list = feed.items.filter(item => item.type === type).sort(journalOrder);
    console.log(`${type} 已收 ${list.length} 篇，最新 ${list[0]?.publishedAt ?? "暂无"}`);
  }
  const batch = positionals.length ? JSON.parse((await read(positionals[0])).replace(/^\uFEFF/, "")) : [];
  const { next, added, skipped } = mergeCandidates(feed, batch);
  if (skipped.length) console.log("跳过重复稿件", skipped.join("、"));
  if (!added.length) {
    console.log("手记页与数据一致，本批新增 0 篇，未改动文件。新稿覆盖范围须另行核实。");
    return;
  }

  // 对新增条目再检查一次，不重复请求作者空间。新链接明确报错时停止写入。
  // 访问限制、验证码等只要求人工复核，不能据此删改历史手记。
  const newLinks = await auditAndReport({ ...feed, items: added }, { includeAuthor: false });
  console.log("拟新增", added.map(item => item.id).join("、"));
  if (newLinks.some(row => row.state === "疑似失效")) throw new Error("请复核新增链接后再写入");
  const json = JSON.stringify(next, null, 2) + "\n";
  // 只在内存中预演。verifyPage 还会重新生成一次，检查重复生成是否稳定。
  const html = renderFeed(next, before.html);
  verifyPage(next, html);
  if (!values.write) {
    console.log("预演通过，未写入。已核对来源并获准更新本地手记后可加 --write。");
    return;
  }

  await saveBatch(before, next, added, json, html);
  console.log(`本地已新增 ${added.length} 篇，现共 ${next.items.length} 篇。未发布。`);
}

if (import.meta.main) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
