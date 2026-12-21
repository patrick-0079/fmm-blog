import { Icon } from "../../shared.jsx";

export function HomePattern() {
  return <>
    <div className="intro-pattern" aria-hidden="true">
      <svg className="icon" viewBox="0 0 28 28"><use href="#i-flower"/></svg>
      <svg className="icon" viewBox="0 0 28 28"><use href="#i-flower"/></svg>
      <div className="orbit"><span className="spark"></span><span className="spark"></span><span className="spark"></span></div>
    </div>
    <div className="petals" aria-hidden="true"></div>
  </>;
}

export function Autograph() {
  return <svg className="autograph" viewBox="0 0 237 101" aria-label="Nemu" role="img" lang="en">
    <path pathLength="1" d="M5 73C24 85 55 31 53 20C49 13 25 60 24 72C21 94 48 40 56 24C59 64 52 80 61 80C68 80 94 9 117 7C140 5 113 46 95 59C67 79 102 33 112 40C124 48 88 61 91 67C96 82 131 43 136 40C137 40 120 70 125 66C131 60 148 39 151 41C154 42 142 61 147 59C152 55 161 42 166 43C171 44 154 69 170 60C181 54 187 41 188 40C181 56 176 72 197 51L208 39C192 68 215 57 227 46"/>
    <path pathLength="1" d="M45 92C100 76 153 76 192 74C204 73 206 72 200 70"/>
  </svg>;
}

// 预渲染的照片可能在水合前加载失败。切换皮肤后，新图单独判断是否显示。
function ChapterImage({ src }) {
  return <img key={src} referrerPolicy="no-referrer" src={src} width="720" height="405" loading="lazy" alt=""
    ref={image => { if (image?.complete && !image.naturalWidth) image.hidden = true; }}
    onError={event => { event.currentTarget.hidden = true; }}/>;
}

export function JournalDesk({ photo, caption }) {
  return <div className="arrangement" aria-hidden="true">
    <div className="hardback">
      <span className="ribbon"></span>
      <div className="emboss"><Icon name="flower"/><i lang="en">Nemu</i></div>
    </div>
    <div className="snapshot">
      <ChapterImage src={photo}/>
      <span lang="en">{caption}</span>
    </div>
  </div>;
}

export function TheatreTicket({ poster, subtitle }) {
  return <div className="arrangement" aria-hidden="true">
    <div className="spotlights"></div>
    <div className="ticket">
      <div className="stage">
        {subtitle && <div className="ticket-title" lang="en"><Autograph/><i>{subtitle}</i></div>}
        <ChapterImage src={poster}/>
      </div>
      <span className="stub" lang="en"><span className="spark"></span>Nemu Live<span className="spark"></span></span>
    </div>
    <div className="twinkles"><span className="spark"></span><span className="spark"></span><span className="spark"></span><span className="spark"></span></div>
  </div>;
}

export function Envelope({ stamp }) {
  return <div className="arrangement" aria-hidden="true">
    <div className="envelope">
      <div className="flap"></div>
      <div className="letter-paper">
        <span lang="en">To Nemu</span>
        {stamp ? <img className="stamp" src={stamp} alt="" loading="lazy"/> :
          <svg className="icon" viewBox="0 0 24 24"><path d="M12 21C-9 8 7-1 12 8c6-9 21 0 0 13Z"/></svg>}
      </div>
      <div className="folds"></div>
      <span className="seal"><Icon name="flower"/></span>
    </div>
  </div>;
}
