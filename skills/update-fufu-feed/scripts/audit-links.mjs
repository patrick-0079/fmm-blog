/**
 * 从仓库根目录运行 node skills/update-fufu-feed/scripts/audit-links.mjs。
 * 匿名检查整份手记的来源、配图和视频封面。只读，不保存响应、图片和登录信息。
 * 0 表示全部通过初检，2 表示有项目需人工处理，1 表示脚本本身未能完成。
 */
import { readJournal } from "../../../scripts/content-store.mjs";
import { setTimeout as pause } from "node:timers/promises";

const pageDomains = ["bilibili.com", "b23.tv"];
const imageDomains = ["hdslb.com", "biliimg.com"];

// 与站内生成器的域名规则对齐。逐跳检查短链，避免向意外的外站或带凭据的地址发请求。
export function publicUrl(value, image = false) {
  const url = new URL(value);
  const allowed = image ? imageDomains : pageDomains;
  if (url.protocol !== "https:" || url.username || url.password || url.port ||
      !allowed.some(domain => url.hostname === domain || url.hostname.endsWith("." + domain))) {
    throw new Error("地址不符合公开链接规则");
  }
  return url;
}

// 用 GET 核对实际内容。HEAD 看不到验证码页、返回 200 的错误页、伪装成图片的 HTML。
// 限制重定向次数、整个请求的耗时与解压后的体积，单个异常地址不能拖住整批。
async function download(value, image, request) {
  let url = publicUrl(value, image);
  const signal = AbortSignal.timeout(12000);
  for (let hop = 0; hop <= 5; hop++) {
    const response = await request(url, { redirect: "manual", signal, credentials: "omit" });
    const { status, headers } = response;
    if (status !== 200) {
      await response.body?.cancel();
      if ([301, 302, 303, 307, 308].includes(status) && headers.has("location")) {
        url = publicUrl(new URL(headers.get("location"), url), image);
        continue;
      }
      return { status, url };
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > 8 * 1024 * 1024) throw new Error("响应超过 8 MiB，请用浏览器确认");
      chunks.push(chunk);
    }
    return { status, url, mime: headers.get("content-type") || "", body: Buffer.concat(chunks) };
  }
  throw new Error("跳转过多");
}

// 除了 MIME 类型，再检查常见缩略图格式的文件头和结束标记，排除空文件和明显截断。
// 格式未知时留给浏览器解码，不能据此判定一张图已失效。
function looksLikeImage(bytes) {
  if (bytes.length < 24) return false;
  const ascii = bytes.toString("latin1", 0, 12);
  if (ascii.startsWith("\xff\xd8\xff")) return bytes.readUInt16BE(bytes.length - 2) === 0xffd9;
  if (ascii.startsWith("\x89PNG\r\n\x1a\n")) {
    return bytes.length >= 57 && bytes.toString("ascii", 12, 16) === "IHDR" &&
      bytes.readUInt32BE(16) > 0 && bytes.readUInt32BE(20) > 0 &&
      bytes.toString("ascii", bytes.length - 8, bytes.length - 4) === "IEND";
  }
  if (ascii.startsWith("RIFF") && ascii.endsWith("WEBP")) {
    return bytes.readUInt32LE(4) + 8 === bytes.length && /^VP8[ LX]$/.test(bytes.toString("ascii", 12, 16));
  }
  if (/^GIF8[79]a/.test(ascii)) return bytes.at(-1) === 0x3b;
  return false;
}

