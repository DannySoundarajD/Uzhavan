import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import "./BasketDelivery.css";

const stalks = [0, -26, 24, -48, 46, -66, 65];
const refillDuration = 3720;

export function SackTie() {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path className="gathered-cloth" d="M-54 40Q-42 32 -23 23L-45 -12Q-28 -18 -12 -12Q1 -21 16 -12Q31 -17 45 -11L23 23Q42 32 54 40"
        fill="#e3be86" stroke="#674234" strokeWidth="4" />
      <path className="cloth-folds" d="M-26 -9L-13 21M-5 -11L-3 19M18 -9L9 20M-15 30L-31 46M17 30L32 45"
        stroke="#af7644" strokeWidth="4" />
      {[
        ["cord-wrap", "M-28 19Q0 24 28 19Q33 21 28 26Q0 30 -28 26Q-32 22 -28 19"],
        ["cord-left", "M0 24C-23 4 -46 9 -39 24Q-34 36 1 24Q-23 31 -32 59"],
        ["cord-right", "M0 24C22 2 49 13 38 26Q30 35 0 24Q21 37 28 53"],
      ].map(([name, d]) => (
        <g key={name} className={name}>
          <path d={d} pathLength="1" stroke="#623919" strokeWidth="8" />
          <path d={d} pathLength="1" stroke="#e6b768" strokeWidth="4" />
        </g>
      ))}
      <g className="cord-knot" stroke="#63391c" strokeWidth="3">
        <rect x="-8" y="16" width="16" height="17" rx="5" fill="#f6ce86" transform="rotate(-15 0 24)" />
        <path d="M-4 30L3 18" />
      </g>
    </g>
  );
}

export function TiedSack() {
  return (
    <svg className="tied-sack" viewBox="0 0 360 360" aria-hidden="true">
      <image href="/rice-sack.svg" width="360" height="360" style={{ clipPath: "inset(27% 0 0)" }} />
      <g transform="translate(180 58)"><SackTie /></g>
    </svg>
  );
}

function RiceRegrowth() {
  return (
    <svg className="rice-regrowth" viewBox="0 0 200 200" aria-hidden="true">
      {stalks.map((offset, index) => (
        <g key={offset} transform={`translate(${100 + offset} 200) scale(${offset < 0 ? -1 : 1} ${1 - Math.abs(offset) / 235})`}>
          <g className="rice-shoot" style={{ "--sprout": `${index ? 300 + index * 54 : 0}ms` }}>
            <g className="rice-leaves">
              <path d="M0 0Q-17 -151 8 -145Q25 -143 29 -118" fill="none" stroke="#66733b" strokeWidth="3" />
              <path d="M0 0Q-17 -78 -40 -89Q-9 -85 0 0M-5 -48Q-1 -97 21 -105Q1 -81 -5 -48" fill="#717f45" />
              <path d="M0 0Q10 -61 33 -70Q12 -46 0 0M-6 -78Q-10 -114 -26 -125Q-9 -120 -6 -78" fill="#919a4f" />
            </g>
            <g className="rice-kernels">
              {Array.from({ length: 8 }, (_, n) => (
                <ellipse key={n} rx="3.1" ry="6.5" fill={n % 2 ? "#eeb94e" : "#ffda83"}
                  stroke="#996429" transform={`translate(${4 + n * 3.6} ${-139 + n * n * .56}) rotate(${n * 9 - 28})`} />
              ))}
            </g>
          </g>
        </g>
      ))}
      {/* Separate the back and front lips so the falling grains pass inside the opening. */}
      <g className="refill-sack">
        <image className="refill-body" href="/rice-sack.svg" x="-180" y="-58" width="360" height="360" />
        <g className="sack-mouth">
          <ellipse rx="89" ry="25" fill="#60391f" stroke="#744225" strokeWidth="5" />
          <ellipse rx="81" ry="19" fill="#402515" stroke="#ddae70" strokeWidth="5" />
        </g>
      </g>
      {stalks.map((offset, index) => Array.from({ length: 8 }, (_, n) => {
        const x = offset + (offset < 0 ? -1 : 1) * (4 + n * 3.6);
        const y = 200 + (-139 + n * n * .56) * (1 - Math.abs(offset) / 235);
        const end = ((index * 11 + n * 7) % 39) - 19;
        return (
          <ellipse key={`${index}-${n}`} className="pour-grain" cx="100" cy="0" rx="2.6" ry="5.5"
            fill={n % 2 ? "#ffe9a9" : "#f7c65d"} stroke="#a4702d" strokeWidth=".85"
            style={{
              "--from-x": `${x}px`, "--from-y": `${y}px`, "--to-x": `${end}px`,
              "--peak-x": `${x * .64}px`, "--peak-y": `${16 + (index * 9 + n * 5) % 34}px`,
              "--pour-time": `${720 + (index * 151 + n * 83) % 570}ms`,
            }} />
        );
      }))}
      <g className="refill-sack">
        <path className="sack-mouth" d="M-89 0Q0 42 89 0L64 32Q0 58 -64 32Z"
          fill="#ba7950" stroke="#674234" strokeWidth="5" />
        <SackTie />
      </g>
    </svg>
  );
}

