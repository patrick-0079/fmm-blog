import assert from "node:assert/strict";
import test from "node:test";
import { renderFeed } from "../../../scripts/render-feed.mjs";
import { verifyPage } from "../scripts/verify-page.mjs";

const template = [
  '<small id="entry-count"></small><span id="feed-collected"></span>',
  "<!-- feed:start -->", "<!-- feed:end -->", "<p>保留手写区域</p>",
].join("\n");
const feed = {
  author: { name: "测试 & 作者" }, updatedAt: "2025-03-02",
  items: [
    { type: "dynamic", id: "1", excerpt: "旧稿", publishedAt: "2024-12-31", url: "https://b23.tv/first" },
    { type: "video", id: "BV1abcdefghi", title: "跨年 & 感谢", occasion: "跨年",
      publishedAt: "2024-12-31T16:00:00Z", url: "https://www.bilibili.com/video/BV1abcdefghi/",
      image: "https://i1.hdslb.com/test.jpg?x=1&y=2", imageAlt: '"纪念"封面' },
    { type: "dynamic", id: "2", excerpt: "晚安 <3\r\n@小树 &amp; 大家",
      publishedAt: "2025-01-01", url: "https://www.bilibili.com/opus/2" },
  ],
};
const html = renderFeed(feed, template);

test("跨年按北京时间分月，同一时刻维持原顺序，兼容 CRLF 和已含实体的原文", () => {
  const before = structuredClone(feed);
  const page = html.replace(/\r?\n/g, "\r\n");
  assert.deepEqual(verifyPage(feed, page), { count: 3, collected: "2025-03-02" });
  assert.deepEqual(feed, before);
  assert.ok(page.includes('data-type="video" data-month="2025-01"'));
  assert.ok(page.indexOf("跨年") < page.indexOf("晚安") && page.indexOf("晚安") < page.indexOf("旧稿"));
  assert.ok(page.includes("晚安 &lt;3\r\n@小树 &amp;amp; 大家"));
  assert.ok(page.includes('alt="&quot;纪念&quot;封面"'));
});

test("核对每张卡片、图片回退日期、筛选字段、源链接及生成区外的标签", () => {
  for (const [from, to, error] of [
    ["共 3 篇", "共 2 篇", /entry-count/],
    ["整理于 2025.03.02", "整理于 2025.03.01", /feed-collected/],
    ['class="entry-card" data-type="video"', 'class="entry-card" data-type="dynamic"', /筛选类型/],
    ['data-month="2025-01"', 'data-month="2024-12"', /筛选月份/],
    ["JAN · 2025", "DEC · 2024", /日期页年月/],
    ["&quot;纪念&quot;封面", "错误封面", /图片描述/],
    ["&amp;y=2", "&amp;y=3", /图片地址/],
    ['cite="https://', 'cite="http://', /摘录出处/],
    ["旧稿", "替换了原文", /动态原句/],
    ["跨年 &amp; 感谢", "跨年", /视频原标题/],
    ["阅读原动态", "未同步的手改", /生成区/],
    ["<!-- feed:end -->", "<b>多余的内容</b><!-- feed:end -->", /生成区/],
  ]) {
    const changed = html.replace(from, to);
    assert.notEqual(changed, html, from);
    assert.throws(() => verifyPage(feed, changed), error, from);
  }
});

test("无新增时也拒绝生成器无法接受的数据，即使手写卡片与数据一致", () => {
  const invalid = structuredClone(feed);
  invalid.items[1].occasion = " ";
  assert.throws(() => verifyPage(invalid, html), /occasion/);
  // Date.parse 会把 2 月 30 日归到 3 月 2 日，不能只比较显示的整理日。
  assert.throws(() => verifyPage({ ...feed, updatedAt: "2025-02-30" }, html), /日期/);
  for (const domain of ["hdslb.com", "b23.tv"]) {
    const change = text => text.replaceAll(domain, domain + ".example.org");
    assert.throws(() => verifyPage(JSON.parse(change(JSON.stringify(feed))), change(html)), /链接/);
  }
});
