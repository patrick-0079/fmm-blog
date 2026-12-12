(() => {
  const sectionLinks = document.querySelectorAll('.masthead nav a[href^="#"]');
  function updateNavigation() {
    const target = location.hash === "#entries" ? "#entries" : "#top";
    for (const link of sectionLinks) {
      if (link.hash === target) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }
  window.addEventListener("hashchange", updateNavigation);
  updateNavigation();

  const list = document.querySelector("#entry-list");
  const cards = Array.from(list.querySelectorAll(".entry-card"));
  if (!cards.length) return;

  for (const image of list.querySelectorAll(".entry-media img")) {
    image.addEventListener("error", () => { image.hidden = true; }, { once: true });
    if (image.complete && !image.naturalWidth) image.hidden = true;
  }

  const toolbar = document.querySelector(".feed-toolbar");
  const filters = toolbar.querySelector(".filters");
  const month = toolbar.querySelector(".month-select");
  const sort = toolbar.querySelector(".order-select");
  const more = document.querySelector(".more");
  const count = document.querySelector("#entry-count");
  const status = document.querySelector("#feed-status");
  const pageSize = 5;
  const types = new Set(cards.map((card) => card.dataset.type));
  const labels = { all: "全部手记", dynamic: "动态摘录", video: "纪念视频" };
  let activeType = "all";
  let limit = pageSize;

  function updateMonths(previous = month.value) {
    const available = new Set(cards
      .filter((card) => activeType === "all" || card.dataset.type === activeType)
      .map((card) => card.dataset.month));
    month.replaceChildren(new Option("全部月份", ""));
    for (const value of available) {
      const [year, number] = value.split("-");
      month.add(new Option(`${year} 年 ${Number(number)} 月`, value));
    }
    if (available.has(previous)) month.value = previous;
  }

  function display(remember = true) {
    // The static page is already in descending publication order.
    const ordered = sort.value === "old" ? cards.slice().reverse() : cards;
    const matching = ordered.filter((card) =>
      (activeType === "all" || card.dataset.type === activeType) &&
      (!month.value || card.dataset.month === month.value)
    );
    const visible = matching.slice(0, limit);
    const visibleSet = new Set(visible);
    for (const card of ordered) card.hidden = !visibleSet.has(card);
    if (list.firstElementChild !== ordered[0]) list.append(...ordered);
    for (const button of filters.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.type === activeType));
    }
    more.hidden = visible.length === matching.length;
    count.textContent = activeType === "all" && !month.value
      ? `共 ${cards.length} 篇`
      : `${matching.length} / ${cards.length} 篇`;
    status.textContent = `${labels[activeType]}，${month.selectedOptions[0].text}，共 ${matching.length} 条，已显示 ${visible.length} 条。`;
    if (remember) {
      const journal = { type: activeType, month: month.value, order: sort.value, limit };
      history.replaceState({ ...history.state, journal }, "");
    }
    return visible;
  }

  function restoreFeed() {
    // 浏览器只会自动恢复部分表单值。每次读取当前历史项，保留加载期间的选择。
    const saved = history.state?.journal;
    if (saved) {
      activeType = types.size > 1 && types.has(saved.type) ? saved.type : "all";
      sort.value = saved.order === "old" ? "old" : "new";
      limit = Number.isSafeInteger(saved.limit) && saved.limit >= pageSize ? saved.limit : pageSize;
    }
    updateMonths(saved?.month);
    display(!saved);
  }

  for (const type of ["all", "dynamic", "video"]) {
    if (type !== "all" && (types.size === 1 || !types.has(type))) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.type = type;
    button.textContent = labels[type];
    button.setAttribute("aria-controls", list.id);
    button.addEventListener("click", () => {
      activeType = type;
      limit = pageSize;
      updateMonths();
      display();
    });
    filters.append(button);
  }

  toolbar.addEventListener("change", () => {
    limit = pageSize;
    display();
  });
  more.setAttribute("aria-controls", list.id);
  more.addEventListener("click", () => {
    const firstNew = limit;
    limit += pageSize;
    const visible = display();
    visible[firstNew]?.querySelector("a").focus();
  });
  restoreFeed();
  window.addEventListener("pageshow", restoreFeed);
  window.addEventListener("popstate", restoreFeed);
  toolbar.hidden = false;
})();
