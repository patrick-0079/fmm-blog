export function mountHome() {
  for (const image of document.querySelectorAll(".arrangement img")) {
    const fallback = () => { image.hidden = true; };
    image.addEventListener("error", fallback, { once: true });
    if (image.complete && !image.naturalWidth) fallback();
  }

  const intro = document.querySelector(".intro");
  const breeze = intro.querySelector(".petals");
  const chapters = [...document.querySelectorAll(".chapter")];
  const toggle = document.getElementById("toggle-motion");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = value => Math.min(1, Math.max(0, value));
  let frame = 0;

  function addPetals() {
    for (let n = 0; n < 14; n++) {
      const petal = document.createElement("span");
      petal.className = "petal";
      petal.style.setProperty("--x", (n * 37 % 99) + "%");
      petal.style.setProperty("--y", (n * 29 % 83) + "%");
      petal.style.setProperty("--size", 9 + (n % 5) * 3 + "px");
      petal.style.setProperty("--duration", 8 + (n % 6) + "s");
      petal.style.setProperty("--offset", -n * 1.35 + "s");
      breeze.append(petal);
    }
  }

  function updateScene() {
    frame = 0;
    const hero = intro.getBoundingClientRect();
    const progress = chapters.map(section => {
      const { top, height } = section.getBoundingClientRect();
      return clamp((innerHeight - top) / Math.min(height * .84, innerHeight * .7));
    });
    intro.style.setProperty("--travel", clamp(-hero.top / hero.height));
    chapters.forEach((section, i) => section.style.setProperty("--arrive", progress[i]));
  }

  function scheduleScene() {
    if (!frame) frame = requestAnimationFrame(updateScene);
  }

  function setMotion(on) {
    document.body.classList.toggle("motion-on", on);
    document.body.classList.toggle("motion-off", !on);
    toggle.hidden = reduced.matches;
    toggle.title = on ? "暂停首页动画" : "播放首页动画";
    toggle.setAttribute("aria-label", toggle.title);
    if (on) {
      if (!breeze.childElementCount) addPetals();
      window.addEventListener("scroll", scheduleScene, { passive: true });
      window.addEventListener("resize", scheduleScene);
      scheduleScene();
    } else {
      window.removeEventListener("scroll", scheduleScene);
      window.removeEventListener("resize", scheduleScene);
      cancelAnimationFrame(frame);
      frame = 0;
      intro.style.removeProperty("--travel");
      chapters.forEach(section => section.style.removeProperty("--arrive"));
    }
  }

  const toggleMotion = () => setMotion(document.body.classList.contains("motion-off"));
  const followPreference = () => setMotion(!reduced.matches);
  toggle.addEventListener("click", toggleMotion);
  reduced.addEventListener("change", followPreference);
  followPreference();
  return () => {
    toggle.removeEventListener("click", toggleMotion);
    reduced.removeEventListener("change", followPreference);
    setMotion(false);
    document.body.classList.remove("motion-off");
  };
}
