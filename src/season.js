import { skins } from "./skins.js";

const gameEditions = {
  multiplayer: { edition: "联机版", path: "https://mutilplayer.2027-new-year.xn--nemu-k77ja176r.space/" },
  solo: { edition: "单机版", path: "https://2027-new-year.xn--nemu-k77ja176r.space/" },
};

// 活动按北京时间精确到分钟。固定格式可直接比较，不依赖设备所在时区。
export const christmas = {
  from: "2026-12-20T00:00", until: "2026-12-27T00:00",
  replay: "2026-12-25T20:00",
  skin: "christmas-2026", path: "/christmas-2026/",
};
export const newYear = {
  from: christmas.until, until: "2027-01-07T00:00",
  replay: "2027-01-01T00:00",
  skin: "new-year-2027",
  ...gameEditions.multiplayer,
};
const holidays = [christmas, newYear];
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

// 上限以本次访问的北京时间为准。切换模拟时间和跨过零点都不改变它。
export function journeyLimit(visit) {
  if (!validTime(visit)) return "";
  const midnight = Date.parse(visit.slice(0, 10) + "T00:00+08:00");
  return beijingTime(midnight - 60000);
}

export function canTravel(time, visit) {
  return validTime(time) && time <= journeyLimit(visit);
}

export function resolveSeason({ visit, simulation, preferred }) {
  const simulated = canTravel(simulation, visit);
  const time = simulated ? simulation : visit;
  const holiday = holidays.find(({ from, until }) => time >= from && time < until);
  const usual = Object.hasOwn(skins, preferred) ? preferred : "default";
  const id = holiday?.skin ?? usual;
  // 特辑只按档期开放。手选节日皮肤时没有活动优先权。
  return { visit, time, simulated, holiday, open: !!holiday, usual, id, pack: skins[id] };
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
    if (validTime(stored) && stored <= visit) visit = stored;
    else document.cookie = visitKey + "=" + visit + "; Path=/; SameSite=Lax";
    shared = read() === visit;
  } catch { /* 拒绝 Cookie 时只在当前页面内固定时间。 */ }
  // 同源新标签页可能复制模拟时间，旧版也可能保存了今天或未来的时间。
  const freshTab = window.opener && history.length === 1 && !history.state?.key;
  let simulation = readSetting("sessionStorage", simulationKey);
  if (simulation !== null && (freshTab || !canTravel(simulation, visit))) {
    saveSetting("sessionStorage", simulationKey, null);
    simulation = null;
  }
  return {
    visit, shared, simulation,
    preferred: readSetting("localStorage", preferenceKey),
  };
}
