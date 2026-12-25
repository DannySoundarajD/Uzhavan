import "./riceMotion.css";

const motion = matchMedia("(prefers-reduced-motion: no-preference)");
const key = "uzhavan-rice-motion";
const random = (min, max) => min + Math.random() * (max - min);
const layers = new Set();

function clear() {
  for (const layer of layers) layer.remove();
  layers.clear();
}

// Each grain has its own launch, rotation and impact. Only transform and opacity
// change during flight, so motion never shifts the controls underneath.
function scatter(x, y, direction, wave = false, travel = 0) {
  if (!motion.matches || document.hidden) return;
  const layer = document.createElement("div");
  layer.className = "rice-motion";
  layer.setAttribute("aria-hidden", "true");
  if (layers.size >= 3) {
    const oldest = layers.values().next().value;
    oldest.remove();
    layers.delete(oldest);
  }
  layers.add(layer);
  document.body.append(layer);
  // Place grains above native basket and video dialogs without taking focus.
  if (document.querySelector("dialog[open]") && layer.showPopover) {
    layer.popover = "manual";
    layer.showPopover();
  }
  const count = wave ? Math.min(84, Math.ceil(innerWidth / 19) + 12) : travel ? 21 : 13;
  const flights = [];
  for (let i = 0; i < count; i++) {
    const grain = document.createElement("i");
    layer.append(grain);
    const t = (i + Math.random()) / count;
    const startX = wave ? innerWidth * t : x + random(-9, 9) - travel * (1 - t);
    const startY = wave ? -16 : y + random(-5, 5);
    const drift = wave ? direction * random(15, 76) + random(-30, 30)
      : random(-54, 54) + direction * 24 + travel * (1 - t) * .38;
    const fall = wave ? innerHeight * random(.22, .54) : random(55, 114);
    const angle = random(-90, 90);
    const spin = random(100, 350) * (drift < 0 ? -1 : 1);
    const size = random(.7, 1.18);
    const frame = (offset, dx, dy, opacity, easing) => ({
      offset, opacity, easing,
      transform: "translate3d(" + (startX + drift * dx) + "px," + (startY + dy) +
        "px,0) rotate(" + (angle + spin * offset) + "deg) scale(" + size + ")"
    });
    const delay = wave ? Math.abs(startX - x) / innerWidth * 295 : t * 85;
    flights.push(grain.animate([
      frame(0, 0, 0, 0, "ease-out"),
      frame(.18, .23, wave ? fall * .06 : -random(9, 32), 1, "cubic-bezier(.42,0,.85,.65)"),
      frame(.72, .83, fall, 1, "ease-out"),
      frame(.84, .92, fall - random(5, 15), .85, "ease-in"),
      frame(1, 1, fall + 2, 0, "linear")
    ], {duration: wave ? random(700, 980) : random(460, 660), delay: delay + random(0, 65)}).finished);
  }
  Promise.allSettled(flights).then(() => {
    layer.remove();
    layers.delete(layer);
  });
}

export function installRiceMotion() {
  let lastPress;
  document.addEventListener("click", event => {
    if (!motion.matches || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const control = event.target.closest?.("button, a[href], [role=button], [role=tab]");
    if (!control || control.matches(":disabled, [aria-disabled=true], [download]")) return;
    const rect = control.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = event.detail ? event.clientX : rect.left + rect.width / 2;
    const y = event.detail ? event.clientY : rect.top + rect.height / 2;
    const group = control.closest('[role=tablist], #primary-menu, #mobile-menu, .ps-cats');
    const old = group?.querySelector('[aria-selected=true], [aria-current=page], [aria-pressed=true]')?.getBoundingClientRect();
    const travel = old?.width ? rect.left + rect.width / 2 - old.left - old.width / 2 : 0;
    const label = control.getAttribute("aria-label") || control.textContent.trim();
    const direction = Math.sign(travel) || (/prev|back|left/i.test(label) ? -1 : /next|right/i.test(label) ? 1 : 0);
    lastPress = {fraction:x / innerWidth, direction, time:Date.now()};
    scatter(x, y, direction, false, travel);
  }, true);

  // Carry a click through full document navigation, including programmatic checkout.
  window.addEventListener("pagehide", () => {
    clear();
    if (!lastPress || Date.now() - lastPress.time > 1600) return;
    try { sessionStorage.setItem(key, JSON.stringify(lastPress)); } catch {}
    lastPress = null;
  });
  window.addEventListener("pageshow", () => {
    let press;
    try {
      press = JSON.parse(sessionStorage.getItem(key));
      sessionStorage.removeItem(key);
    } catch { return; }
    if (!press || Date.now() - press.time > 8000 || !motion.matches) return;
    if (performance.getEntriesByType("navigation")[0]?.type === "reload") return;
    scatter(press.fraction * innerWidth, 0, press.direction || 1, true);
  });
  motion.addEventListener("change", clear);
}
