import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { readAccount } from "../scripts/account-store.mjs";
import { accountUid, refreshSeconds, statsPath } from "../src/account.js";
import worker from "../src/worker.js";

test("首页静态数字和采样时间对应仓库中最近的账号记录", async () => {
  const { account } = await readAccount();
  const saved = account.samples.at(-1);
  const html = await readFile("public/index.html", "utf8");
  const stats = html.split('class="stat-line">')[1].split('class="stat-time"')[0];
  assert.deepEqual([...stats.matchAll(/<strong>([^<]+)<\/strong>/g)].map(m => m[1]),
    [saved.followers, saved.likes, saved.posts].map(n => n.toLocaleString("zh-CN")));
  assert.ok(html.includes('datetime="' + saved.at + '"'));
});

test("同域接口只允许 GET，固定 UID、缓存键与响应字段，其他路径交给静态资源", async t => {
  const store = new Map();
  const requests = [];
  const oldCache = globalThis.caches;
  t.after(() => { if (oldCache) globalThis.caches = oldCache; else delete globalThis.caches; });
  globalThis.caches = { default: {
    match: async key => store.get(key.url)?.clone(),
    put: async (key, value) => store.set(key.url, value),
  } };
  const env = { ASSETS: { fetch: req => new Response(new URL(req.url).pathname) } };
  const ctx = { waitUntil: () => {} };
  const call = (path, method = "GET") => worker.fetch(new Request("https://example.com" + path, {
    method, headers: { Cookie: "visitor=example" },
  }), env, ctx);
  t.mock.method(globalThis, "fetch", async (url, options) => {
    requests.push(url);
    assert.equal(options.headers, undefined);
    assert.equal(options.redirect, "manual");
    return Response.json({ code: 0, data: { card: { mid: accountUid }, follower: 1, like_num: 2, archive_count: 3 } });
  });
  assert.equal(await (await call("/journal/")).text(), "/journal/");
  assert.equal((await call(statsPath, "POST")).status, 405);
  assert.equal(requests.length, 0);
  const live = await call(statsPath + "?uid=123");
  assert.equal(live.headers.get("cache-control"), "public, max-age=" + refreshSeconds);
  const { current } = await live.json();
  assert.deepEqual(current, { at: current.at, followers: 1, likes: 2, posts: 3, source: "bilibili" });
  assert.deepEqual(await (await call(statsPath)).json(), { current });
  assert.deepEqual(requests, ["https://api.bilibili.com/x/web-interface/card?mid=" + accountUid]);
  store.clear();
  globalThis.fetch.mock.mockImplementation(async () => new Response(null, { status: 412 }));
  const fallback = await call(statsPath);
  assert.equal(fallback.headers.get("cache-control"), "public, max-age=60");
  assert.deepEqual(await fallback.json(), { current: null });
});