export function WovenBasket({ bags, extra }) {
  return (
    <div className="delivery-basket" aria-hidden="true">
      <svg viewBox="0 0 320 300">
        <path d="M39 173C41 4 277 4 281 173" fill="none" stroke="#653a22" strokeWidth="17" />
        <path d="M39 173C41 4 277 4 281 173" fill="none" stroke="#e6ac5c" strokeWidth="10" strokeDasharray="7 2" />
        <ellipse cx="160" cy="177" rx="145" ry="32" fill="#623720" stroke="#b67438" strokeWidth="9" />
      </svg>
      {bags.map((product, index) => {
        const incoming = index === bags.length - 1;
        const offset = bags.length === 1 ? 0 : index / (bags.length - 1) - .5;
        return (
          <div key={index} className={incoming ? "delivery-sack incoming" : "delivery-sack"}
            style={{ left: `${160 + offset * Math.min(165, 95 * (bags.length - 1))}px`, rotate: `${offset * 28}deg`, top: 57 + (index % 2) * 14 }}>
            <TiedSack />
            <span>{product.name}</span>
          </div>
        );
      })}
      <svg viewBox="0 0 320 300">
        <defs>
          <pattern id="wicker" width="32" height="20" patternUnits="userSpaceOnUse">
            <rect width="32" height="20" fill="#92532a" />
            <path d="M1 5H31M-15 15H15M17 15H47" stroke="#d59448" strokeWidth="8" />
            <path d="M2 3H30M-14 13H14M18 13H46" stroke="#f0bc75" strokeWidth="2" />
          </pattern>
          <linearGradient id="wicker-shade">
            <stop stopColor="#542913" stopOpacity=".55" />
            <stop offset=".48" stopColor="#fff3b5" stopOpacity=".1" />
            <stop offset="1" stopColor="#642d16" stopOpacity=".6" />
          </linearGradient>
          <path id="basket-front" d="M15 176Q160 215 305 176L271 267Q160 301 49 267Z" />
        </defs>
        <use href="#basket-front" fill="url(#wicker)" stroke="#6c3d20" strokeWidth="4" />
        <use href="#basket-front" fill="url(#wicker-shade)" />
        <path d="M15 176Q160 215 305 176M50 266Q160 299 270 266" fill="none" stroke="#743d20" strokeWidth="17" strokeLinecap="round" />
        <path d="M15 175Q160 214 305 175M50 265Q160 298 270 265" fill="none" stroke="#edb461" strokeWidth="10" strokeDasharray="9 2" />
        <rect x="109" y="211" width="102" height="47" rx="6" fill="#fff1cd" stroke="#854326" strokeWidth="3" />
        <text x="160" y="243" textAnchor="middle" fill="#843925" fontFamily="Georgia, serif" fontSize="27" fontWeight="bold">ulavan</text>
      </svg>
      {extra > 0 && <strong className="delivery-extra">+{extra}</strong>}
    </div>
  );
}

const clamp = value => Math.min(1, Math.max(0, value));
const ease = t => t * t * (3 - 2 * t);

