import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { christmas, newYear, preferenceKey, simulationKey } from "../src/season.js";
import { skins } from "../src/skins.js";

const holiday = christmas.path;
const machine = page => page.getByRole("dialog", { name: "时光机", exact: true });
const launch = page => page.getByRole("button", { name: "时光机", exact: true });
const skin = page => page.locator("html").getAttribute("data-skin");
const ready = page => page.waitForFunction(() => document.querySelector(".skin-tools button:not([hidden])"));
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const skyMoving = page => page.locator(".intro .new-year-sky").evaluate(el =>
  el.getAnimations({ subtree: true }).some(animation => animation.playState === "running"));
const christmasHat = /christmas-2026\/santa-hat\.svg/;

async function openSkinDialog(page) {
  await page.getByRole("button", { name: "切换皮肤", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "切换皮肤", exact: true });
  assert.ok(await dialog.evaluate(d => d.scrollWidth <= d.clientWidth));
  return dialog;
}

async function choose(page, name) {
  const dialog = await openSkinDialog(page);
  assert.equal(await dialog.locator(".skin-list button:disabled").count(), 0);
  const choice = dialog.locator(".skin-list").getByRole("button", { name });
  await choice.click();
  assert.equal(await choice.getAttribute("aria-pressed"), "true");
  const message = await dialog.getByRole("status").innerText();
  await page.keyboard.press("Escape");
  return message;
}

async function checkLockedSkin(page, id, preferred = null) {
  const dialog = await openSkinDialog(page);
  const buttons = dialog.locator(".skin-list button");
  assert.equal(await buttons.count(), Object.keys(skins).length);
  assert.ok(await buttons.evaluateAll(items => items.every(button => button.disabled)));
  assert.deepEqual(await dialog.locator(".skin-list button[aria-pressed=true] strong").allTextContents(), [skins[id].name]);
  assert.match(await dialog.getByRole("status").innerText(), /暂时无法切换/);
  // 原生 click() 不等待按钮启用，逐项核对禁用状态下的点击不会改写偏好。
  const values = await buttons.evaluateAll((items, key) => items.map(button => {
    button.click();
    return localStorage.getItem(key);
  }), preferenceKey);
  assert.ok(values.every(value => value === preferred));
  await page.keyboard.press("Escape");
  assert.equal(await skin(page), id);
}

async function checkHat(page, expected = /^none$/) {
  const head = page.locator("fufu-pet .face [part=headwear]");
  const background = await head.evaluate(el => getComputedStyle(el).backgroundImage);
  assert.match(background, expected);
  assert.ok(await page.locator("fufu-pet .torso[src$='/default/fufu-pet/body.webp']").isVisible());
}

async function checkGameLink(link) {
  await link.waitFor();
  assert.ok((await link.innerText()).includes(newYear.edition));
  assert.deepEqual(await link.evaluate(a => [a.href, a.target, [...a.relList].sort()]),
    [newYear.path, "_blank", ["noopener", "noreferrer"]]);
}

async function checkGameTicket(page) {
  const link = page.locator("a.special-ticket");
  await checkGameLink(link);
  const title = await link.innerText();
  assert.match(title, /2027元旦特辑/);
  assert.match(title, /芙芙的跨年夜/);
  await link.locator(".game-shot").evaluate(img => img.decode());
  assert.ok(await fits(page));
}

