import { useRef, useState } from "react";
import { Icon, Link, Modal } from "./shared.jsx";
import { dotted } from "./collections.js";
import { DailyInstructions } from "./DailyInstructions.jsx";

const github = "https://github.com/patrick-0079/fmm-blog";

export function Contribute({ slug }) {
  const filename = slug ? `content/inbox/${slug}/你的昵称.txt` : "content/guestbook/你的昵称-日期/main.json";
  return <details className="contribute">
    <summary><Icon name="write"/>我也想留言</summary>
    <div>
      <p>在 GitHub 新建 <code>{filename}</code>，通过 PR 投稿。</p>
      {slug ? <p>第一行写昵称，第二行写日期（如 2026-12-12），接着写正文。想分享画作或视频，可以在最后单独一行放公开的 HTTPS 链接。</p>
        : <DailyInstructions/>}
      <p>即使 PR 未合并，GitHub 账号、提交记录和正文{!slug && "、图片"}也会公开。请勿填写联系方式。</p>
      <p><Link href={github + "/new/main?filename=" + filename}>去 GitHub 投稿 <Icon name="out"/></Link>　<Link href={github + "/issues/new"}>更正或撤回 <Icon name="out"/></Link> 只需提供页面链接和公开署名。</p>
    </div>
  </details>;
}

function SourceLink({ item }) {
  const href = item.url || item.work;
  return href && <Link href={href}>{item.url ? "原动态" : "查看作品"} <Icon name="out"/></Link>;
}

// 活动信册的祝福沿用原有的纯文本格式。
export function Wish({ item }) {
  const { text } = item;
  const body = text && <blockquote>{text}</blockquote>;
  const long = text.length > 80 || text.split("\n").length > 3;
  return <figure className="wish">
    <div className="wish-meta"><span>{item.occasion}</span><time dateTime={item.date}>{dotted(item.date)}</time></div>
    {!body ? <p className="work-link"><SourceLink item={item}/></p> : long ?
      <details className="long-wish">
        <summary><span>{Array.from(text).slice(0, 28).join("") + "… 读全文"}</span><span>收起全文</span></summary>
        {body}
      </details> : body}
    <figcaption><strong>{item.author}</strong>{!!body && <SourceLink item={item}/>}</figcaption>
  </figure>;
}

function MessageBody({ item }) {
  return <div className="message-body">
    <div className="wish-meta">
      <strong>{item.author}</strong><span>{item.occasion}</span>
      <time dateTime={item.date}>{dotted(item.date)}</time>
    </div>
    {/* 只接受构建时经过 guestbook-markdown 转义及链接检查的 HTML。 */}
    {item.bodyHtml && <div className="wish-markdown" dangerouslySetInnerHTML={{ __html: item.bodyHtml }}/>}
    {(item.url || item.work) && <p className="work-link"><SourceLink item={item}/></p>}
  </div>;
}

function MessageCard({ item, read }) {
  const preview = item.previewText || (item.imageCount ? `附有 ${item.imageCount} 张图片` :
    item.url ? "分享了一条动态" : "分享了一份作品");
  const summary = <>
    <span className="message-title">{item.title}</span>
    <span className="message-preview">{preview}</span>
    <span className="open-note">查看详情 <Icon name="arrow"/></span>
  </>;
  if (read) return <button type="button" className="wish" aria-haspopup="dialog" onClick={() => read(item)}>
    {summary}
  </button>;
  return <details className="wish">
    <summary>{summary}<span className="close-note">收起详情</span></summary>
    <MessageBody item={item}/>
  </details>;
}

function Grid({ entries, read }) {
  return <div className="mail-grid">
    {entries.map((item, index) => <MessageCard key={index} item={item} read={read}/>)}
  </div>;
}

export function Guestbook({ entries, page, change, ready }) {
  const title = useRef(null);
  const [message, setMessage] = useState(null);
  const read = ready && globalThis.HTMLDialogElement?.prototype.showModal ? setMessage : null;
  const close = () => setMessage(null);
  const older = entries.slice(3);
  const pages = Math.ceil(older.length / 6);
  const current = page >= 0 && page < pages ? page : 0;
  function turn(index) {
    change({ page: index });
    title.current.focus({ preventScroll: true });
    title.current.scrollIntoView({ block: "start" });
  }
  return <section className="collection board" id="collection" aria-labelledby="board-title">
    <div className="section-head"><h2 id="board-title">日常留言板</h2><span className="heading-line"/></div>
    <Contribute/>
    {entries.length ? <Grid entries={entries.slice(0, 3)} read={read}/> :
      <div className="empty-board">
        <img src="/images/waiting-fox.webp" width="480" height="320" alt="小狐狸邮差趴在信封上，等着收信"/>
        <p>等你留下第一条留言</p>
      </div>}
    {pages > 0 && <details className="older-wishes">
      <summary ref={title}>{`往期留言（${older.length}）`}</summary>
      {ready ? <Grid key={current} entries={older.slice(current * 6, current * 6 + 6)} read={read}/> :
        Array.from({ length: pages }, (_, i) => <Grid key={i} entries={older.slice(i * 6, i * 6 + 6)}/>)}
      {pages > 1 && <div className="wish-pager" hidden={!ready}>
        <button type="button" onClick={() => turn(current - 1)} disabled={current === 0}>上一页</button>
        <span role="status">{`第 ${current + 1} / ${pages} 页`}</span>
        <button type="button" onClick={() => turn(current + 1)} disabled={current === pages - 1}>下一页</button>
      </div>}
    </details>}
    {message && <Modal id="reader" className="message-reader" aria-labelledby="reader-title" onClose={close}>
      <div className="reader-head">
        <h2 id="reader-title">{message.title}</h2>
        <button type="button" className="close-reader" aria-label="关闭留言" onClick={close}>×</button>
      </div>
      <div className="reader-page" tabIndex={0} role="region" aria-label="留言正文">
        <MessageBody item={message}/>
      </div>
    </Modal>}
  </section>;
}
