// 深链接沿用静态版的路径，包括旧首页留下的手记书签。
export function routeOf(url) {
  let path = url.pathname.replace(/\/index\.html$/, "/").replace(/\/?$/, "/");
  let anchor = url.hash.slice(1);
  try { anchor = decodeURIComponent(anchor); } catch { /* 保留无法解码的锚点 */ }
  if (path === "/" && ["entries", "about"].includes(anchor)) path = "/journal/";
  if (!/^\/(?:(?:events|journal|christmas-2026|anniversary|letters(?:\/[a-z0-9-]+)?)\/)?$/.test(path)) return null;
  const source = path === "/" ? "account" : path === "/journal/" ? "feed" : path === "/events/" ? "events" :
    path.startsWith("/letters/") ? "letters" : null;
  return { path, anchor, source, href: path + url.search + url.hash };
}

const cache = new Map();
export async function loadData(source) {
  if (!source) return;
  if (!cache.has(source)) {
    const pending = fetch(`/data/${source}.json`, { cache: "no-cache" }).then(response => {
      if (!response.ok) throw new Error("数据读取失败 " + response.status);
      return response.json();
    }).catch(error => {
      cache.delete(source);
      throw error;
    });
    cache.set(source, pending);
  }
  return cache.get(source);
}
