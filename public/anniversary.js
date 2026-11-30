const clock = document.querySelector(".clock");
const digits = clock.querySelectorAll("[data-unit]");
const anniversary = Date.parse(document.getElementById("anniversary-date").dateTime);
const journal = document.getElementById("journal");
const journalMain = document.getElementById("main");
const celebration = document.getElementById("celebration");
const celebrationTitle = document.getElementById("celebration-title");
const localPreview = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
  && new URLSearchParams(location.search).get("preview") === "celebration";
let timer;

function renderClock() {
  clearTimeout(timer);
  if (!celebration.hidden) return;

  const seconds = Math.ceil((anniversary - Date.now()) / 1000);
  if (localPreview || seconds <= 0) {
    const countdownWasVisible = !clock.hidden;
    journal.hidden = true;
    journalMain.hidden = true;
    celebration.hidden = false;
    if (countdownWasVisible) celebrationTitle.focus({ preventScroll: true });
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    return;
  }
  const values = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60, seconds % 60];
  digits.forEach((digit, i) => { digit.textContent = String(values[i]).padStart(2, "0"); });
  clock.hidden = false;
  if (!document.hidden) timer = setTimeout(renderClock, 1000 - (Date.now() % 1000));
}

document.addEventListener("visibilitychange", () => {
  clearTimeout(timer);
  if (!document.hidden) renderClock();
});
window.addEventListener("pageshow", renderClock);
renderClock();
