// 单独更新首页统计。与选稿、链接检查和手记整理日互不依赖。
import { readFile, rename, unlink, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { fetchAccount, withSample } from "../../../src/account.js";
import { accountPath, checkAccount, readAccount } from "../../../scripts/account-store.mjs";

export async function updateAccount({ write = false, request = fetch } = {}) {
  const { text, account } = await readAccount();
  const last = account.samples.at(-1);
  console.log("本轮更新前最后一次粉丝采样", last.at);
  const current = await fetchAccount(request);
  const samples = withSample(account.samples, current);
  const sameDay = samples.length === account.samples.length;
  console.log(`北京时间 ${current.at}，粉丝 ${current.followers}，获赞 ${current.likes}，投稿 ${current.posts}。`);
  // 本次成功采样的时间是下轮查新的依据。即使数字没变，也用当天最新的有效时间。
  if (samples === account.samples) {
    if (current.at !== last.at || ["followers", "likes", "posts"].some(key => last[key] !== current[key])) {
      throw new Error("采样时间倒退或同一秒读数冲突，请核对时间和原记录");
    }
    console.log("同一秒已有相同采样，保留原文件。");
    return;
  }
  checkAccount({ ...account, samples });
  console.log(`${sameDay ? "更新当日" : "新增一日"}，相较上一条粉丝数变化 ${current.followers - last.followers}。`);
  if (!write) {
    console.log("仅预演。加 --write 写入本地账号文件。");
    return;
  }

  // 每条记录占一行，便于逐日审阅。替换前再次检查，避免覆盖采集期间的编辑。
  const rows = samples.map(row => "    " + JSON.stringify(row)).join(",\n");
  const json = `{\n  "uid": "${account.uid}",\n  "samples": [\n${rows}\n  ]\n}\n`;
  const tmp = accountPath + "." + crypto.randomUUID() + ".tmp";
  await writeFile(tmp, json, { flag: "wx" });
  try {
    if (await readFile(accountPath, "utf8") !== text) throw new Error("采集期间账号文件有变化，未覆盖");
    await rename(tmp, accountPath);
  } finally {
    await unlink(tmp).catch(error => { if (error.code !== "ENOENT") throw error; });
  }
  console.log("已更新 " + accountPath + "，请运行 npm run build。未发布。");
}

if (import.meta.main) {
  try {
    const { values } = parseArgs({ options: { write: { type: "boolean" } } });
    await updateAccount(values);
  } catch (error) {
    console.error("账号更新失败，保留旧记录。", error.message);
    process.exitCode = 1;
  }
}
