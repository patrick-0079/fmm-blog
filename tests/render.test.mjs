import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempDisposableSync, readFileSync, rmSync, rmdirSync, truncateSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { renderFeed, timestampOf } from "../scripts/render-feed.mjs";
import { isPublicWorkUrl } from "../scripts/work-url.mjs";
import { guestbookPreview, validateGuestbook } from "../scripts/guestbook-format.mjs";

// All writes, including the retirement of generated pages, happen in a disposable copy.
function fixture(t) {
  const temp = mkdtempDisposableSync(join(tmpdir(), "nemu-render-"));
  t.after(() => temp.remove());
  const path = name => join(temp.path, name);
  for (const name of ["public/index.html", "public/journal/index.html", "public/letters/index.html"]) {
    cpSync(new URL("../" + name, import.meta.url), path(name), { recursive: true });
  }
  const read = name => readFileSync(path(name), "utf8");
  const write = (name, value) => writeFileSync(path(name), value);
  // A real submission in a renamed album would invalidate an unrelated test.
  mkdirSync(path("public/data"));
  mkdirSync(path("content/inbox"), { recursive: true });
  const albums = [{
    slug: "spring", title: "春日来信", tone: "lilac", image: "/cover.webp", date: "2025-01-01",
    letters: [{ id: "greeting", author: "小花", text: "春天好\n\u00a0 \n小花", abridged: true }],
    stars: [{ id: "star", author: "小花", text: "晚安" }],
  }];
  const root = path("content/letters");
  mkdirSync(root);
  const created = [];
  const save = () => {
    for (const name of created.splice(0)) {
      if (name.endsWith(".json")) rmSync(name);
      else rmdirSync(name);
    }
    for (const { slug, letters, stars, ...info } of albums) {
      const dir = join(root, slug);
      mkdirSync(dir);
      writeFileSync(join(dir, "main.json"), JSON.stringify(info));
      for (const [key, list] of Object.entries({ mail: letters, stars })) {
        mkdirSync(join(dir, key));
        list.forEach((item, i) => {
          const name = join(dir, key, i + ".json");
          writeFileSync(name, JSON.stringify(item));
          created.push(name);
        });
        created.push(join(dir, key));
      }
      created.push(join(dir, "main.json"), dir);
    }
  };
  save();
  const run = (script = "letters", error) => {
    const result = spawnSync(process.execPath, [fileURLToPath(new URL("../scripts/render-" + script + ".mjs", import.meta.url))], {
      cwd: temp.path, encoding: "utf8",
    });
    if (error) {
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, error);
    } else assert.equal(result.status, 0, result.stderr);
  };
  return { albums, path, read, run, save, write };
}

test("投稿保留原文、转义和作品链接，重复生成不重复收录", t => {
  const { albums, path, read, run, write } = fixture(t);
  const slug = albums[0].slug;
  mkdirSync(path("content/inbox/" + slug), { recursive: true });
  const text = "芙妮宝来信 · 芙眠眠手记\n芙妮宝写给芙芙的日常留言、来信和活动祝福。";
  write(`content/inbox/${slug}/test.TXT`, `小树\r\n2025-01-01\r\n${text}\n<祝福> $&\n  https://example.org/art  \n`);
  run();
  const file = `public/letters/${slug}/index.html`;
  const first = read(file);
  assert.ok(first.includes(text + "\n&lt;祝福&gt; $&amp;"));
  assert.ok(first.includes('href="https://example.org/art"'));
  assert.ok(first.includes('role="navigation" aria-label="信册目录"'));
  assert.ok(first.includes('data-abridged') && first.includes("来信节选"));
  assert.ok(first.includes("春天好\n\u00a0&#32;\n小花"));
  assert.doesNotMatch(first, /[ \t]+$/m);
  run();
  assert.equal(read(file), first);
});

test("留言板只显示主动投稿。没有投稿时保留等信插画、投稿入口和活动信册", t => {
  const { path, read, run, write } = fixture(t);
  const page = "public/letters/index.html";
  const message = "小狐狸收到我的第一封信啦";
  const folder = "content/guestbook/小树-20250101";
  run();
  const empty = read(page);
  const board = empty.split("<!-- board:start -->")[1].split("<!-- board:end -->")[0];
  assert.match(board, /waiting-fox\.webp/);
  assert.match(board, /去 GitHub 投稿/);
  assert.doesNotMatch(board, /class="wish"|原动态/);
  assert.match(empty, /href="\/letters\/spring\/"/);
  mkdirSync(path(folder), { recursive: true });
  write(folder + "/main.json", JSON.stringify({ title: "第一封信", author: "小树", date: "2025-01-01", text: message }));
  run();
  assert.ok(read(page).includes(message));
  assert.doesNotMatch(read(page), /waiting-fox\.webp/);
  rmSync(path(folder), { recursive: true });
  run();
  assert.equal(read(page), empty);
});

