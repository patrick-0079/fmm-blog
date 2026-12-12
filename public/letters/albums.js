const filter = document.querySelector("#year-filter");
const select = filter.querySelector("select");
const albums = Array.from(document.querySelectorAll(".album-card"));
const years = new Set(albums.map(card => card.dataset.year).filter(Boolean));

for (const year of Array.from(years).sort().reverse()) {
  select.add(new Option(year + " 年", year));
}
function filterByYear() {
  for (const card of albums) {
    card.hidden = Boolean(select.value && card.dataset.year !== select.value);
  }
}
select.addEventListener("change", filterByYear);
window.addEventListener("pageshow", filterByYear);
filter.hidden = years.size < 2;

for (const image of document.querySelectorAll(".stamp img")) {
  const fallback = () => { image.hidden = true; };
  image.addEventListener("error", fallback, { once: true });
  if (image.complete && !image.naturalWidth) fallback();
}
