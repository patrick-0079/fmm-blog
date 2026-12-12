// 黑盒检查助手输出，直接把稿子交给项目实际收稿器。整个过程离线，写入只发生在副本里。
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const prepare = "skills/submit-fufu-message/scripts/prepare-message.mjs";
function fixture(t, files = []) {
  const folder = mkdtempDisposableSync(join(tmpdir(), "fufu-message-test-"));
  t.after(() => folder.remove());
  const path = name => join(folder.path, name);
  for (const name of [prepare, "scripts/work-url.mjs", "scripts/guestbook-media.mjs", "scripts/guestbook-format.mjs",
    "scripts/guestbook-markdown.mjs", ...files]) {
    cpSync(new URL("../../../" + name, import.meta.url), path(name));
  }
  const run = (draft, script = prepare) => spawnSync(process.execPath, [script === prepare ? path(script) : fileURLToPath(new URL("../../../" + script, import.meta.url))], {
    cwd: script === prepare ? path("skills") : folder.path, encoding: "utf8", input: Buffer.isBuffer(draft) ? draft : JSON.stringify(draft),
  });
  const message = draft => {
    const result = run(draft);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };
  return { path, run, message };
}

test("重名、分段、符号昵称和纯作品投稿能被站内生成器正确收录", t => {
  const render = "scripts/render-letters.mjs";
  // 不复制读者的投稿。用一份空列表和真实页面外壳检查显示位置与作品入口。
  const { path, run, message } = fixture(t, ["public/letters/index.html"]);
  mkdirSync(path("content/guestbook"), { recursive: true });
  mkdirSync(path("content/inbox"));
  mkdirSync(path("content/letters"));
  const base = { title: "一份问候", nickname: "小/树", date: "2025-12-12" };
  const paths = [];
  for (const { images = [], ...draft } of [{ text: "晚安！\n\n明天见。" }, { work: "https://example.org/art" }, { images: ["投稿图.png"] }]) {
    const result = message({ ...base, ...draft, images });
    const url = new URL(result.url);
    assert.equal(url.origin + url.pathname, "https://github.com/patrick-0079/fmm-blog/new/main");
    assert.deepEqual([...url.searchParams], [["filename", result.path]]);
    assert.deepEqual(JSON.parse(result.content), { title: base.title, author: base.nickname, date: base.date, ...draft });
    assert.equal(result.title, "日常留言板投稿 · 小/树");
    assert.deepEqual(result.images, images);
    paths.push(result.path);
    mkdirSync(path(result.directory));
    writeFileSync(path(result.path), result.content, { flag: "wx" });
    for (const image of images) {
      const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=", "base64");
      writeFileSync(path(result.directory + "/" + image), png);
    }
  }
  assert.deepEqual(paths, [
    "content/guestbook/小-树-20251212/main.json",
    "content/guestbook/小-树-20251212-2/main.json",
    "content/guestbook/小-树-20251212-3/main.json",
  ]);
  const rendered = run(undefined, render);
  assert.equal(rendered.status, 0, rendered.stderr);
  const page = readFileSync(path("public/letters/index.html"), "utf8");
  const board = page.split("<!-- board:start -->")[1].split("<!-- board:end -->")[0];
  assert.match(board, /<p>晚安！<\/p>\s*<p>明天见。<\/p>/);
  assert.equal(board.match(/小\/树/g).length, 3);
  assert.equal(board.match(/class="message-title">一份问候/g).length, 3);
  assert.ok(board.includes('href="https://example.org/art"') && board.includes("查看作品"));
  assert.match(board, /<img src="\/guestbook-media\/[^"]+" alt="投稿图片 1"/);
  assert.equal(existsSync(path("public/guestbook-media/小-树-20251212-3/投稿图.png")), true);
});

test("默认填写北京时间，保留原署名与末行作品，整理草稿不会创建投稿", t => {
  const { path, message } = fixture(t);
  const today = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  const before = today();
  const work = "HTTPS://example.org/作品?x=1&y=2#画";
  const result = message({ title: "  晚安🌙  ", nickname: "ＣＯＮ", text: '晚安🌙\r\n\r\n  明天见！"再会"\\\r\n  ' + work + "  \r\n" });
  const entry = JSON.parse(result.content);
  const { date } = entry;
  assert.ok(date === before || date === today());
  assert.equal(result.filename, "main.json");
  assert.equal(result.directory, "content/guestbook/留言-" + date.replaceAll("-", ""));
  assert.deepEqual(entry, { title: "晚安🌙", author: "ＣＯＮ", date, text: '晚安🌙\n\n  明天见！"再会"\\', work });
  for (const hint of [/公开/, /北京时间/, /查看作品/, /无需登录/]) {
    assert.match(result.warnings.join("\n"), hint);
  }
  assert.equal(existsSync(path("content")), false);
});

test("拒绝错误日期、空稿和私密地址。报错不回显凭据信息", t => {
  const { run } = fixture(t);
  for (const invalid of [
    { title: undefined, text: "问候" }, { title: "  ", images: ["drawing.png"] },
    { title: "两\n行", work: "https://example.org/" }, { title: "长".repeat(41), text: "问候" },
    { title: 1, text: "问候" }, { text: "晚安\0" },
    {}, { nickname: "小\n树", text: "晚安" }, { text: 123 }, { text: "晚安", extra: "private" },
    { date: "2025-02-29", text: "晚安" }, { date: "9999-12-31", text: "晚安" },
    { text: "http://example.org/art" }, { work: "https://user:private@example.org/art" },
    { work: "https://[::ffff:127.0.0.1]/private" }, { work: "https://localhost/private" },
    { text: "https://example.org/a", work: "https://example.org/b" },
    { text: "https://example.org/a\n\nhttps://example.org/b" },
    { images: ["../picture.png"] }, { images: ["picture.svg"] },
    { images: ["picture.png", "Picture.png"] }, { images: "picture.png" },
  ]) {
    const result = run({ title: "问候", nickname: "小树", ...invalid });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.ok(result.stderr && !result.stderr.includes("private"));
  }
});

test("投稿助手按 Markdown 解析结果拒收空稿，并核对草稿里的配图名", t => {
  const { message, run } = fixture(t);
  const draft = { title: "小树的画", nickname: "小树", text: "![晚霞](private.png)" };
  const result = message({ ...draft, images: ["private.png"] });
  assert.equal(JSON.parse(result.content).text, draft.text);
  for (const invalid of [{ ...draft, images: ["other.png"] }, { ...draft, text: "~~~\n~~~" }]) {
    const failed = run(invalid);
    assert.equal(failed.status, 1);
    assert.equal(failed.stdout, "");
    assert.match(failed.stderr, invalid.images ? /图片名/ : /没有可展示/);
    assert.doesNotMatch(failed.stderr, /private/);
  }
});

test("拒绝损坏的 UTF-8 和 JSON，解析错误不带原稿", t => {
  const { run } = fixture(t);
  for (const source of [Buffer.from([0xff, 0xfe]), Buffer.from('{"nickname":"private"')]) {
    const result = run(source);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /UTF-8 JSON/);
    assert.doesNotMatch(result.stderr, /private/);
  }
});
