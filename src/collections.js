export const labels = { all: "全部手记", dynamic: "动态摘录", video: "纪念视频" };
export const pageSize = 5;
const beijing = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
});
export const dayOf = iso => iso.length === 10 ? iso : beijing.format(Date.parse(iso));
export const dotted = day => day.replaceAll("-", ".");

export function journalView(items, saved = {}) {
  const types = new Set(items.map(item => item.type));
  const type = types.size > 1 && types.has(saved.type) ? saved.type : "all";
  const order = saved.order === "old" ? "old" : "new";
  const limit = Number.isSafeInteger(saved.limit) && saved.limit >= pageSize ? saved.limit : pageSize;
  const ordered = items.map(item => {
    const day = dayOf(item.publishedAt);
    const time = Date.parse(item.publishedAt.length === 10 ? day + "T00:00:00+08:00" : item.publishedAt);
    return { ...item, day, month: day.slice(0, 7), time };
  }).sort((a, b) => b.time - a.time);
  const inType = item => type === "all" || item.type === type;
  const months = [...new Set(ordered.filter(inType).map(item => item.month))];
  const month = months.includes(saved.month) ? saved.month : "";
  if (order === "old") ordered.reverse();
  const matches = ordered.filter(item => inType(item) && (!month || item.month === month));
  return { types, months, ordered, matches, selection: { type, month, order, limit } };
}

export function eventsView(events, saved = {}) {
  const kinds = [...new Set(events.map(event => event.kind))];
  const kind = kinds.includes(saved.kind) ? saved.kind : "";
  const order = saved.order === "old" ? "old" : "new";
  const ordered = events.slice().sort((a, b) => b.date.localeCompare(a.date));
  if (order === "old") ordered.reverse();
  const count = ordered.filter(event => !kind || event.kind === kind).length;
  return { kinds, kind, order, count, ordered };
}

export function groupId(groups, anchor, saved) {
  const target = groups.find(group => group.id === anchor || group.entries.some(entry => entry.id === anchor));
  return (target || groups.find(group => group.id === saved) || groups[0]).id;
}
