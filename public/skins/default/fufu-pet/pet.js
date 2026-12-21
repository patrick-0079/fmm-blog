// Preserve the anniversary model's proportions, pivots and visible drag bounds.
const rig = {
  "neckY": 0.357,
  "eyeY": 0.288,
  "eyeTravelX": 0.0115,
  "eyeTravelY": 0.0055,
  "visibleBounds": { "left": 184, "top": 31, "width": 232, "height": 691 }
};
const restore = document.querySelector("[data-pet-restore]");
const restoreLabel = restore?.textContent;
const compactQuery = "(max-width: 760px), (pointer: coarse) and (max-height: 600px)";

function readSettings(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

const bounds = rig.visibleBounds;
const canvasWidth = 600, canvasHeight = 750;
const gazeOriginX = (canvasWidth / 2 - bounds.left) / bounds.width;
const gazeOriginY = (canvasHeight * rig.eyeY - bounds.top) / bounds.height;

function clampDrag(offset, extent, viewport, allowance) {
  const end = viewport - extent, slack = Math.min(extent, viewport) * allowance;
  return Math.max(Math.min(0, end) - slack, Math.min(offset, Math.max(0, end) + slack));
}

export class FufuPet extends HTMLElement {
  connectedCallback() {
    const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
    root.innerHTML = `
    <style>
      :host {
        position: fixed;
        inset: 0;
        z-index: 1000;
        overflow: clip;
        pointer-events: none;
        color: #633d50;
        font: 14px system-ui;
      }
      :host([hidden]) { display: none; }
      .pet-handle {
        display: block;
        position: absolute;
        left: 12px;
        bottom: 12px;
        width: calc(clamp(128px, 18vw, 184px) * var(--pet-scale, 1) * ${bounds.width / canvasWidth});
        aspect-ratio: ${bounds.width} / ${bounds.height};
        border: 0;
        background: transparent;
        cursor: grab;
        touch-action: none;
        padding: 0;
        pointer-events: auto;
      }
      @media ${compactQuery} {
        .pet-handle {
          left: 3px;
          bottom: max(6px, env(safe-area-inset-bottom));
          width: calc(94px * var(--pet-scale, 1) * ${bounds.width / canvasWidth});
        }
      }
      .pet-handle:active { cursor: grabbing; }
      img, span {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        user-select: none;
      }
      .artwork {
        left: ${-100 * bounds.left / bounds.width}%;
        top: ${-100 * bounds.top / bounds.height}%;
        width: ${100 * canvasWidth / bounds.width}%;
        height: ${100 * canvasHeight / bounds.height}%;
      }
      .stance, .breath { transform-origin: 50% 96%; }
      .breath { animation: fufu-breathe 3.8s ease-in-out infinite alternate; }
      @keyframes fufu-breathe {
        from { transform: rotate(-1.1deg) scale(1.01, .98); }
        to { transform: rotate(0) scale(1, 1); }
      }
      .face { transform-origin: 50% ${rig.neckY * 100}%; }
      @media (prefers-reduced-motion: reduce) {
        .stance, .breath, .face, .pupils { animation: none; transform: none !important; }
      }
      section {
        position: fixed;
        pointer-events: auto;
        box-sizing: border-box;
        width: min(192px, 100vw);
        max-height: 100dvh;
        overflow: auto;
        padding: 13px 15px;
        border: 1px solid #d8cdb8;
        border-radius: 10px;
        color: #59493c;
        background: #fffaf1;
        box-shadow: 0 3px 14px #5f4c3440;
      }
      label { display: block; }
      label + label { margin-top: 6px; }
      output { float: right; }
      input { width: 100%; margin: 5px 0 9px; accent-color: #71845c; }
      .pet-hide {
        width: 100%;
        margin-top: 3px;
        padding: 7px;
        border: 1px solid #b7bca3;
        border-radius: 6px;
        background: #f4f5e9;
        color: #526246;
        cursor: pointer;
      }
      @media (min-width: 761px) and (max-width: 1300px) {
        .pet-handle { left: 2px; width: calc(4.8vw * var(--pet-scale, 1)); }
      }
      small { display: block; text-align: center; margin-top: 6px; }
    </style>
    <button class="pet-handle" type="button" aria-label="小小芙，点击设置或隐藏，拖动换位置"
            title="拖动小小芙 · 点击设置或隐藏" aria-expanded="false" aria-controls="pet-panel">
      <span class="artwork">
        <span class="stance">
          <span class="breath">
            <img class="torso" alt="" data-src="${new URL('body.webp', import.meta.url)}">
            <span class="face">
              <img class="pupils" alt="" data-src="${new URL('eyes.webp', import.meta.url)}">
              <img alt="" data-src="${new URL('head.webp', import.meta.url)}">
              <span part="headwear" aria-hidden="true"></span>
            </span>
          </span>
        </span>
      </span>
    </button>
    <section id="pet-panel" hidden tabindex="-1" aria-label="小小芙设置">
      <label for="size">大小 <output for="size"></output></label>
      <input id="size" type="range" min="50" max="500" step="5" value="100">
      <label for="opacity">透明度 <output for="opacity"></output></label>
      <input id="opacity" type="range" min="25" max="100" value="100">
      <button class="pet-hide" type="button">隐藏小小芙</button>
      <small>可在页底重新打开</small>
    </section>`;
    const button = root.querySelector(".pet-handle"),
      panel = root.querySelector("section"),
      size = root.querySelector("#size"),
      sizeText = root.querySelector("output"),
      range = root.querySelector("#opacity"),
      stance = root.querySelector(".stance"),
      face = root.querySelector(".face"),
      pupils = root.querySelector(".pupils");
    const events = new AbortController(),
      options = { signal: events.signal };
    let left, top, drag,
      moved = false,
      dragNeedsLayout = false,
      pointerFrame = 0,
      pointerX = 0,
      pointerY = 0;
    const compact = matchMedia(compactQuery);
    const legacy = readSettings("fufu-pet-v1");
    let key;
    const save = () => {
      try {
        localStorage.setItem(
          key,
          JSON.stringify({ placement: { left, top, size: size.valueAsNumber }, opacity: Number(range.value), hidden: this.hidden }),
        );
      } catch {}
    };
    const layout = (rect) => {
      if (this.hidden || left === undefined || top === undefined) return;
      rect ??= button.getBoundingClientRect();
      // Fit a rotated screen without overwriting the user's portrait placement.
      const position = {
        left: clampDrag(left, rect.width, innerWidth, .3),
        top: clampDrag(top, rect.height, innerHeight, .06),
      };
      Object.assign(button.style, {
        left: position.left + "px",
        top: position.top + "px",
        bottom: "auto",
      });
      return position;
    };
    const placePanel = () => {
      if (panel.hidden) return;
      const rect = button.getBoundingClientRect(), height = panel.offsetHeight;
      const desiredTop = rect.top >= height ? rect.top - height : rect.bottom;
      panel.style.top = Math.max(0, Math.min(desiredTop, innerHeight - height)) + "px";
      panel.style.left = Math.max(0, Math.min(rect.left, innerWidth - panel.offsetWidth)) + "px";
    };
    const resizePet = () => {
      this.style.setProperty("--pet-scale", String(size.valueAsNumber / 100));
      sizeText.value = size.value + "%";
      size.setAttribute("aria-valuetext", sizeText.value);
      layout();
    };
    const opacity = () => {
      button.style.opacity = String(range.valueAsNumber / 100);
      const percent = range.value + "%";
      root.querySelector('output[for="opacity"]').value = percent;
      range.setAttribute("aria-valuetext", percent);
    };
    size.addEventListener("input", () => { resizePet(); save(); }, options);
    range.addEventListener(
      "input",
      () => {
        opacity();
        save();
      },
      options,
    );
    const show = (open) => {
      panel.hidden = !open;
      button.setAttribute("aria-expanded", String(open));
      if (open) {
        placePanel();
        size.focus();
      }
    };
    const images = [...root.querySelectorAll("img[data-src]")];
    let visibilityRevision = 0;
    const setVisible = async (visible, restoring = false) => {
      const revision = ++visibilityRevision;
      // Keep the transparent hit area out of the page until every layer is ready.
      this.hidden = true;
      restore.hidden = visible && !restoring;
      restore.textContent = restoring ? "正在唤回小小芙…" : restoreLabel;
      restore.setAttribute("aria-busy", String(restoring));
      if (!visible) return;

      const ready = await Promise.all(images.map(image => {
        if (image.complete && !image.naturalWidth) image.src = image.dataset.src;
        return image.decode();
      })).then(() => true, () => false);
      // A layout switch or disconnect can supersede a pending request.
      if (events.signal.aborted || revision !== visibilityRevision) return;
      restore.removeAttribute("aria-busy");
      if (!ready) {
        restore.textContent = "小小芙加载失败，点击重试";
        restore.hidden = false;
        return;
      }
      this.hidden = false;
      layout();
      if (restoring) {
        save();
        if (document.activeElement === restore) button.focus({ preventScroll: true });
      }
      restore.hidden = true;
      restore.textContent = restoreLabel;
    };
    const loadProfile = () => {
      show(false);
      drag = undefined;
      moved = dragNeedsLayout = false;
      key = compact.matches ? "fufu-pet-mobile-v2" : "fufu-pet-desktop-v2";
      const saved = readSettings(key);
      const settings = saved ?? legacy;
      const placement = settings?.placement;
      left = top = undefined;
      button.style.removeProperty("left");
      button.style.removeProperty("top");
      button.style.removeProperty("bottom");
      if (Number.isFinite(placement?.left) && Number.isFinite(placement?.top)) {
        left = placement.left;
        top = placement.top;
      }
      size.value = Number.isFinite(placement?.size) ? String(placement.size) : "100";
      range.value = Number.isFinite(settings?.opacity) ? String(settings.opacity) : "100";
      // 两种布局都默认隐藏。旧版共用的拖动记录只沿用位置、大小和透明度。
      setVisible(saved?.hidden === false);
      opacity();
      resizePet();
    };
    loadProfile();
    compact.addEventListener("change", loadProfile, options);
    window.addEventListener("pageshow", event => {
      if (event.persisted) loadProfile();
    }, options);
    root.querySelector(".pet-hide").addEventListener("click", event => {
      show(false);
      setVisible(false);
      save();
      if (!event.detail) restore.focus();
    }, options);
    restore.addEventListener("click", () => {
      if (restore.getAttribute("aria-busy") !== "true") setVisible(true, true);
    }, options);
    button.addEventListener(
      "click",
      (event) => {
        if (!moved || !event.detail) show(panel.hidden);
        moved = false;
      },
      options,
    );
    window.addEventListener(
      "pointerdown",
      (event) => {
        if (!event.composedPath().includes(this)) show(false);
      },
      options,
    );
    root.addEventListener("focusout", event => {
      if (!root.contains(event.relatedTarget)) show(false);
    }, options);
    root.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape") {
          show(false);
          button.focus();
        }
        event.stopPropagation();
      },
      options,
    );
    button.addEventListener(
      "pointerdown",
      (event) => {
        if (event.button || !event.isPrimary) return;
        const rect = button.getBoundingClientRect();
        moved = false;
        drag = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          left: rect.left,
          top: rect.top,
        };
        button.setPointerCapture(event.pointerId);
      },
      options,
    );
    button.addEventListener(
      "lostpointercapture",
      () => {
        if (drag && moved) {
          const position = layout();
          if (position) ({ left, top } = position);
          dragNeedsLayout = false;
          save();
        }
        drag = undefined;
      },
      options,
    );
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const paintPointer = () => {
      pointerFrame = 0;
      if (this.hidden || (!dragNeedsLayout && motion.matches)) return;
      const rect = button.getBoundingClientRect();
      const origin = dragNeedsLayout ? layout(rect) ?? rect : rect;
      dragNeedsLayout = false;
      if (motion.matches) return;
      const dx = pointerX - origin.left - rect.width * gazeOriginX,
        dy = pointerY - origin.top - rect.height * gazeOriginY,
        scale = Math.max(75, Math.hypot(dx, dy));
      stance.style.transform = `rotate(${(dx / scale) * 4}deg) scaleY(${1 - (dy / scale) * .013})`;
      face.style.transform = `translate(${(dx / scale) * .45}%,${(dy / scale) * .35}%) rotate(${(dx / scale) * 2.5}deg)`;
      pupils.style.transform = `translate(${(dx / scale) * rig.eyeTravelX * 100}%,${(dy / scale) * rig.eyeTravelY * 100}%)`;
    };
    window.addEventListener(
      "pointermove",
      (event) => {
        if (this.hidden) return;
        if (drag && event.pointerId === drag.id) {
          const dx = event.clientX - drag.x,
            dy = event.clientY - drag.y;
          if (moved || Math.hypot(dx, dy) > 4) {
            if (!moved) show(false);
            moved = true;
            left = drag.left + dx;
            top = drag.top + dy;
            dragNeedsLayout = true;
          }
        }
        pointerX = event.clientX;
        pointerY = event.clientY;
        if (!pointerFrame && (dragNeedsLayout || !motion.matches)) {
          pointerFrame = requestAnimationFrame(paintPointer);
        }
      },
      options,
    );
    window.addEventListener("resize", () => { layout(); placePanel(); }, options);
    this.cleanup = () => {
      events.abort();
      cancelAnimationFrame(pointerFrame);
    };
  }
  disconnectedCallback() {
    this.cleanup?.();
  }
}
customElements.define("fufu-pet", FufuPet);
