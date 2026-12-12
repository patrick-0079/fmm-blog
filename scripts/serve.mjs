import { createServer } from "node:http";
import { readFile, realpath, stat } from "node:fs/promises";
import { extname, join, relative, isAbsolute } from "node:path";
import { statsPath } from "../src/account.js";
import { accountResponse } from "../src/worker.js";

const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".png": "image/png", ".gif": "image/gif", ".woff2": "font/woff2",
};

// 开发和浏览器测试只读构建结果和实时账号接口。缺失的文件要报 404，不能回退成首页。
export async function serve(port) {
  const root = await realpath("public");
  const server = createServer(async (request, response) => {
    try {
      const { pathname, search } = new URL(request.url, "http://127.0.0.1");
      if (pathname === statsPath) {
        if (request.method !== "GET") return response.writeHead(405, { Allow: "GET" }).end();
        const result = await accountResponse();
        response.writeHead(result.status, Object.fromEntries(result.headers)).end(await result.text());
        return;
      }
      const name = decodeURIComponent(pathname);
      if (/[\\:\0]/.test(name) || name.startsWith("//") || name.split("/").includes("..")) throw Error();
      let file = join(root, name);
      if ((await stat(file)).isDirectory()) {
        if (!name.endsWith("/")) {
          response.writeHead(308, { Location: pathname + "/" }).end();
          return;
        }
        file = join(file, "index.html");
      }
      const resolved = await realpath(file);
      const path = relative(root, resolved);
      if (path.startsWith("..") || isAbsolute(path)) throw Error();
      const body = await readFile(resolved);
      response.setHeader("Content-Type", types[extname(file).toLowerCase()] || "application/octet-stream");
      response.setHeader("Cache-Control", "no-store");
      response.end(body);
    } catch {
      response.writeHead(404).end("Not found");
    }
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(port, "127.0.0.1", resolve));
  return server;
}

if (import.meta.main) {
  const server = await serve(Number(process.env.PORT || 4173));
  console.log("http://127.0.0.1:" + server.address().port + "/");
}
