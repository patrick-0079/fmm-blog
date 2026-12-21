import { useLayoutEffect, useState } from "react";
import { hydrateRoot } from "react-dom/client";
import { App, describe } from "./App.jsx";
import { styles, styleMedia } from "./skins.js";
import { startVisit, resolveSeason } from "./season.js";
import { normalClick } from "./shared.jsx";
import { groupId } from "./collections.js";
import { routeOf, loadData } from "./router.js";

function updateHead(page) {
  document.title = page.title;
  document.body.className = page.kind;
  document.querySelector('link[rel="canonical"]').href = page.canonical;
  for (const [key, value] of Object.entries({
    description: page.description, "theme-color": page.theme,
    "og:title": page.ogTitle, "og:description": page.ogDescription, "og:image": page.image,
  })) {
    document.querySelector(`meta[${key.startsWith("og:") ? "property" : "name"}="${key}"]`).content = value;
  }
  for (const [href, kinds] of Object.entries(styles)) {
    document.querySelector(`link[href="${href}"]`).media = styleMedia(kinds, page.kind);
  }
}

function position(route) {
  if (typeof route.restore === "number") {
    window.scrollTo({ top: route.restore, behavior: "instant" });
    return;
  }
  if (route.tab) return;
  const anchor = document.getElementById(route.anchor);
  if (anchor && route.anchor !== "top") {
    const target = anchor.matches(".letter-group") ? document.querySelector(".letter-tabs") || anchor : anchor;
    target.scrollIntoView({ block: "start", behavior: route.smooth ? "auto" : "instant" });
  } else if (!route.initial) window.scrollTo({ top: 0, behavior: route.smooth ? "auto" : "instant" });
  if (route.initial || route.tab) return;
  const focus = anchor && route.anchor !== "top" ? anchor : document.querySelector("main");
  if (focus.tabIndex < 0) focus.tabIndex = -1;
  focus.focus({ preventScroll: true });
}

function Router({ initial, visit }) {
  const [route, setRoute] = useState(initial);
  function change(values) {
    const view = { ...route.view, ...values };
    history.replaceState({ ...history.state, view }, "");
    setRoute({ ...route, view });
  }

  useLayoutEffect(() => {
    history.scrollRestoration = "manual";
    let current = initial;
    let version = 0;
    const positions = new Map();
    let key = history.state?.key ?? crypto.randomUUID();
    history.replaceState({ ...history.state, key }, "");
    const save = () => positions.set(key, window.scrollY);
    async function visit(url, mode, tab = false) {
      const request = ++version;
      const next = routeOf(url);
      if (!next) return;
      const same = next.path === current.path;
      try {
        const data = same ? current.data : await loadData(next.source);
        if (request !== version) return;
        const page = describe(next.path, data);
        const previous = history.state;
        const pushed = mode === "push";
        const view = { ...((!pushed || same) && previous?.view) };
        if (page.album) view.group = groupId(page.album.groups, next.anchor, view.group);
        if (pushed) save();
        key = (!pushed && previous?.key) || crypto.randomUUID();
        const restore = !pushed ? positions.get(key) : undefined;
        if (pushed && !tab && next.href !== current.href) history.pushState({ key, view }, "", next.href);
        else history.replaceState({ key, view }, "", next.href);
        if (!same) updateHead(page);
        current = { ...next, data, ready: true, view, tab, restore, initial: mode === "start", smooth: same && pushed, request };
        setRoute(current);
      } catch (error) {
        // 资源版本变化或请求失败时仍可读取同一路径下的预渲染页。
        if (request === version && mode === "push") location.assign(url);
        else if (request === version && mode === "pop") location.reload();
      }
    }
    function click(event) {
      if (!normalClick(event)) return;
      const link = event.target.closest?.("a[href]");
      if (!link || link.target || link.hasAttribute("download")) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || !routeOf(url)) return;
      event.preventDefault();
      visit(url, "push", !!link.closest(".letter-tabs"));
    }
    const pop = () => visit(new URL(location.href), "pop");
    document.addEventListener("click", click);
    window.addEventListener("popstate", pop);
    window.addEventListener("scroll", save, { passive: true });
    visit(new URL(location.href), "start");
    return () => {
      version++;
      document.removeEventListener("click", click);
      window.removeEventListener("popstate", pop);
      window.removeEventListener("scroll", save);
    };
  }, []);

  useLayoutEffect(() => {
    if (!route.ready) return;
    const id = requestAnimationFrame(() => position(route));
    return () => cancelAnimationFrame(id);
  }, [route.request]);
  return <App {...route} visit={visit} change={change}/>;
}

async function start() {
  const route = routeOf(new URL(location.href));
  if (!route) return;
  if (route.path !== location.pathname) {
    location.replace(route.href);
    return;
  }
  const visit = startVisit();
  document.documentElement.dataset.skin = resolveSeason(visit).id;
  const initial = { ...route, data: await loadData(route.source), ready: false };
  describe(route.path, initial.data);
  hydrateRoot(document.getElementById("app"), <Router initial={initial} visit={visit}/>);
}

start().catch(error => console.error("交互加载失败，保留静态阅读。", error));
