import { mountHome } from "./skins/default/motion.js";

// 每个包声明自己提供的资源。未覆盖的装饰、桌宠图层和基础样式沿用默认包。
const base = "/skins/default/";
export const winter = "/skins/christmas-2026/";
export const fireworks = "/skins/new-year-2027/";
export const defaultSkin = {
  name: "默认皮肤", description: "花瓣与手记",
  mountHome,
  preview: base + "favicon.svg",
  icon: base + "favicon.svg",
  chapters: {
    diary: {
      photo: "https://i0.hdslb.com/bfs/new_dyn/cd9a7f1fc664cce2c6d02da6330e51a83546844953054084.png@720w.webp",
      caption: "Nemu · 2026.12.07",
    },
    theatre: {
      poster: "https://i0.hdslb.com/bfs/new_dyn/093c02a8c09939096813af7c5647e7793546844953054084.jpg@720w.webp",
    },
    post: {},
  },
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
    theme: "#fff6e3",
    icon: winter + "favicon.svg", preview: winter + "nemu.webp",
    chapters: {
      diary: { photo: winter + "nemu.webp", caption: "Sweet December" },
      theatre: { poster: winter + "nemu.webp", subtitle: "Winter Memories" },
      post: { stamp: winter + "stamp.svg" },
    },
    styles: {
      [winter + "theme.css"]: [],
      [winter + "chapters.css"]: ["home"],
      [winter + "special.css"]: ["christmas-2026"],
    },
  },
  "new-year-2027": {
    ...defaultSkin,
    name: "2027元旦皮肤", description: "跨年花火",
    theme: "#171e45",
    icon: fireworks + "favicon.svg", preview: fireworks + "lake.webp",
    chapters: {
      diary: { photo: fireworks + "lake.webp", caption: "Nemu · 2027.01.01" },
      theatre: { poster: fireworks + "town-show.webp", subtitle: "Happy 2027" },
      post: { stamp: fireworks + "stamp.svg" },
    },
    styles: {
      [fireworks + "theme.css"]: [],
      [fireworks + "home.css"]: ["home"],
    },
  },
};

export const styles = Object.assign({}, ...Object.values(skins).map(pack => pack.styles));
export const styleMedia = (kinds, kind) => !kinds.length || kinds.includes(kind) ? "all" : "not all";
