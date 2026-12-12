// 用 Node 自带测试运行器检查选稿录入、更新和重跑。所有写入都在独立的临时副本。
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { mergeCandidates } from "../scripts/update-feed.mjs";
import { verifyPage } from "../scripts/verify-page.mjs";

const author = { name: "测试作者", uid: "123", url: "https://space.bilibili.com/123/dynamic" };
const feed = { author, updatedAt: "2025-01-01", items: [
  { type: "dynamic", id: "12", url: "https://www.bilibili.com/opus/12", excerpt: "旧稿", publishedAt: "2024-12-31" },
] };
const post = {
  authorUid: author.uid, publishedAt: "2025-05-31T16:01:00Z", url: "https://t.bilibili.com/9876543210123456789?from=share",
  original: "前文。晚安！\n谢谢@小树", excerpt: "晚安！\n谢谢@小树",
};
const video = {
  authorUid: author.uid, publishedAt: "2025-06-02", url: "https://www.bilibili.com/video/BV1abcdefghi/",
  original: "一年 & 一天", occasion: "直播一周年",
};

test("不替作者改写，不接收无纪念事项的视频，不将核对材料公开", () => {
  for (const wrong of [
    { ...post, excerpt: "晚安！\n谢谢小树" }, { ...post, authorUid: "999" },
    { ...post, id: Number("9876543210123456789") }, { ...post, image: "https://i0.hdslb.com/p.jpg" },
    { ...video, occasion: " " }, { ...video, title: "改写的标题" },
  ]) assert.throws(() => mergeCandidates(feed, [wrong]));
  const { next, skipped } = mergeCandidates(feed, [post, post, video]);
  assert.deepEqual(skipped, ["9876543210123456789"]);
  assert.equal(next.items[0].title, video.original);
  assert.equal(next.items[1].url, "https://www.bilibili.com/opus/9876543210123456789");
  assert.ok(!JSON.stringify(next).includes("前文"));
  assert.equal(feed.items.length, 1);
});

test("不能因候选和源数据同时缺失作者 UID 或同用数字就通过核验", () => {
  for (const uid of [undefined, "", 123]) {
    const invalid = { ...feed, author: { ...author, uid } };
    assert.throws(() => mergeCandidates(invalid, [{ ...post, authorUid: uid }]), /UID/);
  }
});

test("候选用站内公历和时区规则，须先展开短链，配图只收允许的 HTTPS 来源", () => {
  for (const [fields, error] of [
    [{ publishedAt: "2025-02-29" }, /日期/],
    [{ publishedAt: "2025-06-01T09:30:00" }, /时区/],
    [{ publishedAt: "2099-01-01" }, /未来/],
    [{ url: "https://b23.tv/short" }, /展开/],
    [{ url: "https://bilibili.com.example.org/opus/12" }, /链接/],
    [{ image: "https://www.bilibili.com/post.png", imageAlt: "配图" }, /链接/],
    [{ image: "http://i1.hdslb.com/image.jpg", imageAlt: "配图" }, /链接/],
  ]) assert.throws(() => mergeCandidates(feed, [{ ...post, ...fields }]), error);

  const image = "https://i0.biliimg.com/cover.jpg";
  const { next } = mergeCandidates(feed, [
    { ...video, image, imageAlt: "纪念封面", note: "内部备注" },
    { ...post, url: "https://www.bilibili.com/dynamic/12?share=1" },
  ]);
  assert.equal(next.items.length, 2);
  assert.equal(next.items[0].image, image);
  assert.ok(!("note" in next.items[0]));
  assert.equal(next.items[1].excerpt, "旧稿");
});