test("更改信册路径和撤下信册只清理对应的生成页面", t => {
  const { albums, path, read, run, save, write } = fixture(t);
  run();
  const album = albums.at(-1);
  const folder = `public/letters/${album.slug}/`;
  write(folder + "notes.txt", "保留");
  write(folder + "index.html", read(folder + "index.html").replace(/\r?\n/g, "\r\n"));
  album.slug = "archive-test";
  save();
  run();
  assert.equal(existsSync(path(folder + "index.html")), false);
  assert.equal(read(folder + "notes.txt"), "保留");
  const renamed = "public/letters/archive-test/index.html";
  const source = read(renamed);
  albums.pop();
  save();
  write(renamed, "<!-- 手动注记 -->" + source);
  run("letters", /已停止构建/);
  assert.ok(read(renamed).includes("手动注记"));
  write(renamed, source);
  run();
  assert.equal(existsSync(path(renamed)), false);
  assert.ok(!read("public/letters/index.html").includes("archive-test"));
});

test("无效编码、未来日期、非法公历日期、保留路径和不支持的文件会明确报错", t => {
  const { albums, path, run, save, write } = fixture(t);
  albums[0].slug = "everyday";
  save();
  run("letters", /everyday/);
  albums[0].slug = "test-album";
  save();
  mkdirSync(path("content/inbox/test-album"), { recursive: true });
  const file = "content/inbox/test-album/check.txt";
  write(file, Buffer.from([0xff, 0xfe]));
  run("letters", /UTF-8.*check\.txt/);
  for (const date of ["2099-12-01", "2026-02-30", "0000-12-01"]) {
    write(file, `小树\n${date}\n留言`);
    run("letters", /日期.*check\.txt/);
  }
  write(file, "小树\n2025-01-01\n留言");
  write(file + ".md", "误存为 Markdown");
  run("letters", /check\.txt\.md/);
});

test("作品链接保留公开的中文路径和查询参数，拒绝内网、凭据与歧义地址", () => {
  for (const url of ["https://example.org/视频?x=1&y=2#段落", "HTTPS://图片.example.org/a@b"]) {
    assert.equal(isPublicWorkUrl(url), true, url);
  }
  for (const url of [
    "https://localhost/art", "https://127.1/", "https://[::1]/", "https://[::ffff:10.0.0.2]/",
    "https://a.local/", "https://@example.org/", "https://u:p@example.org/", "https:///example.org",
    "https://example.org/a b", "https://example.org\\art", "http://example.org", "/art", null,
  ]) assert.equal(isPublicWorkUrl(url), false, url);
});

test("来信页可复制的投稿示例与说明一致，文字、作品、单独正文和图片均能收稿", t => {
  const { path, read, run, write } = fixture(t);
  run();
  const landing = "public/letters/index.html";
  const html = read(landing);
  assert.match(html, /submit-fufu-message/);
  const inline = html.match(/<summary>投稿示例<\/summary>[\s\S]*?<pre><code>([\s\S]*?)<\/code>/)[1];
  const example = JSON.parse(inline.replaceAll("&quot;", '"'));
  const guide = readFileSync(new URL("../content/inbox/README.md", import.meta.url), "utf8");
  const examples = [...guide.matchAll(/```json\r?\n([\s\S]*?)```/g)].map(m => JSON.parse(m[1]));
  assert.deepEqual(example, examples[0]);
  assert.equal(examples.length, 3);
  const markdown = guide.match(/```markdown\r?\n([\s\S]*?)```/)[1];
  const image = readFileSync(new URL("../public/skins/default/images/waiting-fox.webp", import.meta.url));
  for (const [i, message] of [...examples, examples[2]].entries()) {
    const folder = "content/guestbook/guide-" + i;
    mkdirSync(path(folder), { recursive: true });
    write(folder + "/main.json", JSON.stringify(message));
    if (i >= 2) write(folder + "/drawing.webp", image);
    if (i === 2) write(folder + "/message.md", markdown);
  }
  run();
  const board = read(landing).split("<!-- board:start -->")[1].split("<!-- board:end -->")[0];
  assert.equal(board.match(/<details class="wish">/g).length, 4);
  assert.ok(board.includes(`<span class="message-title">${example.title}</span>`));
  assert.match(board, /class="message-preview">附有 1 张图片/);
  assert.match(board, /芙芙晚安！<\/p>\s*<p>明天见。/);
  assert.match(board, /href="https:\/\/example.org\/my-drawing" target="_blank" rel="noopener noreferrer">查看作品/);
  assert.match(board, /alt="粉色围巾的芙芙"/);
  assert.match(board, /class="wish-attachments"/);
});

