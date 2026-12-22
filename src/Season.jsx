import { useEffect, useLayoutEffect, useState } from "react";
import { Icon, Link, Modal, normalClick } from "./shared.jsx";
import { skins, fireworks } from "./skins.js";
import {
  christmas, newYear, preferenceKey, simulationKey, readSetting, saveSetting, journeyLimit, canTravel, resolveSeason,
} from "./season.js";

const display = time => time.replace("T", " ");

export function useSeason(visit, ready, path, theme) {
  const [choices, setChoices] = useState(visit);
  const [machineOpen, setMachineOpen] = useState(false);
  // 预渲染和首次水合都不假定访客的时间或常用皮肤。
  const season = resolveSeason(ready ? choices : {});
  const night = season.holiday === christmas && path === christmas.path;
  useLayoutEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.skin = season.id;
    document.documentElement.toggleAttribute("data-night", night);
    document.querySelector('link[rel="icon"]').href = season.pack.icon;
    document.querySelector('meta[name="theme-color"]').content = night ? "#102441" : season.pack.theme ?? theme;
  }, [ready, night, path, season.id, theme]);

  useEffect(() => {
    function sync(event) {
      if (event.type === "storage" && event.key !== null && event.key !== preferenceKey) return;
      if (event.type === "pageshow" && !event.persisted) return;
      setChoices(current => ({
        ...current,
        preferred: current.localError ? current.preferred : readSetting("localStorage", preferenceKey),
        simulation: current.tabError ? current.simulation : readSetting("sessionStorage", simulationKey),
      }));
    }
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", sync);
    const dismiss = () => setMachineOpen(false);
    window.addEventListener("popstate", dismiss);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("popstate", dismiss);
    };
  }, []);

  function prefer(preferred) {
    if (season.open) return;
    const localError = !saveSetting("localStorage", preferenceKey, preferred);
    setChoices(current => ({ ...current, preferred, localError }));
  }
  function travel(simulation) {
    if (simulation !== null && !canTravel(simulation, season.visit)) return;
    const tabError = !saveSetting("sessionStorage", simulationKey, simulation);
    setChoices(current => ({ ...current, simulation, tabError }));
    setMachineOpen(false);
  }
  return { ...season, ...choices, night, prefer, travel, machineOpen: ready && machineOpen,
    openMachine: () => setMachineOpen(true), closeMachine: () => setMachineOpen(false) };
}

export function SpecialTicket({ season, full = false }) {
  if (season.holiday === christmas) return <a className="special-ticket" href={christmas.path}>2026圣诞特辑 <Icon name="arrow"/></a>;
  if (season.holiday !== newYear) return null;
  return <Link className="special-ticket game-ticket" href={newYear.path}>
    <img className="game-shot" src={fireworks + (full ? "finale.webp" : "midnight.webp")} width="960" height="540" alt=""/>
    <span className="game-copy">
      <span className="game-label"><img src={fireworks + "star.svg"} width="20" height="20" alt=""/>2027元旦特辑 · {newYear.edition}</span>
      <strong>芙芙的跨年夜</strong>
      {full && <span className="game-intro">穿过花拱门，去迎新小镇敲钟，再和芙芙一起放烟花吧。</span>}
      <small>推荐用电脑或横屏平板游玩</small>
    </span>
    <span className="game-play">{full && "进入游戏"}<Icon name="out"/></span>
  </Link>;
}

export function SimulationBar({ season }) {
  if (!season.simulated) return null;
  return <aside className="simulation" aria-label="时光机已开启">
    <button type="button" className="change-time" aria-haspopup="dialog" onClick={season.openMachine}>
      <Icon name="clock"/>模拟时间　{display(season.time)} 北京时间
    </button>
    <button type="button" onClick={() => season.travel(null)}>退出时光机</button>
  </aside>;
}

export function SkinTools({ ready, season }) {
  const [opened, setOpened] = useState(false);
  const [selected, setSelected] = useState(null);
  return <div className="skin-tools">
    <button type="button" hidden={!ready} aria-haspopup="dialog" onClick={() => {
      setSelected(null);
      setOpened(true);
    }}><Icon name="flower"/>切换皮肤</button>
    <button type="button" hidden={!ready} aria-haspopup="dialog" onClick={season.openMachine}><Icon name="clock"/>时光机</button>
    {opened && <Modal className="skin-dialog" aria-labelledby="skin-title" aria-describedby="skin-status" onClose={() => setOpened(false)}>
      <button className="skin-close" type="button" aria-label="关闭" onClick={() => setOpened(false)}>×</button>
      <h2 id="skin-title">切换皮肤</h2>
      <p>当前显示 <strong>{season.pack.name}</strong></p>
      <div className="skin-list">
        {Object.entries(skins).map(([id, pack]) =>
          <button key={id} type="button" disabled={season.open} aria-pressed={season.id === id} onClick={() => {
            season.prefer(id);
            setSelected(id);
          }}>
            <img className={"preview-" + id} src={pack.preview} alt=""/>
            <strong>{pack.name}</strong><small>{pack.description}</small>
            {season.id === id && <span>✓ {season.open ? "使用中" : "常用"}</span>}
          </button>)}
      </div>
      <p id="skin-status" role="status">{season.open ? "活动期间暂时无法切换皮肤，常用设置保持不变。" :
        season.localError ? "浏览器未允许保存，只在本页记住选择。" :
        selected === season.usual ? "已记住你的常用皮肤。" :
        "常用皮肤保存在此浏览器中。限时特辑按时间开放。"}</p>
    </Modal>}
  </div>;
}

