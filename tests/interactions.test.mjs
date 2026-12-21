import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { mountHome } from "../src/skins/default/motion.js";
import { mountCard } from "../src/card.js";
import { readAlbums, readEvents } from "../scripts/content-store.mjs";
import { routeOf } from "../src/router.js";
import { journalView, eventsView, groupId } from "../src/collections.js";

test("同一套路径支持站内切换、旧首页书签、静态入口和信件深链接", () => {
  const route = path => routeOf(new URL(path, "https://example.org"));
  assert.equal(route("/?from=bookmark#entries").href, "/journal/?from=bookmark#entries");
  assert.equal(route("/#about").href, "/journal/#about");
  assert.equal(route("/#diary").path, "/");
  assert.equal(route("/events/index.html").href, "/events/");
  assert.equal(route("/journal").source, "feed");
  assert.equal(route("/letters/birthday-2026/#mail").source, "letters");
  assert.equal(route("/letters/first-anniversary/#%E4%BF%A1").anchor, "信");
  assert.equal(route("/letters/#%").anchor, "%");
  for (const path of ["/images/photo.webp", "/data/feed.json", "/letters/abc/foo/", "/unknown/"]) {
    assert.equal(route(path), null);
  }
});

test("手记按北京时间分组，类型切换排除不存在的月份，恢复分页和排序不修改源数据", () => {
  const items = [
    { type: "dynamic", publishedAt: "2025-05-31" },
    { type: "dynamic", publishedAt: "2025-05-31T16:00:00Z" },
    { type: "video", publishedAt: "2025-04-01" },
  ];
  const saved = { type: "dynamic", month: "2025-06", limit: 15, order: "old" };
  const result = journalView(items, saved);
  assert.deepEqual(result.months, ["2025-06", "2025-05"]);
  assert.equal(result.matches.length, 1);
  assert.equal(result.matches[0].day, "2025-06-01");
  assert.deepEqual(result.selection, saved);
  const videos = journalView(items, { ...saved, type: "video", limit: -1 });
  assert.deepEqual(videos.selection, { type: "video", month: "", limit: 5, order: "old" });
  assert.equal(videos.matches.length, 1);
  assert.equal(items[0].publishedAt, "2025-05-31");
});

test("活动排序和计数可恢复，失效的旧分类回到全部活动", () => {
  const items = [{ date: "2026-10-24", kind: "纪念回" }, { date: "2026-05-31", kind: "节日企划" }];
  const view = eventsView(items, { order: "old", kind: "纪念回" });
  assert.equal(view.count, 1);
  assert.equal(view.ordered[0], items[1]);
  assert.equal(eventsView(items, { kind: "互动" }).count, 2);
  assert.equal(eventsView(items, { order: "invalid" }).order, "new");
});

test("生日信册按来信时间保留 18 封信、20 段原稿和独立的祝福分组", async () => {
  const albums = await readAlbums();
  const album = albums.find(a => a.slug === "birthday-2026");
  const parts = album.letters.flatMap(item => [item, ...(item.continuations || [])]);
  assert.equal(album.letters.length, 18);
  assert.equal(parts.length, 20);
  assert.equal(album.letters[0].continuations.length, 2);
  assert.equal(album.letters.filter(item => item.author === "不愿透露姓名的芙妮宝").length, 3);
  assert.ok(album.messages.length >= 3);
  const times = parts.map(part => part.sentAt);
  assert.deepEqual([...times].sort(), times);
  assert.equal(new Set(times).size, 20);
  assert.ok(parts.every(part => part.text && part.title && part.sentAt.startsWith("2026-10-23T")));
  const html = readFileSync(new URL("../public/letters/birthday-2026/index.html", import.meta.url), "utf8");
  assert.equal(html.match(/class="letter-part"/g).length, 20);
  assert.equal(html.match(/<strong>不愿透露姓名的芙妮宝<\/strong>/g).length, 3);
  const events = await readEvents();
  const links = events.find(item => item.date === "2026-10-24").links.map(item => item.href);
  for (const anchor of ["mail", "messages"]) assert.ok(links.includes("/letters/birthday-2026/#" + anchor));
});

