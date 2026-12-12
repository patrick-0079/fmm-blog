import { isPublicWorkUrl, linkTargetAttributes } from "./work-url.mjs";

const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = text => text.replace(/[&<>"']/g, char => entities[char])
  .replace(/[ \t]+$/gm, tail => tail.replaceAll(" ", "&#32;").replaceAll("\t", "&#9;"));
const inlineToken = /\\(?<literal>[\\![\]<>*_`])|(?<image>!?)\[(?<label>[^[\]\n]*)\]\((?:<(?<angle>[^<>\n]+)>|(?<destination>[^()\s<>]+))\)|<(?<autolink>https:\/\/[^<>\s]+)>|`(?<code>[^`\n]+)`|\*\*(?<strong>[^*\n]+)\*\*|\*(?<em>[^*\n]+)\*/g;

function picture(href, label) {
  return `<a class="wish-image" href="${escape(href)}"${linkTargetAttributes(href)}><img src="${escape(href)}" alt="${escape(label || "留言图片")}" loading="lazy" decoding="async" referrerpolicy="no-referrer"></a>`;
}

// 只生成声明的 Markdown 标签。正文、标签文字和属性从各自的原始字符串转义，
// 因此引号或 HTML 片段不会变成标记。卡片摘要只截取解析后的纯文字。
function inline(text, resolve) {
  let html = "", plain = "", end = 0;
  for (const match of text.matchAll(inlineToken)) {
    const before = text.slice(end, match.index);
    html += escape(before);
    plain += before;
    end = match.index + match[0].length;
    const { image, label, angle, destination, autolink, code, strong, em, literal } = match.groups;
    if (label !== undefined || autolink !== undefined) {
      const address = angle ?? destination ?? autolink;
      const href = resolve(address, image === "!");
      const caption = label || (image === "!" ? "留言图片" : address);
      // 图片说明留给详情中的 alt，避免拼进作者的正文摘要。
      plain += image === "!" && href ? " " : caption;
      if (!href) html += escape(caption);
      else if (image === "!") html += picture(href, caption);
      else html += `<a href="${escape(href)}"${linkTargetAttributes(href)}>${escape(caption)}</a>`;
    } else if (literal !== undefined) {
      html += escape(literal);
      plain += literal;
    } else {
      const tag = code !== undefined ? "code" : strong !== undefined ? "strong" : "em";
      const word = code ?? strong ?? em;
      html += `<${tag}>${escape(word)}</${tag}>`;
      plain += word;
    }
  }
  return { html: html + escape(text.slice(end)), plain: plain + text.slice(end) };
}

const quote = /^ {0,3}> ?(.*)$/;
const bullet = /^ {0,3}[-+*][ \t]+(.*)$/;
const numbered = /^ {0,3}(\d{1,9})[.)][ \t]+(.*)$/;
const heading = /^ {0,3}(#{1,6})[ \t]+(.*)$/;
const fence = /^ {0,3}(`{3,}|~{3,})[^`~]*$/;
const startsBlock = line => quote.test(line) || bullet.test(line) || numbered.test(line) || heading.test(line) || fence.test(line);

function markdown(text, resolve) {
  const lines = text.split("\n");
  const blocks = [], preview = [];
  let index = 0;
  const take = predicate => {
    const start = index;
    while (index < lines.length && predicate(lines[index])) index++;
    return lines.slice(start, index);
  };
  const add = (tag, body, attributes = "") => {
    const rendered = inline(body, resolve);
    blocks.push(`<${tag}${attributes}>${rendered.html}</${tag}>`);
    preview.push(rendered.plain);
  };
  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index++;
      continue;
    }
    const startFence = fence.exec(line)?.[1];
    const title = heading.exec(line);
    const ordered = numbered.exec(line);
    if (startFence) {
      const close = new RegExp(`^ {0,3}${startFence[0]}{${startFence.length},}[ \\t]*$`);
      index++;
      const code = take(value => !close.test(value)).join("\n");
      blocks.push(`<pre><code>${escape(code)}</code></pre>`);
      preview.push(code);
      if (index < lines.length) index++;
    } else if (title) {
      // 来信板用 h2。投稿内的标题从 h3 开始。
      add("h" + Math.min(title[1].length + 2, 6), title[2]);
      index++;
    } else if (quote.test(line)) {
      add("blockquote", take(value => quote.test(value)).map(value => quote.exec(value)[1]).join("\n"));
    } else if (ordered || bullet.test(line)) {
      const pattern = ordered ? numbered : bullet;
      const items = take(value => pattern.test(value)).map(value => inline(pattern.exec(value).at(-1), resolve));
      const tag = ordered ? "ol" : "ul";
      const start = ordered && Number(ordered[1]) !== 1 ? ` start="${Number(ordered[1])}"` : "";
      blocks.push(`<${tag}${start}>${items.map(item => `<li>${item.html}</li>`).join("")}</${tag}>`);
      preview.push(items.map(item => item.plain).join("\n"));
    } else {
      index++;
      add("p", [line, ...take(value => value.trim() && !startsBlock(value))].join("\n"));
    }
  }
  return { html: blocks.join("\n"), preview: preview.join("\n\n") };
}

export function renderGuestbookContent(text, images, missingImage) {
  const local = new Map(images.map(image => [image.name, image.href]));
  const embedded = new Set();
  let imageCount = 0;
  function resolve(address, image) {
    if (isPublicWorkUrl(address)) {
      if (image) imageCount++;
      return new URL(address).href;
    }
    // 本地引用只查本留言的图片表。目录分隔符在解码后仍要检查。
    let name;
    try {
      name = decodeURIComponent(address.replace(/^\.\//, ""));
    } catch {
      return undefined;
    }
    if (/[\\/:]/.test(name) || name === "." || name === "..") return undefined;
    const href = local.get(name);
    if (image) {
      if (!href) missingImage(name);
      imageCount++;
      embedded.add(name);
    }
    return href;
  }
  const { html, preview } = markdown(text, resolve);
  const rest = images.filter(image => !embedded.has(image.name));
  const gallery = rest.length ? `<div class="wish-attachments">${rest.map((image, i) =>
    picture(image.href, `投稿图片 ${i + 1}`)).join("")}</div>` : "";
  return {
    bodyHtml: html + gallery,
    plain: preview,
    imageCount: imageCount + rest.length,
  };
}
