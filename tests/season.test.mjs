import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { test } from "node:test";
import { routeOf } from "../src/router.js";
import { beijingTime, canTravel, christmas, journeyLimit, resolveSeason, validTime } from "../src/season.js";
import { skins, styles, winter } from "../src/skins.js";
import { cards, fonts, formats, illustration, layoutCard, wrapLines } from "../src/christmas/card.js";

test("圣诞活动按北京时间包含 12 月 30 日全天，且仅在 2026 年开放", () => {
  for (const [utc, time, open] of [
    ["2026-12-19T15:59:59Z", "2026-12-19T23:59", false],
    ["2026-12-19T16:00:00Z", "2026-12-20T00:00", true],
    ["2026-12-30T15:59:59Z", "2026-12-30T23:59", true],
    ["2026-12-30T16:00:00Z", "2026-12-31T00:00", false],
    ["2027-12-24T16:00:00Z", "2027-12-25T00:00", false],
  ]) {
    const visit = beijingTime(Date.parse(utc));
    assert.equal(visit, time);
    assert.equal(resolveSeason({ visit }).open, open);
    assert.equal(resolveSeason({ visit }).id, open ? "christmas-2026" : "default");
  }
});

test("时光机最晚到本次访问前一天的北京时间 23:59，跨年和闰日按日历计算", () => {
  for (const [visit, limit] of [
    ["2026-12-20T00:00", "2026-12-19T23:59"],
    ["2027-01-01T23:59", "2026-12-31T23:59"],
    ["2028-03-01T13:30", "2028-02-29T23:59"],
    ["2027-03-01T09:00", "2027-02-28T23:59"],
  ]) {
    assert.equal(journeyLimit(visit), limit);
    assert.equal(canTravel(limit, visit), true);
    assert.equal(canTravel(visit.slice(0, 10) + "T00:00", visit), false);
    assert.equal(canTravel(visit, visit), false);
  }
  assert.equal(canTravel(christmas.replay, "2026-12-25T23:59"), false);
  assert.equal(canTravel(christmas.replay, "2026-12-26T00:00"), true);
  assert.equal(canTravel(christmas.replay, undefined), false);
  assert.equal(canTravel("2027-02-29T14:00", "2028-03-01T00:00"), false);
});

test("当天和未来的模拟时间既不能提早开启特辑，也不能提前结束活动", () => {
  for (const [visit, simulation] of [
    ["2026-12-19T23:59", christmas.from],
    ["2026-12-19T23:59", christmas.replay],
    ["2026-12-25T23:59", christmas.replay],
    ["2026-12-25T12:00", christmas.until],
  ]) {
    assert.deepEqual(resolveSeason({ visit, simulation }), resolveSeason({ visit }));
  }
  assert.equal(resolveSeason({ visit: christmas.until, simulation: christmas.from }).open, true);
});

test("手选皮肤不能开特辑，临时自动皮肤不覆盖偏好，损坏的时间或旧皮肤回退", () => {
  const normal = "2027-05-22T12:10", holiday = "2026-12-25T20:30";
  const manual = resolveSeason({ visit: normal, preferred: "christmas-2026" });
  assert.equal(manual.open, false);
  assert.equal(manual.id, "christmas-2026");
  const replay = resolveSeason({ visit: normal, preferred: "default", simulation: holiday });
  assert.equal(replay.usual, "default");
  assert.equal(replay.open, true);
  assert.equal(replay.pack.name, "2026圣诞皮肤");
  assert.equal(resolveSeason({ visit: holiday, simulation: "2026-12-19T23:59", preferred: "default" }).id, "default");
  assert.equal(resolveSeason({ visit: normal, preferred: "toString" }).id, "default");
  assert.ok(validTime("2028-02-29T12:00"));
  for (const bad of ["2026-02-29T10:10", "2026-12-20", "2026-12-30T24:00", "2026-12-20T03:00Z", null, ""]) {
    assert.equal(validTime(bad), false);
    assert.equal(resolveSeason({ visit: normal, simulation: bad }).time, normal);
  }
});

test("特辑预渲染只提供说明，时光机只通过弹窗打开", () => {
  const path = "/christmas-2026/";
  const route = routeOf(new URL("https://example.org" + path + "index.html"));
  assert.equal(route.path, path);
  assert.equal(route.source, null);
  const html = readFileSync("public" + path + "index.html", "utf8");
  assert.ok(html.includes('rel="canonical" href="https://blog.芙眠眠nemu.space' + path + '"'));
  assert.match(html, /启用 JavaScript/);
  assert.doesNotMatch(html, /<canvas|class="present"|href="\/time-machine\//);
  assert.match(html, /返回首页/);
  assert.equal(routeOf(new URL("https://example.org/time-machine/")), null);
  assert.equal(existsSync("public/time-machine/index.html"), false);
});

test("皮肤清单、圣诞帽和贺卡资源均在本地", () => {
  assert.deepEqual(Object.values(cards).map(card => card.column), [0, 1, 2]);
  const assets = [...Object.keys(styles), illustration, winter + "tree.svg", winter + "snowfield.svg", winter + "santa-hat.svg",
    ...Object.keys(fonts).flatMap(id => [winter + "fonts/" + id + ".woff2", winter + "fonts/" + id + "-OFL.txt"])];
  const { diary, theatre, post } = skins["christmas-2026"].chapters;
  assert.equal(diary.photo, illustration);
  assert.equal(theatre.poster, illustration);
  assert.deepEqual(styles[winter + "chapters.css"], ["home"]);
  assets.push(post.stamp, ...["snowflake", "sprig", "ornaments", "paper", "knit"].map(name => winter + name + ".svg"));
  for (const skin of Object.values(skins)) {
    assets.push(skin.icon, skin.preview, ...Object.values(skin.pet), ...Object.values(skin.images));
  }
  for (const file of assets) assert.ok(existsSync("public" + file), file);
});

test("换行保留空行和完整表情，多余行不会静默丢失", () => {
  const split = new Intl.Segmenter("zh", { granularity: "grapheme" });
  const fits = value => Array.from(split.segment(value)).length <= 2;
  assert.deepEqual(wrapLines("🎄👨‍👩‍👦！\n\n冬至", fits, 4), ["🎄👨‍👩‍👦", "！", "", "冬至"]);
  assert.equal(wrapLines("一二三四五", fits, 2), null);
  assert.equal(wrapLines("圣诞快乐\n", fits, 2), null);
});

test("横竖贺卡可选姓名留空后不显示前缀，超长内容分别提示", () => {
  const ctx = { measureText(t) { return { width: Array.from(t).length * parseInt(this.font) }; } };
  for (const format of Object.keys(formats)) {
    const draft = { format, message: "愿你\n圣诞快乐", recipient: "芙眠眠", sender: "小树" };
    const layout = values => layoutCard(ctx, { ...draft, ...values }, "test");
    const { rows } = layout({});
    assert.deepEqual(rows.map(r => r.text), ["给芙眠眠", "愿你", "圣诞快乐", "小树"]);
    const blank = layout({ recipient: " ", sender: "" }).rows;
    assert.deepEqual(blank.map(r => r.text), ["愿你", "圣诞快乐"]);
    assert.ok(blank[0].y > rows[0].y);
    assert.match(layout({ sender: "署名".repeat(40) }).error, /署名/);
    assert.match(layout({ recipient: "收件人".repeat(40) }).error, /收件人/);
    for (const message of ["", "　", "一\n".repeat(50), "测试".repeat(500)]) assert.ok(layout({ message }).error);
  }
});
