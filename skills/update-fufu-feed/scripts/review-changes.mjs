// 从仓库根目录运行。只读本地 Git 与文件，不联网、不暂存、不发布。
import { execFileSync } from "node:child_process";
import { readFile, readdir } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { accountPath, checkAccount, readAccount } from "../../../scripts/account-store.mjs";
import { readEvents, readJournal } from "../../../scripts/content-store.mjs";
import { renderPage } from "../../../scripts/prerender.mjs";
import { timestampOf } from "../../../scripts/render-feed.mjs";
import { accountUid, beijingTime } from "../../../src/account.js";
import { verifyPage } from "./verify-page.mjs";

const git = (...args) => execFileSync("git", args, {
  encoding: "utf8", windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
});
const paths = (...args) => git(...args).split("\0").filter(Boolean);
const json = text => JSON.parse(text.replace(/^\uFEFF/, ""));
const read = file => readFile(file, "utf8");
const feedPath = "public/data/feed.json";

// 不以新稿候选为基线。上次尚未推送的增删、改图和同日换数也必须进入审批清单。
export function changes(before, after, key) {
  const index = rows => {
    const items = new Map();
    for (const row of rows) {
      const id = key(row);
      if (typeof id !== "string" || !id || items.has(id)) throw new Error("无法逐条比对，发现缺失或重复的标识 " + id);
      items.set(id, row);
    }
    return items;
  };
  const old = index(before), next = index(after);
  const result = { 新增: [], 修改: [], 移除: [] };
  for (const [id, row] of next) {
    const previous = old.get(id);
    if (!previous) result.新增.push(row);
    else if (!isDeepStrictEqual(previous, row)) result.修改.push({ 原值: previous, 新值: row });
  }
  for (const [id, row] of old) if (!next.has(id)) result.移除.push(row);
  return result;
}

// 旧版本可能还没有账号历史。只有 Git 确认文件不存在才按空列表处理。
function baseline(ref) {
  if (git("rev-parse", "--show-prefix").trim()) throw new Error("请在仓库根目录运行");
  const sha = git("rev-parse", "--verify", "--end-of-options", ref + "^{commit}").trim();
  const files = paths("ls-tree", "-r", "--name-only", "-z", sha, "--", accountPath, feedPath, "content/events");
  const load = path => json(git("show", sha + ":" + path));
  if (!files.includes(feedPath)) throw new Error("目标提交缺少手记快照，需先确认可用的发布基线");
  const account = files.includes(accountPath) ? checkAccount(load(accountPath)) : null;
  const events = files.filter(path => /^content\/events\/[^/]+\.json$/.test(path)).map(load);
  return { sha, account, feed: load(feedPath), events };
}

// Git 记录实际数据变更，不能把最近一次写文档、刷新账号或只读检查当成手记查新进度。
function lastChange(sha, ...files) {
  const line = git("log", "-1", "--format=%H%x09%ct", sha, "--", ...files).trim();
  if (!line) return null;
  const [commit, seconds] = line.split("\t");
  const time = Number(seconds) * 1000;
  if (!Number.isFinite(time) || time > Date.now()) throw new Error("请核对提交时间 " + commit);
  return { commit, time };
}

