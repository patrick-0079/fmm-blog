import { CollectionCover, Icon, Link, isExternal, RemoteImage, space } from "./shared.jsx";
import { dotted, eventsView } from "./collections.js";

function Event({ item, hidden }) {
  const source = item.links.find(link => link.excerpt);
  return <article id={"event-" + item.date} className="event" data-kind={item.kind} hidden={hidden}>
    <time dateTime={item.date}>
      <span>{item.date.slice(0, 4)}</span><strong>{dotted(item.date.slice(5))}</strong>
      {item.time && <small>{item.time}</small>}
    </time>
    {item.image && <div className="event-art">
      <Link href={item.pictureHref} className="event-picture" aria-label={item.pictureLabel}>
        <RemoteImage src={item.image} width={item.width} height={item.height} alt={item.alt} loading="lazy"/>
      </Link>
    </div>}
    <div className="event-copy">
      <span className="event-kind">{item.kind}</span>
      <h2>{item.title}</h2>
      {source && <blockquote cite={source.href}>{source.excerpt}</blockquote>}
      {item.links.length > 0 && <div className="event-resources">
        {item.links.map(({ href, label }) =>
          <Link key={href} href={href}>{label} <Icon name={isExternal(href) ? "out" : "arrow"}/></Link>)}
      </div>}
    </div>
  </article>;
}

export function Events({ data: events, ready, season, view, change }) {
  const { kinds, kind, order, ordered, count } = eventsView(events, view);
  return <main className="wrap" id="main">
    <CollectionCover title="活动纪事" icon="calendar" english="Events">
      从第一次开播到周年夜，翻翻芙芙的节目单、海报和直播后记。
    </CollectionCover>
    {season.open && <a className="special-ticket" href="/christmas-2026/">2026圣诞特辑 <Icon name="arrow"/></a>}
    <section id="collection" className="collection" aria-label="历次活动">
      <div className="collection-tools" hidden={!ready}>
        <div className="filters" role="group" aria-label="筛选活动">
          {["", ...kinds].map(value => <button key={value} type="button" data-kind={value}
            aria-pressed={value === kind} onClick={() => change({ kind: value, order })}>{value || "全部活动"}</button>)}
        </div>
        <div className="event-count">
          <span role="status">{`共 ${count} 场`}</span>
          <label className="sort">
            <select aria-label="按活动时间排序" value={order} onChange={e => change({ kind, order: e.target.value })}>
              <option value="new">最近在前</option><option value="old">最早在前</option>
            </select>
            <Icon name="chevron" extra="down"/>
          </label>
        </div>
      </div>
      <div className="events-list">
        {ordered.map(item => <Event key={item.date} item={item} hidden={!!kind && kind !== item.kind}/>)}
      </div>
      <p className="collection-source">活动时间均为北京时间 · <Link href={space + "/dynamic"}>芙眠眠的 B 站动态 ↗</Link></p>
    </section>
  </main>;
}
