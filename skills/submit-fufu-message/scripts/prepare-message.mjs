// 助手在本地把一份 JSON 草稿从标准输入传进来，避免把原文放进命令行参数。
// 只检查格式、读取已有文件名并返回 JSON。这里不会写文件、打开链接或送审。
import { readdir } from "node:fs/promises";
import { buffer } from "node:stream/consumers";
import { isPublicWorkUrl } from "../../../scripts/work-url.mjs";
import { isGuestbookImageName } from "../../../scripts/guestbook-media.mjs";

const folder = "content/guestbook/";
const filename = "main.json";
const github = "https://github.com/patrick-0079/fmm-blog/new/main";

// 只有我们自己写的固定提示可以回传。JSON 和 URL 解析器的原始报错可能含有私密内容。
class DraftError extends Error {}

function checkDate(date, warnings) {
  // 默认日期和未来日期校验共用一次取值，和收稿器一样按北京时间换日。
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
  }).format();
  if (date === undefined) {
    date = today;
    warnings.push("日期已按北京时间填写为今天，请告诉投稿人。");
  }
  // Date.parse 会把部分不存在的日期顺延到下个月，例如平年的 2 月 29 日。
  // 和 scripts/render-letters.mjs 一样，用 UTC 日期往返核对，再排除公历没有的 0000 年。
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date) {
    throw new DraftError("请用 YYYY-MM-DD 填写真实存在的公历日期。");
  }
  // 两边都是补齐月日的 YYYY-MM-DD，按字符串比较就能判断先后。
  if (date > today) throw new DraftError("投稿日期不能晚于北京时间今天。");
  return date;
}

async function chooseFolderName(nickname, date, warnings) {
  // 只处理目录名，原署名保持不变。按 Unicode 码点截短，保证汉字或表情不会截成半个字符。
  const safe = nickname.normalize("NFKC").replace(/[^\p{L}\p{N}_-]+/gu, "-");
  let stem = Array.from(safe).slice(0, 24).join("").replace(/^-+|-+$/g, "");
  if (!stem || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(stem)) stem = "留言";
  if (stem !== nickname) warnings.push("已调整目录名，留言署名仍使用原昵称。");

  // 默认把日期写进目录名，减少不同日期的独立投稿撞名。日期和署名以 main.json 内容为准。
  const dated = stem + "-" + date.replaceAll("-", "");
  // 以脚本所在仓库为准，不依赖调用时的工作目录。Git 不保留空目录。
  // 只读取已有目录名，不读取他人的投稿。检查时兼容不区分大小写的文件系统。
  const dir = new URL("../../../" + folder, import.meta.url);
  const names = await readdir(dir).catch(error => {
    if (error.code === "ENOENT") return [];
    throw new DraftError("无法核对本地投稿目录，请检查目录和读取权限。");
  });
  const taken = new Set(names.map(name => name.normalize("NFC").toLowerCase()));
  let candidate = dated;
  if (!taken.has(candidate.toLowerCase())) return candidate;
  warnings.push("本地已有同名目录，已在目录名后加上序号。");
  for (let i = 2; taken.has(candidate.toLowerCase()); i++) candidate = dated + "-" + i;
  return candidate;
}

async function prepare(input) {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      Object.entries(input).some(([key, value]) => key !== "images" &&
        (!["nickname", "date", "text", "work"].includes(key) || typeof value !== "string" || !value.isWellFormed()))) {
    throw new DraftError("请提供一份草稿，昵称、日期、文字和作品网址使用字符串。");
  }
  const warnings = ["即使投稿未合并，账号、稿件和提交记录也会公开，请人工核对隐私、署名和公开授权。"];
  const { nickname = "", text = "", work = "", images = [] } = input;
  // 图片列表供助手指导网页上传，实际附件与 main.json 一起提交。列表本身不写入入口文件。
  if (!Array.isArray(images) || !images.every(isGuestbookImageName)) {
    throw new DraftError("images 请填写 PNG、JPEG、WebP 或 GIF 的文件名列表。");
  }
  if (new Set(images.map(name => name.normalize("NFC").toLowerCase())).size !== images.length) {
    throw new DraftError("同一份留言的图片文件名需要各不相同。");
  }
  if (!nickname.trim() || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(nickname)) {
    throw new DraftError("请填写非空的单行公开昵称。");
  }
  const author = nickname.trim();
  const date = checkDate(input.date, warnings);

  // 投稿人可以在草稿末行附作品地址，助手会把它放进 JSON 的 work 字段。
  // 独占末行的 HTTP 也会被识别成作品，必须按作品网址校验。
  // 已有末行作品时不再追加第二个，以免第一个链接悄悄变成正文。
  const lines = text.trimEnd().split(/\r\n?|\n/);
  const workLine = /^https?:\/\/\S+$/i;
  let link = work.trim();
  if (workLine.test(lines.at(-1).trim())) {
    if (link) throw new DraftError("正文末行已有作品网址，请只保留一个作品链接。");
    link = lines.pop().trim();
    warnings.push("正文最后一行会显示为「查看作品」，请确认这是投稿人的本意。");
  }
  // 去掉正文外缘空白，保留段落之间的空行、行内缩进、标点和普通行内网址。
  const body = lines.join("\n").trim();
  if (workLine.test(body.split("\n").at(-1).trim())) throw new DraftError("请确认要展示哪一个作品链接。");
  if (!body && !link && !images.length) throw new DraftError("请写一段留言，或附上图片或作品网址。");
  if (link) {
    // 检查作品地址，原稿仍保留中文路径、查询参数和片段的写法。
    if (!isPublicWorkUrl(link)) {
      throw new DraftError("请提供完整的公开 https:// 作品网址，不能含空白、用户名或密码。");
    }
    warnings.push("未访问作品，请人工确认无需登录即可查看，网址中没有私密参数。");
  }

  const name = await chooseFolderName(author, date, warnings);
  const directory = folder + name;
  const path = directory + "/" + filename;
  const entry = { author, date };
  if (body) entry.text = body;
  if (link) entry.work = link;
  // 委托 JSON.stringify 处理引号、反斜杠和换行，投稿人可以原样复制整份文件。
  const content = JSON.stringify(entry, null, 2) + "\n";
  // 链接只预填文件路径，正文和作品网址不能出现在浏览器历史或网址参数里。
  const url = github + "?filename=" + folder + encodeURIComponent(name) + "/" + filename;
  return {
    filename, directory, path, content, images, url,
    title: "日常留言板投稿 · " + author,
    description: "请把这份留言放在日常留言板，谢谢！",
    warnings,
  };
}

try {
  // 严格解码防止错误编码被静默替换成乱码，再把变了样的原文交给投稿人。
  let input;
  try {
    const source = new TextDecoder("utf-8", { fatal: true }).decode(await buffer(process.stdin));
    input = JSON.parse(source);
  } catch {
    throw new DraftError("请通过标准输入传入一份有效的 UTF-8 JSON 草稿。");
  }
  console.log(JSON.stringify(await prepare(input)));
} catch (error) {
  console.error(error instanceof DraftError ? error.message : "无法准备投稿，请检查输入和本地环境。");
  process.exitCode = 1;
}
