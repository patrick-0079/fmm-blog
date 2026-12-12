import { fetchAccount, refreshSeconds, statsPath } from "./account.js";

// 只返回同一位作者的公开计数。暂时读不到时，首页保留最后一份有效数据。
export async function accountResponse(request = fetch) {
  const current = await fetchAccount(request).catch(error => {
    console.warn("首页改用已有账号记录", error.message);
    return null;
  });
  const ttl = current ? refreshSeconds : 60;
  return Response.json({ current }, { headers: { "Cache-Control": "public, max-age=" + ttl } });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== statsPath) return env.ASSETS.fetch(request);
    if (request.method !== "GET") return new Response(null, { status: 405, headers: { Allow: "GET" } });

    // 查询参数不影响缓存键，也不会转发给 B 站。
    const cache = caches.default;
    const key = new Request(url.origin + statsPath);
    const cached = await cache.match(key);
    if (cached) return cached;
    const response = await accountResponse();
    ctx.waitUntil(cache.put(key, response.clone()));
    return response;
  },
};