// 页面返回 200 只能说明有响应。校验落地地址与作品身份，避免跳首页也报成功。
// 标题错误和正文提示要分开判断，评论或推荐列表也可能提及「删除」。
function inspect({ status, url, body, mime }, { kind, id, expected }) {
  const http = "HTTP " + status;
  if (status === 404 || status === 410) return ["疑似失效", http];
  if (status !== 200) return ["待复核", http];
  if (kind === "图片" || kind === "封面") {
    return /^image\//i.test(mime) && looksLikeImage(body)
      ? ["通过", http + " " + mime.split(";")[0]]
      : ["待复核", http + " 图片内容或格式异常"];
  }
  if (!/text\/html|application\/xhtml/i.test(mime)) return ["待复核", http + " 返回类型异常"];
  // 注释和脚本里的缓存可能同时含有标题和正文，不能据此证明作品仍可浏览。
  const html = body.toString("utf8")
    .replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
  const title = html.match(/<title\b[^>]*>([^<]*)<\/title>/i)?.[1]?.trim() || "";
  if (/验证码|安全验证|访问受限|请求被拦截|^(?:请先)?登录(?:[\s_—-]|$)|风控|captcha/i.test(title)) {
    return ["待复核", http + " 访问受限或需要登录"];
  }
  const unavailable = /页面不存在|(?:视频|稿件|动态)(?:不存在|不见了|已(?:被)?(?:失效|下架|删除))/;
  if (/^(?:404|410)\b/.test(title) || unavailable.test(title)) {
    return ["疑似失效", http + " 页面标题提示内容已失效"];
  }
  // 页面允许省略 head 标签。标题不能充当动态正文。保留分段和 @昵称。
  const text = html.replace(/<(head|title)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>|<\/p>/gi, "\n").replace(/<[^>]*>/g, "").replaceAll("\r\n", "\n");
  if (unavailable.test(text) || /请登录后查看|请完成安全验证/.test(text)) {
    return ["待复核", http + " 页面含不可用提示"];
  }
  if (typeof id !== "string" || !id || typeof expected !== "string" || !expected.trim()) {
    return ["待复核", "缺少有效的 ID 或原文"];
  }
  const path = url.pathname.replace(/\/$/, "");
  const matches = kind === "空间" ? url.hostname === "space.bilibili.com" && path === "/" + id + "/dynamic"
    : kind === "视频" ? path === "/video/" + id
    : kind === "动态" && (path === "/opus/" + id || path === "/dynamic/" + id ||
      (url.hostname === "t.bilibili.com" && path === "/" + id));
  if (!matches || !/(^|\.)bilibili\.com$/.test(url.hostname)) return ["待复核", http + " 落地地址与原 ID 或类型不符"];
  // 有的页面依赖脚本才会显示原文。静态响应里找不到证据时，必须检查实际页面。
  const haystack = kind === "动态" ? text : title;
  const rendered = haystack.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'").replaceAll("&amp;", "&");
  const found = kind === "视频" ? rendered.replace(/_哔哩哔哩(?:_bilibili)?$/, "") === expected : rendered.includes(expected);
  if (!found) return ["待复核", http + " 未匹配到原句或标题"];
  return ["通过", http + " 内容匹配"];
}

// 检查所有引用。相同网址只请求一次，逐个核对引用它的作品 ID，保留每个受影响的位置。
// request 可替换成测试用的响应函数，正常调用使用 Node 自带的 fetch。
export async function auditLinks(feed, request = fetch, { includeAuthor = true, onResult } = {}) {
  const targets = [];
  if (includeAuthor) targets.push({ kind: "空间", id: feed.author.uid, expected: feed.author.name, url: feed.author.url });
  for (const item of feed.items) {
    const video = item.type === "video";
    const kind = video ? "视频" : item.type === "dynamic" ? "动态" : "未知";
    targets.push({ kind, id: item.id, expected: video ? item.title : item.excerpt, url: item.url });
    if (item.image != null) targets.push({ kind: video ? "封面" : "图片", id: item.id, url: item.image });
  }
  const groups = new Map();
  for (const target of targets) {
    const image = target.kind === "图片" || target.kind === "封面";
    const key = (image ? "img " : "page ") + target.url;
    if (!groups.has(key)) groups.set(key, { image, refs: [] });
    groups.get(key).refs.push(target);
  }
  const rows = [];
  // 串行访问，给站点留出间隔。遇到限流或验证不循环重试，也不尝试规避验证。
  for (const { image, refs } of groups.values()) {
    if (rows.length && request === fetch) await pause(300);
    let result, problem;
    try {
      result = await download(refs[0].url, image, request);
    } catch (error) {
      // fetch 异常可能附带原始地址。仅输出可识别的错误，不输出请求头或凭据。
      problem = error.name === "TimeoutError" ? "请求超时" : error.cause?.code || error.message;
    }
    for (const ref of refs) {
      const [state, reason] = result ? inspect(result, ref) : ["待复核", problem];
      let address;
      try { address = publicUrl(ref.url, image).href; } catch { address = "地址格式异常"; }
      const row = { id: ref.id, kind: ref.kind, address, state, reason };
      rows.push(row);
      onResult?.(row);
    }
  }
  return rows;
}

// 逐条输出，避免首条请求失败后要等整批结束才能看到。末行保留整批统计和退出码。
export async function auditAndReport(feed, { includeAuthor = true } = {}) {
  const counts = { 通过: 0, 疑似失效: 0, 待复核: 0 };
  const rows = await auditLinks(feed, fetch, {
    includeAuthor,
    onResult(row) {
      counts[row.state]++;
      console.log(`${row.state}  ${row.kind} ${row.id}  ${row.reason}  ${row.address}`);
    },
  });
  console.log(`共查 ${rows.length} 处引用，通过 ${counts.通过}，疑似失效 ${counts.疑似失效}，待复核 ${counts.待复核}。`);
  if (counts.疑似失效 || counts.待复核) process.exitCode = 2;
  return rows;
}

if (import.meta.main) {
  const { feed } = await readJournal();
  await auditAndReport(feed);
}
