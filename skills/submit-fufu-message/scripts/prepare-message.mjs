// 助手在本地把一份 JSON 草稿从标准输入传进来，避免把原文放进命令行参数。
// 只检查格式、读取已有文件名并返回 JSON。这里不会写文件、打开链接或送审。
import { readdir } from "node:fs/promises";
import { buffer } from "node:stream/consumers";
import { isPublicWorkUrl } from "../../../scripts/work-url.mjs";

const folder = "content/inbox/everyday/";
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

async function chooseFilename(nickname, date, warnings) {
  // 只处理文件名，原署名保持不变。白名单去掉路径分隔符、点号和系统禁用字符，
  // 按 Unicode 码点截短，避免截断汉字。Windows 的设备名即使加上 .txt 也不能使用。
  const safe = nickname.normalize("NFKC").replace(/[^\p{L}\p{N}_-]+/gu, "-");
  let stem = Array.from(safe).slice(0, 24).join("").replace(/^-+|-+$/g, "");
  if (!stem || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(stem)) stem = "留言";
  if (stem !== nickname) warnings.push("已调整文件名，正文第一行仍使用原昵称。");

  // 以脚本所在仓库为准，不依赖调用时的工作目录。第一份投稿前可能还没有 everyday 目录。
  // 只读文件名，不读取他人的投稿。按不区分大小写的文件系统检查，避免覆盖旧稿。
  const dir = new URL("../../../" + folder, import.meta.url);
  const names = await readdir(dir).catch(error => {
    if (error.code === "ENOENT") return [];
    throw new DraftError("无法核对本地投稿目录，请检查目录和读取权限。");
  });
  const taken = new Set(names.map(name => name.normalize("NFC").toLowerCase()));
  if (!taken.has(stem.toLowerCase() + ".txt")) return stem + ".txt";
  warnings.push("本地已有同名文件，已在文件名后加上日期，必要时再加序号。");
  const dated = stem + "-" + date.replaceAll("-", "");
  let candidate = dated + ".txt";
  for (let i = 2; taken.has(candidate.toLowerCase()); i++) candidate = dated + "-" + i + ".txt";
  return candidate;
}

async function prepare(input) {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      Object.keys(input).some(key => !["nickname", "date", "text", "work"].includes(key)) ||
      Object.values(input).some(value => typeof value !== "string" || !value.isWellFormed())) {
    throw new DraftError("请提供一个 JSON 对象，只用 nickname、date、text、work 四个字符串字段。");
  }
  const warnings = ["即使投稿未合并，账号、稿件和提交记录也会公开，请人工核对隐私、署名和公开授权。"];
  const { nickname = "", text = "", work = "" } = input;
  if (!nickname.trim() || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(nickname)) {
    throw new DraftError("请填写非空的单行公开昵称。");
  }
  const author = nickname.trim();
  const date = checkDate(input.date, warnings);

  // 和收稿器一样跳过尾部空行，忽略末行两端的空白和协议大小写。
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
  if (!body && !link) throw new DraftError("请写一段留言或附上作品网址。");
  if (link) {
    // 检查作品地址，原稿仍保留中文路径、查询参数和片段的写法。
    if (!isPublicWorkUrl(link)) {
      throw new DraftError("请提供完整的公开 https:// 作品网址，不能含空白、用户名或密码。");
    }
    warnings.push("未访问作品，请人工确认无需登录即可查看，网址中没有私密参数。");
  }

  const filename = await chooseFilename(author, date, warnings);
  const path = folder + filename;
  // 链接只预填文件路径，正文和作品网址不能出现在浏览器历史或网址参数里。
  const url = github + "?filename=" + folder + encodeURIComponent(filename);
  return {
    filename, path, content: [author, date, body, link].filter(Boolean).join("\n"), url,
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
