import { useRef, useState } from "react";
import { CollectionCover, Icon, Link, Modal, RemoteImage, normalClick } from "./shared.jsx";
import { dotted, groupId } from "./collections.js";
import { Contribute, Guestbook, Wish } from "./Guestbook.jsx";

export function Letters({ data: { everyday, albums }, view = {}, change, ready, season }) {
  const years = [...new Set(albums.map(album => album.date.slice(0, 4)))].sort().reverse();
  const year = years.includes(view.year) ? view.year : "";
  return <main className="wrap" id="main">
    <CollectionCover title="芙妮宝来信" icon="mail" english="Letters">给芙芙的一句话、一幅画、一封信。</CollectionCover>
    <Guestbook entries={everyday} page={view.page} change={change} ready={ready} mailbox={season.pack.images.mailbox}/>
    <section className="collection album-shelf" id="albums" aria-labelledby="albums-title">
      <div className="section-head">
        <h2 id="albums-title">活动信册</h2><span className="heading-line"/>
        <label className="sort" id="year-filter" hidden={!ready || years.length < 2}>
          <select aria-label="按活动年份筛选" value={year} onChange={e => change({ year: e.target.value })}>
            <option value="">全部年份</option>
            {years.map(value => <option key={value} value={value}>{value + " 年"}</option>)}
          </select>
          <Icon name="chevron" extra="down"/>
        </label>
      </div>
      <div className="albums">
        {albums.map(album => <a key={album.slug} className={"album-card " + album.tone}
          href={`/letters/${album.slug}/`} data-year={album.date.slice(0, 4)} hidden={!album.date.startsWith(year)}>
          <span className="stamp"><RemoteImage loading="lazy" src={album.image} alt=""/></span>
          <span className="album-date">{dotted(album.date)}</span>
          <h3>{album.title}</h3>
          <span className="album-counts">{album.counts}</span>
          <span className="album-open">翻开信册 <Icon name="arrow"/></span>
        </a>)}
      </div>
    </section>
  </main>;
}

function stationery(item) {
  return { "--stock": item.stock || "#f6f5fa", "--ink-color": item.ink || "#555575" };
}

function LetterBody({ item }) {
  if (!item.title) return <div className="letter-body">{item.text.trim()}</div>;
  return <div className="letter-body">
    {[item, ...(item.continuations || [])].map(part => <div className="letter-part" key={part.sentAt}>
      <h3>{part.title}</h3>
      <time dateTime={part.sentAt}>{dotted(part.sentAt.slice(0, 10)) + "　" + part.sentAt.slice(11, 19)}</time>
      <p>{part.text}</p>
    </div>)}
  </div>;
}

function Envelope({ item, group, read }) {
  function open(event) {
    if (!read || !normalClick(event)) return;
    event.preventDefault();
    read(group.entries, item);
  }
  return <details className="letter" id={item.id} style={stationery(item)} data-abridged={item.abridged ? "" : undefined}>
    <summary onClick={open} aria-haspopup={read ? "dialog" : undefined}>
      <span className="mail-heading">
        <span><small>{item.abridged ? "来信节选" : group.name}</small><strong>{item.author}</strong></span>
        {item.seal ? <RemoteImage className="seal" src={item.seal} alt="" width="49" height="49" loading="lazy"/> :
          <span className="spark" aria-hidden="true">✧</span>}
      </span>
      {item.title && <span className="mail-subject">{item.title}</span>}
      <span className="mail-quote">{item.excerpt || item.text}{item.title && item.excerpt?.length < item.text.length ? "…" : ""}</span>
      <span className="open-note">{group.id === "stars" ? "读星星寄语" : "拆开来信"} <Icon name="arrow"/></span>
    </summary>
    <LetterBody item={item}/>
  </details>;
}

