import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon, Link, Modal, space } from "./shared.jsx";
import { accountUid, inPeriod, isSample, refreshSeconds, statsPath, withSample } from "./account.js";

const number = n => n.toLocaleString("zh-CN");
const day = row => row.at.slice(0, 10).replaceAll("-", ".");
const ranges = [[7, "近 7 天"], [30, "近 30 天"], [365, "近一年"], [0, "全部"]];

function useCurrentAccount() {
  const [current, setCurrent] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    let timer, next = 0;
    async function refresh() {
      clearTimeout(timer);
      if (document.hidden) return;
      const now = Date.now();
      if (now < next) {
        timer = setTimeout(refresh, next - now);
        return;
      }
      next = now + refreshSeconds * 1000;
      timer = setTimeout(refresh, next - now);
      try {
        const response = await fetch(statsPath, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
        });
        if (!response.ok) return;
        const { current } = await response.json();
        if (current?.source === "bilibili" && isSample(current)) {
          setCurrent(old => old && old.at >= current.at ? old : current);
        }
      } catch { /* 静态预览、离线或限流时，继续显示最后一次有效的读数和采样时间。 */ }
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return current;
}

export function AccountStats({ samples, ready }) {
  const [open, setOpen] = useState(false);
  const current = useCurrentAccount();
  const rows = withSample(samples, current);
  const latest = rows.at(-1);
  const interactive = ready && !!globalThis.HTMLDialogElement?.prototype.showModal;
  return <div className="account-stats" role="group" aria-label="芙眠眠的 B 站数据">
    <div className="stat-line">
      <button type="button" className="fan-stat" disabled={!interactive} aria-haspopup="dialog"
        aria-label={number(latest.followers) + " 粉丝，查看粉丝增长曲线"} onClick={() => setOpen(true)}>
        <strong>{number(latest.followers)}</strong>
        <span>粉丝{interactive && <svg className="icon" aria-hidden="true" viewBox="0 0 20 20">
          <path d="M2 15 8 9l3 3 7-8m-6 0h6v6"/>
        </svg>}</span>
      </button>
      <div><strong>{number(latest.likes)}</strong><span>获赞</span></div>
      <div><strong>{number(latest.posts)}</strong><span>投稿</span></div>
    </div>
    <div className="stat-time">B 站 · <time dateTime={latest.at} title="北京时间">{day(latest)} {latest.at.slice(11, 16)}</time> 更新</div>
    {open && <GrowthDialog samples={rows} close={() => setOpen(false)}/>}
  </div>;
}

function GrowthDialog({ samples, close }) {
  const [days, setDays] = useState(0);
  const [selection, select] = useState(null);
  const plot = useRef(null);
  const [size, setSize] = useState({ width: 280, height: 210 });
  // 在子组件 Modal 调用 showModal 后同步量取尺寸，首帧也按实际可用宽度画图。
  useLayoutEffect(() => {
    const svg = plot.current;
    setSize(svg.getBoundingClientRect());
    const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect));
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);
  const rows = inPeriod(samples, days);
  return <Modal className="growth" aria-labelledby="growth-heading" onClose={close}>
    <div className="growth-heading">
      <Icon name="flower"/>
      <div>
        <h2 id="growth-heading">粉丝增长曲线</h2>
        <p>{day(rows[0])}{rows.length > 1 && " — " + day(rows.at(-1))}</p>
      </div>
      <button className="close-preview" type="button" aria-label="关闭粉丝增长曲线" onClick={close}>
        <svg className="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>
      </button>
    </div>
    <div className="growth-period" role="group" aria-label="选择时间范围">
      {ranges.map(([value, name]) => <button key={value} type="button" aria-pressed={days === value}
        onClick={() => { setDays(value); select(null); }}>{name}</button>)}
    </div>
    <Trend rows={rows} selection={selection} select={select} plot={plot} size={size}/>
    <div className="growth-source">
      <span>北京时间 · {rows.length} 条记录</span>
      <span>来源　<Link href={space}>B 站</Link>
        {rows.some(row => row.source === "zeroroku") && <>、<Link href={"https://zeroroku.com/bilibili/author/" + accountUid}>06 数据观测站</Link></>}
      </span>
    </div>
  </Modal>;
}

