import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { transformSync } from "esbuild";

// 服务端和浏览器直接使用同一套组件。只在导入应用期间接管 JSX 文件。
const hooks = registerHooks({
  load(url, context, next) {
    if (!url.endsWith(".jsx")) return next(url, context);
    const { code } = transformSync(readFileSync(new URL(url), "utf8"), {
      loader: "jsx", jsx: "automatic", target: "node24", sourcefile: url,
    });
    return { format: "module", source: code, shortCircuit: true };
  },
});
const { App, describe, styles } = await import("../src/App.jsx");
hooks.deregister();

const escape = value => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function mark(html, pattern, name) {
  if (!pattern.test(html)) throw new Error("未找到生成区 " + name);
  return html.replace(pattern, (_, start, inner, end) =>
    start + `<!-- ${name}:start -->` + inner + `<!-- ${name}:end -->` + end);
}

export function renderPage(path, data) {
  const props = describe(path, data);
  const css = Object.entries(styles).map(([href, kinds]) =>
    `  <link rel="stylesheet" href="${href}" media="${kinds.includes(props.kind) ? "all" : "not all"}">`);
  const preload = [];
  let html = renderToString(createElement(App, { path, data, ready: false }))
    .replace(/<link rel="preload"[^>]*\/>/g, link => { preload.push(link); return ""; })
    .replaceAll("&#x27;", "&#39;")
    .replace(/<time dateTime=/g, "<time datetime=")
    .replace(/[ \t]+$/gm, tail => tail.replaceAll(" ", "&#32;").replaceAll("\t", "&#9;"));
  if (path === "/journal/") {
    html = mark(html, /(<div class="entry-list" id="entry-list">)([\s\S]*?)(<\/div><button class="more")/, "feed");
  }
  if (path === "/letters/") {
    html = mark(html, /(<section class="collection board"[^>]*>)([\s\S]*?)(<\/section>)/, "board");
    html = mark(html, /(<div class="albums">)([\s\S]*?)(<\/div><\/section>)/, "albums");
  }
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(props.title)}</title>
  <meta name="description" content="${escape(props.description)}">
  <meta name="theme-color" content="${props.theme}">
  <meta property="og:title" content="${escape(props.ogTitle)}">
  <meta property="og:description" content="${escape(props.ogDescription)}">
  <meta property="og:image" content="${escape(props.image)}">
  <link rel="canonical" href="${escape(props.canonical)}">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/journal.css">
${css.join("\n")}
  <link rel="stylesheet" href="/fufu-pet/restore.css">
${preload.map(link => "  " + link + "\n").join("")}  <script type="module" src="/app.js"></script>
</head>
<body id="top" class="${props.kind}">
  <div id="app">${html}</div>
</body>
</html>
`;
}