test("摘要按字符截取，单行标题必填，格式检查能拦截异常投稿", () => {
  const emoji = "👨‍👩‍👧‍👦";
  assert.equal(guestbookPreview("  你好\n\n  芙芙 🌙  "), "你好 芙芙 🌙");
  assert.equal(guestbookPreview(emoji.repeat(32)), emoji.repeat(32));
  assert.equal(guestbookPreview(emoji.repeat(33)), emoji.repeat(32) + "...");
  const entry = { author: "小树", title: emoji.repeat(40), date: "2025-01-01", text: "晚安" };
  assert.equal(validateGuestbook(entry).title, entry.title);
  for (const title of [undefined, null, 0, [], {}, "", "  ", "\u200b", "两\n行", "两\u2028行", "\ud800", "芙".repeat(41)]) {
    assert.throws(() => validateGuestbook({ ...entry, title }), /标题 title/);
  }
  for (const invalid of [
    { author: ["小树"] }, { author: "\u200d" }, { text: {} }, { text: "\0晚安" }, { text: "\u200b" },
    { occasion: false }, { work: 42 }, { url: "https://localhost/test" }, { previewText: "手写摘要" },
    { bodyHtml: "<img>" }, { imageCount: 3 }, { text: null }, { url: {} },
  ]) assert.throws(() => validateGuestbook({ ...entry, ...invalid }));
  assert.throws(() => validateGuestbook({ ...entry, text: "" }, { markdown: "晚安\0" }), /message\.md/);
});

test("留言板置顶三条，其余每组六条，卡片只显示标题和摘要，无脚本可读详情", t => {
  const { path, read, run, write } = fixture(t);
  for (let i = 1; i <= 22; i++) {
    const folder = "content/guestbook/note-" + i;
    mkdirSync(path(folder), { recursive: true });
    write(folder + "/main.json", JSON.stringify({
      title: "问候 <" + i + ">", author: "投稿人" + i, date: "2025-01-" + String(i).padStart(2, "0"),
      text: i === 21 ? "![晚霞](https://example.org/sunset.webp)\n".repeat(3) :
        i === 22 ? "晚安".repeat(1800) + "最后一行" : "**夜色**\n\n[晚安](https://example.org/)",
    }));
  }
  run();
  const board = read("public/letters/index.html").split("<!-- board:start -->")[1].split("<!-- board:end -->")[0];
  assert.match(board, /往期留言（19）/);
  const summaries = [...board.matchAll(/<details class="wish"><summary>(.*?)<\/summary>/gs)].map(m => m[1]);
  assert.equal(summaries.length, 22);
  assert.match(summaries[0], /问候 &lt;22&gt;/);
  assert.ok(summaries[0].includes("晚安".repeat(16) + "..."));
  assert.match(summaries[1], /附有 3 张图片/);
  assert.match(summaries[2], /夜色 晚安<\/span>/);
  assert.doesNotMatch(summaries.join(""), /最后一行|晚霞|<img|<a |<strong>|投稿人/);
  assert.match(board, /最后一行<\/p>/);
  assert.equal(board.match(/alt="晚霞"/g).length, 3);
  assert.equal(JSON.parse(read("public/data/letters.json")).everyday[0].previewText, "晚安".repeat(16) + "...");
  assert.match(board, /class="wish-pager" hidden/);
  assert.deepEqual(board.split('<div class="mail-grid">').slice(1).map(s => s.match(/<details class="wish">/g).length), [3, 6, 6, 6, 1]);
  assert.deepEqual([...board.matchAll(/<strong>投稿人(\d+)<\/strong>/g)].map(m => +m[1]), Array.from({ length: 22 }, (_, i) => 22 - i));
});

