import assert from "node:assert/strict";
import { readAlbums, readEvents } from "./content-store.mjs";
import { chromium } from "playwright-core";
import { serve } from "./serve.mjs";
import { readAccount } from "./account-store.mjs";
import { checkSeason } from "./check-season.mjs";

const { account } = await readAccount();
const saved = account.samples.at(-1);
const letters = (await readAlbums())
  .find(album => album.slug === "birthday-2026").letters;
const eventQuotes = (await readEvents()).flatMap(event => event.links
  .filter(link => link.excerpt).map(link => [event.date, link.href, link.excerpt]));
const server = await serve(0);
const origin = "http://127.0.0.1:" + server.address().port;
const errors = [];
let browser;

async function exercise(width) {
  const page = await browser.newPage({ viewport: { width, height: 800 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(5000);
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", msg => {
    if (msg.type() === "error" && !msg.text().includes("Failed to load resource")) errors.push(msg.text());
  });
  // 离线测试中模拟远端图片不可用。只访问当前测试端口。
  await page.route(/^https:/, r => r.abort());
  const live = { ...saved, at: saved.at.slice(0, 10) + "T23:59:59+08:00", followers: saved.followers + 1, likes: saved.likes + 2, posts: saved.posts + 3 };
  const current = width === 390 || live.at === saved.at ? null : live;
  await page.route("**/api/account", route => route.fulfill({ json: { current } }));
  const find = selector => page.locator(selector);
  const click = selector => find(selector).first().click();
  const ready = () => page.waitForFunction(() => !!history.state?.key);
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const checkRoute = async route => {
    await page.waitForURL(origin + route);
    await page.waitForFunction(path =>
      document.querySelector('link[rel="canonical"]').href.endsWith(path), route.split("#")[0]);
    assert.equal(await page.evaluate(() => window.originalPet === document.querySelector("fufu-pet")), true, route);
    assert.ok(await fits(), route);
  };
  const update = page.waitForResponse(origin + "/api/account");
  await page.goto(origin);
  await ready();
  await update;
  const shown = current || saved;
  await find(".fan-stat:enabled").waitFor();
  await page.getByText(shown.followers.toLocaleString("zh-CN"), { exact: true }).waitFor();
  assert.deepEqual(await find(".stat-line strong").allTextContents(),
    [shown.followers, shown.likes, shown.posts].map(value => value.toLocaleString("zh-CN")));
  await click(".fan-stat");
  const dialog = find("dialog.growth[open]");
  const graph = dialog.getByRole("slider");
  await graph.waitFor();
  assert.equal(await graph.getAttribute("aria-valuemax"), String(account.samples.length - 1));
  assert.ok(await dialog.evaluate(d => d.scrollWidth <= d.clientWidth && d.offsetHeight <= innerHeight));
  await graph.focus();
  await page.keyboard.press("Home");
  assert.equal(await graph.getAttribute("aria-valuenow"), "0");
  await page.keyboard.press("ArrowRight");
  assert.equal(await graph.getAttribute("aria-valuenow"), "1");
  await graph.click({ position: { x: 8, y: 60 } });
  assert.equal(await graph.getAttribute("aria-valuenow"), "0");
  for (const range of ["近 7 天", "近 30 天", "近一年", "全部"]) {
    const button = dialog.getByRole("button", { name: range, exact: true });
    await button.click();
    assert.equal(await button.getAttribute("aria-pressed"), "true");
    assert.equal(await graph.getAttribute("aria-valuenow"), await graph.getAttribute("aria-valuemax"));
  }
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.ok(await find(".fan-stat").evaluate(b => b === document.activeElement));
  await click(".fan-stat");
  await click(".growth .close-preview");
  assert.ok(await fits());
  console.log(width + "px 首页三项数据、曲线读数、时间范围及键盘操作通过");
  const restore = find("[data-pet-restore]");
  const pet = find("fufu-pet .pet-handle");
  await restore.waitFor();
  assert.ok(await pet.isHidden());
  assert.equal(await find("fufu-pet img[src]").count(), 0);
  await restore.click();
  await pet.waitFor();
  await page.reload();
  await ready();
  await pet.waitFor();
  if (width === 1440) {
    await page.setViewportSize({ width: 390, height: 800 });
    await restore.waitFor();
    assert.ok(await pet.isHidden());
    await page.setViewportSize({ width, height: 800 });
    await pet.waitFor();
  }
  await pet.click();
  await click("fufu-pet .pet-hide");
  await restore.waitFor();
  assert.ok(await pet.isHidden());
  console.log(width + "px 桌宠默认隐藏、唤回、刷新记忆和再次隐藏通过");
  await page.evaluate(() => { window.originalPet = document.querySelector("fufu-pet"); });
  await click(".primary-link");
  await checkRoute("/journal/");
  assert.equal(await find(".entry-card:visible").count(), 5);
  await click(".more");
  assert.equal(await find(".entry-card:visible").count(), 10);
  assert.equal(await find(".entry-card:visible").nth(5).locator("a").evaluate(a => a === document.activeElement), true);
  await find(".month-select").selectOption("2026-04");
  await click(".entry-card:has(.entry-poll) a");
  await find("dialog[open] .entry-poll").waitFor();
  assert.equal(await find("dialog .read-button").getAttribute("target"), "_blank");
  await page.keyboard.press("Escape");
  await click("nav a[href='/events/']");
  await checkRoute("/events/");
  const quotes = find(".event-copy blockquote");
  assert.deepEqual(await quotes.evaluateAll(nodes => nodes.map(q =>
    [q.closest(".event").querySelector("time").dateTime, q.cite, q.textContent])), eventQuotes);
  assert.ok(await quotes.evaluateAll(nodes => nodes.every(q =>
    q.clientHeight > 0 && q.clientHeight <= 2 * parseFloat(getComputedStyle(q).lineHeight) + 1 &&
    q.scrollWidth <= q.clientWidth &&
    [...q.closest(".event").querySelectorAll(".event-resources a")].some(a => a.href === q.cite && a.target === "_blank")
  )), "活动摘录最多两行，原动态链接可在新标签页打开");
  await click("button[data-kind='纪念回']");
  await find(".collection-tools select").selectOption("old");
  const birthday = "#event-2026-10-24";
  await click(birthday + " a[href$='#mail']");
  await checkRoute("/letters/birthday-2026/#mail");
  assert.equal(await find("#mail details.letter").count(), letters.length);
  await click("#mail summary");
  for (const [index, letter] of letters.entries()) {
    const title = find("#reader-title");
    assert.equal(await title.textContent(), letter.author + " 的来信");
    assert.equal(await find("#reader [role=status]").textContent(), `${index + 1} / ${letters.length}`);
    const parts = await find("#reader .letter-part").evaluateAll(nodes => nodes.map(part => ({
      title: part.querySelector("h3").textContent, sentAt: part.querySelector("time").dateTime,
      text: part.querySelector("p").textContent,
    })));
    const expected = [letter, ...(letter.continuations || [])].map(({ title, sentAt, text }) => ({ title, sentAt, text }));
    assert.deepEqual(parts, expected);
    assert.ok(await find("#reader").evaluate(d => d.scrollWidth <= d.clientWidth && d.offsetHeight <= innerHeight));
    assert.equal(await find(".reader-page").evaluate(p => p.scrollTop), 0);
    await find(".reader-page").evaluate(p => { p.scrollTop = p.scrollHeight; });
    await click("#reader [data-step='1']");
  }
  assert.equal(await find("#reader-title").textContent(), letters[0].author + " 的来信");
  await click("#reader [data-step='-1']");
  assert.equal(await find("#reader-title").textContent(), letters.at(-1).author + " 的来信");
  await page.keyboard.press("Escape");
  await click(".letter-tabs a[href='#messages']");
  assert.ok(await find("#mail").isHidden());
  assert.ok(await find("#messages").isVisible());
  await page.goBack();
  await checkRoute("/events/");
  assert.equal(await find(".collection-tools select").inputValue(), "old");
  assert.equal(await find(".collection-tools [aria-pressed=true]").textContent(), "纪念回");
  await page.goBack();
  await checkRoute("/journal/");
  assert.equal(await find(".month-select").inputValue(), "2026-04");
  await page.goForward();
  await checkRoute("/events/");
  await click("a[href='/anniversary/']");
  await find("#wish-message").fill("芙芙晚安");
  await checkRoute("/anniversary/");
  await click("a[href='/letters/first-anniversary/']");
  await checkRoute("/letters/first-anniversary/");
  await click(".letter-tabs a[href='#stars']");
  assert.ok(await find("#stars").isVisible());
  await click(".back-to-shelf");
  await checkRoute("/letters/#albums");
  // 路由在下一帧才把焦点交给信册锚点，等定位完成再测试留言的键盘操作。
  await page.waitForFunction(() => document.activeElement?.id === "albums");
  const notes = find(".board > .mail-grid button.wish");
  assert.ok(await notes.count() || await find(".board .empty-board").isVisible());
  for (const [index, note] of (await notes.all()).entries()) {
    const title = await note.locator(".message-title").textContent();
    assert.ok(title && await note.locator(".message-preview").textContent());
    assert.equal(await note.locator("a, img, .message-body").count(), 0);
    await note.focus();
    await page.keyboard.press("Enter");
    const reader = find(".message-reader[open]");
    await reader.waitFor();
    assert.equal(await reader.locator("h2").textContent(), title);
    assert.ok(await reader.locator(".wish-meta strong").textContent());
    assert.ok(await reader.evaluate(d => d.scrollWidth <= d.clientWidth && d.offsetHeight <= innerHeight));
    if (index % 2) await reader.locator(".close-reader").click();
    else await page.keyboard.press("Escape");
    await reader.waitFor({ state: "detached" });
    assert.ok(await note.evaluate(button => button === document.activeElement));
  }
  await click(".album-card[href='/letters/birthday-2026/']");
  await checkRoute("/letters/birthday-2026/");
  await click("a[href='#messages']");
  await page.reload();
  await ready();
  await find(".letter-tabs a[href='#messages'][aria-current=true]").waitFor();
  assert.ok(await find("#mail").isHidden());
  await page.close();
  console.log(width + "px 站内切换、历史记录、动态预览和生日来信正文全部通过");
}

try {
  browser = await chromium.launch(process.env.BROWSER_PATH
    ? { executablePath: process.env.BROWSER_PATH } : { channel: "msedge" });
  for (const width of [390, 756, 1440]) await exercise(width);
  const plain = await browser.newPage({ javaScriptEnabled: false });
  await plain.route(/^https:/, r => r.abort());
  await plain.goto(origin);
  assert.equal(await plain.locator(".fan-stat strong").textContent(), saved.followers.toLocaleString("zh-CN"));
  assert.ok(await plain.locator(".fan-stat").isDisabled());
  await plain.goto(origin + "/letters/");
  const note = plain.locator(".board details.wish").first();
  if (await note.count()) {
    assert.ok(await note.locator(".message-body").isHidden());
    await note.locator("summary").click();
    assert.ok(await note.locator(".message-body").isVisible());
  }
  await plain.goto(origin + "/letters/birthday-2026/");
  await plain.locator("#mail summary").first().click();
  assert.equal(await plain.locator(".letter[open] .letter-part:visible").count(), 3);
  assert.ok(await plain.locator("#messages").isVisible());
  await plain.goto(origin + "/christmas-2026/");
  assert.ok(await plain.locator("main a[href='/']").isVisible());
  assert.match(await plain.locator("main").innerText(), /启用 JavaScript/);
  assert.equal(await plain.locator(".present, .card-fields, .skin-tools button:visible").count(), 0);
  assert.deepEqual(errors, []);
  console.log("无脚本阅读通过，未发现运行时错误");
  await checkSeason(browser, origin);
} finally {
  await browser?.close();
  server.close();
}
