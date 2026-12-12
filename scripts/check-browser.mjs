import assert from "node:assert/strict";
import { readAlbums } from "./content-store.mjs";
import { chromium } from "playwright-core";
import { serve } from "./serve.mjs";

const letters = (await readAlbums())
  .find(album => album.slug === "birthday-2026").letters;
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
  await page.goto(origin);
  await ready();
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
  await plain.goto(origin + "/letters/birthday-2026/");
  await plain.locator("#mail summary").first().click();
  assert.equal(await plain.locator(".letter[open] .letter-part:visible").count(), 3);
  assert.ok(await plain.locator("#messages").isVisible());
  assert.deepEqual(errors, []);
  console.log("无脚本阅读通过，未发现运行时错误");
} finally {
  await browser?.close();
  server.close();
}
