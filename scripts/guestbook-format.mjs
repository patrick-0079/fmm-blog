import { isPublicWorkUrl } from "./work-url.mjs";
import { renderGuestbookContent } from "./guestbook-markdown.mjs";

const fields = new Set(["title", "author", "date", "text", "work", "occasion", "url"]);
const characters = new Intl.Segmenter("zh", { granularity: "grapheme" });
const visible = /[^\s\p{Default_Ignorable_Code_Point}]/u;
export const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
}).format();

// 助手可直接转达这些格式提示。错误信息不包含投稿人的原稿或网址。
export class MessageError extends Error {}

export function checkDate(date, source = "") {
  if (typeof date !== "string" || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date) {
    throw new MessageError(`请检查日期（YYYY-MM-DD） ${source}`);
  }
  if (date > today) throw new MessageError(`日期晚于北京时间今天，请核实 ${source}`);
}

export function isSingleLine(value) {
  return typeof value === "string" && value.isWellFormed() && visible.test(value) &&
    !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(value);
}

// 按读者看到的字符截取，保留组合表情。到达上限后不再遍历长信。
function prefix(text, limit) {
  for (const { index } of characters.segment(text)) {
    if (limit-- === 0) return text.slice(0, index);
  }
  return text;
}

export function guestbookPreview(plain) {
  const line = plain.replace(/\s+/gu, " ").trim();
  if (!visible.test(line)) return "";
  const excerpt = prefix(line, 32);
  return excerpt === line ? line : excerpt.trimEnd() + "...";
}

function validBody(text) {
  return typeof text === "string" && text.isWellFormed() && !/[\p{Cc}&&[^\t\r\n]]/v.test(text);
}

// 文件夹扫描与投稿助手共用同一套字段、格式及内容检查。
export function validateGuestbook(item, { markdown, images = [], directory } = {}) {
  const source = directory ? directory + "/main.json" : "";
  const bodySource = directory && markdown !== undefined ? directory + "/message.md" : source;
  const fail = (message, file = source) => { throw new MessageError(message + (file ? " " + file : "")); };
  if (!item || typeof item !== "object" || Array.isArray(item)) fail("每个 JSON 文件只能包含一条日常留言");
  if (Object.keys(item).some(key => !fields.has(key))) fail("日常留言含未识别的字段");
  const { title, author, date, text = "", work, url, occasion = "芙妮宝投稿" } = item;
  if (!isSingleLine(title) || prefix(title.trim(), 40) !== title.trim()) {
    fail("请填写 1 至 40 字的单行留言标题 title");
  }
  if (!isSingleLine(author)) fail("请填写单行公开署名 author");
  checkDate(date, source);
  if (!isSingleLine(occasion)) fail("请填写单行来源标签 occasion");
  if (!validBody(text)) fail("正文 text 必须为有效文字");
  if (markdown !== undefined) {
    if (!validBody(markdown)) fail("请检查 message.md 正文中的控制字符", bodySource);
    if (text.trim()) fail("正文请填写在 text 或 message.md 中的一处");
  }
  if (work !== undefined && (!isPublicWorkUrl(work) || !work.isWellFormed())) fail("请使用公开的 HTTPS 作品链接 work");
  const original = url == null || (typeof url === "string" && !url.trim()) ? undefined : url;
  if (original !== undefined && (!isPublicWorkUrl(original) || !original.isWellFormed())) fail("请核对原动态链接 url");
  // 空代码块等 Markdown 语法有源文字，解析后可能没有内容。
  const body = (markdown ?? text).replace(/\r\n?/g, "\n");
  const { bodyHtml, plain, imageCount } = renderGuestbookContent(body, images, name => {
    if (!directory) fail("请核对正文引用的本地图片名与 images 列表是否一致");
    fail("找不到同目录图片 " + JSON.stringify(name), bodySource);
  });
  const previewText = guestbookPreview(plain);
  if (!previewText && !imageCount && !work && !original) fail("留言没有可展示的正文、图片或作品链接", bodySource);
  return {
    title: title.trim(), author: author.trim(), date, occasion: occasion.trim(), url: original, work,
    bodyHtml, previewText, imageCount,
  };
}
