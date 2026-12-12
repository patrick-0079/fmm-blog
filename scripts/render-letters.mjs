import { createHash } from "node:crypto";
import { lstat, mkdir, readFile, readdir, unlink, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { renderPage } from "./prerender.mjs";
import { readAlbums } from "./content-store.mjs";
import { isPublicWorkUrl } from "./work-url.mjs";
import { publishGuestbookImages, readGuestbookImages } from "./guestbook-media.mjs";
import { renderGuestbookContent } from "./guestbook-markdown.mjs";

const albums = await readAlbums();
const guestbookFolder = "content/guestbook/";
const directory = pathToFileURL(join(process.cwd(), "public", "letters") + sep);
const indexFile = new URL("index.html", directory);
const game = "https://1-year.芙眠眠nemu.space/";
const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
}).format();

function link(url) {
  if (typeof url !== "string" || !/^(?:\/(?![\\/])|https:\/\/)/.test(url) || /[\s\\]/.test(url)) {
    throw new Error("请使用站内路径或公开 HTTPS 链接");
  }
  const parsed = new URL(url, game);
  if (parsed.username || parsed.password) throw new Error("链接不能包含账号或密码");
}

function checkDate(date, source) {
  if (typeof date !== "string" || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date) {
    throw new Error(`请检查日期（YYYY-MM-DD） ${source}`);
  }
  if (date > today) throw new Error(`日期晚于北京时间今天，请核实 ${source}`);
}

const decoder = new TextDecoder("utf-8", { fatal: true });
function decodeSubmission(bytes, source) {
  try {
    return decoder.decode(bytes);
  } catch {
    throw new Error("投稿必须为有效的 UTF-8 文本 " + source);
  }
}

function isSingleLine(value) {
  return typeof value === "string" && !!value.trim() && value.isWellFormed() &&
    !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(value);
}

async function readGuestbook() {
  const root = join(process.cwd(), guestbookFolder);
  const folder = await lstat(root).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  const messages = [];
  const images = [];
  // 空留言板仍保留投稿入口。未建目录的副本也用同一空状态。
  if (!folder) return { messages, images };
  if (!folder.isDirectory()) throw new Error("日常留言目录必须为普通目录 " + guestbookFolder);
  const submissions = await readdir(root, { withFileTypes: true });
  // 日期相同的留言保留子目录名顺序。
  const byName = (a, b) => {
    if (a.name === b.name) return 0;
    return a.name < b.name ? -1 : 1;
  };
  for (const submission of submissions.sort(byName)) {
    if (submission.name === "README.md" && submission.isFile()) continue;
    const base = guestbookFolder + submission.name;
    if (!submission.isDirectory()) throw new Error("每条日常留言须有独立子目录和 main.json " + base);
    const path = join(root, submission.name);
    const files = await readdir(path, { withFileTypes: true });
    const entry = files.find(file => file.name === "main.json");
    const markdown = files.find(file => file.name === "message.md");
    const source = base + "/main.json";
    if (!entry?.isFile()) throw new Error("缺少日常留言入口 main.json " + base);
    if (markdown && !markdown.isFile()) {
      throw new Error("留言正文 message.md 须为普通文件 " + base);
    }
    const json = decodeSubmission(await readFile(join(path, entry.name)), source);
    let item;
    try {
      item = JSON.parse(json);
    } catch {
      throw new Error("日常留言不是有效的 JSON " + source);
    }
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error("每个 JSON 文件只能包含一条日常留言 " + source);
    }
    const unknown = Object.keys(item).find(key => !["author", "date", "text", "work", "occasion", "url"].includes(key));
    if (unknown !== undefined) throw new Error("日常留言含未识别的字段 " + source + " " + JSON.stringify(unknown));
    const { author, date, text = "", work, url, occasion = "芙妮宝投稿" } = item;
    if (!isSingleLine(author)) throw new Error("请填写单行公开署名 author " + source);
    checkDate(date, source);
    if (!isSingleLine(occasion)) throw new Error("请填写单行来源标签 occasion " + source);
    if (typeof text !== "string" || !text.isWellFormed()) throw new Error("正文 text 必须为有效文字 " + source);
    if (work !== undefined && !isPublicWorkUrl(work)) throw new Error("请使用公开的 HTTPS 作品链接 work " + source);

    // 投稿人可附上自己发布的原作链接。日常留言板只收主动投稿。
    const hasSourceUrl = url != null && (typeof url !== "string" || url.trim() !== "");
    if (hasSourceUrl) {
      try {
        link(url);
      } catch {
        throw new Error("请核对原动态链接 url " + source);
      }
    }
    if (markdown && text.trim()) throw new Error("正文请填写在 text 或 message.md 中的一处 " + base);
    const body = markdown
      ? decodeSubmission(await readFile(join(path, markdown.name)), base + "/message.md")
      : text;
    const attachments = files.filter(file => file !== entry && file !== markdown).sort(byName);
    const localImages = await readGuestbookImages(path, submission.name, attachments);
    if (!body.trim() && !localImages.length && !work && !hasSourceUrl) {
      throw new Error("请提供正文、图片或作品链接 " + source);
    }
    const normalized = body.trim() ? body.replace(/\r\n?/g, "\n") : "";
    const rendered = renderGuestbookContent(normalized, localImages, markdown ? base + "/message.md" : source);
    messages.push({
      author: author.trim(), date, occasion: occasion.trim(),
      url: hasSourceUrl ? url : undefined,
      work: work && new URL(work).href,
      ...rendered,
    });
    images.push(...localImages);
  }
  return { messages, images };
}

