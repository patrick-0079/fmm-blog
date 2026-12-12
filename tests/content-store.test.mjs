import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempDisposableSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { readJournal, readEvents, readAlbums } from "../scripts/content-store.mjs";

function fixture(t) {
  const temp = mkdtempDisposableSync(join(tmpdir(), "fmm-content-"));
  t.after(() => temp.remove());
  const root = temp.path;
  const path = file => join(root, "content", file);
  function put(file, data) {
    mkdirSync(join(path(file), ".."), { recursive: true });
    writeFileSync(path(file), typeof data === "string" ? data : JSON.stringify(data));
  }
  function scan(method) {
    const url = new URL("../scripts/content-store.mjs", import.meta.url);
    const code = `import { ${method} } from "${url}"; console.log(JSON.stringify(await ${method}()));`;
    return JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", code],
      { cwd: root, encoding: "utf8", stdio: "pipe" }));
  }
  return { root, put, scan, drop: file => rmSync(path(file)) };
}

test("扫描活动按日期排序，删除条目立即生效，拒绝重复锚点、错误链接和损坏的源文件", t => {
  const { put, scan, drop } = fixture(t);
  const item = { date: "2026-01-01", title: "迎新", text: "新年好", kind: "节日企划", links: [] };
  put("events/README.md", "活动说明");
  put("events/a.json", item);
  put("events/b.json", { ...item, date: "2026-05-01" });
  assert.deepEqual(scan("readEvents").map(e => e.date), ["2026-05-01", "2026-01-01"]);
  drop("events/b.json");
  assert.deepEqual(scan("readEvents"), [item]);
  put("events/c.json", item);
  assert.throws(() => scan("readEvents"), /锚点重复/);
  put("events/c.json", { ...item, date: "2026-10-01", links: [{ label: "原文", href: "javascript:void(0)" }] });
  assert.throws(() => scan("readEvents"), /资料链接/);
  put("events/c.json", "{");
  assert.throws(() => scan("readEvents"), /c\.json/);
});

test("信册从目录名生成网址，分组按文件名排列，缺少封面或分组拼错时定位到文件", t => {
  const { put, scan, drop } = fixture(t);
  const cover = { date: "2026-05-01", title: "五月", image: "/cover.webp", tone: "rose" };
  const item = { author: "小树", text: "晚安" };
  put("letters/may/mail/02.json", { ...item, id: "two" });
  assert.throws(() => scan("readAlbums"), /main\.json/);
  put("letters/may/main.json", cover);
  put("letters/may/mail/01.json", { ...item, id: "one" });
  put("letters/june/main.json", { ...cover, date: "2026-06-01", title: "六月" });
  const albums = scan("readAlbums");
  assert.deepEqual(albums.map(a => a.slug), ["june", "may"]);
  assert.deepEqual(albums[1].letters.map(e => e.id), ["one", "two"]);
  drop("letters/may/mail/02.json");
  assert.deepEqual(scan("readAlbums")[1].letters.map(e => e.id), ["one"]);
  put("letters/may/mails/03.json", item);
  assert.throws(() => scan("readAlbums"), /未知信册分组.*mails/);
});

test("手记目录支持单独增删，缺少整理日期或意外放入候选原文会停止生成", t => {
  const { put, drop, scan, root } = fixture(t);
  const item = { id: "15", type: "dynamic", publishedAt: "2026-05-12", url: "https://www.bilibili.com/opus/15", excerpt: "晚安" };
  const meta = { author: { name: "测试" }, updatedAt: "2026-05-12" };
  put("journal/_meta.json", { author: meta.author });
  put("journal/one.json", item);
  assert.throws(() => scan("readJournal"), /整理日期/);
  put("journal/_meta.json", meta);
  put("journal/two.json", { ...item, id: "12", publishedAt: "2026-05-11", original: "不应发布" });
  assert.throws(() => scan("readJournal"), /original.*two\.json/);
  drop("journal/two.json");
  const render = fileURLToPath(new URL("../scripts/render-feed.mjs", import.meta.url));
  execFileSync(process.execPath, [render], { cwd: root });
  assert.deepEqual(JSON.parse(readFileSync(join(root, "public/data/feed.json"))), { ...meta, items: [item] });
});

test("只复制内容目录即可构建出全部数据，生日信件和三段长信不丢失", async t => {
  const { root } = fixture(t);
  cpSync(new URL("../content", import.meta.url), join(root, "content"), { recursive: true });
  const build = fileURLToPath(new URL("../scripts/build.mjs", import.meta.url));
  execFileSync(process.execPath, [build], { cwd: root });
  const load = file => JSON.parse(readFileSync(join(root, "public/data", file + ".json")));
  assert.deepEqual((await readJournal()).feed, load("feed"));
  assert.deepEqual(await readEvents(), load("events"));
  const generated = load("letters").albums;
  const source = await readAlbums();
  assert.deepEqual(generated.map(g => g.slug), source.map(a => a.slug));
  for (const [index, album] of source.entries()) {
    const messages = generated[index].groups.find(g => g.id === "messages")?.entries || [];
    for (const item of album.messages || []) assert.ok(messages.some(m => m.text === item.text && m.author === item.author));
    for (const [name, items] of [["mail", album.letters], ["stars", album.stars]]) {
      assert.deepEqual(generated[index].groups.find(g => g.id === name)?.entries, items);
    }
  }
});
