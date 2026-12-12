import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

// 直接运行页面脚本。只提供各用例涉及的控件，用原生事件触发处理函数。
function control(props = {}) {
  return Object.assign(new EventTarget(), {
    dataset: {},
    setAttribute(name, value) { this[name] = value; },
    emit(type, fields) { this.dispatchEvent(Object.assign(new Event(type), fields)); },
  }, props);
}

function load(file, elements, globals = {}) {
  const window = control();
  const history = { state: { other: 1 }, replaceState(value) { this.state = structuredClone(value); } };
  const document = {
    querySelector: selector => elements[selector],
    querySelectorAll: () => [],
    createElement: () => control(),
  };
  const source = readFileSync(new URL("../public/" + file, import.meta.url), "utf8");
  runInNewContext(source, { window, history, document, location: {}, ...globals }, { filename: file });
  return { window, history };
}

function wishCard() {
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
  const { window } = load("card.js", { "[data-wish-card]": { querySelector: key => fields[key] } });
  return { message, count, paper, canvas, download, status, drawn, window };
}

test("花笺等组词结束后按字素计数，超限只截预览，删回 48 字即可保存", () => {
  const { message, count, canvas, download, status, drawn } = wishCard();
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

test("花笺在返回页面时恢复配色和文字，保存前重新拦截空白或超长内容", () => {
  const { message, paper, canvas, download, window } = wishCard();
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

function orderedList(children) {
  return {
    children,
    get firstElementChild() { return this.children[0]; },
    append(...ordered) { this.children = ordered; },
    querySelectorAll(selector) { return selector === ".entry-card" ? this.children : []; },
    visible() { return this.children.filter(item => !item.hidden).map(item => item.id); },
  };
}

test("手记联动月份、排序和分页焦点，返回页面时按当前历史项恢复已展开的条目", () => {
  let focused;
  const list = orderedList(Array.from({ length: 8 }, (_, id) => ({
    id, dataset: id === 0 ? { type: "video", month: "2026-12" } : { type: "dynamic", month: "2026-11" },
    querySelector: () => ({ focus() { focused = id; } }),
  })));
  const buttons = [];
  const filters = { append: button => buttons.push(button), querySelectorAll: () => buttons };
  const month = {
    replaceChildren(first) { this.options = [first]; this.value = first.value; },
    add(option) { this.options.push(option); },
    get selectedOptions() { return this.options.filter(option => option.value === this.value); },
  };
  const sort = { value: "new" }, more = control(), count = {};
  const fields = { ".filters": filters, ".month-select": month, ".order-select": sort };
  const toolbar = control({ querySelector: key => fields[key] });
  const { window, history } = load("journal.js", {
    "#entry-list": list, ".feed-toolbar": toolbar, ".more": more, "#entry-count": count, "#feed-status": {},
  }, { Option: function (text, value) { return { text, value }; } });
  const select = type => buttons.find(button => button.dataset.type === type).emit("click");
  assert.deepEqual(list.visible(), [0, 1, 2, 3, 4]);
  month.value = "2026-11";
  sort.value = "old";
  toolbar.emit("change");
  select("dynamic");
  assert.equal(month.value, "2026-11");
  assert.deepEqual(list.visible(), [7, 6, 5, 4, 3]);
  more.emit("click");
  assert.equal(focused, 2);
  assert.equal(more.hidden, true);
  const expanded = history.state;
  assert.deepEqual(expanded, { other: 1, journal: { type: "dynamic", month: "2026-11", order: "old", limit: 10 } });
  select("video");
  assert.equal(month.value, "");
  assert.deepEqual(list.visible(), [0]);
  sort.value = "new";
  toolbar.emit("change");
  history.state = expanded;
  window.emit("popstate");
  assert.deepEqual(list.visible(), [7, 6, 5, 4, 3, 2, 1]);
  assert.equal(count.textContent, "7 / 8 篇");
  assert.equal(month.value, "2026-11");
  assert.equal(sort.value, "old");
  history.state = { journal: { type: "retired", month: "2024-01", order: "invalid", limit: -1 } };
  window.emit("pageshow");
  assert.deepEqual(list.visible(), [0, 1, 2, 3, 4]);
  assert.equal(more.hidden, false);
});

test("活动纪事恢复筛选、顺序与场数，失效的历史分类回退到全部活动", () => {
  const buttons = ["", "纪念回", "互动"].map(kind => control({ dataset: { kind } }));
  const list = orderedList(["纪念回", "互动", "纪念回"].map((kind, id) => ({ id, dataset: { kind } })));
  const order = control({ value: "new" }), count = {};
  const toolbar = { querySelectorAll: () => buttons, querySelector: key => key === "select" ? order : count };
  const { window, history } = load("events/events.js", { ".collection-tools": toolbar, ".events-list": list });
  buttons[1].emit("click");
  order.value = "old";
  order.emit("change");
  assert.deepEqual(history.state, { other: 1, archive: { kind: "纪念回", order: "old" } });
  order.value = "new";
  window.emit("pageshow");
  assert.equal(order.value, "old");
  assert.deepEqual(list.visible(), [2, 0]);
  assert.equal(count.textContent, "共 2 场");
  history.state = { archive: { kind: "已移除", order: "invalid" } };
  window.emit("popstate");
  assert.equal(buttons[0]["aria-pressed"], "true");
  assert.deepEqual(list.visible(), [0, 1, 2]);
  assert.equal(count.textContent, "共 3 场");
});
