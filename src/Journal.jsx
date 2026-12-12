import { useLayoutEffect, useRef, useState } from "react";
import { Avatar, Icon, Link, Modal, RemoteImage, normalClick, space } from "./shared.jsx";
import { dotted, dayOf, journalView, labels, pageSize } from "./collections.js";

const months = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ");
function monthName(value) {
  return value ? `${value.slice(0, 4)} 年 ${Number(value.slice(5))} 月` : "全部月份";
}

function Poll({ poll }) {
  if (!poll) return null;
  return <div className="entry-poll">
    {poll.options.map(({ label, percent }, i) => <div key={i} className="poll-option">
      <span>{label}</span><span>{percent + "%"}</span><i aria-hidden="true" style={{ "--share": percent + "%" }}/>
    </div>)}
    <span>{poll.participants + " 人参与 · 投票已结束"}</span>
  </div>;
}

function Picture({ item, loading }) {
  return item.image ? <RemoteImage src={item.image} alt={item.imageAlt || ""} loading={loading} decoding="async"/> : null;
}

function Entry({ item, author, hidden, preview }) {
  const [year, month, day] = item.day.split("-");
  const video = item.type === "video";
  const opens = !video && !!preview;
  function click(event) {
    if (!opens || !normalClick(event)) return;
    event.preventDefault();
    preview(item);
  }
  return <article className="entry-card" data-type={item.type} data-month={item.month} hidden={hidden}>
    <Link href={item.url} onClick={click} aria-haspopup={opens ? "dialog" : undefined}>
      <div className="entry-media">
        <span className="entry-dateline" aria-hidden="true">
          <small>{months[Number(month) - 1] + " · " + year}</small><b>{day}</b><Icon name="flower"/>
        </span>
        <Picture item={item} loading="lazy"/>
      </div>
      <div className="entry-copy">
        <div className="entry-meta">
          <span className="type"><Icon name={video ? "video" : "feather"}/>{labels[item.type]}</span>
          <time dateTime={item.publishedAt}><Icon name="calendar"/>{dotted(item.day)}</time>
          <span className="entry-author">{author}</span>
        </div>
        {video ? <h2>{item.title}</h2> : <blockquote cite={item.url}>{item.excerpt}</blockquote>}
        <Poll poll={item.poll}/>
        <span className="entry-read">
          {video ? "观看视频" : opens ? "展开阅读" : "阅读原动态"} <Icon name={opens ? "arrow" : "out"}/>
        </span>
      </div>
    </Link>
  </article>;
}

function Preview({ item, author, close }) {
  return <Modal className="entry-reader" id="entry-reader" aria-labelledby="preview-author preview-date" onClose={close}>
    <div className="preview-heading">
      <Avatar size={44}/>
      <div><h2 id="preview-author">{author}</h2><time id="preview-date" dateTime={item.publishedAt}>{dotted(item.day)}</time></div>
      <button type="button" className="close-preview" aria-label="关闭动态预览" onClick={close}>
        <svg className="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>
      </button>
    </div>
    <div className="preview-content" tabIndex={0} role="region" aria-label="动态摘录">
      <blockquote>{item.excerpt}</blockquote>
      <Poll poll={item.poll}/>
      <Picture item={item} loading="eager"/>
    </div>
    <div className="preview-actions">
      <span><Icon name="feather"/>动态摘录</span>
      <Link href={item.url} className="read-button"><Icon name="bili"/>去 B 站看原文<Icon name="out"/></Link>
    </div>
  </Modal>;
}