test("信册目录优先使用分组或信件锚点，回到页首沿用当前分组", () => {
  const groups = [{ id: "mail", entries: [{ id: "letter-01" }] }, { id: "messages", entries: [{}] }];
  assert.equal(groupId(groups, "messages"), "messages");
  assert.equal(groupId(groups, "letter-01", "messages"), "mail");
  assert.equal(groupId(groups, "top", "messages"), "messages");
  assert.equal(groupId(groups, "", "missing"), "mail");
});

test("各页共用四个主导航入口和页脚，周年纪念册只能从活动纪事进入", () => {
  const root = new URL("../public/", import.meta.url);
  const paths = readdirSync(root, { recursive: true }).map(path => path.replaceAll("\\", "/"));
  const anniversaries = [];
  for (const path of paths.filter(path => path.endsWith("index.html"))) {
    const html = readFileSync(new URL(path, root), "utf8");
    const nav = html.match(/<nav aria-label="主导航">([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(nav, path);
    assert.deepEqual([...nav.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(m => m.slice(1)), [
      ["/", "首页"], ["/journal/", "芙芙手记"], ["/events/", "活动纪事"], ["/letters/", "芙妮宝来信"],
    ], path);
    assert.equal(nav.match(/aria-current=/g)?.length, 1, path);
    const footer = html.match(/<footer>([\s\S]*?)<\/footer>/)?.[1];
    assert.match(footer, /芙妮宝整理/, path);
    assert.match(footer, /class="footer-actions">\s*<button [^>]*data-pet-restore="">唤回小小芙<\/button>\s*<a href="#top"/, path);
    if (html.includes('href="/anniversary/"')) anniversaries.push(path);
  }
  assert.deepEqual(anniversaries, ["events/index.html"]);
});

test("全站站内链接与锚点沿用当前标签页，外链和动态预览原文另开标签页", () => {
  const root = new URL("../public/", import.meta.url);
  for (const path of readdirSync(root, { recursive: true }).filter(path => path.endsWith("index.html"))) {
    const html = readFileSync(new URL(path.replaceAll("\\", "/"), root), "utf8");
    const canonical = new URL(html.match(/<link rel="canonical" href="([^"]+)"/)[1]);
    assert.doesNotMatch(html, /<base\b[^>]*target=/, path);
    for (const [tag] of html.matchAll(/<a\b[^>]*>/g)) {
      const href = tag.match(/ href="([^"]*)"/)?.[1];
      // 弹窗的 B 站原文地址在展开具体动态时才填入。
      if (href !== undefined && new URL(href, canonical).origin === canonical.origin) {
        assert.doesNotMatch(tag, / target=| rel="noopener noreferrer"/, path + " " + tag);
      } else {
        assert.match(tag, / target="_blank"/, path + " " + tag);
        assert.match(tag, / rel="noopener noreferrer"/, path + " " + tag);
      }
    }
  }
});

// 直接运行页面脚本。只提供各用例涉及的控件，用原生事件触发处理函数。
function control(props = {}) {
  return Object.assign(new EventTarget(), {
    dataset: {},
    setAttribute(name, value) { this[name] = value; },
    emit(type, fields) { this.dispatchEvent(Object.assign(new Event(type), fields)); },
  }, props);
}

function mount(t, start, elements, globals = {}) {
  const window = control();
  const document = { querySelector: selector => elements[selector] };
  const values = { window, document, ...globals };
  const original = new Map(Object.keys(values).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  Object.assign(globalThis, values);
  t.after(() => {
    for (const [key, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  const dispose = start();
  return { window, dispose };
}

test("首页暂停或减少动态效果时还原完整场景并停止滚动渲染", t => {
  const variables = () => ({
    setProperty(name, value) { this[name] = value; },
    removeProperty(name) { delete this[name]; },
  });
  const toggle = control();
  const reduced = control({ matches: true });
  const breeze = { childElementCount: 0, append() { this.childElementCount++; } };
  const intro = {
    querySelector: () => breeze, style: variables(),
    getBoundingClientRect: () => ({ top: -400, height: 800 }),
  };
  const chapter = { style: variables(), getBoundingClientRect: () => ({ top: 720, height: 600 }) };
  const classList = {
    toggle(name, active) { this[name] = active; },
    contains(name) { return this[name]; },
    remove(name) { delete this[name]; },
  };
  const document = {
    querySelector: () => intro, querySelectorAll: key => key === ".chapter" ? [chapter] : [],
    getElementById: () => toggle, body: { classList },
    createElement: () => ({ style: variables() }),
  };
  const frames = new Map();
  const { window, dispose } = mount(t, mountHome, {}, {
    document, innerHeight: 1000, matchMedia: () => reduced,
    requestAnimationFrame(fn) { frames.set(1, fn); return 1; },
    cancelAnimationFrame(id) { frames.delete(id); },
  });
  assert.ok(toggle.hidden);
  assert.equal(breeze.childElementCount, 0);
  window.emit("scroll");
  assert.equal(frames.size, 0);
  reduced.matches = false;
  reduced.emit("change");
  assert.equal(toggle.hidden, false);
  frames.get(1)();
  frames.clear();
  assert.equal(intro.style["--travel"], .5);
  assert.ok(chapter.style["--arrive"] > 0 && chapter.style["--arrive"] < 1);
  window.emit("scroll");
  assert.equal(frames.size, 1);
  toggle.emit("click");
  window.emit("scroll");
  assert.equal(frames.size, 0);
  assert.equal(chapter.style["--arrive"], undefined);
  assert.equal(intro.style["--travel"], undefined);
  assert.equal(toggle["aria-label"], "播放首页动画");
  toggle.emit("click");
  assert.equal(frames.size, 1);
  dispose();
  window.emit("scroll");
  reduced.emit("change");
  assert.equal(frames.size, 0);
});

function wishCard(t) {
  const message = control({ value: "晚安" });
  const paper = { value: "rose" };
  const download = control();
  const count = {}, status = {};
  // 记录实际送入画布的文字，省略绘制花纹的操作。
  const drawn = [];
  const ctx = new Proxy({
    createLinearGradient: () => ({ addColorStop() {} }),
    measureText: text => ({ width: text.length * 48 }),
    fillText: text => drawn.push(text),
  }, { get: (target, key) => target[key] ?? (() => {}) });
  const canvas = control({ width: 1200, height: 800, getContext: () => ctx });
  const fields = {
    "#wish-message": message, "#wish-count": count, ".wish-status": status,
    ".wish-preview": canvas, ".wish-download": download, ".wish-palette": control(), "input:checked": paper,
  };
  const { window } = mount(t, mountCard, { "[data-wish-card]": { querySelector: key => fields[key] } });
  return { message, count, paper, canvas, download, status, drawn, window };
}

test("花笺等组词结束后按字素计数，超限只截预览，删回 48 字即可保存", t => {
  const { message, count, canvas, download, status, drawn } = wishCard(t);
  const full = "花".repeat(47) + "👩‍🌾";
  const pasted = full + "小树";
  message.value = pasted;
  message.emit("input", { isComposing: true });
  assert.equal(count.textContent, "2 / 48 字");
  message.emit("compositionend");
  assert.equal(message.value, pasted);
  assert.equal(count.textContent, "50 / 48 字");
  assert.equal(message["aria-invalid"], "true");
  assert.equal(download.disabled, true);
  assert.match(status.textContent, /超出 2 字/);
  assert.ok(canvas["aria-label"].endsWith(full + "…"));
  assert.ok(drawn.some(line => line.endsWith("👩‍🌾…")));
  message.value = full;
  message.emit("input");
  assert.equal(count.textContent, "48 / 48 字");
  assert.equal(download.disabled, false);
  assert.equal(status.textContent, "");
});

test("花笺在返回页面时恢复配色和文字，保存前重新拦截空白或超长内容", t => {
  const { message, paper, canvas, download, window } = wishCard(t);
  paper.value = "lilac";
  message.value = "明天见";
  window.emit("pageshow");
  assert.equal(canvas["aria-label"], "丁香紫周年花笺预览。明天见");
  for (const text of ["  \n　", "祝".repeat(2000)]) {
    assert.equal(download.disabled, false);
    message.value = text;
    download.emit("click");
    assert.equal(download.disabled, true);
    assert.equal(message.value, text);
    message.value = "晚安";
    message.emit("input");
  }
});
