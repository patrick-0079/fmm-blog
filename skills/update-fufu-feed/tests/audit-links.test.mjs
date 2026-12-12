// 在仓库根目录执行 node --test skills/update-fufu-feed/tests/audit-links.test.mjs。
// 所有页面和图片均在内存中构造。使用真正的 Response 流，覆盖读取正文和取消重定向响应的过程。
import assert from "node:assert/strict";
import test from "node:test";
import { auditLinks } from "../scripts/audit-links.mjs";

const author = { uid: "123", name: "芙眠眠nemu", url: "https://space.bilibili.com/123/dynamic" };
const post = { type: "dynamic", id: "100", url: "https://www.bilibili.com/opus/100", excerpt: "晚安\n谢谢@小树 & 大家" };
const video = { type: "video", id: "BV1dp1CzLELU", url: "https://www.bilibili.com/video/BV1dp1CzLELU/", title: "周年纪念" };
const html = (body, title = "动态") => new Response(`<head><title>${title}</title></head><body>${body}</body>`,
  { headers: { "content-type": "text/html; charset=utf-8" } });
const article = () => html("晚安<br>谢谢<a>@小树</a> &amp; 大家");
const redirect = location => new Response(null, { status: 302, headers: { location } });

// 审核器会捕获请求异常，因此在它返回后才断言请求选项，避免把断言错误当成正常的网络失败。
async function check(items, respond, includeAuthor = false) {
  const calls = [];
  const rows = await auditLinks({ author, items }, async (url, options) => {
    const request = new Request(url, options);
    calls.push(request);
    return respond(request.url);
  }, { includeAuthor });
  for (const request of calls) {
    assert.equal(request.method, "GET");
    assert.equal(request.credentials, "omit");
    assert.equal(request.redirect, "manual");
  }
  return { rows, urls: calls.map(r => r.url), states: rows.map(r => r.state) };
}

test("读取失败时先交付该条结果，再继续下一条，保留最终清单", async () => {
  const steps = [], reported = [];
  const rows = await auditLinks({ author, items: [post] }, async url => {
    steps.push(String(url));
    if (String(url) === author.url) throw new DOMException("timeout", "TimeoutError");
    return article();
  }, { onResult(row) {
    reported.push(row);
    steps.push(row.state);
  } });
  assert.deepEqual(steps, [author.url, "待复核", post.url, "通过"]);
  assert.equal(reported[0].reason, "请求超时");
  assert.deepEqual(reported, rows);
});

test("匿名读取空间、分行动态和带站点后缀的视频标题", async () => {
  const { states } = await check([post, video], url => {
    if (url === author.url) return html("", author.name + "的个人空间");
    return url === video.url ? html("", video.title + "_哔哩哔哩_bilibili") : article();
  }, true);
  assert.deepEqual(states, ["通过", "通过", "通过"]);
});

test("200 仍要看正文、验证提示和原标题，脚本里的缓存不能证明原文仍在", async () => {
  for (const [item, response] of [
    [post, html(`<script>${post.excerpt}</script>`)],
    [post, html(`<!--<div>${post.excerpt}</div>-->`)],
    [post, new Response(`<title>${post.excerpt}</title><body></body>`, { headers: { "content-type": "text/html" } })],
    [video, new Response(`<script>"<title>${video.title}</title>"</script>`, { headers: { "content-type": "text/html" } })],
    [post, html(post.excerpt, "安全验证")],
    [video, html("啊叻？视频不见了？", video.title)],
    [video, html("该视频已下架", video.title)],
    [video, html("", "其他作品 " + video.title)],
  ]) {
    assert.deepEqual((await check([item], () => response)).states, ["待复核"]);
  }
  // 正文可能只是评论提及下架。标题明确提示下架时，才标记为疑似失效。
  assert.deepEqual((await check([video], () => html("", "该视频已下架"))).states, ["疑似失效"]);
  const realTitle = { ...video, title: "第一次登录时的回忆" };
  assert.deepEqual((await check([realTitle], () => html("", realTitle.title))).states, ["通过"]);
});

