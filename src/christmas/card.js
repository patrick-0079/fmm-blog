import { winter } from "../skins.js";

// 一张横向透明图，预览缩略图与画布使用同一列。
export const illustration = winter + "nemu.webp";
export const cards = {
  warm: { name: "暖冬手记", column: 0, ink: "#7d312d", paper: "#fff8eb", gold: "#d5a25b" },
  night: { name: "星光雪夜", column: 1, ink: "#253e6b", paper: "#f3f7ff", gold: "#91a8cf" },
  berry: { name: "草莓奶霜", column: 2, ink: "#913860", paper: "#fff4f6", gold: "#db9aab" },
};
export const fonts = { wenkai: "手写体", song: "宋体", round: "圆体" };
export const formats = { landscape: "横版明信片", portrait: "竖版贺卡" };

const cache = new Map();
function resource(key, load) {
  if (!cache.has(key)) {
    cache.set(key, load().catch(error => {
      cache.delete(key);
      throw error;
    }));
  }
  return cache.get(key);
}

export function loadArt({ font }) {
  return Promise.all([
    resource(illustration, async () => {
      const image = new Image();
      image.src = illustration;
      await image.decode();
      return image;
    }),
    resource(font, async () => {
      const face = new FontFace("Card-" + font, "url(" + winter + "fonts/" + font + ".woff2)");
      await face.load();
      document.fonts.add(face);
      return face.family;
    }),
  ]);
}

const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("zh", { granularity: "grapheme" }) : null;
export function wrapLines(message, fits, maxLines) {
  const lines = [];
  for (const paragraph of message.split("\n")) {
    let line = "";
    for (const part of segmenter ? segmenter.segment(paragraph) : paragraph) {
      const glyph = part.segment ?? part;
      if (!fits(line + glyph)) {
        if (!line || !fits(glyph)) return null;
        lines.push(line);
        if (lines.length >= maxLines) return null;
        line = "";
      }
      line += glyph;
    }
    lines.push(line);
    if (lines.length > maxLines) return null;
  }
  return lines;
}

// 先测量所有行。收件人和署名单独缩小，绝不截断或省略原文。
export function layoutCard(ctx, { recipient, message, sender, format }, family) {
  const tall = format === "portrait";
  const area = tall ? { x: 132, y: 105, w: 1086, h: 695 } : { x: 124, y: 132, w: 735, h: 936 };
  const heading = recipient.trim() ? "给" + recipient.trim() : "";
  const signature = sender.trim();
  if (!message.trim()) return { error: "写下祝福后就可以保存啦。" };
  function font(size) {
    return size + 'px "' + family + '", "Microsoft YaHei", "PingFang SC", sans-serif';
  }
  const fits = text => ctx.measureText(text).width <= area.w;
  function single(text, max) {
    if (!text) return 0;
    for (let size = max; size >= 36; size -= 2) {
      ctx.font = font(size);
      if (fits(text)) return size;
    }
    return null;
  }
  const top = single(heading, tall ? 90 : 96);
  const bottom = single(signature, tall ? 70 : 78);
  if (top === null) return { error: "收件人姓名太长，请缩短后再保存。" };
  if (bottom === null) return { error: "署名太长，请缩短后再保存。" };
  const remaining = area.h - (top + bottom) * 1.6;
  for (let size = tall ? 78 : 84; size >= 36; size -= 2) {
    ctx.font = font(size);
    const leading = size * 1.38;
    const lines = wrapLines(message, fits, Math.floor(remaining / leading));
    if (!lines) continue;
    const height = lines.length * leading + (top + bottom) * 1.6;
    let y = area.y + (area.h - height) / 2;
    const rows = [];
    if (top) rows.push({ text: heading, font: font(top), x: area.x, y: y + top * .6 });
    y += top * 1.6;
    for (const line of lines) {
      rows.push({ text: line, font: font(size), x: area.x, y: y + leading / 2 });
      y += leading;
    }
    if (bottom) rows.push({ text: signature, font: font(bottom), x: area.x + area.w, y: y + bottom, right: true });
    return { rows };
  }
  return { error: "这张卡放不下全部祝福，请减少文字或换行，也可以试试另一种版式。" };
}

function artwork(ctx, image, tall, theme) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = theme.paper;
  ctx.fillRect(0, 0, width, height);
  const size = tall ? 824 : 770;
  const cell = image.naturalHeight;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, theme.column * cell, 0, cell, cell,
    tall ? (width - size) / 2 : width - size - 115,
    tall ? height - size - 125 : (height - size) / 2, size, size);
}

function trim(ctx, color) {
  const { width, height } = ctx.canvas;
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(44, 44, width - 88, height - 88, 36);
  ctx.lineWidth = 3;
  ctx.stroke();
  for (const x of [88, width - 88]) for (const y of [88, height - 88]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      ctx.lineTo(0, -28);
      ctx.quadraticCurveTo(1, -1, 28, 0);
      ctx.rotate(Math.PI / 2);
    }
    ctx.fill();
    ctx.restore();
  }
}

export function drawCard(canvas, draft, image, family) {
  const tall = draft.format === "portrait";
  const theme = cards[draft.style];
  canvas.width = tall ? 1350 : 1800;
  canvas.height = tall ? 1800 : 1200;
  const ctx = canvas.getContext("2d");
  const layout = layoutCard(ctx, draft, family);
  if (layout.error) return layout.error;
  artwork(ctx, image, tall, theme);
  trim(ctx, theme.gold);
  ctx.textBaseline = "middle";
  ctx.fillStyle = theme.ink;
  for (const row of layout.rows) {
    ctx.font = row.font;
    ctx.textAlign = row.right ? "right" : "left";
    ctx.fillText(row.text, row.x, row.y);
  }
  return "";
}