async function checkChapters(page, id = "default") {
  assert.equal(await skin(page), id);
  const winter = id === christmas.skin;
  const chapters = page.locator(".chapter");
  const decorated = await page.evaluate(() => [
    getComputedStyle(document.querySelector(".intro-pattern")).backgroundImage.includes("ornaments.svg"),
    getComputedStyle(document.querySelector("footer"), "::before").backgroundImage.includes("knit.svg"),
  ]);
  assert.deepEqual(decorated, [winter, winter]);
  assert.deepEqual(await chapters.locator(".chapter-link").evaluateAll(links =>
    links.map(link => link.getAttribute("href"))), ["/journal/#entries", "/events/", "/letters/"]);
  assert.equal(await chapters.locator(".ticket-title, .stamp").count(), id === "default" ? 0 : 2);
  for (const selector of [".snapshot img", ".stage img"]) {
    const src = await chapters.locator(selector).getAttribute("src");
    if (winter) assert.equal(src, "/skins/christmas-2026/nemu.webp");
    if (id === "default") assert.match(src, /^https:\/\/i0\.hdslb\.com\//);
  }
  if (id === "default") return;
  for (const chapter of await chapters.all()) {
    await chapter.scrollIntoViewIfNeeded();
    const art = chapter.locator(".arrangement img");
    assert.ok((await art.getAttribute("src")).startsWith("/skins/" + id + "/"));
    await art.evaluate(img => img.decode());
    assert.ok(await art.isVisible());
  }
  assert.ok(await chapters.locator(".stub").evaluate(el =>
    el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight), "票根文字不得溢出");
  if (id === newYear.skin && page.viewportSize().width <= 700) {
    assert.ok(await page.locator(".theatre").evaluate(el => {
      const ticket = el.querySelector(".ticket").getBoundingClientRect();
      return ticket.bottom <= el.querySelector(".chapter-copy").getBoundingClientRect().top;
    }), "窄屏元旦票根不得遮挡活动纪事文字");
  }
}

async function checkDecorMotion(page, active) {
  const animations = await page.evaluate(() => [".intro-pattern", ".petal", ".twinkles .spark"].map(selector => {
    const el = document.querySelector(selector);
    return el ? getComputedStyle(el).animationName : "none";
  }));
  assert.deepEqual(animations, active ? ["winter-sway", "winter-snow", "winter-glint"] : ["none", "none", "none"]);
}

async function checkTimeDialog(page, limit) {
  const trigger = launch(page);
  const dialog = machine(page);
  const location = page.url();
  const length = await page.evaluate(() => history.length);
  await trigger.click();
  await dialog.waitFor();
  assert.ok(await dialog.evaluate(d => d.matches(":modal") && d.clientWidth === d.scrollWidth));
  const y = await page.evaluate(() => scrollY);
  const input = dialog.locator("#journey");
  const initial = await input.inputValue();
  assert.equal(initial, limit);
  assert.equal(await input.getAttribute("max"), limit);
  await input.fill("");
  assert.ok(await dialog.locator("[type=submit]").isDisabled());
  await input.fill(christmas.from);
  assert.match(await dialog.getByRole("status").innerText(), /2026圣诞皮肤 · 特辑开放中/);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.ok(await trigger.evaluate(el => el === document.activeElement));
  assert.equal(await page.evaluate(() => scrollY), y);
  await trigger.click();
  assert.equal(await input.inputValue(), initial);
  await page.mouse.click(3, 4);
  await dialog.waitFor({ state: "hidden" });
  assert.equal(page.url(), location);
  assert.equal(await page.evaluate(() => history.length), length);
}

async function checkExport(page, width, height) {
  const preview = page.locator(".card-proof canvas");
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 30000 }),
    page.locator(".card-fields .season-button").click(),
  ]);
  const file = await readFile(await download.path());
  assert.equal(file.toString("ascii", 1, 4), "PNG");
  assert.equal(file.readUInt32BE(16), width);
  assert.equal(file.readUInt32BE(20), height);
  const identical = await preview.evaluate(async (canvas, data) => {
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    const copy = document.createElement("canvas");
    copy.width = image.width;
    copy.height = image.height;
    copy.getContext("2d").drawImage(image, 0, 0);
    const pixels = c => new Uint32Array(c.getContext("2d").getImageData(0, 0, c.width, c.height).data.buffer);
    const expected = pixels(canvas), saved = pixels(copy);
    return expected.length === saved.length && expected.every((p, i) => p === saved[i]);
  }, file.toString("base64"));
  assert.ok(identical, "导出图应与画布逐像素一致");
}

