import { useEffect } from "react";
import { Icon } from "./shared.jsx";
import { mountHome } from "./motion.js";
import { AccountStats } from "./AccountStats.jsx";

export function Home({ data, ready }) {
  useEffect(mountHome, []);
  return <main id="main">
    <section className="intro" aria-labelledby="nemu-title">
      <div className="intro-pattern" aria-hidden="true">
        <svg className="icon" viewBox="0 0 28 28"><use href="#i-flower"/></svg>
        <svg className="icon" viewBox="0 0 28 28"><use href="#i-flower"/></svg>
        <div className="orbit"><span className="spark"></span><span className="spark"></span><span className="spark"></span></div>
      </div>
      <div className="petals" aria-hidden="true"></div>
      <div className="welcome">
        <p className="eyebrow"><span className="spark"></span><span lang="en">Bilibili Virtual Streamer</span><span className="spark"></span></p>
        <h1 id="nemu-title">芙眠眠
          <svg className="autograph" viewBox="0 0 237 101" aria-label="Nemu" role="img" lang="en">
            <path pathLength="1" d="M5 73C24 85 55 31 53 20C49 13 25 60 24 72C21 94 48 40 56 24C59 64 52 80 61 80C68 80 94 9 117 7C140 5 113 46 95 59C67 79 102 33 112 40C124 48 88 61 91 67C96 82 131 43 136 40C137 40 120 70 125 66C131 60 148 39 151 41C154 42 142 61 147 59C152 55 161 42 166 43C171 44 154 69 170 60C181 54 187 41 188 40C181 56 176 72 197 51L208 39C192 68 215 57 227 46"/>
            <path pathLength="1" d="M45 92C100 76 153 76 192 74C204 73 206 72 200 70"/>
          </svg>
        </h1>
        <p className="invitation">要一起来收集温暖日常的碎片吗？</p>
        <AccountStats samples={data.samples} ready={ready}/>
        <div className="welcome-actions">
          <a className="primary-link" href="/journal/">翻开手记 <Icon name="arrow"/></a>
          <a className="live" href="https://live.bilibili.com/1923359481" target="_blank" rel="noopener noreferrer"><Icon name="broadcast"/>去直播间</a>
        </div>
      </div>
      <a className="scroll-cue" href="#diary"><span lang="en">Scroll</span><span className="sr-only">向下浏览芙芙手记</span><Icon name="chevron"/></a>
      <button id="toggle-motion" type="button" aria-label="暂停首页动画" title="暂停首页动画" hidden>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path className="pause" d="M6 4v12m8-12v12"/><path className="play" d="M5 3v14l12-7z"/></svg>
      </button>
    </section>

    <section className="chapter diary" id="diary" aria-labelledby="diary-title">
      <div className="spread wrap">
        <div className="chapter-copy">
          <p className="chapter-label" lang="en"><span className="spark"></span>Journal</p>
          <h2 id="diary-title">芙芙手记</h2>
          <p className="caption">从初次见面的自我介绍，到给新贝斯打招呼。翻翻芙芙在直播间外写下的小事。</p>
          <a className="chapter-link" href="/journal/#entries">读芙芙的动态 <Icon name="arrow"/></a>
        </div>
        <div className="arrangement" aria-hidden="true">
          <div className="hardback">
            <span className="ribbon"></span>
            <div className="emboss"><Icon name="flower"/><i lang="en">Nemu</i></div>
          </div>
          <div className="snapshot">
            <img referrerPolicy="no-referrer" src="https://i0.hdslb.com/bfs/new_dyn/cd9a7f1fc664cce2c6d02da6330e51a83546844953054084.png@720w.webp" width="720" height="405" loading="lazy" alt=""/>
            <span lang="en">Nemu · 2026.12.07</span>
          </div>
        </div>
      </div>
    </section>

    <section className="chapter theatre" aria-labelledby="events-title">
      <div className="spread wrap">
        <div className="chapter-copy">
          <p className="chapter-label" lang="en"><span className="spark"></span>Events</p>
          <h2 id="events-title">活动纪事</h2>
          <p className="caption">跨年满月回、生日回、新衣纪念回。循着节目单和海报，回到一起守候开播的夜晚。</p>
          <a className="chapter-link" href="/events/">回顾活动 <Icon name="arrow"/></a>
        </div>
        <div className="arrangement" aria-hidden="true">
          <div className="spotlights"></div>
          <div className="ticket">
            <div className="stage"><img referrerPolicy="no-referrer" src="https://i0.hdslb.com/bfs/new_dyn/093c02a8c09939096813af7c5647e7793546844953054084.jpg@720w.webp" width="720" height="405" alt="" loading="lazy"/></div>
            <span className="stub" lang="en"><span className="spark"></span>Nemu Live<span className="spark"></span></span>
          </div>
          <div className="twinkles"><span className="spark"></span><span className="spark"></span><span className="spark"></span><span className="spark"></span></div>
        </div>
      </div>
    </section>

    <section className="chapter post" aria-labelledby="letters-title">
      <div className="spread wrap">
        <div className="chapter-copy">
          <p className="chapter-label" lang="en"><span className="spark"></span>Letters</p>
          <h2 id="letters-title">芙妮宝来信</h2>
          <p className="caption">一句晚安、一幅画，或是一封写了很久的信。把你想对芙芙说的话，寄到这里。</p>
          <a className="chapter-link" href="/letters/">打开信箱 <Icon name="arrow"/></a>
        </div>
        <div className="arrangement" aria-hidden="true">
          <div className="envelope">
            <div className="flap"></div>
            <div className="letter-paper">
              <span lang="en">To Nemu</span>
              <svg className="icon" viewBox="0 0 24 24"><path d="M12 21C-9 8 7-1 12 8c6-9 21 0 0 13Z"/></svg>
            </div>
            <div className="folds"></div>
            <span className="seal"><Icon name="flower"/></span>
          </div>
        </div>
      </div>
    </section>
  </main>;
}
