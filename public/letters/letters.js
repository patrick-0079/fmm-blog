const sections = Array.from(document.querySelectorAll(".letter-group"));
const tabs = document.querySelectorAll(".letter-tabs a");
const reader = document.querySelector("#reader");
const heading = reader.querySelector("h2");
const paper = reader.querySelector(".reader-page");
const counter = reader.querySelector('[role="status"]');
const shuffle = document.querySelector("#shuffle");
const allLetters = Array.from(document.querySelectorAll("details.letter"));
let bundle = [];
let current = null;

function selectSection(section, url = location.href) {
  for (const group of sections) group.hidden = group !== section;
  for (const tab of tabs) {
    if (tab.hash === "#" + section.id) tab.setAttribute("aria-current", "true");
    else tab.removeAttribute("aria-current");
  }
  history.replaceState({ ...history.state, letterSection: section.id }, "", url);
}

function followLocation() {
  let id = location.hash.slice(1);
  try {
    id = decodeURIComponent(id);
  } catch {
    // 编码不完整的锚点按原样查找，仍可使用目录和拆信功能。
  }
  const target = document.getElementById(id);
  const group = target?.closest(".letter-group");
  const wasHidden = group?.hidden;
  const saved = sections.find(section => section.id === history.state?.letterSection);
  selectSection(group || saved || sections.find(section => !section.hidden));
  // 同页跳到隐藏的分组或卡片时，浏览器首次定位时目标尚未参与布局。
  if (wasHidden) target.scrollIntoView();
}

for (const tab of tabs) {
  tab.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    selectSection(document.getElementById(tab.hash.slice(1)), tab.hash);
  });
}
window.addEventListener("hashchange", followLocation);
followLocation();
document.documentElement.classList.add("letters-ready");

function openLetter(letter) {
  current = letter;
  const author = letter.querySelector(".mail-heading strong").textContent;
  const kind = letter.closest("section").id === "mail" ? "来信" : "星光寄语";
  heading.textContent = `${author} 的${kind}${letter.hasAttribute("data-abridged") ? "节选" : ""}`;
  counter.textContent = `${bundle.indexOf(letter) + 1} / ${bundle.length}`;
  reader.style.setProperty("--stock", letter.style.getPropertyValue("--stock"));
  reader.style.setProperty("--ink-color", letter.style.getPropertyValue("--ink-color"));
  paper.replaceChildren(letter.querySelector(".letter-body").cloneNode(true));
  if (!reader.open) reader.showModal();
  paper.scrollTop = 0;
}

if (typeof reader.showModal === "function") {
  for (const letter of allLetters) {
    letter.querySelector("summary").addEventListener("click", event => {
      event.preventDefault();
      bundle = Array.from(letter.closest("section").querySelectorAll(".letter"));
      openLetter(letter);
    });
  }
  for (const button of reader.querySelectorAll("[data-step]")) {
    button.addEventListener("click", () => {
      const index = bundle.indexOf(current) + Number(button.dataset.step);
      openLetter(bundle[(index + bundle.length) % bundle.length]);
    });
  }
  reader.querySelector(".close-reader").addEventListener("click", () => reader.close());
  reader.addEventListener("click", event => {
    if (event.target !== reader) return;
    const rect = reader.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) reader.close();
  });
  shuffle.addEventListener("click", () => {
    bundle = allLetters;
    const choices = allLetters.filter(letter => letter !== current);
    openLetter(choices[Math.floor(Math.random() * choices.length)] || allLetters[0]);
  });
  shuffle.hidden = false;
}

for (const seal of document.querySelectorAll(".seal")) {
  seal.addEventListener("error", () => { seal.hidden = true; }, { once: true });
  if (seal.complete && !seal.naturalWidth) seal.hidden = true;
}