async function showRange(ref) {
  const started = beijingTime();
  let previous;
  try {
    previous = (await readAccount()).account.samples.at(-1);
    console.log("上次粉丝采样", previous.at, "本次检查开始", started);
    console.log("增量查新从", previous.at, "开始，向前覆盖北京时间", previous.at.slice(0, 10), "全天");
  } catch (error) {
    console.error("上次粉丝采样读取失败，以下只作回查参考。", error.message);
    process.exitCode = 1;
  }
  if (git("rev-parse", "--is-shallow-repository").trim() === "true") {
    throw new Error("当前为浅克隆，无法确认上次数据提交时间，请先补齐历史或按可访问范围回查");
  }
  const { sha, feed, account } = baseline(ref);
  if (feed.author.uid !== accountUid) throw new Error("手记作者 UID 不符");
  const journal = lastChange(sha, ":(glob)content/journal/*.json", feedPath);
  const events = lastChange(sha, ":(glob)content/events/*.json");
  const describe = row => row ? beijingTime(row.time) + "  " + row.commit : "尚无相关提交";
  console.log("Git 基线", sha);
  console.log("上次手记提交", describe(journal));
  console.log("上次活动提交", describe(events));
  console.log("基线最后粉丝采样", account?.samples.at(-1).at ?? "尚无相关记录");
  const prior = previous ?? account?.samples.at(-1);
  const boundary = prior ? Date.parse(prior.at) : journal?.time;
  // 账号取数成功并不证明查新完整。上轮未查完或漏查范围未知时，分来源向前重叠。
  for (const [type, label] of [["dynamic", "动态"], ["video", "视频"]]) {
    const times = feed.items.filter(item => item.type === type).map(item => timestampOf(item.publishedAt));
    if (!times.length || !boundary) {
      console.log(label, "缺少已收边界，上次覆盖不明时回查全部可访问历史");
      continue;
    }
    const latest = Math.max(...times);
    const from = beijingTime(Math.min(boundary, latest)).slice(0, 10);
    console.log(label, "最近已收", beijingTime(latest), "上次覆盖不明时至少回查到", from, "全天");
  }
  console.log("另查上次未核范围。每次全量复核已收内容和链接，允许新增 0 篇。");
}

async function checkOutput(file, expected) {
  const text = await read(file);
  const actual = file.endsWith(".json") ? json(text) : text.replaceAll("\r\n", "\n");
  if (!isDeepStrictEqual(actual, expected)) throw new Error(file + " 未与源文件同步，请先保留手改并核对构建结果");
}

export async function review(ref) {
  const base = baseline(ref);
  const [{ account }, { feed }, events] = await Promise.all([readAccount(), readJournal(), readEvents()]);
  if (feed.author.uid !== account.uid || (base.account && base.account.uid !== account.uid) ||
      base.feed.author.uid !== feed.author.uid) throw new Error("账号与手记的作者 UID 或发布基线不一致");
  verifyPage(feed, await read("public/journal/index.html"));
  await Promise.all([
    checkOutput(feedPath, feed), checkOutput("public/data/account.json", account),
    checkOutput("public/index.html", renderPage("/", account)),
    checkOutput("public/data/events.json", events), checkOutput("public/events/index.html", renderPage("/events/", events)),
  ]);
  // 活动生成器会补默认尺寸和链接。比较原始源文件，避免把这些默认值误报为修改。
  const eventSources = await Promise.all((await readdir("content/events")).filter(file => file.endsWith(".json")).sort()
    .map(file => read("content/events/" + file).then(json)));
  const meta = ({ items, ...info }) => info;
  return {
    基线: base.sha,
    账号采样: changes(base.account?.samples ?? [], account.samples, row => row.at.slice(0, 10)),
    手记与纪念视频: changes(base.feed.items, feed.items, row => row.id),
    手记整理信息: changes([meta(base.feed)], [meta(feed)], row => row.author.uid),
    活动纪事: changes(base.events, eventSources, row => row.date),
    工作区相对基线的文件: paths("diff", "--no-renames", "--name-only", "-z", base.sha, "--"),
    未跟踪文件: paths("ls-files", "--others", "--exclude-standard", "-z"),
  };
}

async function main(args) {
  if (args.length === 2 && args[1] === "--range") return showRange(args[0]);
  if (args.length !== 1) throw new Error("用法为 node skills/update-fufu-feed/scripts/review-changes.mjs origin/main [--range]");
  const report = await review(args[0]);
  console.log("本地待审清单，尚未批准或上传。基线 " + report.基线);
  for (const [label, group] of Object.entries(report)) {
    if (label === "基线") continue;
    if (Array.isArray(group)) {
      console.log(label, group.length);
      for (const file of group) console.log("  " + JSON.stringify(file));
      continue;
    }
    console.log(label, Object.entries(group).map(([kind, rows]) => kind + " " + rows.length).join("，"));
    for (const [kind, rows] of Object.entries(group)) {
      for (const row of rows) console.log("  " + kind + " " + JSON.stringify(row));
    }
  }
}

if (import.meta.main) {
  try {
    await main(process.argv.slice(2));
  } catch (error) {
    console.error(process.argv.includes("--range") ? "增量范围未生成，请核对 Git 历史及手记数据。" : "清单未生成，请核对目标提交、源数据和构建结果。", error.message);
    process.exitCode = 1;
  }
}