test("按目录收录日常留言并按日期展示，错误投稿保留现有页面", t => {
  const { path, read, run, write } = fixture(t);
  const inbox = "content/guestbook";
  mkdirSync(path(inbox));
  for (const name of ["画作", "01", "03-b", "03-a"]) mkdirSync(path(inbox + "/" + name));
  const file = inbox + "/画作/main.json";
  const drawing = { title: "给芙芙的画", author: "小画家", date: "2025-01-04", work: "https://example.org/art?a=1&b=2" };
  write(file, "\uFEFF" + JSON.stringify(drawing));
  const plain = { title: "问候", author: "小树1", date: "2025-01-01", text: "晚安" };
  write(inbox + "/01/main.json", JSON.stringify(plain));
  write(inbox + "/03-b/main.json", JSON.stringify({ title: "周末", author: "小树B", date: "2025-01-03", text: "周末好" }));
  write(inbox + "/03-a/main.json", JSON.stringify({
    title: "早安", author: "小树A", date: "2025-01-03", text: "早安\n<祝福>", occasion: "来自评论区",
    url: "https://www.bilibili.com/opus/123",
  }));
  run();
  const landing = "public/letters/index.html";
  const html = read(landing);
  const [pinned, older] = html.split('class="older-wishes"');
  assert.deepEqual([...pinned.matchAll(/<strong>(小[^<]+)<\/strong>/g)].map(m => m[1]), ["小画家", "小树A", "小树B"]);
  const plainCard = older.match(/<details class="wish">[\s\S]*?<\/details>/)?.[0] ?? "";
  assert.match(plainCard, /<p>晚安<\/p>/);
  assert.match(plainCard, /小树1/);
  assert.match(plainCard, /芙妮宝投稿/);
  assert.doesNotMatch(plainCard, /<a\b/);
  assert.match(pinned, /早安\n&lt;祝福&gt;/);
  assert.match(pinned, /来自评论区/);
  assert.match(pinned, /分享了一份作品/);
  assert.match(pinned, /href="https:\/\/www\.bilibili\.com\/opus\/123" target="_blank" rel="noopener noreferrer">原动态/);
  assert.match(pinned, /filename=content\/guestbook\/[^"/]+\/main\.json"/);
  assert.equal(pinned.split('href="https://example.org/art?a=1&amp;b=2"').length, 2);
  run();
  assert.equal(read(landing), html);
  for (const url of ["", " \t", null]) {
    write(inbox + "/01/main.json", JSON.stringify({ ...plain, url }));
    run();
    assert.equal(read(landing), html);
  }
  const data = read("public/data/letters.json");
  for (const [bad, error] of [
    [Buffer.from([0xff, 0xfe]), /UTF-8.*画作\/main\.json/], ["{", /有效的 JSON.*画作\/main\.json/],
    [JSON.stringify([drawing]), /一条日常留言.*画作\/main\.json/],
    [JSON.stringify({ ...drawing, title: undefined }), /标题 title.*画作\/main\.json/],
    [JSON.stringify({ ...drawing, title: {} }), /标题 title.*画作\/main\.json/],
    [JSON.stringify({ ...drawing, bodyHtml: "<p>投稿</p>" }), /未识别的字段.*画作\/main\.json/],
    [JSON.stringify({ ...drawing, text: [1] }), /正文 text.*画作\/main\.json/],
    [JSON.stringify({ ...plain, text: "~~~\n~~~" }), /没有可展示.*画作\/main\.json/],
    [JSON.stringify({ ...drawing, date: "2025-02-29" }), /日期.*画作\/main\.json/],
    [JSON.stringify({ ...drawing, work: "https://localhost/a" }), /作品链接.*画作\/main\.json/],
    [JSON.stringify({ ...drawing, url: "http://example.org/original" }), /原动态链接 url.*画作\/main\.json/],
    [JSON.stringify({ ...drawing, work: undefined }), /正文、图片或作品链接.*画作\/main\.json/],
  ]) {
    write(file, bad);
    run("letters", error);
    assert.equal(read(landing), html);
    assert.equal(read("public/data/letters.json"), data);
  }
  rmSync(path(file));
  run("letters", /缺少日常留言入口 main\.json/);
  assert.equal(read(landing), html);
  rmdirSync(path(inbox + "/画作"));
  run();
  const remaining = read(landing);
  assert.doesNotMatch(remaining, /小画家|class="older-wishes"/);
  mkdirSync(path("content/inbox/everyday"));
  write("content/inbox/everyday/旧稿.txt", "小树\n2025-01-01\n晚安");
  run("letters", /旧日常投稿.*content\/guestbook/);
  assert.equal(read(landing), remaining);
});

test("日常留言渲染 Markdown 和同目录图片，校验后发布并随撤回移除副本", t => {
  const { path, read, run, write } = fixture(t);
  const folder = "content/guestbook/小树-20251212";
  mkdirSync(path(folder), { recursive: true });
  const main = folder + "/main.json";
  const body = folder + "/message.md";
  const image = folder + "/画作 1.png";
  const autoImage = folder + "/自动配图.png";
  const output = "public/guestbook-media/小树-20251212";
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=", "base64");
  const metadata = { title: "小树的画册", author: "小树", date: "2025-12-12" };
  write(main, JSON.stringify(metadata));
  write(image, png);
  write(autoImage, png);
  const markdown = [
    "# 给芙芙", "**晚安**，*明天见*",
    "- [作品](https://example.org/gallery?theme=rose&from=blog)",
    "- [站内活动](https://blog.芙眠眠nemu.space/events/)",
    "- [本地附件](<画作 1.png>)",
    "- [只显示文字](file:///sample)",
    "![我的画](<画作 1.png>)",
    "![远程图片](https://example.org/picture.png)",
    "<em>字面标签</em>",
    "```text", "**代码中的星号**", "```",
  ].join("\n\n");
  write(body, markdown);
  run();
  const landing = "public/letters/index.html";
  const html = read(landing);
  assert.match(html, /<h3>给芙芙<\/h3>/);
  assert.match(html, /<strong>晚安<\/strong>，<em>明天见<\/em>/);
  assert.match(html, /<ul><li><a href="https:\/\/example.org\/gallery\?theme=rose&amp;from=blog" target="_blank" rel="noopener noreferrer">作品<\/a><\/li><\/ul>/);
  assert.match(html, /<li>只显示文字<\/li>/);
  assert.match(html, /&lt;em&gt;字面标签&lt;\/em&gt;/);
  assert.match(html, /<pre><code>[\s\n]*\*\*代码中的星号\*\*/);
  assert.match(html, /src="https:\/\/example.org\/picture.png" alt="远程图片"/);
  const localHref = "/guestbook-media/" + encodeURIComponent("小树-20251212") + "/" + encodeURIComponent("画作 1.png");
  const eventsUrl = new URL("https://blog.芙眠眠nemu.space/events/").href;
  assert.ok(html.includes(`<a href="${eventsUrl}">站内活动</a>`));
  assert.ok(html.includes(`<a href="${localHref}">本地附件</a>`));
  assert.ok(html.includes(`<a class="wish-image" href="${localHref}"><img`));
  assert.match(html, /<a class="wish-image" href="https:\/\/example.org\/picture.png" target="_blank" rel="noopener noreferrer">/);
  assert.equal(html.split('src="' + localHref + '" alt="我的画"').length, 2);
  assert.match(html, /<div class="wish-attachments">/);
  for (const name of ["画作 1.png", "自动配图.png"]) assert.deepEqual(readFileSync(path(output + "/" + name)), png);
  assert.equal(existsSync(path(output + "/main.json")), false);
  assert.equal(existsSync(path(output + "/message.md")), false);

  // 坏稿无法覆盖已经生成的页面和图片。另一个留言的路径也不能当作本留言的附件。
  const extra = folder + "/unknown.json";
  write(extra, "{}");
  run("letters", /留言附件.*unknown\.json/);
  assert.equal(read(landing), html);
  rmSync(path(extra));
  write(body, "晚安\0");
  run("letters", /message\.md.*控制字符/);
  assert.equal(read(landing), html);
  write(body, "![缺图](missing.png)");
  run("letters", /找不到同目录图片.*message\.md/);
  assert.equal(read(landing), html);
  write(body, markdown + "\n\n![别处图片](../其他留言/画.png)");
  run();
  assert.doesNotMatch(read(landing), /src="\.\.\/|src="[^"]+其他留言/);
  write(body, markdown);
  write(image, "这不是一张图片");
  run("letters", /图片内容与扩展名不符/);
  assert.deepEqual(readFileSync(path(output + "/画作 1.png")), png);
  write(image, png);
  truncateSync(path(image), 25 * 1024 * 1024 + 1);
  run("letters", /每张留言图片最多 25 MiB/);
  write(image, png);
  write(main, JSON.stringify({ ...metadata, text: "正文也写在这里" }));
  run("letters", /请填写在 text 或 message\.md 中的一处/);
  write(main, JSON.stringify(metadata));

  rmSync(path(body));
  rmSync(path(image));
  run();
  assert.doesNotMatch(read(landing), /画作 1|我的画|字面标签/);
  assert.match(read(landing), /投稿图片 1/);
  assert.equal(existsSync(path(output + "/画作 1.png")), false);
  assert.equal(existsSync(path(output + "/自动配图.png")), true);
  for (const file of [main, autoImage]) rmSync(path(file));
  rmdirSync(path(folder));
  run();
  assert.equal(existsSync(path(output)), false);
  assert.match(read(landing), /等你留下第一条留言/);
});

test("手记按北京时间跨月排序，保留 @署名、换行和模板特殊字符", () => {
  assert.equal(timestampOf("2024-02-29"), Date.parse("2024-02-28T16:00:00Z"));
  for (const date of ["2025-04-31", "2025-01-01T12:00", "0000-01-01"]) {
    assert.throws(() => timestampOf(date), /日期/);
  }
  const template = readFileSync(new URL("../public/journal/index.html", import.meta.url), "utf8");
  const base = { type: "dynamic", id: "1234567890123456789", url: "https://www.bilibili.com/opus/1234567890123456789",
    publishedAt: "2025-01-31T15:59:59Z", excerpt: "谢谢 @小树\n<晚安> $&" };
  const next = { ...base, id: "2", url: "https://t.bilibili.com/2", publishedAt: "2025-01-31T16:00:00Z", excerpt: "新月份" };
  const feed = { author: { name: "测试" }, updatedAt: "2025-02-01", items: [base, next] };
  const output = renderFeed(feed, template);
  assert.equal(renderFeed(feed, output), output);
  assert.deepEqual([...output.matchAll(/data-month="([^"]+)"/g)].map(m => m[1]), ["2025-02", "2025-01"]);
  assert.ok(output.includes("谢谢 @小树\n&lt;晚安&gt; $&amp;"));
  assert.equal(feed.items[0], base);
  for (const invalid of [{ id: 123 }, { id: "2" }, { url: "https://bilibili.com.example.org/" },
    { image: "https://example.org/cover" }, { image: "https://me@i1.hdslb.com/x" }]) {
    assert.throws(() => renderFeed({ ...feed, items: [{ ...base, ...invalid }, next] }, template), /ID|公开链接/);
  }
  assert.throws(() => renderFeed(feed, template + "<!-- feed:end -->"), /标记/);
});

test("直接生成手记页也拒绝 ASMR 纪念投稿和标成动态的视频链接", () => {
  const template = readFileSync(new URL("../public/journal/index.html", import.meta.url), "utf8");
  const video = { type: "video", id: "BV1abcdefghi", title: "【ASMR】周年特别篇", occasion: "直播一周年",
    url: "https://www.bilibili.com/video/BV1abcdefghi/", publishedAt: "2025-06-01" };
  const render = item => renderFeed({ author: { name: "测试" }, items: [item], updatedAt: "2025-06-01" }, template);
  assert.throws(() => render(video), /ASMR/);
  assert.throws(() => render({ ...video, type: "dynamic", id: "123", excerpt: "感谢大家" }), /视频不能/);
  assert.match(render({ ...video, title: "【感谢视频】纪念回的感谢ovo" }), /纪念回的感谢ovo/);
});

test("手记拒绝普通视频和错误日期，含时区的日期按北京时间显示", t => {
  const { path, read, run, write } = fixture(t);
  const portal = read("public/index.html");
  mkdirSync(path("content/journal"));
  write("content/journal/_meta.json", JSON.stringify({ author: { name: "测试" }, updatedAt: "2025-06-01" }));
  const item = { type: "video", id: "test", title: "测试", publishedAt: "2025-05-31T16:00:00Z",
    url: "https://www.bilibili.com/video/test/" };
  const save = () => write("content/journal/test.json", JSON.stringify(item));
  save();
  run("feed", /occasion/);
  item.occasion = "纪念日";
  save();
  run("feed");
  assert.equal(read("public/index.html"), portal);
  assert.ok(read("public/journal/index.html").includes("2025.06.01"));
  for (const day of ["2025-02-29", "2026-02-30T23:30:00+08:00", "2099-12-12"]) {
    item.publishedAt = day;
    save();
    run("feed", /日期/);
  }
});
