import { BlockList, isIP } from "node:net";

function publicHost(hostname) {
  // URL 已将中文域名转为 ASCII，并把缩写的 IPv4 地址还原。IPv6 地址需要先去掉方括号。
  // 这里只排除从字面上就能看出的本机、内网等地址，不查 DNS，也无法判断是否需要登录。
  const host = hostname.replace(/^\[|\]$|\.$/g, "");
  const ip = isIP(host);
  if (!ip) {
    const labels = host.split(".");
    return labels.length > 1 && host.length <= 253 &&
      !/(?:^|\.)(?:localhost|local|internal|home\.arpa)$/.test(host) &&
      labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label));
  }
  // BlockList 同时识别 IPv4 及其 IPv6 映射写法，防止同一个本机地址换种写法就通过。
  const excluded = new BlockList();
  for (const [address, prefix] of [
    ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
    ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.168.0.0", 16], ["224.0.0.0", 3],
    ["::", 96], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8],
  ]) excluded.addSubnet(address, prefix, isIP(address) === 6 ? "ipv6" : "ipv4");
  return !excluded.check(host, ip === 6 ? "ipv6" : "ipv4");
}

// 不访问链接，投稿助手和生成器使用相同的格式与地址检查。
export function isPublicWorkUrl(work) {
  if (typeof work !== "string" || !/^https:\/\/[^/?#@]+(?:[/?#]|$)/i.test(work) ||
      /[\s\p{Cc}\\]/u.test(work)) return false;
  const url = URL.parse(work);
  return !!url && url.protocol === "https:" && !url.username && !url.password && publicHost(url.hostname);
}

const blogOrigin = new URL("https://blog.芙眠眠nemu.space").origin;

// 为已校验的投稿和活动链接选择打开方式。URL 会统一处理中文域名和相对路径。
export function linkTargetAttributes(href) {
  return new URL(href, blogOrigin).origin === blogOrigin ? "" : ' target="_blank" rel="noopener noreferrer"';
}
