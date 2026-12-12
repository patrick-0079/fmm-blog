import { lstat, readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { isPublicWorkUrl } from "./work-url.mjs";

// 输入只从这些目录读取，public/data 下的成品不会再被当作源文件。
export const folders = {
  journal: "content/journal", events: "content/events", letters: "content/letters",
};
const decoder = new TextDecoder("utf-8", { fatal: true });
const compare = (a, b) => a === b ? 0 : a < b ? -1 : 1;

async function entries(dir) {
  if (!(await lstat(dir)).isDirectory()) throw new Error("需要普通目录 " + dir);
  const files = await readdir(dir, { withFileTypes: true });
  return files.sort((a, b) => compare(a.name, b.name)).filter(file => {
    if (!file.isFile() && !file.isDirectory()) throw new Error("不接受链接或特殊文件 " + join(dir, file.name));
    return !file.isFile() || file.name !== "README.md";
  });
}

async function record(file, fields, snapshot) {
  let value;
  try {
    const text = decoder.decode(await readFile(file));
    if (snapshot) snapshot.push([file, text]);
    value = JSON.parse(text);
  } catch (error) {
    throw new Error("请检查 UTF-8 JSON 文件 " + file + "，" + error.message);
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("每个文件填写一个对象 " + file);
  const unknown = Object.keys(value).find(key => !fields.includes(key));
  if (unknown != null) throw new Error("未识别的字段 " + unknown + "，请检查 " + file);
  return value;
}

async function records(dir, fields, snapshot) {
  const result = [];
  for (const file of await entries(dir)) {
    if (!file.isFile() || !file.name.endsWith(".json")) throw new Error("请使用 .json 文件 " + join(dir, file.name));
    if (snapshot && file.name === "_meta.json") continue;
    result.push(await record(join(dir, file.name), fields, snapshot));
  }
  return result;
}

export const journalMeta = join(folders.journal, "_meta.json");
export const journalPath = item => join(folders.journal, item.publishedAt.slice(0, 10) + "-" + item.id + ".json");
const journalFields = ["id", "type", "publishedAt", "url", "excerpt", "image", "imageAlt", "occasion", "title", "poll"];
const timeOf = value => Date.parse(value?.length === 10 ? value + "T00:00:00+08:00" : value);

// 同一时刻按 ID 排序，确保技能预演、重新扫描和跨系统构建得到相同结果。
export function journalOrder(a, b) {
  return timeOf(b.publishedAt) - timeOf(a.publishedAt) || compare(a.id, b.id);
}

export async function readJournal() {
  const files = [];
  if (!(await lstat(journalMeta)).isFile()) throw new Error("缺少手记元信息 " + journalMeta);
  const meta = await record(journalMeta, ["updatedAt", "author"], files);
  const items = await records(folders.journal, journalFields, files);
  if (!meta.author?.name || typeof meta.updatedAt !== "string") throw new Error("请填写手记作者与整理日期 " + journalMeta);
  return { feed: { ...meta, items: items.sort(journalOrder) }, files };
}

const coverFields = ["date", "title", "tone", "image", "event", "sourceNote", "letterLabel"];
const letterFields = ["id", "author", "text", "excerpt", "seal", "stock", "ink", "abridged", "title", "sentAt", "continuations"];
const messageFields = ["author", "text", "date", "occasion", "url", "work"];
const groups = { mail: "letters", stars: "stars", messages: "messages" };
const newest = (a, b) => b.date.localeCompare(a.date);

export async function readAlbums() {
  const albums = [];
  for (const entry of await entries(folders.letters)) {
    const slug = entry.name;
    if (!entry.isDirectory() || !/^[a-z0-9-]+$/.test(slug) || slug === "everyday") {
      throw new Error("无效的信册目录 " + slug);
    }
    const dir = join(folders.letters, slug);
    const files = await entries(dir);
    if (!files.some(file => file.name === "main.json" && file.isFile())) throw new Error("缺少信册 main.json " + dir);
    const cover = await record(join(dir, "main.json"), coverFields);
    if (!cover.title?.trim() || typeof cover.date !== "string") throw new Error("请填写信册标题和日期 " + dir);
    const album = { slug, ...cover };
    for (const file of files) {
      if (file.name === "main.json") continue;
      if (!file.isDirectory() || !Object.hasOwn(groups, file.name)) throw new Error("未知信册分组 " + join(dir, file.name));
      album[groups[file.name]] = await records(join(dir, file.name), file.name === "messages" ? messageFields : letterFields);
    }
    albums.push(album);
  }
  return albums.sort(newest);
}

const eventFields = ["date", "time", "kind", "title", "image", "alt", "width", "height", "pictureHref", "pictureLabel", "links"];
const nonempty = text => typeof text === "string" && !!text.trim();
const href = url => typeof url === "string" && (/^\/(?![\\/])[^\s\\]*$/.test(url) || isPublicWorkUrl(url));

export async function readEvents() {
  const items = await records(folders.events, eventFields);
  const seen = new Set();
  for (const item of items) {
    const { date, time, kind, title, links } = item;
    if (typeof date !== "string" || !/^(?!0000)\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date || (time != null && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))) {
      throw new Error("请核对活动日期和时间 " + title);
    }
    if (seen.has(date)) throw new Error("活动日期锚点重复 " + date);
    seen.add(date);
    if (![kind, title].every(nonempty) || !Array.isArray(links) || links.some(link => !nonempty(link?.label) || !href(link.href))) {
      throw new Error("请核对活动分类、标题和资料链接 " + date);
    }
    if (new Set(links.map(link => link.href)).size !== links.length) throw new Error("活动资料链接重复 " + date);
    const sources = links.filter(link => link.excerpt !== undefined);
    if (sources.length > 1 || sources.some(link => !nonempty(link.excerpt) || !/^https:\/\/www\.bilibili\.com\/opus\/\d+$/.test(link.href))) {
      throw new Error("活动摘录只能填写一次，需为非空原句并附在对应的 B 站原动态链接上 " + date);
    }
    if (item.image !== undefined) {
      item.pictureHref ??= links[0]?.href;
      item.pictureLabel ??= links[0]?.label;
      item.width ??= 468;
      item.height ??= 352;
      if (!href(item.image) || !href(item.pictureHref) || !nonempty(item.pictureLabel) || !nonempty(item.alt) ||
          ![item.width, item.height].every(n => Number.isSafeInteger(n) && n > 0)) throw new Error("请核对活动配图 " + date);
    }
  }
  return items.sort(newest);
}
