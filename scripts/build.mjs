import { mkdir, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import { renderPage } from "./prerender.mjs";
import { generateJournal } from "./render-feed.mjs";
import { readEvents } from "./content-store.mjs";

const bundle = await build({
  entryPoints: [fileURLToPath(new URL("../src/client.jsx", import.meta.url))],
  bundle: true, minify: true, write: false,
  format: "esm", platform: "browser", target: "es2022", jsx: "automatic",
  external: ["/fufu-pet/pet.js"], define: { "process.env.NODE_ENV": '"production"' },
});

const events = await readEvents();
const archive = renderPage("/events/", events);
await generateJournal();
await import("./render-letters.mjs");
for (const path of ["/", "/events/", "/anniversary/"]) {
  await mkdir("public" + path, { recursive: true });
  await writeFile("public" + path + "index.html", path === "/events/" ? archive : renderPage(path));
}
await writeFile("public/data/events.json", JSON.stringify(events));
console.log("已生成 " + events.length + " 场活动。");
await writeFile("public/app.js", bundle.outputFiles[0].contents);
console.log("已构建 React 单页应用和可直接访问的 HTML。");
