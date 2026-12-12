import { readFile } from "node:fs/promises";
import { accountUid, isSample } from "../src/account.js";

export const accountPath = "content/account.json";

export function checkAccount({ uid, samples }) {
  if (uid !== accountUid || !Array.isArray(samples) || !samples.length) throw new Error("请检查账号 UID 和采样列表");
  let previous = "";
  for (const row of samples) {
    if (!isSample(row) || Object.keys(row).some(k => !["at", "followers", "likes", "posts", "source"].includes(k))) {
      throw new Error("账号采样有误 " + (row?.at ?? ""));
    }
    const date = row.at.slice(0, 10);
    if (date <= previous || Date.parse(row.at) > Date.now()) throw new Error("请按北京时间逐日升序记录，不能重复或写入未来日期 " + date);
    previous = date;
  }
  if (samples.at(-1).source !== "bilibili") throw new Error("最新记录需要完整的 B 站名片数据");
  return { uid, samples };
}

export async function readAccount() {
  const text = await readFile(accountPath, "utf8");
  const data = JSON.parse(text);
  if (Object.keys(data).some(k => !["uid", "samples"].includes(k))) throw new Error("账号文件中有未知字段");
  return { text, account: checkAccount(data) };
}
