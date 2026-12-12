const toolbar = document.querySelector(".collection-tools");
const controls = toolbar.querySelectorAll("[data-kind]");
const order = toolbar.querySelector("select");
const count = toolbar.querySelector('[role="status"]');
const list = document.querySelector(".events-list");
const events = Array.from(list.children);
let activeKind = "";

function showEvents(remember = true) {
  for (const control of controls) {
    control.setAttribute("aria-pressed", String(control.dataset.kind === activeKind));
  }
  for (const event of events) {
    event.hidden = Boolean(activeKind && event.dataset.kind !== activeKind);
  }
  const ordered = order.value === "old" ? events.slice().reverse() : events;
  if (list.firstElementChild !== ordered[0]) list.append(...ordered);
  count.textContent = `共 ${events.filter(event => !event.hidden).length} 场`;
  if (remember) {
    const archive = { kind: activeKind, order: order.value };
    history.replaceState({ ...history.state, archive }, "");
  }
}

function restoreEvents() {
  const saved = history.state?.archive;
  if (saved) {
    activeKind = events.some(event => event.dataset.kind === saved.kind) ? saved.kind : "";
    order.value = saved.order === "old" ? "old" : "new";
  }
  showEvents(!saved);
}

for (const button of controls) {
  button.addEventListener("click", () => {
    activeKind = button.dataset.kind;
    showEvents();
  });
}
order.addEventListener("change", () => showEvents());

for (const image of list.querySelectorAll("img")) {
  image.addEventListener("error", () => { image.hidden = true; }, { once: true });
  if (image.complete && !image.naturalWidth) image.hidden = true;
}

restoreEvents();
window.addEventListener("pageshow", restoreEvents);
window.addEventListener("popstate", restoreEvents);
toolbar.hidden = false;
