import { useEffect } from "react";
import { Avatar, Icon } from "./shared.jsx";
import { mountCard } from "./card.js";

export function Anniversary({ season }) {
  useEffect(mountCard, []);
  return <main className="wrap" id="main">
    <section className="cover celebration" id="celebration" aria-labelledby="celebration-title">
      <picture className="celebration-art">
        <source media="(max-width: 660px)" srcSet={season.pack.images.anniversaryTall} width="858" height="1024"/>
        <img className="cover-art" src={season.pack.images.anniversaryWide} width="1536" height="1024" fetchPriority="high" alt="芙眠眠穿着奶油色的高领毛衣，双手捧着一束小花"/>
      </picture>
      <div className="cover-copy">
        <p className="cover-kicker"><time dateTime="2025-12-01">2025.12.01</time><span aria-hidden="true"></span><time dateTime="2026-12-01">2026.12.01</time></p>
        <h1 id="celebration-title"><small>芙芙，</small>直播一周年<span>快乐！</span></h1>
        <p className="cover-intro">谢谢这一年的每一句晚安。</p>
        <nav className="cover-actions" aria-label="周年纪念">
          <a className="read-button" href="https://1-year.芙眠眠nemu.space/" target="_blank" rel="noopener noreferrer"><Icon name="home"/>芙芙的晚安小屋<Icon name="out"/></a>
          <a className="feature-link" href="#wishes" hidden>写张花笺 <span aria-hidden="true">↓</span></a>
        </nav>
      </div>
      <div className="anniversary-stamp" aria-hidden="true"><i>1st</i><small>ANNIVERSARY</small><Icon name="flower"/></div>
    </section>
    <div className="keepsakes">
      <a href="/letters/first-anniversary/">
        <span className="postage"><img referrerPolicy="no-referrer" src="https://i0.hdslb.com/bfs/new_dyn/82ccbe6ee900915a7acea758575c155c3546844953054084.jpg@720w.webp" alt=""/></span>
        <span><strong>周年来信</strong><small>芙妮宝的信、星语与祝福</small></span>
        <Icon name="arrow"/>
      </a>
      <a href="/events/#event-2026-12-01">
        <span className="postage"><img referrerPolicy="no-referrer" src="https://i0.hdslb.com/bfs/new_dyn/093c02a8c09939096813af7c5647e7793546844953054084.jpg@720w.webp" alt=""/></span>
        <span><strong>新衣纪念回</strong><small>新衣剪影、海报与感谢视频</small></span>
        <Icon name="arrow"/>
      </a>
      <a href="https://live.bilibili.com/1923359481" target="_blank" rel="noopener noreferrer">
        <span className="postage"><Avatar size={128}/></span>
        <span><strong>芙芙的直播间</strong><small>去 B 站和芙芙说晚安</small></span>
        <Icon name="out"/>
      </a>
    </div>
    <section className="wish-card" id="wishes" aria-labelledby="wish-title" data-wish-card="" hidden>
      <div className="section-head">
        <h2 id="wish-title"><Icon name="write"/>写一张周年花笺</h2>
        <i lang="en">Postcard</i><span className="heading-line"></span>
      </div>
      <div className="wish-editor">
        <div className="wish-field-label">
          <label htmlFor="wish-message">给芙芙的祝福</label>
          <span id="wish-count">最多 48 字</span>
        </div>
        <textarea id="wish-message" rows="3" aria-describedby="wish-count" placeholder="写下想对芙芙说的话……" defaultValue="一周年快乐！愿以后的每个夜晚，都有喜欢的歌和好梦。"/>
        <fieldset className="wish-palette">
          <legend>信纸颜色</legend>
          <label><input type="radio" name="wish-paper" value="rose" defaultChecked/><span className="wish-swatch"></span>蔷薇粉</label>
          <label><input type="radio" name="wish-paper" value="cream"/><span className="wish-swatch"></span>奶油白</label>
          <label><input type="radio" name="wish-paper" value="lilac"/><span className="wish-swatch"></span>丁香紫</label>
        </fieldset>
        <div className="wish-save">
          <button type="button" className="read-button wish-download"><Icon name="download"/>保存花笺 PNG</button>
          <small>只保存到本机，不会公开。</small>
        </div>
        <p className="wish-status" role="status"></p>
      </div>
      <figure className="wish-desk">
        <canvas className="wish-preview" width="1200" height="800" role="img" aria-label="周年花笺预览"></canvas>
        <span className="tape" aria-hidden="true"></span>
      </figure>
    </section>
  </main>;
}
