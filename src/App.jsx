import { useEffect } from "react";
import { Icons } from "./skins/default/Icons.jsx";
import { defaultSkin } from "./skins.js";
import { SkinTools, SimulationBar, TimeMachine, useSeason } from "./Season.jsx";
import { Christmas } from "./christmas/Christmas.jsx";
import { Icon, Link, space, blog } from "./shared.jsx";
import { Home } from "./Home.jsx";
import { Journal } from "./Journal.jsx";
import { Events } from "./Events.jsx";
import { Letters, Album } from "./Letters.jsx";
import { Anniversary } from "./Anniversary.jsx";
import meta from "./meta.json" with { type: "json" };

const sections = { "/": "首页", "/journal/": "芙芙手记", "/events/": "活动纪事", "/letters/": "芙妮宝来信" };
const pages = {
  "/": Home, "/journal/": Journal, "/events/": Events, "/letters/": Letters,
  "/anniversary/": Anniversary, "/christmas-2026/": Christmas,
};

export function describe(path, data) {
  const album = data?.albums?.find(item => path === `/letters/${item.slug}/`);
  if (!album && !Object.hasOwn(pages, path)) throw new Error("没有此页面 " + path);
  const section = album ? "/letters/" :
    ["/anniversary/", "/christmas-2026/"].includes(path) ? "/events/" : path;
  const info = { ...meta[album ? section : path] };
  if (album) {
    info.title = info.ogTitle = album.title + " · 芙妮宝来信";
    info.description = info.ogDescription = album.title + " · " + album.counts;
  }
  return { ...info, album, section, canonical: blog + path, kind: path.split("/")[1] || "home" };
}

function Header({ section, path }) {
  return <header className="masthead">
    <div className="wrap header-inner">
      <a className="brand" href="/" aria-label="芙眠眠手记 Nemu Journal 首页">
        <span className="brand-mark" aria-hidden="true"><Icon name="book"/><span>✧</span></span>
        <span className="brand-type"><strong>芙眠眠手记</strong><i lang="en">Nemu Journal</i></span>
      </a>
      <nav aria-label="主导航">
        {Object.entries(sections).map(([url, label]) =>
          <a key={url} href={url} aria-current={url === section ? (path === url ? "page" : "true") : undefined}>{label}</a>)}
      </nav>
      <Link className="space-link" href={space}><Icon name="bili"/>B 站主页<Icon name="out" extra="tiny"/></Link>
    </div>
  </header>;
}

function Footer({ ready, season, path }) {
  return <footer>
    <div className="wrap footer-inner">
      <span><Icon name="flower"/>芙眠眠手记 <i lang="en">Nemu Journal</i><span className="credit">芙妮宝整理</span></span>
      <SkinTools key={path} ready={ready} season={season}/>
      <div className="footer-actions">
        <button type="button" hidden data-pet-restore="">唤回小小芙</button>
        <a href="#top">回到页首 ↑</a>
      </div>
    </div>
  </footer>;
}

export function App({ path, data, visit, ...props }) {
  const { section, album, theme } = describe(path, data);
  const season = useSeason(visit, props.ready, path, theme);
  const Page = album ? Album : pages[path];
  useEffect(() => { import(defaultSkin.pet.module); }, []);
  return <>
    <a className="skip" href="#main">跳到正文</a>
    <Icons/>
    <Header section={section} path={path}/>
    <SimulationBar season={season}/>
    <Page key={path} data={data} album={album} season={season} {...props}/>
    <fufu-pet/>
    <Footer ready={props.ready} season={season} path={path}/>
    {season.machineOpen && <TimeMachine season={season}/>}
  </>;
}