test("404 和 410 疑似失效，限流、断网和填错摘录只需复核，继续检查后续条目", async () => {
  const items = ["404", "410", "429", "500", "501", "502"].map(id =>
    ({ ...post, id, url: "https://www.bilibili.com/opus/" + id }));
  items[4].excerpt = 123;
  const { states, urls } = await check(items, url => {
    const id = Number(url.split("/").at(-1));
    if (id === 500) throw new TypeError("模拟断网");
    return id < 500 ? new Response(null, { status: id }) : article();
  });
  assert.deepEqual(states, ["疑似失效", "疑似失效", "待复核", "待复核", "待复核", "通过"]);
  assert.equal(urls.length, items.length); // 遇到限流不应反复重试。
});

test("图片须有实际内容，不能仅凭 image/png 放行伪装网页或截断文件", async () => {
  const image = "https://i0.hdslb.com/test.png";
  // 一张完整的 1 × 1 PNG，移除最后的 IEND 块即可模拟下载中断。
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=", "base64");
  for (const [body, expected] of [[png, "通过"], [png.subarray(0, -12), "待复核"], ["<html>请完成安全验证</html>", "待复核"]]) {
    const { states } = await check([{ ...post, image }], url => url === image
      ? new Response(body, { headers: { "content-type": "image/png" } }) : article());
    assert.deepEqual(states, ["通过", expected]);
  }
});

test("短链需逐跳核对，跳到别的作品需复核，跳出允许范围前停止请求", async () => {
  const short = "https://b23.tv/abc";
  for (const [target, state, count] of [[post.url, "通过", 2], ["https://t.bilibili.com/999", "待复核", 2], ["https://example.org/", "待复核", 1]]) {
    const { states, urls } = await check([{ ...post, url: short }], url => url === short ? redirect(target) : article());
    assert.deepEqual(states, [state]);
    assert.deepEqual(urls, [short, target].slice(0, count));
  }
});

test("两个 ID 引用同一页只下载一次，按各自 ID 判定并保留两行结果", async () => {
  const { rows, urls } = await check([post, { ...post, id: "999" }], article);
  assert.deepEqual(urls, [post.url]);
  assert.deepEqual(rows.map(row => [row.id, row.state]), [[post.id, "通过"], ["999", "待复核"]]);
});

test("配图和封面共用地址时保留两处结果，图片重定向不能借用原文域名", async () => {
  const image = "https://i0.biliimg.com/shared.webp";
  const { rows, urls } = await check([{ ...post, image }, { ...video, image }], url => {
    if (url === image) return redirect("https://www.bilibili.com/image");
    return url === video.url ? html("", video.title) : article();
  });
  assert.deepEqual(urls, [post.url, image, video.url]);
  assert.deepEqual(rows.filter(row => row.state === "待复核").map(row => [row.id, row.kind]),
    [[post.id, "图片"], [video.id, "封面"]]);
});

test("不向带凭据、错误协议、非默认端口或冒充来源的地址发请求", async () => {
  const blocked = ["http://bilibili.com", "https://name@example.bilibili.com", "https://bilibili.com:8443",
    "https://notbilibili.com", "https://bilibili.com.example.org", "https://hdslb.com"];
  const items = blocked.map(url => ({ ...post, url: url + "/opus/100" }));
  const { rows, urls } = await check(items, article);
  assert.deepEqual(urls, []);
  assert.equal(rows.length, items.length);
  assert.ok(rows.every(row => row.state === "待复核" && row.address === "地址格式异常"));
});

test("限流、超时与循环跳转留给人工复核，仍会检查后续作品", async () => {
  const items = ["403", "412", "429", "500", "501"].map(id =>
    ({ ...post, id, url: "https://www.bilibili.com/opus/" + id }));
  const { rows, states, urls } = await check([...items, post], url => {
    if (url === items[3].url) throw new DOMException("模拟请求超时", "TimeoutError");
    if (url === items[4].url) return redirect("/opus/501");
    return url === post.url ? article() : new Response(null, { status: Number(url.split("/").at(-1)) });
  });
  assert.deepEqual(states, [...items.map(() => "待复核"), "通过"]);
  assert.match(rows[3].reason, /超时/);
  assert.match(rows[4].reason, /跳转/);
  assert.ok(urls.filter(url => url === items[4].url).length <= 6);
});