function Profile() {
  return <aside className="sidebar" aria-label="主播简介">
    <section className="profile" id="about" aria-labelledby="profile-title">
      <div className="profile-heading"><Icon name="flower"/><h2 id="profile-title">关于芙芙</h2><i lang="en">Profile</i></div>
      <div className="profile-id"><Avatar size={68} alt="芙眠眠的 B 站头像"/>
        <div><strong>芙眠眠 <i lang="en">nemu</i></strong><span>B 站虚拟主播</span></div>
      </div>
      <Link href={space} className="live-link"><Icon name="bili"/>去芙芙的主页<Icon name="out" extra="end"/></Link>
      <Link href="https://live.bilibili.com/1923359481" className="live-link"><Icon name="broadcast"/>去芙芙的直播间<Icon name="out" extra="end"/></Link>
    </section>
  </aside>;
}

export function Journal({ data, ready, view, change }) {
  const [selected, preview] = useState(null);
  const { types, months, ordered, matches, selection } = journalView(data.items, view);
  const { type, month, order, limit } = selection;
  const visible = new Set(matches.slice(0, limit));
  const nextCard = useRef(null);
  useLayoutEffect(() => {
    if (nextCard.current === null) return;
    document.querySelectorAll(".entry-card:not([hidden]) a")[nextCard.current]?.focus();
    nextCard.current = null;
  }, [limit]);
  const count = type === "all" && !month ? `共 ${ordered.length} 篇` : `${matches.length} / ${ordered.length} 篇`;
  function filter(next) {
    const updated = { ...selection, ...next, limit: pageSize };
    change(journalView(data.items, updated).selection);
  }
  function more() {
    nextCard.current = limit;
    change({ ...selection, limit: limit + pageSize });
  }
  return <main className="wrap" id="main">
    <div className="reading-layout">
      <section id="entries" className="entries" aria-labelledby="entries-heading">
        <div className="section-head">
          <h1 id="entries-heading"><Icon name="feather"/>芙芙手记</h1><i lang="en">Journal</i>
          <span className="heading-line"/><small id="entry-count">{count}</small>
        </div>
        <div className="feed-toolbar" hidden={!ready}>
          <div className="filters" role="group" aria-label="按内容类型筛选">
            {Object.keys(labels).filter(key => key === "all" || (types.size > 1 && types.has(key))).map(key =>
              <button key={key} type="button" data-type={key} aria-controls="entry-list" aria-pressed={type === key}
                onClick={() => filter({ type: key })}>{labels[key]}</button>)}
          </div>
          <div className="feed-options">
            <label className="sort">
              <Icon name="calendar"/>
              <select className="month-select" aria-label="按月份筛选" value={month} onChange={e => filter({ month: e.target.value })}>
                {["", ...months].map(value => <option key={value} value={value}>{monthName(value)}</option>)}
              </select>
              <Icon name="chevron" extra="down"/>
            </label>
            <label className="sort">
              <Icon name="sort"/>
              <select className="order-select" aria-label="手记排序" value={order} onChange={e => filter({ order: e.target.value })}>
                <option value="new">最新在前</option><option value="old">最早在前</option>
              </select>
              <Icon name="chevron" extra="down"/>
            </label>
          </div>
        </div>
        <p className="sr-only" id="feed-status" role="status">
          {ready && `${labels[type]}，${monthName(month)}，共 ${matches.length} 条，已显示 ${visible.size} 条。`}
        </p>
        <div className="entry-list" id="entry-list">
          {ordered.map(item => <Entry key={item.id} item={item} author={data.author.name}
            hidden={ready && !visible.has(item)} preview={ready && globalThis.HTMLDialogElement?.prototype.showModal && preview}/>)}
        </div>
        <button className="more" type="button" hidden={!ready || visible.size === matches.length}
          aria-controls="entry-list" onClick={more}>翻看更多手记 <Icon name="chevron"/></button>
        <p id="feed-collected">{"整理于 " + dotted(dayOf(data.updatedAt))}</p>
        <Link href={space + "/dynamic"} className="all-updates">到 B 站查看全部动态 <Icon name="out"/></Link>
      </section>
      <Profile/>
    </div>
    {selected && <Preview item={selected} author={data.author.name} close={() => preview(null)}/>}
  </main>;
}
