import { mountHome } from "./skins/default/motion.js";

// 每个包声明自己提供的资源。未覆盖的装饰、桌宠图层和基础样式沿用默认包。
const base = "/skins/default/";
export const winter = "/skins/christmas-2026/";
export const defaultSkin = {
  name: "默认皮肤", description: "花瓣与手记",
  mountHome,
  preview: base + "favicon.svg",
  icon: base + "favicon.svg",
  images: {
    portrait: base + "images/nemu-portrait.webp",
    mailbox: base + "images/waiting-fox.webp",
    anniversaryWide: base + "images/anniversary-knit-wide.webp",
    anniversaryTall: base + "images/anniversary-knit-portrait.webp",
  },
  pet: { module: base + "fufu-pet/pet.js" },
  // 空列表为全站样式。字体、桌宠原图和头饰均相对所属样式或组件加载。
  styles: {
    [base + "journal.css"]: [],
    [base + "home.css"]: ["home"],
    [base + "collections.css"]: ["events", "letters"],
    [base + "archive.css"]: ["anniversary"],
    [base + "card.css"]: ["anniversary"],
    [base + "fufu-pet/restore.css"]: [],
    [base + "season.css"]: [],
  },
};
export const skins = {
  default: defaultSkin,
  "christmas-2026": {
    ...defaultSkin,
    name: "2026圣诞皮肤", description: "暖冬手记",
    icon: winter + "favicon.svg", preview: winter + "nemu.webp",
    styles: { [winter + "theme.css"]: [], [winter + "special.css"]: ["christmas-2026"] },
  },
};

export const styles = Object.assign({}, ...Object.values(skins).map(pack => pack.styles));
export const styleMedia = (kinds, kind) => !kinds.length || kinds.includes(kind) ? "all" : "not all";
