import { useRef, useState } from "react";
import { Icon } from "../shared.jsx";
import { winter } from "../skins.js";
import { christmas } from "../season.js";
import { CardEditor } from "./CardEditor.jsx";

// 坐标对应 tree.svg 的 540 × 740 画布，灯泡和礼盒共用树上的金线。
const gifts = [
  [270, 219, "#ef6671"], [203, 325, "#70abdb"], [338, 319, "#efad53"],
  [269, 474, "#ea5969"], [133, 601, "#e8a13e"], [272, 598, "#77a4dc"], [407, 561, "#ed7183"],
];
const lights = [
  [231, 153], [306, 152], [178, 255], [234, 273], [303, 268], [361, 249],
  [137, 391], [191, 411], [238, 414], [302, 409], [361, 390], [406, 371],
  [122, 536], [175, 554], [230, 555], [322, 512], [373, 500], [423, 502],
];
const place = (x, y) => ({ left: x / 540 * 100 + "%", top: y / 740 * 100 + "%" });
const wishes = [
  "愿你睡前有一句晚安，醒来有一件期待的小事。",
  "愿你和想念的人，在下一场雪里碰面。",
  "送你一口袋星星，走夜路时，挑一颗最亮的带上。",
  "愿你新的一年，有勇气说喜欢，也能安心做自己。",
  "愿每个奔波的傍晚，都有一盏灯为你亮着。",
  "愿你的冬天有热可可，有好梦，还有刚刚好的拥抱。",
  "今晚把烦恼交给雪花，明早它们就化掉啦。",
  "愿你写下的小小心愿，在春天悄悄发芽。",
  "愿你总有时间，听完一首喜欢的歌。",
  "愿所有认真说出口的想念，都能收到回音。",
];

function Present({ color }) {
  return <svg viewBox="0 0 72 72" aria-hidden="true">
    <path d="M35 22C5 22 11 -1 25 8Q31 11 36 21Q46 1 54 8C65 18 47 23 35 22Z"
      fill="none" stroke="#fff2c4" strokeWidth="5" strokeLinejoin="round"/>
    <rect x="10" y="26" width="52" height="40" rx="6" fill={color}/>
    <path d="M10 33H62V60Q62 66 56 66H17Q51 61 52 38H10Z" fill="#6a2559" opacity=".22"/>
    <rect x="6" y="20" width="60" height="14" rx="4" fill={color}/>
    <path d="M12 23H59" stroke="white" strokeOpacity=".32" strokeWidth="3" strokeLinecap="round"/>
    <path d="M30 20H42V66H30Z" fill="#fff0bd"/>
    <path d="M30 34H42V38H30Z" fill="#e3bf87"/>
  </svg>;
}

function Tree() {
  const [paused, setPaused] = useState(false);
  const [wish, setWish] = useState(-1);
  const [opened, setOpened] = useState(null);
  const note = useRef(null);
  function unwrap(index) {
    const next = Math.floor(Math.random() * (wishes.length - (wish === -1 ? 0 : 1)));
    setWish(wish !== -1 && next >= wish ? next + 1 : next);
    setOpened(index);
    // 窄屏下祝福在树下，只滚动到足以读完的位置，保留礼盒的键盘焦点。
    requestAnimationFrame(() => note.current?.scrollIntoView({ block: "nearest" }));
  }
  return <section className={"snow-scene" + (paused ? " paused" : "")} aria-labelledby="special-title">
    <div className="snowfall" aria-hidden="true">
      {Array.from({ length: 20 }, (_, i) => <span key={i} style={{
        left: (i*37 % 100) + "%", width: (2 + i%3) + "px",
        animationDuration: (9 + i*11%13) + "s", animationDelay: -(i*7.35 % 23) + "s",
      }}/>)}
    </div>
    <div className="scene-inner">
      <div className="tree-title">
        <h1 id="special-title" aria-label="2026圣诞特辑"><small>2026</small>圣诞特辑</h1>
        <p>点开礼盒，收下一句祝福。</p>
        <a href="#christmas-editor"><Icon name="write"/>写一张贺卡</a>
      </div>
      <div className="christmas-tree" role="group" aria-label="圣诞树上的礼物">
        <img src={winter + "tree.svg"} width="540" height="740" fetchPriority="high" alt="顶着金星、挂着礼盒的雪松"/>
        <div className="star-glow" aria-hidden="true"/>
        {lights.map(([x, y], i) => <span key={i} className="tree-light" aria-hidden="true" style={{
          ...place(x, y), animationDelay: -(i%9)*.4 + "s",
        }}/>)}
        {gifts.map(([x, y, color], i) => <button key={i} type="button" aria-label={"拆开第 " + (i+1) + " 个礼盒"}
          className="present" data-opened={opened === i} onClick={() => unwrap(i)}
          style={{ ...place(x, y), animationDelay: -i*.83 + "s" }}>
          <Present color={color}/>
        </button>)}
      </div>
      <div className="tree-note" ref={note}>
        <span aria-hidden="true">✦</span>
        <div role="status" aria-atomic="true">
          <i>{wish < 0 ? "树下的来信" : "给你的圣诞祝福"}</i>
          <p key={wish}>{wish < 0 ? "每个礼盒，都可以拆很多次。" : wishes[wish]}</p>
        </div>
      </div>
    </div>
    <button className="scene-motion" type="button" onClick={() => setPaused(!paused)}>
      <span aria-hidden="true">{paused ? "▶" : "Ⅱ"}</span>{paused ? "继续动画" : "暂停动画"}
    </button>
  </section>;
}

export function Christmas({ season, ready }) {
  const ended = ready && season.visit >= christmas.until;
  if (season.holiday !== christmas) return <main id="main" className="wrap time-page">
    <div className="machine">
      <div className="clock-face"><Icon name="calendar"/><strong>2026.12.20 — 12.26</strong></div>
      <div className="clock-controls">
        <i lang="en">Nemu Journal　/　Christmas</i>
        <h1>2026圣诞特辑</h1>
        <p>{ready ? "当前时间不在特辑开放期内。" : "请启用 JavaScript 来查看限时特辑。"}特辑于北京时间 2026 年 12 月 20 日 00:00 开启，12 月 27 日 00:00 关闭。</p>
        {ended && <p>把时光机调到圣诞节，就能回来拆礼物、写贺卡。</p>}
        <div className="journey-row">
          {ended && <button type="button" className="season-button" aria-haspopup="dialog" onClick={season.openMachine}>
            <Icon name="clock"/>打开时光机
          </button>}
          {season.simulated && !ended && season.visit >= christmas.from &&
            <button type="button" className="season-button" onClick={() => season.travel(null)}>退出时光机，进入特辑</button>}
          <a href="/">返回首页</a>
        </div>
      </div>
    </div>
  </main>;
  return <main id="main">
    <Tree/>
    <CardEditor/>
  </main>;
}