const seen = new Set();
for (const album of albums) {
  if (typeof album.slug !== "string" || !/^[a-z0-9-]+$/.test(album.slug) || album.slug === "everyday" || seen.has(album.slug)) {
    throw new Error("信册路径无效、重复或为日常投稿保留 " + album.slug);
  }
  seen.add(album.slug);
  checkDate(album.date, album.slug);
  if (!/^[a-z]+$/.test(album.tone)) throw new Error("信册配色无效 " + album.slug);
  link(album.image);
  if (album.event) link(album.event);
  const ids = new Set(["main", "mail", "stars", "messages", "collection", "reader", "top", "shuffle", "reader-title"]);
  for (const entry of [...(album.letters || []), ...(album.stars || [])]) {
    if (!isSingleLine(entry.id) || /\s/.test(entry.id) || ids.has(entry.id)) throw new Error("信件 ID 无效或重复 " + entry.id);
    ids.add(entry.id);
    if (!isSingleLine(entry.author) || !entry.text?.trim()) throw new Error("缺少署名或正文 " + entry.id);
    if (entry.excerpt && !entry.text.includes(entry.excerpt)) throw new Error("摘句与原信不符 " + entry.id);
    if (entry.seal) link(entry.seal);
    if (entry.continuations != null && !Array.isArray(entry.continuations)) throw new Error("请使用数组保存续信 " + entry.id);
    if (entry.title != null || entry.sentAt != null || entry.continuations) {
      for (const part of [entry, ...(entry.continuations || [])]) {
        if (part !== entry && Object.keys(part).some(key => !["title", "text", "sentAt"].includes(key))) {
          throw new Error("续信只保留标题、时间与正文 " + entry.id);
        }
        if (!isSingleLine(part.title) || !part.text?.trim() ||
            !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d\+08:00$/.test(part.sentAt)) {
          throw new Error("请核对来信标题、时间和正文 " + entry.id);
        }
        checkDate(part.sentAt.slice(0, 10), entry.id);
      }
    }
    for (const color of [entry.stock, entry.ink]) {
      if (color != null && !/^#[0-9a-f]{6}$/i.test(color)) throw new Error("信件颜色无效 " + entry.id);
    }
  }
}

// 活动投稿继续读取文本文件。子目录对应一场活动的信册名。
const inbox = join(process.cwd(), "content/inbox");
const files = await readdir(inbox, { recursive: true, withFileTypes: true });
for (const file of files.sort((a, b) => a.name.localeCompare(b.name, "en"))) {
  if (file.isDirectory()) continue;
  const path = relative(inbox, join(file.parentPath, file.name));
  if (!file.isFile()) throw new Error("投稿目录仅接受普通文件 " + path);
  if (path === "README.md") continue;
  const [slug, filename, extra] = path.split(sep);
  if (slug === "everyday") throw new Error("请将旧日常投稿移到 " + guestbookFolder + " 的独立子目录，并保存为 main.json " + path);
  if (!/\.txt$/i.test(path)) throw new Error("请使用 .txt 文本投稿 " + path);
  const album = albums.find(item => item.slug === slug);
  if (!filename || extra || !album) throw new Error("未知投稿目录 " + path);
  const bytes = await readFile(join(inbox, path));
  const lines = decodeSubmission(bytes, path).trimEnd().split(/\r\n?|\n/);
  const author = lines.shift()?.trim();
  const date = lines.shift()?.trim();
  if (!isSingleLine(author)) throw new Error("请填写单行公开署名 " + path);
  checkDate(date, path);
  const last = lines.at(-1)?.trim() || "";
  let work;
  if (/^https?:\/\/\S+$/i.test(last)) {
    if (!isPublicWorkUrl(last)) throw new Error("请使用公开的 HTTPS 作品链接 " + path);
    work = new URL(last).href;
    lines.pop();
  }
  const text = lines.join("\n").trim();
  if (work && /^https?:\/\/\S+$/i.test(text.split("\n").at(-1).trim())) throw new Error("请只保留一个末行作品链接 " + path);
  if (!text && !work) throw new Error("缺少投稿内容 " + path);
  (album.messages ??= []).push({ author, date, text, work, occasion: "芙妮宝投稿" });
}
const newestFirst = (a, b) => b.date.localeCompare(a.date);
const { messages: everyday, images: guestbookImages } = await readGuestbook();
everyday.sort(newestFirst);

function groupsFor(album) {
  const hasSubmissions = album.messages?.some(message => !message.url);
  if (hasSubmissions) album.messages.sort(newestFirst);
  return [
    { id: "mail", name: album.letterLabel || "来信", entries: album.letters },
    { id: "stars", name: "花海星语", entries: album.stars },
    { id: "messages", name: hasSubmissions ? "留言祝福" : "动态祝福", entries: album.messages },
  ].filter(group => group.entries?.length);
}

const data = { everyday, albums: albums.map(album => {
  const groups = groupsFor(album);
  if (!groups.length) throw new Error("空信册 " + album.slug);
  for (const item of album.messages || []) {
    checkDate(item.date, "留言 " + item.author);
    if (!isSingleLine(item.author) || !isSingleLine(item.occasion) || typeof item.text !== "string" ||
        (!item.text.trim() && !item.work && !item.url)) throw new Error("请核对活动祝福署名、来源与内容 " + album.slug);
    if (item.url || item.work) link(item.url || item.work);
  }
  const units = { mail: "封信", stars: "段星语", messages: "条祝福" };
  const counts = groups.map(g => g.entries.length + " " + units[g.id]).join(" · ");
  const { slug, title, date, tone, event, image, sourceNote } = album;
  return { slug, title, date, tone, event, image, sourceNote, counts, groups };
}) };
const landing = renderPage("/letters/", data);
const pages = data.albums.map(({ slug }) => ({ slug, html: renderPage("/letters/" + slug + "/", data) }));

// A checkout may convert LF to CRLF. Only retire intact pages made by this generator.
function digest(html) {
  return createHash("sha256").update(html.replaceAll("\r\n", "\n")).digest("hex");
}

await mkdir(directory, { recursive: true });
const retired = [];
for (const folder of await readdir(directory, { withFileTypes: true })) {
  if (folder.isSymbolicLink()) throw new Error("信册目录不能是链接 " + folder.name);
  if (!folder.isDirectory()) continue;
  const file = join(fileURLToPath(directory), folder.name, "index.html");
  const entry = await lstat(file).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  if (!entry) continue;
  if (!entry.isFile()) throw new Error("信册首页不是普通文件 " + file);
  if (seen.has(folder.name)) continue;
  const html = await readFile(file, "utf8");
  const marker = /<!-- fmm-album:([a-z0-9-]+) ([a-f0-9]{64}) -->\r?\n?$/.exec(html);
  if (!marker && !html.includes('class="album-intro ')) continue;
  if (!marker || marker[1] !== folder.name || digest(html.slice(0, marker.index)) !== marker[2]) {
    throw new Error("旧信册缺少生成标记或有手动修改，已停止构建，请核对 " + file);
  }
  retired.push(file);
}

const retireGuestbookImages = await publishGuestbookImages(guestbookImages);
for (const page of pages) {
  const folder = new URL(page.slug + "/", directory);
  await mkdir(folder, { recursive: true });
  const html = page.html + `<!-- fmm-album:${page.slug} ${digest(page.html)} -->\n`;
  await writeFile(new URL("index.html", folder), html, "utf8");
}
await writeFile(indexFile, landing, "utf8");
await mkdir("public/data", { recursive: true });
await writeFile("public/data/letters.json", JSON.stringify(data));
await retireGuestbookImages();
for (const file of retired) {
  await unlink(file);
  console.log("已撤下旧信册 " + file);
}
console.log(`已生成 ${everyday.length} 条日常留言和 ${pages.length} 本活动信册。`);
