import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { renderFeed, timestampOf } from "../scripts/render-feed.mjs";
import { isPublicWorkUrl } from "../scripts/work-url.mjs";

// All writes, including the retirement of generated pages, happen in a disposable copy.
function fixture(t) {
  const temp = mkdtempDisposableSync(join(tmpdir(), "nemu-render-"));
  t.after(() => temp.remove());
  const path = name => join(temp.path, name);
  for (const name of ["scripts", "public/index.html", "public/letters/index.html"]) {
    cpSync(new URL("../" + name, import.meta.url), path(name), { recursive: true });
  }
  const read = name => readFileSync(path(name), "utf8");
  const write = (name, value) => writeFileSync(path(name), value);
  // A real submission in a renamed album would invalidate an unrelated test.
  mkdirSync(path("public/data"));
  mkdirSync(path("content/inbox"), { recursive: true });
  write("content/guestbook.json", "[]");
  const albums = [{
    slug: "spring", title: "春日来信", tone: "lilac", image: "/cover.webp", date: "2025-01-01",
    letters: [{ id: "greeting", author: "小花", text: "春天好\n\u00a0 \n小花", abridged: true }],
    stars: [{ id: "star", author: "小花", text: "晚安" }],
  }];
  const save = () => write("content/letters.json", JSON.stringify(albums));
  save();
  const run = (script = "letters", error) => {
    const result = spawnSync(process.execPath, ["scripts/render-" + script + ".mjs"], {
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
  mkdirSync(path("content/inbox/everyday"), { recursive: true });
  const file = "content/inbox/everyday/check.txt";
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

test("日常留言按日期置顶三条，作品仅展示一次，拒收错误稿时保留现有页面", t => {
  const { path, read, run, write } = fixture(t);
  const inbox = "content/inbox/everyday";
  mkdirSync(path(inbox));
  const file = inbox + "/画作.txt";
  write(file, "\uFEFF小画家\r\n2025-01-04\r\n https://example.org/art?a=1&b=2 \r\n");
  for (const day of [1, 3, 2]) write(inbox + "/" + day + ".txt", `小树${day}\n2025-01-0${day}\n晚安`);
  run();
  const landing = "public/letters/index.html";
  const html = read(landing);
  const [pinned, older] = html.split('class="older-wishes"');
  assert.deepEqual([...pinned.matchAll(/<strong>(小[^<]+)<\/strong>/g)].map(m => m[1]), ["小画家", "小树3", "小树2"]);
  assert.match(older, /小树1/);
  assert.equal(pinned.split('href="https://example.org/art?a=1&amp;b=2"').length, 2);
  for (const bad of ["https://localhost/a", "https://example.org/a\nhttps://example.org/b"]) {
    write(file, "小画家\n2025-01-04\n" + bad);
    run("letters", /作品链接.*画作\.txt/);
    assert.equal(read(landing), html);
  }
});

test("手记按北京时间跨月排序，保留 @署名、换行和模板特殊字符", () => {
  assert.equal(timestampOf("2024-02-29"), Date.parse("2024-02-28T16:00:00Z"));
  for (const date of ["2025-04-31", "2025-01-01T12:00", "0000-01-01"]) {
    assert.throws(() => timestampOf(date), /日期/);
  }
  const template = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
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

test("手记拒绝普通视频和错误日期，含时区的日期按北京时间显示", t => {
  const { read, run, write } = fixture(t);
  const source = "public/data/feed.json";
  const item = { type: "video", id: "test", title: "测试", publishedAt: "2025-05-31T16:00:00Z",
    url: "https://www.bilibili.com/video/test/" };
  const save = () => write(source, JSON.stringify({ author: { name: "测试" }, items: [item], updatedAt: "2025-06-01" }));
  save();
  run("feed", /occasion/);
  item.occasion = "纪念日";
  save();
  run("feed");
  assert.ok(read("public/index.html").includes("2025.06.01"));
  for (const day of ["2025-02-29", "2026-02-30T23:30:00+08:00", "2099-12-12"]) {
    item.publishedAt = day;
    save();
    run("feed", /日期/);
  }
});
