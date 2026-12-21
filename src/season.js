import { skins } from "./skins.js";

// 活动按北京时间精确到分钟。固定格式可直接比较，不依赖设备所在时区。
export const christmas = {
  from: "2026-12-20T00:00", until: "2026-12-31T00:00",
  skin: "christmas-2026", path: "/christmas-2026/",
};
export const preferenceKey = "nemu-skin";
export const simulationKey = "nemu-simulation";
const visitKey = "nemu-visit";

export function beijingTime(ms) {
  return new Date(ms + 8 * 3600000).toISOString().slice(0, 16);
}

export function validTime(value) {
  if (!/^(?!0000)\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) return false;
  const time = Date.parse(value + "+08:00");
  return Number.isFinite(time) && beijingTime(time) === value;
}

export function resolveSeason({ visit, simulation, preferred }) {
  const simulated = validTime(simulation);
  const time = simulated ? simulation : visit;
  const open = time >= christmas.from && time < christmas.until;
  const usual = Object.hasOwn(skins, preferred) ? preferred : "default";
  const id = open ? christmas.skin : usual;
  return { visit, time, simulated, open, usual, id, pack: skins[id] };
}

export function readSetting(storage, key) {
  try { return window[storage].getItem(key); } catch { return null; }
}

export function saveSetting(storage, key, value) {
  try {
    if (value === null) window[storage].removeItem(key);
    else window[storage].setItem(key, value);
    return true;
  } catch { return false; }
}

export function startVisit(now = Date.now()) {
  let visit = beijingTime(now);
  let shared = false;
  try {
    const read = () => document.cookie.split(/;\s*/).find(part => part.startsWith(visitKey + "="))?.slice(visitKey.length + 1);
    const stored = read();
    if (validTime(stored)) visit = stored;
    else document.cookie = visitKey + "=" + visit + "; Path=/; SameSite=Lax";
    shared = read() === visit;
  } catch { /* 拒绝 Cookie 时只在当前页面内固定时间。 */ }
  // 同源 window.open 可能复制来源页的 sessionStorage，首次打开时丢弃副本。
  const freshTab = window.opener && history.length === 1 && !history.state?.key;
  if (freshTab) saveSetting("sessionStorage", simulationKey, null);
  return {
    visit, shared,
    preferred: readSetting("localStorage", preferenceKey),
    simulation: readSetting("sessionStorage", simulationKey),
  };
}