export default function BasketDelivery({ delivery, onFinish }) {
  const ref = useRef(null);
  const { bags, extra, origin, source } = delivery;

  useLayoutEffect(() => {
    const dialog = ref.current;
    const door = document.querySelector(".cart-button");
    const basket = dialog.querySelector(".delivery-basket");
    const sack = dialog.querySelector(".incoming");
    dialog.showModal();
    const preventScroll = event => event.preventDefault();
    dialog.addEventListener("wheel", preventScroll, { passive: false });
    const image = source.querySelector(".tied-sack");
    const plants = source.querySelector(".rice-regrowth");
    const scroll = top => window.scrollTo({ top, behavior: "instant" });
    let rect = image.getBoundingClientRect();
    // On short screens the Add button can be visible while the sack is above the fold.
    if (rect.top < -8 || rect.bottom > innerHeight + 8) {
      scroll(origin + rect.top + rect.height / 2 - innerHeight * .32);
      rect = image.getBoundingClientRect();
    }
    // Match the open sack to the card image at the end of the seal animation.
    const artSize = Math.min(source.clientWidth, source.clientHeight);
    const finalScale = Math.min(image.clientWidth, image.clientHeight) * 200 / (360 * artSize);
    plants.style.setProperty("--closed-scale", finalScale);
    plants.style.setProperty("--closed-top", `${100 - 122 * finalScale}px`);
    const listingY = window.scrollY;
    const sourceX = rect.left + rect.width / 2;
    const sourceY = rect.top + rect.height / 2;
    const destination = door.getBoundingClientRect();
    const targetX = destination.left + destination.width / 2;
    const targetY = destination.top + window.scrollY + destination.height / 2;
    const startX = innerWidth / 2;
    const startY = innerHeight * .61;
    const size = Math.min(1.15, innerWidth / 390, innerHeight / 540);
    const slotX = sack.offsetLeft + sack.offsetWidth / 2 - 160;
    const slotY = sack.offsetTop + sack.offsetHeight / 2 - 150;
    const sourceScale = Math.min(rect.width, rect.height) / (size * sack.offsetWidth);
    const start = performance.now();
    let frame;
    let refillStart;
    function animate(now) {
      const elapsed = now - start;
      const phase = (at, duration) => clamp((elapsed - at) / duration);
      const drop = phase(0, 500);
      const fill = phase(300, 710);
      const bounce = Math.sin(phase(1010, 260) * Math.PI);
      const lift = ease(phase(1350, 1150));
      const enter = ease(phase(2500, 240));
      const returning = ease(phase(3070, 760));
      if (elapsed >= 1350) {
        if (returning === 1 && refillStart == null) {
          refillStart = elapsed;
          plants.classList.add("growing");
        }
        const restore = listingY === origin || refillStart == null ? 0 : ease(phase(refillStart + refillDuration, 340));
        scroll(listingY * (1 - ease(phase(1350, 730)) + returning) + (origin - listingY) * restore);
      }

      const x = startX + (targetX - startX) * lift;
      const y = startY - (startY + 190) * (1 - drop * drop) + bounce * 14
        + (targetY - startY) * lift - 65 * Math.sin(lift * Math.PI);
      const scale = (size + (.105 - size) * lift) * (1 - enter);
      basket.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale}) rotate(${-8 * Math.sin(lift * Math.PI)}deg)`;
      // Compensate for the moving basket until the sack lands behind its rim.
      const remaining = 1 - ease(fill);
      const arc = Math.sin(Math.PI * fill) * Math.min(160, startY * .38, Math.max(0, sourceY * .7));
      const dx = ((sourceX - x) / size - slotX) * remaining;
      const dy = ((sourceY - y) / size - slotY) * remaining - arc / size - bounce * 12;
      sack.style.translate = `${dx}px ${dy}px`;
      sack.style.scale = 1 + (sourceScale - 1) * remaining;
      sack.style.zIndex = fill < .58 ? "1" : "auto";
      sack.style.visibility = fill > 0 ? "visible" : "hidden";
      source.classList.toggle("bag-away", fill > 0);
      dialog.style.backgroundColor = `rgba(40,25,14,${.4 * drop * (1 - lift)})`;
      door.classList.toggle("delivery-door", elapsed >= 1940 && elapsed < 3020);
      door.classList.toggle("door-open", elapsed >= 2010 && elapsed < 2750);
      if (refillStart == null || elapsed - refillStart < refillDuration + (listingY === origin ? 0 : 340)) frame = requestAnimationFrame(animate);
      else onFinish(null);
    }
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      source.classList.remove("bag-away");
      plants.classList.remove("growing");
      door.classList.remove("delivery-door", "door-open");
      dialog.removeEventListener("wheel", preventScroll);
      dialog.close();
      scroll(origin);
    };
  }, [delivery, onFinish, origin]);

  return (
    <dialog ref={ref} className="basket-delivery" aria-label={`Adding ${bags.at(-1).name} to basket`}
      onCancel={event => { event.preventDefault(); onFinish(null); }}>
      {createPortal(<RiceRegrowth />, source)}
      <WovenBasket bags={bags} extra={extra} />
      <button className="delivery-skip" onClick={() => onFinish(null)}>Skip animation</button>
    </dialog>
  );
}