async function checkEditor(page) {
  const fields = page.locator(".card-fields");
  const recipient = fields.locator("input").first(), sender = fields.locator("input").last();
  const message = fields.locator("textarea");
  const save = fields.locator(".season-button");
  const rendered = () => fields.locator(".season-button:enabled").waitFor();
  assert.equal(await recipient.inputValue(), "芙眠眠");
  await recipient.fill("");
  await sender.fill("");
  const text = "晚安，圣诞快乐！🎄\n\n愿你年年有雪。";
  await message.fill(text);
  await rendered();
  await checkExport(page, 1800, 1200);
  await recipient.fill("芙芙");
  await sender.fill("小树");
  await fields.getByText("竖版贺卡").click();
  await fields.getByText("草莓奶霜").click();
  await fields.getByText("宋体").click();
  await rendered();
  assert.equal(await message.inputValue(), text);
  const first = page.locator(".present").first(), status = page.locator(".tree-note p");
  await first.focus();
  await first.press("Enter");
  const last = await status.textContent();
  await first.press("Space");
  assert.notEqual(last, await status.textContent());
  assert.equal(await message.inputValue(), text);
  assert.equal(await recipient.inputValue(), "芙芙");
  assert.equal(await sender.inputValue(), "小树");
  assert.deepEqual(await fields.locator("[aria-pressed=true]").allTextContents(), ["草莓奶霜", "竖版贺卡", "宋体"]);
  await checkExport(page, 1350, 1800);

  await sender.fill("过长的署名".repeat(15));
  await fields.getByText(/署名太长/).waitFor();
  assert.ok(await save.isDisabled());
  await sender.fill("");
  await message.fill("新的一行\n".repeat(25));
  await fields.getByText(/放不下/).waitFor();
  assert.ok(await save.isDisabled());
  await message.fill(text);
  await page.route("**/fonts/round.woff2", route => route.abort(), { times: 1 });
  await fields.getByText("圆体").click();
  await fields.getByText("重新加载").waitFor();
  assert.ok(await save.isDisabled());
  await fields.getByText("重新加载").click();
  await rendered();
  await fields.getByText("暖冬手记").click();
  await rendered();
  assert.equal(await message.inputValue(), text);
  assert.ok(await fits(page));
}

