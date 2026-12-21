import { useLayoutEffect, useRef } from "react";

// Every track shares one timeline, so even a mid-animation close retraces the same path.
export default function usePreviewMotion(ref, productId, onClose) {
  const reverse = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    const overlay = dialog.parentElement;
    const source = document.querySelector(`[data-rice-id="${CSS.escape(productId)}"]`);
    const art = dialog.querySelector(".preview-art");
    const svg = art.querySelector("svg");
    const animations = [];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const duration = 1540;
    const ease = "cubic-bezier(.32,0,.21,1)";
    function track(element, frames) {
      const animation = element.animate(frames, { duration, fill: "both" });
      animations.push(animation);
      return animation;
    }
    function segment(selector, start, end, from, to) {
      dialog.querySelectorAll(selector).forEach(element => track(element, [
        { ...from, offset: 0 }, { ...from, offset: start, easing: ease },
        { ...to, offset: end }, { ...to, offset: 1 },
      ]));
    }

    function bagPath() {
      const card = source.querySelector(".tied-sack").getBoundingClientRect();
      const box = art.getBoundingClientRect();
      const unit = Math.min(box.width / 360, box.height / 500);
      const scale = Math.min(card.width, card.height) / (360 * unit);
      // The sack centre sits 70 SVG units below the centre of the stalk illustration.
      const x = card.left + card.width / 2 - box.left - box.width / 2;
      const y = card.top + card.height / 2 - box.top - box.height / 2 - 70 * unit * scale;
      const centre = `translate(${innerWidth / 2 - box.left - box.width / 2}px, ${innerHeight / 2 - box.top - box.height / 2 - 42 * unit}px)`;
      return [
        { transform: `translate(${x}px, ${y}px) scale(${scale})`, easing: ease },
        { transform: centre, offset: .32 },
        { transform: centre, offset: .68, easing: ease },
        { transform: "translate(0,0) scale(1)" },
      ];
    }

    const flight = track(svg, bagPath());
    source.classList.add("preview-vacant");
    track(overlay, [
      { backgroundColor: "rgba(31,21,14,0)", backdropFilter: "blur(0px)" },
      { backgroundColor: "rgba(31,21,14,.78)", backdropFilter: "blur(13px)", offset: .33 },
      { backgroundColor: "rgba(31,21,14,.78)", backdropFilter: "blur(13px)" },
    ]);
    segment(".preview-info", .7, 1, { visibility: "hidden", opacity: 0, transform: "translateY(18px)" },
      { visibility: "visible", opacity: 1, transform: "none" });
    segment(".cord-knot", .29, .37, { transform: "scale(1)" }, { transform: "scale(0)" });
    segment(".cord-left path, .cord-right path, .cord-wrap path", .32, .48,
      { strokeDashoffset: 0, opacity: 1 }, { strokeDashoffset: 1, opacity: 0 });
    segment(".preview-neck", .44, .54, { opacity: 1 }, { opacity: 0 });
    segment(".preview-opening", .44, .56, { opacity: 0, transform: "scale(.48,.08)" }, { opacity: 1, transform: "scale(1)" });
    segment(".rice-stalk", .55, .83, { transform: "scale(.02) rotate(-12deg)", opacity: 0 }, { transform: "none", opacity: 1 });
    track(dialog.querySelector(".loose-rope"), [
      { opacity: 0, transform: "translate(180px,221px) scale(.4)" },
      { opacity: 0, transform: "translate(180px,221px) scale(.4)", offset: .35 },
      { opacity: 1, transform: "translate(130px,205px) rotate(-24deg) scale(.85)", offset: .46, easing: "ease-in" },
      { opacity: 1, transform: "translate(51px,450px) rotate(6deg)", offset: .69, easing: ease },
      { opacity: 1, transform: "translate(51px,441px)", offset: .75 },
      { opacity: 1, transform: "translate(51px,441px)" },
    ]);
    if (reduced.matches) animations.forEach(animation => animation.finish());

    let closing = false;
    reverse.current = action => {
      if (closing) return;
      closing = true;
      if (reduced.matches || !flight.currentTime) {
        action();
        return;
      }
      flight.effect.setKeyframes(bagPath());
      flight.onfinish = action;
      animations.forEach(animation => animation.updatePlaybackRate(-1.45));
      animations.forEach(animation => animation.play());
    };
    return () => {
      flight.onfinish = null;
      animations.forEach(animation => animation.cancel());
      source.classList.remove("preview-vacant");
    };
  }, [ref, productId]);
  return (action = onClose) => reverse.current(action);
}
