import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { renderPage } from "../../../scripts/prerender.mjs";
import { renderFeed } from "../../../scripts/render-feed.mjs";
import { accountUid } from "../../../src/account.js";
import { changes } from "../scripts/review-changes.mjs";

test("相同记录不报变化，同一天替换同时保留前后值，缺失或重复标识拒绝比较", () => {
  const old = { at: "2025-01-01T08:00:00+08:00", followers: 10 };
  const latest = { at: "2025-01-01T22:00:00+08:00", followers: 9 };
  const day = item => item.at.slice(0, 10);
  assert.deepEqual(changes([old], [{ ...old }], day), { 新增: [], 修改: [], 移除: [] });
  assert.deepEqual(changes([old], [latest], day), { 新增: [], 修改: [{ 原值: old, 新值: latest }], 移除: [] });
  assert.throws(() => changes([old, latest], [], day), /重复/);
  assert.throws(() => changes([], [{}], row => row.id), /缺失/);
});

// 用临时 Git 仓库模拟远端版本和未发布的本地改动，不依赖实际分支、远端或已生成的文件。
function fixture(t) {
  const temp = mkdtempDisposableSync(join(tmpdir(), "fufu-review-"));
  t.after(() => temp.remove());
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  const opts = { cwd: temp.path, env, encoding: "utf8", windowsHide: true };
  const git = (...args) => execFileSync("git", args, opts).trim();
  const write = (file, value) => {
    const path = join(temp.path, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, typeof value === "string" ? value : JSON.stringify(value));
  };
  const author = { uid: accountUid, name: "测试作者", url: `https://space.bilibili.com/${accountUid}/dynamic` };
  const item = (id, excerpt, publishedAt = "2025-01-01") =>
    ({ id, type: "dynamic", publishedAt, excerpt, url: "https://www.bilibili.com/opus/" + id });
  const event = { date: "2025-01-01", kind: "纪念回", title: "测试活动",
    links: [{ label: "活动回顾", href: "https://www.bilibili.com/opus/21", excerpt: "新增回顾" }] };
  const feedPath = "public/data/feed.json";
  const eventPath = "content/events/2025-01-01.json";
  git("init", "-q", "--template=");
  write(feedPath, { author, updatedAt: "2025-01-01", items: [item("11", "移除稿"), item("12", "旧稿")] });
  write(eventPath, { ...event, links: [], text: "旧活动" });
  git("add", "--", feedPath, eventPath);
  const sha = git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit-tree", git("write-tree"), "-m", "fixture");
  git("update-ref", "HEAD", sha);
  const meta = { author, updatedAt: "2025-01-02" };
  const feed = { ...meta, items: [item("13", "新增稿", meta.updatedAt), item("12", "修订稿")] };
  const account = { uid: accountUid, samples: [
    { at: "2025-01-01T12:00:00+08:00", followers: 2, likes: 3, posts: 4, source: "bilibili" },
  ] };
  write("content/account.json", account);
  write("public/data/account.json", account);
  write("public/index.html", renderPage("/", account));
  write("content/journal/_meta.json", meta);
  for (const row of feed.items) write(`content/journal/${row.publishedAt}-${row.id}.json`, row);
  write(feedPath, feed);
  write("public/journal/index.html", renderFeed(feed));
  write(eventPath, event);
  git("add", "--", eventPath);
  write("public/data/events.json", [event]);
  write("public/events/index.html", renderPage("/events/", [event]));
  const cli = fileURLToPath(new URL("../scripts/review-changes.mjs", import.meta.url));
  return {
    sha, write, read: file => readFileSync(join(temp.path, file), "utf8"),
    status: () => git("status", "--porcelain", "--untracked-files=all"),
    run: (ref = "HEAD", ...args) => spawnSync(process.execPath, [cli, ref, ...args], opts),
  };
}

test("先用本地旧采样划定增量窗口，保留动态、视频和 Git 回查依据，读取失败不得静默成功", t => {
  const repo = fixture(t);
  const previous = JSON.parse(repo.read("content/account.json"));
  previous.samples[0].at = "2025-01-03T09:12:34+08:00";
  repo.write("content/account.json", previous);
  const { status, stdout, stderr } = repo.run("HEAD", "--range");
  assert.equal(status, 0, stderr);
  assert.match(stdout, /增量查新从 2025-01-03T09:12:34\+08:00 开始，向前覆盖北京时间 2025-01-03 全天/);
  assert.match(stdout, /动态 最近已收 .*至少回查到 2025-01-01 全天/);
  assert.match(stdout, /视频 缺少已收边界/);
  assert.match(stdout, /基线最后粉丝采样 尚无相关记录/);
  assert.ok(stdout.includes(repo.sha));
  assert.deepEqual(JSON.parse(repo.read("content/account.json")), previous);
  repo.write("content/account.json", "[]");
  const failed = repo.run("HEAD", "--range");
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /上次粉丝采样读取失败/);
  assert.match(failed.stdout, /上次手记提交/);
  assert.doesNotMatch(failed.stdout, /增量查新从/);
});

test("清单逐条覆盖首次账号历史、手记增改删、整理日与已暂存活动，且不改动工作区", t => {
  const repo = fixture(t);
  const before = repo.status();
  const { status, stdout, stderr } = repo.run();
  assert.equal(status, 0, stderr);
  assert.ok(stdout.includes(repo.sha));
  assert.match(stdout, /账号采样 新增 1，修改 0，移除 0/);
  assert.match(stdout, /手记与纪念视频 新增 1，修改 1，移除 1/);
  assert.match(stdout, /新增 .*\/opus\/13/);
  assert.match(stdout, /修改 .*旧稿.*修订稿/);
  assert.match(stdout, /移除 .*移除稿/);
  assert.match(stdout, /手记整理信息 新增 0，修改 1，移除 0/);
  assert.match(stdout, /活动纪事 新增 0，修改 1，移除 0/);
  assert.match(stdout, /修改 .*旧活动.*新增回顾/);
  assert.match(stdout, /未跟踪文件[\s\S]*content\/account\.json/);
  assert.equal(repo.status(), before);
});

test("基线读取失败或生成文件不一致时明确失败，不输出空清单也不覆盖手改", t => {
  const repo = fixture(t);
  const missing = repo.run("missing-ref");
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /清单未生成/);
  assert.equal(missing.stdout, "");
  for (const file of ["public/index.html", "public/data/feed.json", "public/data/events.json"]) {
    const original = repo.read(file);
    repo.write(file, "[]");
    const result = repo.run();
    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes(file), result.stderr);
    assert.equal(result.stdout, "");
    assert.equal(repo.read(file), "[]");
    repo.write(file, original);
  }
});