function Reader({ album, bundle, item, read, close }) {
  const index = bundle.indexOf(item);
  const kind = album.groups.find(g => g.id === "stars")?.entries.includes(item) ? "星光寄语" : "来信";
  const step = offset => read(bundle, bundle[(index + offset + bundle.length) % bundle.length]);
  return <Modal id="reader" aria-labelledby="reader-title" style={stationery(item)} onClose={close}>
    <div className="reader-head">
      <h2 id="reader-title">{item.author + " 的" + kind + (item.abridged ? "节选" : "")}</h2>
      <button type="button" className="close-reader" aria-label="关闭信件" onClick={close}>×</button>
    </div>
    <div key={item.id} className="reader-page" tabIndex={0} role="region" aria-label="信件正文">
      <LetterBody item={item}/>
    </div>
    <div className="reader-foot">
      <button type="button" data-step="-1" onClick={() => step(-1)}>← 上一封</button>
      <span role="status">{`${index + 1} / ${bundle.length}`}</span>
      <button type="button" data-step="1" onClick={() => step(1)}>下一封 →</button>
    </div>
  </Modal>;
}

function Source({ album, group }) {
  let source;
  if (group.id === "messages") {
    if (group.entries.some(item => item.url)) source = "附「原动态」的祝福来自芙眠眠的 B 站评论区。";
  } else if (album.slug === "first-anniversary") {
    source = <>{group.id === "stars" ? "花海星星" : "信件与火漆印"}来自 <Link href="https://1-year.芙眠眠nemu.space/">《芙芙的晚安小屋》↗</Link></>;
  } else source = album.sourceNote;
  return source ? <p className="collection-source">{source}</p> : null;
}

export function Album({ album, ready, anchor, view }) {
  const [reader, setReader] = useState(null);
  const previous = useRef(null);
  const active = groupId(album.groups, anchor, view?.group);
  const all = album.groups.filter(group => group.id !== "messages").flatMap(group => group.entries);
  const canRead = ready && !!globalThis.HTMLDialogElement?.prototype.showModal;
  function read(bundle, item) {
    previous.current = item;
    setReader({ bundle, item });
  }
  function shuffle() {
    const pool = all.filter(item => item !== previous.current);
    read(all, pool[Math.floor(Math.random() * pool.length)] || all[0]);
  }
  return <main className={"wrap" + (ready ? " letters-ready" : "")} id="main">
    <div className={"album-intro " + album.tone}>
      <a className="back-to-shelf" href="/letters/#albums">← 全部信册</a>
      <Contribute slug={album.slug}/>
      <h1>{album.title}</h1>
      <p><time dateTime={album.date}>{dotted(album.date)}</time><span>{album.counts}</span></p>
      {(all.length > 0 || album.event) && <div className="album-actions">
        {all.length > 0 && <button className="read-button" type="button" id="shuffle" hidden={!canRead} onClick={shuffle}>
          随机拆一封 <Icon name="arrow"/>
        </button>}
        {album.event && <Link href={album.event}>活动资料 <Icon name="arrow"/></Link>}
      </div>}
    </div>
    <div className="collection" id="collection">
      {album.groups.length > 1 && <div className="letter-tabs" role="navigation" aria-label="信册目录">
        {album.groups.map(group => <a key={group.id} href={"#" + group.id}
          aria-current={ready && active === group.id ? "true" : undefined}>{group.name} <span>{group.entries.length}</span></a>)}
      </div>}
      {album.groups.map(group => <section className="letter-group" id={group.id} key={group.id}
        aria-label={group.name} hidden={ready && group.id !== active}>
        <h2>{group.name}</h2>
        <div className="mail-grid">
          {group.entries.map((item, i) => group.id === "messages" ? <Wish key={i} item={item}/> :
            <Envelope key={item.id} item={item} group={group} read={canRead && read}/>)}
        </div>
        <Source album={album} group={group}/>
      </section>)}
    </div>
    {reader && <Reader album={album} {...reader} read={read} close={() => setReader(null)}/>}
  </main>;
}
