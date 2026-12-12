import { createHash } from "node:crypto";
import { lstat, mkdir, readFile, readdir, unlink, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { isPublicWorkUrl } from "./work-url.mjs";

const albums = JSON.parse(await readFile(new URL("../content/letters.json", import.meta.url), "utf8"));
const everyday = JSON.parse(await readFile(new URL("../content/guestbook.json", import.meta.url), "utf8"));
const directory = new URL("../public/letters/", import.meta.url);
const indexFile = new URL("index.html", directory);
const index = await readFile(indexFile, "utf8");
const gallery = /<!-- albums:start -->[\s\S]*?<!-- albums:end -->/;
const board = /<!-- board:start -->[\s\S]*?<!-- board:end -->/;
const content = /    <header class="collection-cover">[\s\S]*?(?=  <\/main>)/;
if (![board, gallery, content].every(pattern => pattern.test(index)) ||
    ["board:start", "board:end", "albums:start", "albums:end"].some(name => index.split(`<!-- ${name} -->`).length !== 2)) {
  throw new Error("来信首页需要完整且唯一的留言板和信册模板。");
}

const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
// 行末的空白也属于原文。编码后浏览器可以还原，编辑器清理行尾时也不会丢字。
const escape = value => value.replace(/[&<>"']/g, char => entities[char])
  .replace(/[ \t]+$/gm, tail => tail.replaceAll(" ", "&#32;").replaceAll("\t", "&#9;"));
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const formatDate = date => date.replaceAll("-", ".");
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
  return escape(url);
}

function checkDate(date, source) {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date) {
    throw new Error(`请检查日期（YYYY-MM-DD） ${source}`);
  }
  if (date > today) throw new Error(`日期晚于北京时间今天，请核实 ${source}`);
}

const seen = new Set();
for (const album of albums) {
  if (typeof album.slug !== "string" || !/^[a-z0-9-]+$/.test(album.slug) || album.slug === "everyday" || seen.has(album.slug)) {
    throw new Error("信册路径无效、重复或为日常投稿保留 " + album.slug);
  }
  seen.add(album.slug);
  checkDate(album.date, album.slug);
  if (!/^[a-z]+$/.test(album.tone)) throw new Error("信册配色无效 " + album.slug);
  const ids = new Set(["mail", "stars", "messages", "collection", "reader", "top", "shuffle", "reader-title"]);
  for (const entry of [...(album.letters || []), ...(album.stars || [])]) {
    if (!entry.id || /\s/.test(entry.id) || ids.has(entry.id)) throw new Error("信件 ID 无效或重复 " + entry.id);
    ids.add(entry.id);
    for (const color of [entry.stock, entry.ink]) {
      if (color != null && !/^#[0-9a-f]{6}$/i.test(color)) throw new Error("信件颜色无效 " + entry.id);
    }
  }
}

// Fans only add a plain text file. The folder selects a destination.
const inbox = fileURLToPath(new URL("../content/inbox/", import.meta.url));
const files = await readdir(inbox, { recursive: true, withFileTypes: true });
const decoder = new TextDecoder("utf-8", { fatal: true });
for (const file of files.sort((a, b) => a.name.localeCompare(b.name, "en"))) {
  if (file.isDirectory()) continue;
  const path = relative(inbox, join(file.parentPath, file.name));
  if (!file.isFile()) throw new Error("投稿目录仅接受普通文件 " + path);
  if (path === "README.md") continue;
  if (!/\.txt$/i.test(path)) throw new Error("请使用 .txt 文本投稿 " + path);
  const [slug, filename, extra] = path.split(sep);
  const album = albums.find(item => item.slug === slug);
  if (!filename || extra || (!album && slug !== "everyday")) throw new Error("未知投稿目录 " + path);
  const bytes = await readFile(join(inbox, path));
  let lines;
  try {
    lines = decoder.decode(bytes).trimEnd().split(/\r\n?|\n/);
  } catch {
    throw new Error("投稿必须为有效的 UTF-8 文本 " + path);
  }
  const author = lines.shift()?.trim();
  const date = lines.shift()?.trim();
  if (!author || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(author)) throw new Error("请填写单行公开署名 " + path);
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
  const target = album ? (album.messages ??= []) : everyday;
  target.push({ author, date, text, work, occasion: "芙妮宝投稿" });
}
const newestFirst = (a, b) => b.date.localeCompare(a.date);
everyday.sort(newestFirst);

function contribute(slug) {
  const folder = `content/inbox/${slug}/`;
  const github = "https://github.com/patrick-0079/fmm-blog";
  return `<details class="contribute">
        <summary>${icon("write")}我也想留言</summary>
        <div>
          <p>在 GitHub 新建 <code>${folder}你的昵称.txt</code>，通过 PR 投稿。</p>
          <p>第一行写昵称，第二行写日期（如 2026-12-12），接着写正文。想分享画作或视频，可以在最后单独一行放公开的 HTTPS 链接。</p>
          <p>即使 PR 未合并，GitHub 账号、提交记录和正文也会公开。请勿填写联系方式。</p>
          <p><a href="${github}/new/main?filename=${folder}你的昵称.txt">去 GitHub 投稿 ${icon("out")}</a>　<a href="${github}/issues/new">更正或撤回 ${icon("out")}</a> 只需提供页面链接和公开署名。</p>
        </div>
      </details>`;
}

function groupsFor(album) {
  const hasSubmissions = album.messages?.some(message => !message.url);
  if (hasSubmissions) album.messages.sort(newestFirst);
  return [
    { id: "mail", name: album.letterLabel || "来信", entries: album.letters },
    { id: "stars", name: "花海星语", entries: album.stars },
    { id: "messages", name: hasSubmissions ? "留言祝福" : "动态祝福", entries: album.messages },
  ].filter(group => group.entries?.length);
}

function cover(album, counts) {
  return `        <a class="album-card ${album.tone}" href="/letters/${album.slug}/" data-year="${album.date.slice(0, 4)}">
          <span class="stamp"><img loading="lazy" referrerpolicy="no-referrer" src="${link(album.image)}" alt=""></span>
          <span class="album-date">${formatDate(album.date)}</span>
          <h3>${escape(album.title)}</h3>
          <span class="album-counts">${counts}</span>
          <span class="album-open">翻开信册 ${icon("arrow")}</span>
        </a>`;
}

function message(item) {
  checkDate(item.date, "留言 " + item.author);
  const url = item.url || item.work;
  const source = url ? `<a href="${link(url)}">${item.url ? "原动态" : "查看作品"} ${icon("out")}</a>` : "";
  const text = escape(item.text);
  const long = item.text.length > 80 || item.text.split("\n").length > 3;
  const body = long
    ? `<details class="long-wish"><summary><span>${escape(Array.from(item.text).slice(0, 28).join(""))}… 读全文</span><span>收起全文</span></summary><blockquote>${text}</blockquote></details>`
    : `<blockquote>${text}</blockquote>`;
  return `          <figure class="wish">
            <div class="wish-meta"><span>${escape(item.occasion)}</span><time datetime="${item.date}">${formatDate(item.date)}</time></div>
            ${text ? body : `<p class="work-link">${source}</p>`}
            <figcaption><strong>${escape(item.author)}</strong>${text ? source : ""}</figcaption>
          </figure>`;
}

function guestbook() {
  const cards = everyday.map(message);
  const remaining = cards.slice(3);
  return `<!-- board:start -->
      <div class="section-head">
        <h2 id="board-title">日常留言板</h2>
        <span class="heading-line"></span>
      </div>
      ${contribute("everyday")}
      <div class="mail-grid">
${cards.slice(0, 3).join("\n")}
      </div>${remaining.length ? `
      <details class="older-wishes">
        <summary>往期留言（${remaining.length}）</summary>
        <div class="mail-grid">${remaining.join("\n")}</div>
      </details>` : ""}
      <!-- board:end -->`;
}

function letter(item, group) {
  const isStar = group.id === "stars";
  const quote = item.excerpt || item.text;
  if (!item.text.includes(quote)) throw new Error("摘句与原信不符 " + item.id);
  const stamp = item.seal
    ? `<img class="seal" src="${link(item.seal)}" alt="" width="49" height="49" loading="lazy" referrerpolicy="no-referrer">`
    : '<span class="spark" aria-hidden="true">✧</span>';
  const label = item.abridged ? "来信节选" : group.name;
  return `          <details class="letter" id="${escape(item.id)}"${item.abridged ? " data-abridged" : ""} style="--stock:${item.stock || "#f6f5fa"};--ink-color:${item.ink || "#555575"}">
            <summary>
              <span class="mail-heading"><span><small>${escape(label)}</small><strong>${escape(item.author)}</strong></span>${stamp}</span>
              <span class="mail-quote">${escape(quote)}</span>
              <span class="open-note">${isStar ? "读星星寄语" : "拆开来信"} ${icon("arrow")}</span>
            </summary>
            <div class="letter-body">${escape(item.text.trim())}</div>
          </details>`;
}

function section(group, album) {
  const messages = group.id === "messages";
  const cards = group.entries.map(item => messages ? message(item) : letter(item, group));
  let source = messages && group.entries.some(item => item.url) ? "附「原动态」的祝福来自芙眠眠的 B 站评论区。" : "";
  if (!messages && album.slug === "first-anniversary") {
    const label = group.id === "stars" ? "花海星星" : "信件与火漆印";
    source = `${label}来自 <a href="${game}">《芙芙的晚安小屋》↗</a>`;
  }
  return `      <section class="letter-group" id="${group.id}" aria-label="${escape(group.name)}">
        <h2>${escape(group.name)}</h2>
        <div class="mail-grid">
${cards.join("\n")}
        </div>
${source ? `        <p class="collection-source">${source}</p>` : ""}
      </section>`;
}

const reader = `    <dialog id="reader" aria-labelledby="reader-title">
      <div class="reader-head">
        <h2 id="reader-title"></h2>
        <button type="button" class="close-reader" aria-label="关闭信件" autofocus>×</button>
      </div>
      <div class="reader-page" tabindex="0"></div>
      <div class="reader-foot">
        <button type="button" data-step="-1">← 上一封</button>
        <span role="status"></span>
        <button type="button" data-step="1">下一封 →</button>
      </div>
    </dialog>
    <script defer src="/letters/letters.js"></script>`;

function detailPage(album, groups, counts) {
  const title = escape(album.title);
  const tabs = groups.map(group =>
    `<a href="#${group.id}">${escape(group.name)} <span>${group.entries.length}</span></a>`);
  const sections = groups.map(group => section(group, album));
  const hasLetters = groups.some(group => group.id !== "messages");
  const actions = [];
  if (hasLetters) actions.push(`<button class="read-button" type="button" id="shuffle" hidden>随机拆一封 ${icon("arrow")}</button>`);
  if (album.event) actions.push(`<a href="${link(album.event)}">活动资料 ${icon("arrow")}</a>`);
  const detail = `    <div class="album-intro ${album.tone}">
      <a class="back-to-shelf" href="/letters/#albums">← 全部信册</a>
      ${contribute(album.slug)}
      <h1>${title}</h1>
      <p><time datetime="${album.date}">${formatDate(album.date)}</time><span>${counts}</span></p>
${actions.length ? `      <div class="album-actions">${actions.join("\n        ")}</div>` : ""}
    </div>
    <div class="collection" id="collection">
${groups.length > 1 ? `      <div class="letter-tabs" role="navigation" aria-label="信册目录">${tabs.join("")}</div>` : ""}
${sections.join("\n")}
    </div>
${hasLetters ? reader : ""}
`;
  // Metadata substitutions must never see the submitted text.
  return index.replace(/<head>[\s\S]*?<\/head>/, head => head
    .replaceAll("芙妮宝写给芙芙的日常留言、来信和活动祝福。", () => title + " · " + counts)
    .replaceAll("芙妮宝来信 · 芙眠眠手记", () => title + " · 芙妮宝来信")
    .replace('href="https://blog.芙眠眠nemu.space/letters/"', `href="https://blog.芙眠眠nemu.space/letters/${album.slug}/"`))
    .replace(content, () => detail);
}

const pages = albums.map(album => {
  const groups = groupsFor(album);
  if (!groups.length) throw new Error("空信册 " + album.slug);
  const units = { mail: "封信", stars: "段星语", messages: "条祝福" };
  const counts = groups.map(g => g.entries.length + " " + units[g.id]).join(" · ");
  return { slug: album.slug, card: cover(album, counts), html: detailPage(album, groups, counts) };
});

const cards = pages.map(page => page.card).join("\n");
const landing = index.replace(board, guestbook)
  .replace(gallery, () => `<!-- albums:start -->\n${cards}\n        <!-- albums:end -->`);

// A checkout may convert LF to CRLF. Only retire intact pages made by this generator.
function digest(html) {
  return createHash("sha256").update(html.replaceAll("\r\n", "\n")).digest("hex");
}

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

for (const page of pages) {
  const folder = new URL(page.slug + "/", directory);
  await mkdir(folder, { recursive: true });
  const html = page.html + `<!-- fmm-album:${page.slug} ${digest(page.html)} -->\n`;
  await writeFile(new URL("index.html", folder), html, "utf8");
}
if (landing !== index) await writeFile(indexFile, landing, "utf8");
for (const file of retired) {
  await unlink(file);
  console.log("已撤下旧信册 " + file);
}
console.log(`已生成 ${everyday.length} 条日常留言和 ${pages.length} 本活动信册。`);