export async function checkSeason(browser, origin) {
  const errors = [];
  async function start(time, width, storageState) {
    const context = await browser.newContext({
      storageState, viewport: { width, height: 844 }, timezoneId: "America/Los_Angeles",
      reducedMotion: width < 600 ? "reduce" : "no-preference",
    });
    context.setDefaultTimeout(8000);
    context.on("page", tab => tab.on("pageerror", error => errors.push(error.message)));
    await context.route(/^https:/, r => r.abort());
    await context.route("**/api/account", r => r.fulfill({ json: { current: null } }));
    await context.clock.setFixedTime(new Date(time + "+08:00"));
    return context;
  }
  async function open(context, path) {
    const tab = await context.newPage();
    await tab.goto(origin + path);
    await ready(tab);
    return tab;
  }
  const early = await start("2026-12-19T23:59:59", 390);
  const before = await open(early, "/");
  assert.equal(await skin(before), "default");
  await before.evaluate(([key, value]) => sessionStorage.setItem(key, value), [simulationKey, christmas.replay]);
  await early.clock.setFixedTime(new Date("2026-12-20T00:00:00+08:00"));
  await before.reload();
  await ready(before);
  assert.equal(await before.locator(".special-ticket, .simulation").count(), 0);
  assert.equal(await before.evaluate(key => sessionStorage.getItem(key), simulationKey), null);
  await launch(before).click();
  const dialog = machine(before);
  const input = dialog.locator("#journey");
  assert.equal(await input.getAttribute("max"), "2026-12-18T23:59");
  assert.equal(await dialog.locator(".journey-link, .journey-game").count(), 0);
  for (const date of ["2026-12-19T00:00", christmas.from, christmas.replay, newYear.replay]) {
    await input.fill(date);
    assert.ok(await input.evaluate(el => el.validity.rangeOverflow));
    assert.equal(await input.getAttribute("aria-invalid"), "true");
    assert.ok(await dialog.locator("[type=submit]").isDisabled());
    assert.match(await dialog.getByRole("status").innerText(), /不能选择/);
    await input.press("Enter");
    assert.ok(await dialog.isVisible());
    assert.equal(await before.evaluate(key => sessionStorage.getItem(key), simulationKey), null);
  }
  await input.fill("2026-12-18T23:59");
  assert.ok(await dialog.locator("[type=submit]").isEnabled());
  await before.keyboard.press("Escape");
  const unopened = await open(early, holiday);
  assert.equal(await unopened.locator(".present, .simulation, .clock-controls button").count(), 0);
  await early.close();

  const replay = await start("2027-01-07T00:00:00", 390);
  const page = await open(replay, "/");
  const counts = await page.locator(".stat-line").innerText();
  const other = await open(replay, "/events/");
  assert.equal(await skin(other), "default");
  assert.equal(await other.locator(".special-ticket").count(), 0);
  await page.locator("[data-pet-restore]").click();
  const pet = page.locator("fufu-pet .pet-handle");
  await pet.waitFor();
  const standing = await pet.boundingBox();
  await checkHat(page);
  await checkChapters(page);
  await choose(page, "2027元旦皮肤");
  await other.locator("html[data-skin=new-year-2027]").waitFor();
  assert.equal(await page.locator(".special-ticket").count(), 0);
  assert.equal(await other.locator(".special-ticket").count(), 0);
  assert.equal(await skyMoving(page), false, "减少动态效果时元旦夜空应静止");
  assert.ok(await fits(page) && await fits(other));
  await checkHat(page, /\/skins\/new-year-2027\//);
  await checkChapters(page, newYear.skin);
  assert.deepEqual(await pet.boundingBox(), standing, "元旦头饰不改变原桌宠的尺寸和位置");
  await choose(page, "2026圣诞皮肤");
  assert.equal(await page.locator(".new-year-sky").isVisible(), false);
  await checkHat(page, christmasHat);
  await checkChapters(page, christmas.skin);
  await checkDecorMotion(page, false);
  assert.deepEqual(await pet.boundingBox(), standing, "圣诞帽不改变原桌宠的尺寸和位置");
  const sheet = await page.evaluate(async () => {
    const illustration = new Image();
    illustration.src = "/skins/christmas-2026/nemu.webp";
    await illustration.decode();
    return [illustration.naturalWidth, illustration.naturalHeight];
  });
  assert.equal(sheet[0], 3 * sheet[1], "首页和贺卡的三幅插图应各占一格");
  await other.locator("html[data-skin=christmas-2026]").waitFor();
  const ornaments = await other.locator(".collection-cover .heading-line").evaluate(el => {
    const style = getComputedStyle(el, "::after");
    return [style.backgroundImage, style.animationName];
  });
  assert.match(ornaments[0], /ornaments\.svg/);
  assert.equal(ornaments[1], "none", "减少动态效果时挂饰应静止");
  await other.goto(origin + holiday);
  await ready(other);
  assert.equal(await other.locator(".present, .card-fields, canvas").count(), 0);
  assert.equal(await skin(other), "christmas-2026");
  const saved = await replay.storageState();
  assert.equal(saved.cookies.find(c => c.name === "nemu-visit").expires, -1);
  await choose(other, "默认皮肤");
  await page.locator("html[data-skin=default]").waitFor();
  await checkHat(page);
  await checkChapters(page);
  assert.deepEqual(await pet.boundingBox(), standing);
  await pet.click();
  await page.locator("fufu-pet .pet-hide").click();
  await checkTimeDialog(page, "2027-01-06T23:59");
  assert.equal(await skin(page), "default");
  await launch(page).click();
  assert.match(await machine(page).getByRole("status").innerText(), /2027元旦皮肤 · 特辑开放中/);
  await checkGameLink(machine(page).locator("a.journey-game"));
  await machine(page).locator("[type=submit]").click();
  assert.equal(await skin(page), "new-year-2027");
  assert.equal(await skin(other), "default");
  // 另一标签页可正常换肤。当前标签页在时光机退出后才恢复新偏好。
  await choose(other, "2026圣诞皮肤");
  await checkLockedSkin(page, newYear.skin, christmas.skin);
  await checkGameTicket(page);
  // 用空白响应验证新标签页和完整目标地址，不向游戏站发请求。
  await replay.route(newYear.path, route => route.fulfill({ contentType: "text/html", body: "" }));
  const [game] = await Promise.all([replay.waitForEvent("page"), page.locator("a.special-ticket").click()]);
  await game.waitForURL(newYear.path);
  assert.ok(await game.evaluate(() => window.opener === null));
  await game.close();
  assert.equal(page.url(), origin + "/");
  assert.equal(await page.evaluate(key => sessionStorage.getItem(key), simulationKey), "2027-01-06T23:59");
  await page.locator(".simulation").getByText("退出时光机").click();
  assert.equal(await skin(page), christmas.skin);
  assert.equal(await page.locator(".special-ticket").count(), 0);
  await choose(page, "默认皮肤");
  await other.locator("html[data-skin=default]").waitFor();
  assert.equal(await skin(page), "default");
  await launch(page).click();
  await page.locator("#journey").fill(christmas.from);
  await page.locator(".journey-row button[type=submit]").click();
  await page.locator(".simulation").waitFor();
  assert.equal(page.url(), origin + "/");
  assert.equal(await machine(page).count(), 0);
  await page.reload();
  await ready(page);
  assert.match(await page.locator(".simulation").innerText(), /2026-12-20 00:00/);
  await checkLockedSkin(page, christmas.skin, "default");
  assert.equal(await skin(other), "default");
  assert.equal(await other.locator(".present").count(), 0);
  const popup = page.waitForEvent("popup");
  await page.evaluate(path => { window.open(path); }, holiday);
  const fresh = await popup;
  await ready(fresh);
  assert.equal(await fresh.locator(".simulation, .present").count(), 0);
  await fresh.close();
  await page.bringToFront();
  await page.locator(".simulation .change-time").click();
  assert.equal(await machine(page).locator("#journey").inputValue(), christmas.from);
  assert.equal(await machine(page).locator("#journey").getAttribute("max"), "2027-01-06T23:59");
  await machine(page).getByRole("button", { name: "关闭时光机弹窗" }).click();
  await page.locator(".special-ticket").waitFor();
  await checkChapters(page, christmas.skin);
  assert.equal(await page.locator(".stat-line").innerText(), counts);
  await page.locator(".special-ticket").click();
  await page.locator(".present").first().waitFor();
  assert.equal(await page.locator(".present").count(), 7);
  assert.equal(await page.locator(".snow-scene").evaluate(el => el.getAnimations({ subtree: true }).length), 0);
  await page.locator(".present").first().click();
  await page.waitForFunction(() => document.querySelector(".tree-note").getBoundingClientRect().bottom <= innerHeight);
  await checkEditor(page);
  await page.locator(".simulation").getByText("退出时光机").click();
  assert.equal(await skin(page), "default");
  assert.equal(await page.locator(".card-fields").count(), 0);
  await page.goBack();
  await page.waitForURL(origin + "/");
  assert.equal(await page.locator(".simulation").count(), 0);
  await launch(page).click();
  await page.locator(".journey-link").click();
  await page.waitForURL(origin + holiday);
  await page.locator(".simulation").waitFor();
  await page.locator(".masthead a[href='/events/']").click();
  await page.locator(".special-ticket").waitFor();
  await replay.close();

  const firstDay = await start("2026-12-20T18:00:00", 390);
  const live = await open(firstDay, "/");
  await launch(live).click();
  assert.equal(await machine(live).locator(".journey-game").count(), 0);
  await machine(live).getByRole("link", { name: "进入2026圣诞特辑" }).click();
  await live.locator(".present").first().waitFor();
  assert.equal(await live.locator(".simulation").count(), 0);
  await launch(live).click();
  await machine(live).locator("[type=submit]").click();
  await live.locator(".simulation").waitFor();
  assert.equal(await live.locator(".present").count(), 0);
  await launch(live).click();
  assert.equal(await machine(live).locator(".journey-link").count(), 0);
  await live.keyboard.press("Escape");
  await live.getByRole("button", { name: "退出时光机，进入特辑" }).click();
  await live.locator(".present").first().waitFor();
  await firstDay.close();

  const end = await start("2026-12-26T23:59:59", 1440);
  const tree = await open(end, holiday);
  await tree.locator(".present").first().waitFor();
  await tree.locator(".scene-motion").click();
  assert.ok(await tree.locator(".present").first().evaluate(el => getComputedStyle(el).animationPlayState === "paused"));
  await tree.locator(".scene-motion").click();
  await tree.locator("[data-pet-restore]").click();
  await tree.locator("fufu-pet .pet-handle").waitFor();
  await checkHat(tree, christmasHat);
  await tree.locator(".card-fields textarea").fill("在零点之前写下，零点之后送给你。");
  await checkTimeDialog(tree, "2026-12-25T23:59");
  assert.equal(await tree.locator(".card-fields textarea").inputValue(), "在零点之前写下，零点之后送给你。");
  await end.clock.setFixedTime(new Date("2026-12-27T00:00:01+08:00"));
  await checkLockedSkin(tree, christmas.skin);
  assert.ok(await fits(tree));
  await checkExport(tree, 1800, 1200);
  await tree.locator(".brand").click();
  await tree.locator(".special-ticket").waitFor();
  await checkHat(tree, christmasHat);
  await checkChapters(tree, christmas.skin);
  await checkDecorMotion(tree, true);
  await tree.locator("#toggle-motion").click();
  await checkDecorMotion(tree, false);
  await tree.locator("#toggle-motion").click();
  await checkDecorMotion(tree, true);
  const delayed = await open(end, holiday);
  await delayed.locator(".present").first().waitFor();
  await end.close();

  // 新会话只带上常用皮肤，不带前次浏览器会话的 Cookie。
  const after = await start("2026-12-27T00:00:00", 390, { ...saved, cookies: [] });
  const closed = await open(after, holiday);
  await checkLockedSkin(closed, newYear.skin, christmas.skin);
  assert.equal(await closed.locator(".present,canvas").count(), 0);
  assert.ok(await fits(closed));
  await closed.getByRole("button", { name: "打开时光机" }).click();
  assert.equal(await machine(closed).locator("#journey").getAttribute("max"), "2026-12-26T23:59");
  await checkGameLink(machine(closed).locator("a.journey-game"));
  await machine(closed).locator(".journey-link").click();
  await closed.locator(".present").first().waitFor();
  assert.equal(closed.url(), origin + holiday);
  await launch(closed).click();
  assert.equal(await machine(closed).locator(".journey-game").count(), 0);
  await machine(closed).getByRole("button", { name: "退出时光机" }).click();
  await closed.getByRole("button", { name: "打开时光机" }).waitFor();
  assert.equal(await closed.locator(".simulation, .present, .time-dialog").count(), 0);
  assert.equal(await skin(closed), "new-year-2027");
  await checkGameTicket(await open(after, "/"));
  await after.close();

  const midnight = await start("2027-01-01T00:01:00", 1440);
  const fireworks = await open(midnight, "/");
  assert.equal(await skin(fireworks), "new-year-2027");
  await checkGameTicket(fireworks);
  assert.equal(await skyMoving(fireworks), true);
  await fireworks.locator("#toggle-motion").click();
  assert.equal(await skyMoving(fireworks), false);
  await fireworks.locator("#toggle-motion").click();
  assert.equal(await skyMoving(fireworks), true);
  await checkLockedSkin(fireworks, newYear.skin);
  await checkGameTicket(await open(midnight, "/events/"));
  await midnight.close();

  const blocked = await start("2027-01-07T08:15:00", 360);
  await blocked.addInitScript(() => {
    const denied = () => { throw new DOMException("无存储权限", "SecurityError"); };
    for (const name of ["localStorage", "sessionStorage"]) Object.defineProperty(window, name, { get: denied });
    Object.defineProperty(document, "cookie", { get: denied, set: denied });
  });
  const privatePage = await open(blocked, "/journal/");
  assert.match(await choose(privatePage, "2026圣诞皮肤"), /未允许保存/);
  assert.equal(await skin(privatePage), "christmas-2026");
  assert.equal(await privatePage.locator("a[href='/christmas-2026/']").count(), 0);
  await launch(privatePage).click();
  await machine(privatePage).locator(".journey-link").click();
  await privatePage.locator(".simulation").waitFor();
  await privatePage.locator(".present").first().waitFor();
  await blocked.close();
  assert.deepEqual(errors, []);
  console.log("圣诞与元旦活动锁定换肤、跨年游戏入口、跨零点会话、常用皮肤同步与恢复、首页卡片与动效、时光机日期限制与标签隔离、礼物、桌宠头饰及两种 PNG 逐像素核对通过");
}
