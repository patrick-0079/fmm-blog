export const accountUid = "3546844953054084";
export const statsPath = "/api/account";
export const refreshSeconds = 300;

// 站内的日期切换只按北京时间计算，和访问者、采集机所在时区无关。
export function beijingTime(ms = Date.now()) {
  return new Date(ms + 8 * 3600000).toISOString().slice(0, 19) + "+08:00";
}

const count = n => Number.isSafeInteger(n) && n > 0;
export function isSample(row) {
  const ms = Date.parse(row?.at);
  if (!Number.isFinite(ms) || beijingTime(ms) !== row.at || !count(row.followers)) return false;
  if (row.source === "zeroroku") return row.likes === undefined && row.posts === undefined;
  return row.source === "bilibili" && count(row.likes) && count(row.posts);
}

// 只访问这一个公开名片，不传递访客请求头，也不保存原始响应。
export async function fetchAccount(request = fetch) {
  const response = await request("https://api.bilibili.com/x/web-interface/card?mid=" + accountUid, {
    redirect: "manual", signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("B 站名片 HTTP " + response.status);
  if (!response.headers.get("content-type")?.includes("application/json")) throw new Error("名片未返回 JSON");
  const { code, data } = await response.json();
  if (code !== 0 || String(data?.card?.mid) !== accountUid) throw new Error("名片不可用或作者 UID 不符");
  const sample = {
    at: beijingTime(), followers: data.follower, likes: data.like_num, posts: data.archive_count, source: "bilibili",
  };
  if (!isSample(sample)) throw new Error("粉丝数、获赞数或投稿数缺失或异常");
  return sample;
}

// 每天只显示最后一条有效读数。网页临时追加的读数不会写回文件。
export function withSample(samples, current) {
  const last = samples.at(-1);
  if (!current || (last && last.at >= current.at)) return samples;
  const sameDay = last?.at.slice(0, 10) === current.at.slice(0, 10);
  return [...(sameDay ? samples.slice(0, -1) : samples), current];
}

export function inPeriod(samples, days) {
  if (!days || !samples.length) return samples;
  const lastDay = samples.at(-1).at.slice(0, 10);
  const from = Date.parse(lastDay) - (days - 1) * 86400000;
  return samples.filter(row => Date.parse(row.at.slice(0, 10)) >= from);
}