// 横轴按实际日期排布。点之间只连线，光标始终落到有记录的那一天。
function Trend({ rows, selection, select, plot, size }) {
  const last = rows.length - 1;
  const index = Math.min(selection ?? last, last);
  const active = rows[index];
  const change = rows[last].followers - rows[0].followers;
  const values = rows.map(row => row.followers);
  const low = Math.min(...values), high = Math.max(...values);
  const rough = Math.max(1, (high - low) / 4);
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map(n => n * unit).find(n => Number.isInteger(n) && n >= rough);
  const bottom = Math.max(0, Math.floor(low / step) * step - (low === high ? step : 0));
  const top = Math.ceil(high / step) * step + (low === high ? step : 0);
  const ticks = Array.from({ length: 1 + (top - bottom) / step }, (_, i) => bottom + i * step);
  const dates = rows.map(row => Date.parse(row.at.slice(0, 10)) / 86400000);
  const { width } = size;
  const left = number(top).length * 7.5 + 13, right = width - 12;
  const height = size.height - 47;
  const floor = height + 12;
  const x = i => left + (right - left) * (last ? (dates[i] - dates[0]) / (dates[last] - dates[0]) : .5);
  const y = n => floor - height * (n - bottom) / (top - bottom);
  const line = values.map((n, i) => x(i) + "," + y(n)).join(" ");
  const labels = [0];
  for (let i = 1; i < last; i++) {
    if (x(i) - x(labels.at(-1)) >= 78 && x(last) - x(i) >= 78) labels.push(i);
  }
  if (last) labels.push(last);

  function locate(event) {
    const pos = event.clientX - event.currentTarget.getBoundingClientRect().left;
    select(values.reduce((best, _, i) => Math.abs(pos - x(i)) < Math.abs(pos - x(best)) ? i : best, 0));
  }
  function move(event) {
    const keys = { ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1, ArrowUp: index + 1, Home: 0, End: last };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    select(Math.max(0, Math.min(last, keys[event.key])));
  }

  return <>
    <div className="growth-reading">
      <span><strong>{number(active.followers)}</strong> 粉丝</span>
      <time dateTime={active.at}>{day(active)} {active.at.slice(11, 16)}</time>
      {last > 0 && <span className="growth-delta">期间净增 {change > 0 ? "+" : ""}{number(change)}</span>}
    </div>
    <svg ref={plot} className="growth-plot" width="100%" tabIndex={0}
      role="slider" aria-label="按日期查看粉丝数" aria-valuemin={0} aria-valuemax={last}
      aria-valuenow={index} aria-valuetext={day(active) + "，" + number(active.followers) + " 粉丝"}
      onPointerDown={locate} onPointerMove={locate} onPointerLeave={e => { if (e.pointerType === "mouse") select(null); }}
      onKeyDown={move}>
      <defs>
        <linearGradient id="growth-wash" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".21"/><stop offset="1" stopColor="currentColor" stopOpacity=".02"/>
        </linearGradient>
      </defs>
      {ticks.map(n => <g key={n}>
        <line x1={left} x2={right} y1={y(n)} y2={y(n)} stroke="#dedbcf" strokeDasharray="3 4"/>
        <text x={left - 10} y={y(n) + 4} textAnchor="end">{number(n)}</text>
      </g>)}
      {labels.map(i => <text key={i} x={x(i)} y={floor + 23} textAnchor={!last ? "middle" : i === 0 ? "start" : i === last ? "end" : "middle"}>
        {dates[last] - dates[0] >= 365 ? day(rows[i]).slice(0, 7) : day(rows[i]).slice(5)}
      </text>)}
      <polygon points={x(0) + "," + floor + " " + line + " " + x(last) + "," + floor} fill="url(#growth-wash)"/>
      <polyline fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" points={line}/>
      {values.map((n, i) => <circle key={dates[i]} cx={x(i)} cy={y(n)} r={last > width / 10 ? 1.25 : 3} fill="currentColor"/>)}
      <line x1={x(index)} x2={x(index)} y1={12} y2={floor} stroke="var(--rose)" strokeDasharray="3 3"/>
      <circle cx={x(index)} cy={y(active.followers)} r="5.5" fill="var(--rose)" stroke="var(--paper)" strokeWidth="2"/>
    </svg>
    <p className="growth-note">{last ? "连线仅表示趋势。轻触图表或用左右方向键查看每次记录。" : "这段时间只有一条记录。"}</p>
  </>;
}