function fixture(t, scenario = "") {
  const folder = mkdtempDisposableSync(join(tmpdir(), "fufu-update-test-"));
  t.after(() => folder.remove());
  const path = name => join(folder.path, name);
  const read = name => readFileSync(path(name), "utf8");
  const write = (name, value) => writeFileSync(path(name), value);
  const data = "public/data/feed.json", page = "public/index.html";
  const script = fileURLToPath(new URL("../scripts/update-feed.mjs", import.meta.url));
  mkdirSync(path("public/data"), { recursive: true });
  mkdirSync(path("scripts"));
  copyFileSync(new URL("../../../scripts/render-feed.mjs", import.meta.url), path("scripts/render-feed.mjs"));
  write(data, JSON.stringify(feed));
  write(page, '<p>保留手写区域</p><small id="entry-count"></small><span id="feed-collected"></span>\n<!-- feed:start -->\n<!-- feed:end -->');
  write("batch.json", JSON.stringify([video, post]));
  const run = (...args) => execFileSync(process.execPath, args, {
    cwd: folder.path, encoding: "utf8", stdio: "pipe", env: { ...process.env, TEST_SCENARIO: scenario },
  });
  run("scripts/render-feed.mjs");

  // 仅在测试子进程里用假响应替代全部网络请求。记录实际访问的地址，避免只检查日志文案。
  write("mock.mjs", `
    import { appendFileSync } from "node:fs";
    globalThis.fetch = async url => {
      appendFileSync("requests.txt", url.href + "\\n");
      if (url.pathname === "/opus/12" && process.env.TEST_SCENARIO === "limited") {
        return new Response(null, { status: 412 });
      }
      if (url.pathname.includes("video")) {
        if (process.env.TEST_SCENARIO === "deleted") return new Response(null, { status: 410 });
        if (process.env.TEST_SCENARIO === "edited") appendFileSync("public/index.html", "<!-- 同时修改 -->");
      }
      const title = url.pathname.includes("video") ? "一年 &amp; 一天" : "测试作者";
      return new Response("<title>" + title + "</title>旧稿 晚安！<br>谢谢@小树", {headers:{"content-type":"text/html"}});
    };`);
  function update(...args) {
    write("requests.txt", "");
    run("--import", "./mock.mjs", script, ...args);
    return read("requests.txt").trim().split("\n");
  }
  const initial = [read(data), read(page)];
  return { data, page, read, write, update, initial };
}

test("无新增也查全部旧链接。预演不落盘，正式写入后可重复运行，保留手改", t => {
  const { data, page, read, write, update, initial } = fixture(t);
  assert.deepEqual(update(), [author.url, feed.items[0].url]);
  update("batch.json");
  assert.deepEqual([read(data), read(page)], initial);
  update("batch.json", "--write");
  const after = [read(data), read(page)];
  const saved = JSON.parse(after[0]);
  assert.equal(verifyPage(saved, after[1]).count, 3);
  assert.ok(after[1].includes("保留手写区域") && after[1].includes("2025.06.01"));
  assert.deepEqual(update("batch.json", "--write"), [author.url, ...saved.items.map(item => item.url)]);
  assert.deepEqual([read(data), read(page)], after);

  // 即使输入中没有新条目，源数据与卡片不一致也需要被发现，不能静默覆盖现场。
  write(page, after[1].replace("旧稿", "手改未同步"));
  assert.throws(() => update("batch.json", "--write"));
  assert.equal(read(data), after[0]);
  assert.ok(read(page).includes("手改未同步"));
});

test("旧稿访问受限时仍可完成本地写入，退出码 2 提醒编辑复核", t => {
  const { data, page, read, update } = fixture(t, "limited");
  assert.throws(() => update("batch.json", "--write"), { status: 2, stdout: /待复核[\s\S]*本地已新增 2 篇/ });
  assert.equal(verifyPage(JSON.parse(read(data)), read(page)).count, 3);
});

test("新增稿疑似失效时检查完其他链接并中止写入", t => {
  const { data, page, read, update, initial } = fixture(t, "deleted");
  assert.throws(() => update("batch.json", "--write"), { status: 1, stderr: /复核新增链接/ });
  assert.deepEqual(read("requests.txt").trim().split("\n"),
    [author.url, feed.items[0].url, video.url, "https://www.bilibili.com/opus/9876543210123456789"]);
  assert.deepEqual([read(data), read(page)], initial);
});

test("检查期间首页被编辑时保留现场，数据也不落盘", t => {
  const { data, page, read, update, initial } = fixture(t, "edited");
  assert.throws(() => update("batch.json", "--write"), { status: 1, stderr: /检查期间文件有变化/ });
  assert.equal(read(data), initial[0]);
  assert.equal(read(page), initial[1] + "<!-- 同时修改 -->");
});
