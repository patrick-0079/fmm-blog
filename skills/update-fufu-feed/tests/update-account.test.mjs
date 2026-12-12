import assert from "node:assert/strict";
import { mkdtempDisposableSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";
import { accountPath, checkAccount } from "../../../scripts/account-store.mjs";
import { accountUid, beijingTime, fetchAccount, inPeriod, withSample } from "../../../src/account.js";
import { updateAccount } from "../scripts/update-account.mjs";

const saved = { at: "2025-06-01T01:20:30+08:00", followers: 1234, likes: 6543, posts: 56, source: "bilibili" };
const card = {
  card: { mid: accountUid, sign: "不写入名片原文" },
  follower: saved.followers, like_num: saved.likes, archive_count: saved.posts,
};
const mock = async () => Response.json({ code: 0, data: card });

test("名片只采集三项总数，拒绝非本人、页面错误、空值与不完整数据", async () => {
  const sample = await fetchAccount(mock);
  assert.deepEqual(sample, { ...saved, at: sample.at });
  for (const bad of [{ card: { mid: "123" } }, { follower: null }, { like_num: 0 }, { archive_count: -1 }, { follower: 5.1 }]) {
    await assert.rejects(fetchAccount(async () => Response.json({ code: 0, data: { ...card, ...bad } })));
  }
  for (const response of [new Response("验证码"), new Response(null, { status: 403 }), Response.json({ code: -412, data: card })]) {
    await assert.rejects(fetchAccount(async () => response));
  }
});

test("北京时间换日，同日下降替换、跨日不变仍记录，筛选按自然日并保留缺口", () => {
  const before = { ...saved, at: beijingTime(Date.parse("2025-06-01T15:59:59Z")), followers: 1200 };
  const after = { ...before, at: beijingTime(Date.parse("2025-06-01T16:00:00Z")) };
  assert.equal(before.at, "2025-06-01T23:59:59+08:00");
  assert.equal(after.at, "2025-06-02T00:00:00+08:00");
  const first = { at: "2025-05-26T22:30:00+08:00", followers: 1023, source: "zeroroku" };
  const rows = [first, saved];
  const same = withSample(rows, before);
  assert.deepEqual(same, [first, before]);
  assert.deepEqual(rows, [first, saved]);
  assert.equal(withSample(same, saved), same);
  assert.equal(withSample(same, null), same);
  const next = withSample(same, after);
  assert.deepEqual(inPeriod(next, 7), [before, after]);
  assert.deepEqual(inPeriod(next, 30), [first, before, after]);
  assert.deepEqual(inPeriod(next, 1), [after]);
  assert.equal(inPeriod(next, 0), next);
});

test("拒绝重复、乱序、无时区、不存在的日期、额外字段和不完整的末条", () => {
  const invalid = rows => assert.throws(() => checkAccount({ uid: accountUid, samples: rows }));
  invalid([saved, saved]);
  invalid([saved, { ...saved, at: "2025-05-31T19:00:00+08:00" }]);
  for (const at of ["2025-02-29T00:00:00+08:00", "2025-06-02T00:00:00", "2999-01-01T00:00:00+08:00"]) invalid([{ ...saved, at }]);
  invalid([{ ...saved, note: "private" }]);
  invalid([{ at: saved.at, followers: 2, source: "zeroroku" }]);
  assert.throws(() => checkAccount({ uid: 123, samples: [saved] }));
});

test("无需手记候选即可每日更新，预演、重复执行、网络失败与并发修改不会误写", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2025-06-02T09:30:00+08:00") });
  const folder = mkdtempDisposableSync(join(tmpdir(), "nemu-account-"));
  const cwd = process.cwd();
  t.after(() => { process.chdir(cwd); folder.remove(); });
  process.chdir(folder.path);
  mkdirSync("content");
  const read = () => readFileSync(accountPath, "utf8");
  const initial = JSON.stringify({ uid: accountUid, samples: [saved] });
  writeFileSync(accountPath, initial);
  await updateAccount({ request: mock });
  assert.equal(read(), initial);
  await updateAccount({ write: true, request: mock });
  const updated = read();
  const { samples } = JSON.parse(updated);
  assert.equal(samples.length, 2);
  assert.deepEqual(samples[0], saved);
  assert.deepEqual(samples[1], { ...saved, at: samples[1].at });
  await updateAccount({ write: true, request: mock });
  assert.equal(read(), updated);
  await assert.rejects(updateAccount({ write: true, request: async () =>
    Response.json({ code: 0, data: { ...card, follower: card.follower + 1 } }) }), /同一秒读数冲突/);
  assert.equal(read(), updated);
  t.mock.timers.tick(60000);
  await updateAccount({ write: true, request: mock });
  const refreshed = read();
  assert.deepEqual(JSON.parse(refreshed).samples, [saved, { ...saved, at: "2025-06-02T09:31:00+08:00" }]);
  await assert.rejects(updateAccount({ write: true, request: async () => { throw Error("断网"); } }));
  assert.equal(read(), refreshed);
  writeFileSync(accountPath, initial);
  await assert.rejects(updateAccount({ write: true, request: () => {
    writeFileSync(accountPath, initial + " ");
    return mock();
  } }), /有变化/);
  assert.equal(read(), initial + " ");
});
