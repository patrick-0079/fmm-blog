import { useEffect } from "react";
import { Icon } from "./shared.jsx";
import { Autograph, HomePattern, JournalDesk, TheatreTicket, Envelope } from "./skins/default/HomeDecor.jsx";
import { AccountStats } from "./AccountStats.jsx";
import { newYear } from "./season.js";
import { SpecialTicket } from "./Season.jsx";

export function Home({ data, ready, season }) {
  useEffect(season.pack.mountHome, [season.pack.mountHome]);
  const { chapters } = season.pack;
  const fireworks = season.id === newYear.skin;
  return <main id="main">
    <section className="intro" aria-labelledby="nemu-title">
      <HomePattern/>
      {fireworks && <div className="new-year-sky" aria-hidden="true">
        <span><i/></span><span><i/></span><span><i/></span><span><i/></span>
      </div>}
      <div className="welcome">
        <p className="eyebrow"><span className="spark"></span>
          <span lang="en">{fireworks ? "Happy New Year 2027" : "Bilibili Virtual Streamer"}</span>
          <span className="spark"></span>
        </p>
        <h1 id="nemu-title">芙眠眠
          <Autograph/>
        </h1>
        <p className="invitation">{fireworks ? "元旦快乐！新的一年，也要常常见面呀。" : "要一起来收集温暖日常的碎片吗？"}</p>
        <AccountStats samples={data.samples} ready={ready}/>
        <SpecialTicket season={season}/>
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
        <JournalDesk {...chapters.diary}/>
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
        <TheatreTicket {...chapters.theatre}/>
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
        <Envelope {...chapters.post}/>
      </div>
    </section>
  </main>;
}
