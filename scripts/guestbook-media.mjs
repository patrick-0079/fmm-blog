import { copyFile, lstat, mkdir, open, readdir, rmdir, unlink } from "node:fs/promises";
import { extname, join } from "node:path";

const output = join(process.cwd(), "public", "guestbook-media");
// Cloudflare Workers 静态资源的单文件上限与 GitHub 网页上传的上限相同。
const maxImageBytes = 25 * 1024 * 1024;
const signatures = new Map([
  [".png", head => head.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
    head.toString("ascii", 12, 16) === "IHDR"],
  [".jpg", head => head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff],
  [".gif", head => ["GIF87a", "GIF89a"].includes(head.toString("ascii", 0, 6))],
  [".webp", head => head.toString("ascii", 0, 4) === "RIFF" && head.toString("ascii", 8, 12) === "WEBP"],
]);
signatures.set(".jpeg", signatures.get(".jpg"));
const imageExtension = name => extname(name).toLowerCase();
// 同一份投稿也应能在 Windows 上签出。路径段由目录和文件名各自编码。
export function isGuestbookImageName(name) {
  return typeof name === "string" && name.isWellFormed() && !/[\\/:*?"<>|\p{Cc}]/u.test(name) &&
    signatures.has(imageExtension(name));
}

export async function readGuestbookImages(folder, name, files) {
  const images = [];
  for (const file of files) {
    const check = signatures.get(imageExtension(file.name));
    const display = `content/guestbook/${name}/${file.name}`;
    if (!file.isFile() || !isGuestbookImageName(file.name)) {
      throw new Error("留言附件须为同目录的 PNG、JPEG、WebP 或 GIF 图片 " + display);
    }
    const path = join(folder, file.name);
    // 扩展名决定静态资源类型。对照文件头，避免把改名的网页或其他附件作为同站图片发布。
    const handle = await open(path, "r");
    try {
      if ((await handle.stat()).size > maxImageBytes) throw new Error("每张留言图片最多 25 MiB " + display);
      const head = Buffer.alloc(16);
      const { bytesRead } = await handle.read(head);
      if (bytesRead !== head.length || !check(head)) throw new Error("图片内容与扩展名不符 " + display);
    } finally {
      await handle.close();
    }
    images.push({
      folder: name, name: file.name, path,
      href: `/guestbook-media/${encodeURIComponent(name)}/${encodeURIComponent(file.name)}`,
    });
  }
  return images;
}

// public 只发布图片副本，main.json 和正文仍留在 content。先查清目标目录，再写入本次图片。
// 调用者写好 HTML 后才清理旧副本，当前页面在正常更新期间仍可读取其引用的图片。
export async function publishGuestbookImages(images) {
  const pathKey = value => process.platform === "win32" ? value.toLowerCase() : value;
  const wanted = new Set(images.map(image => pathKey(join(output, image.folder, image.name))));
  const folders = new Set(images.map(image => image.folder));
  const active = new Set([...folders].map(pathKey));
  const retiredFiles = [];
  const retiredFolders = [];
  const root = await lstat(output).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  if (root) {
    if (!root.isDirectory()) throw new Error("留言图片输出位置须为普通目录");
    for (const folder of await readdir(output, { withFileTypes: true })) {
      if (!folder.isDirectory()) throw new Error("留言图片输出位置须为普通子目录 " + folder.name);
      const path = join(output, folder.name);
      for (const file of await readdir(path, { withFileTypes: true })) {
        if (!file.isFile() || !signatures.has(imageExtension(file.name))) {
          throw new Error("请核对留言图片生成目录内的文件 " + join(folder.name, file.name));
        }
        const target = join(path, file.name);
        if (!wanted.has(pathKey(target))) retiredFiles.push(target);
      }
      if (!active.has(pathKey(folder.name))) retiredFolders.push(path);
    }
  }
  for (const name of folders) await mkdir(join(output, name), { recursive: true });
  for (const image of images) await copyFile(image.path, join(output, image.folder, image.name));
  return async () => {
    for (const file of retiredFiles) await unlink(file);
    for (const folder of retiredFolders) await rmdir(folder);
  };
}