function Clock({ time }) {
  const [hour, minute] = time.slice(11).split(":").map(Number);
  return <svg className="machine-clock" aria-hidden="true" viewBox="0 0 300 300">
    <circle cx="150" cy="150" r="144" fill="none" stroke="#c89e61" strokeDasharray="1 7"/>
    <circle cx="150" cy="150" r="133" fill="#fff9e9" stroke="#aa874e" strokeWidth="2"/>
    <circle cx="150" cy="150" r="126" fill="none" stroke="#d4b683"/>
    {Array.from({ length: 60 }, (_, i) => <path key={i} d={i%5 ? "M150 30v4" : "M150 29v11"}
      transform={"rotate(" + i*6 + " 150 150)"} stroke="#a5834f" strokeWidth={i%5 ? 1 : 3}/>)}
    {[12,3,6,9].map((n,i) => <text key={n} x={[150,240,150,60][i]} y={[70,159,250,159][i]}
      fill="currentColor" fontFamily="Georgia" fontSize="26" textAnchor="middle">{n}</text>)}
    <text x="150" y="100" textAnchor="middle" fill="#ac8143" fontFamily="Georgia" fontStyle="italic" fontSize="17">Nemu</text>
    <path d="M150 163L144 110L150 84L156 110Z" fill="currentColor" transform={"rotate(" + (hour*30 + minute/2) + " 150 150)"}/>
    <path d="M150 174L146 62L150 42L154 62Z" fill="#ae4c42" transform={"rotate(" + minute*6 + " 150 150)"}/>
    <circle cx="150" cy="150" r="7" fill="#d7aa5e" stroke="currentColor" strokeWidth="2"/>
  </svg>;
}

export function TimeMachine({ season }) {
  const limit = journeyLimit(season.visit);
  const [input, setInput] = useState(season.simulated ? season.time : limit);
  const valid = canTravel(input, season.visit);
  const destination = valid && resolveSeason({ visit: season.visit, preferred: season.usual, simulation: input });
  const changed = input !== season.time;
  const christmasOpen = season.holiday === christmas;
  const showChristmas = !season.night && (christmasOpen || canTravel(christmas.replay, season.visit));
  const showGame = season.holiday === newYear || canTravel(newYear.replay, season.visit);
  function enterChristmas(event) {
    if (!normalClick(event)) return;
    if (!christmasOpen) season.travel(christmas.replay);
    else season.closeMachine();
  }
  return <Modal className="skin-dialog time-dialog" aria-labelledby="machine-title"
    aria-describedby="machine-intro" onClose={season.closeMachine}>
    <button type="button" className="skin-close" aria-label="关闭时光机弹窗" onClick={season.closeMachine}>×</button>
    <div className="machine-title">
      <Clock time={valid ? input : season.time}/>
      <div>
        <h2 id="machine-title">时光机</h2>
        <p id="machine-intro">只改变当前标签页的皮肤和限时特辑。</p>
      </div>
    </div>
    <form onSubmit={event => {
      event.preventDefault();
      if (valid) season.travel(input);
    }}>
      <label htmlFor="journey">出发时间（北京时间）</label>
      <p id="journey-limit">只能回到过去，最晚可选 {limit.slice(0, 10)}。</p>
      <div className="journey-row">
        <input id="journey" type="datetime-local" min="0001-01-01T00:00" max={limit}
          aria-describedby="journey-limit journey-info" aria-invalid={!valid}
          required value={input} onChange={event => setInput(event.target.value)}/>
        <button type="submit" className="season-button" disabled={!valid}>出发 <Icon name="arrow"/></button>
      </div>
      <p className="journey-info" id="journey-info" role="status">
        {valid ? <>{changed ? "到达后" : "当前"}显示{destination.pack.name} · {destination.open ? "特辑开放中" : "特辑未开放"}</> :
          input > limit ? "不能选择本次访问当天或之后的日期。" : "请填写完整的日期和时间。"}
      </p>
    </form>
    {showGame && <Link href={newYear.path} className="journey-game">
      <img src={fireworks + "star.svg"} width="26" height="26" alt=""/>
      <span>2027元旦特辑 · 芙芙的跨年夜<small>{newYear.edition}按实际时间运行，时光机只影响本站。</small></span>
      <Icon name="out"/>
    </Link>}
    {showChristmas && <a href={christmas.path} className="journey-link" onClick={enterChristmas}>
      <Icon name="calendar"/>
      <span>{christmasOpen ? "进入" : "重温"}2026圣诞特辑</span>
      {!christmasOpen && <small>12 月 25 日</small>}
      <Icon name="arrow"/>
    </a>}
    <div className="journey-origin">
      <span>本次访问时间　{display(season.visit)}</span>
      {season.simulated && <button type="button" onClick={() => season.travel(null)}>退出时光机</button>}
    </div>
    {!season.shared && <small>浏览器未允许 Cookie，刷新后会重新计时。</small>}
    {season.tabError && <small>浏览器未允许保存，刷新后将恢复本次访问时间。</small>}
  </Modal>;
}
