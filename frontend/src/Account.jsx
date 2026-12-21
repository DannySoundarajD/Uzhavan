import { useLayoutEffect, useRef, useState } from "react";
import { TiedSack } from "./BasketDelivery";
import "./Account.css";

const sections = {
  overview: ["Overview", "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"],
  orders: ["My orders", "M4 7h16l1 14H3L4 7Zm4 1V6a4 4 0 0 1 8 0v2"],
  wishlist: ["Wishlist", "M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6Z"],
  addresses: ["Addresses", "M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0"],
  rewards: ["Gifts & rewards", "M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C0 8 6-3 12 9c6-12 12-1 0 0"],
  details: ["My details", "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 8 0 0 1 16 0"],
  preferences: ["Preferences", "M5 17V9a7 7 0 0 1 14 0v8l2 1H3l2-1Zm5 4h4"],
  help: ["Help & returns", "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.2"],
};

function SymbolIcon({ name }) {
  const path = sections[name]?.[1] || { close: "M6 6l12 12M6 18 18 6", back: "M20 12H4m7-7-7 7 7 7", arrow: "M4 12h16m-7-7 7 7-7 7" }[name];
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>;
}

export function SaveRice({ product, saved, toggle }) {
  return <button type="button" className="save-rice" aria-pressed={saved} aria-label={`${saved ? "Remove" : "Save"} ${product.name} ${saved ? "from" : "to"} wishlist`} onClick={() => toggle(product.id)}><SymbolIcon name="wishlist" /></button>;
}

function Addresses({ addresses, update }) {
  const [edit, setEdit] = useState(addresses.length ? null : 0);
  if (edit !== null) return (
    <form className="address-editor" onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const next = [...addresses];
      next[edit] = { label: data.get("label").trim(), address: data.get("address").trim() };
      if (!next[edit].address || !next[edit].label) return;
      update(next);
      setEdit(null);
    }}>
      <label>Address label<input name="label" placeholder="Home or work" maxLength={32} required pattern=".*\S.*" defaultValue={addresses[edit]?.label || (edit === 0 ? "Home" : "")} /></label>
      <label>Delivery address<textarea name="address" required rows="4" maxLength={240} autoComplete="street-address" defaultValue={addresses[edit]?.address} /></label>
      <div className="account-actions"><button className="button button-primary">Save address</button><button type="button" className="button button-quiet" onClick={() => setEdit(null)}>Cancel</button></div>
    </form>
  );
  return <>
    <p>Your default address fills in checkout.</p>
    {addresses.map((item, index) => <article className="account-row" key={index}>
      <strong>{item.label}</strong> {index === 0 && <small className="account-tag">Default</small>}
      <p>{item.address}</p>
      <div className="account-actions">
        <button onClick={() => setEdit(index)}>Edit</button>
        {index > 0 && <button onClick={() => update([item, ...addresses.filter((_, i) => i !== index)])}>Make default</button>}
        <button onClick={() => update(addresses.filter((_, i) => i !== index))}>Remove</button>
      </div>
    </article>)}
    <button className="button button-outline" onClick={() => setEdit(addresses.length)}>Add address</button>
  </>;
}

function useAccountTransition(dialog) {
  const dismiss = useRef(null);
  useLayoutEffect(() => {
    const node = dialog.current;
    const button = document.querySelector(".profile-button");
    const emblem = node.querySelector(".account-opener");
    const layout = node.querySelector(".account-layout");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    node.showModal();
    let closing = false;
    let tracks = [];

    function play(opening) {
      // Reveal the panel through a rounded mask so labels never stretch.
      const box = node.getBoundingClientRect();
      const icon = button.getBoundingClientRect();
      const x = icon.left + icon.width / 2 - box.left - box.width / 2;
      const y = icon.top + icon.height / 2 - box.top - box.height / 2;
      const mask = (width, height, radius) =>
        `inset(${(box.height - height) / 2}px ${(box.width - width) / 2}px round ${radius}px)`;
      const timing = { duration: opening ? 560 : 390, direction: opening ? "normal" : "reverse", fill: "both" };
      emblem.style.top = `${node.scrollTop + box.height / 2}px`;
      tracks = [
        node.animate([
          { transform: `translate(${x}px, ${y}px)`, clipPath: mask(icon.width, icon.height, 22), easing: "ease-in" },
          { transform: `translate(${x * .93}px, ${y * .93}px)`, clipPath: mask(60, 60, 30), offset: .18, easing: "cubic-bezier(.2,.75,.25,1)" },
          { transform: "translate(0,0)", clipPath: mask(box.width, box.height, parseFloat(getComputedStyle(node).borderRadius)) },
        ], timing),
        emblem.animate([
          { opacity: 1, transform: "translate(-50%, -50%) scale(1)" },
          { opacity: 1, transform: "translate(-50%, -50%) scale(1.36)", offset: .18 },
          { opacity: 0, transform: "translate(-50%, -50%) scale(2)", offset: .48 },
          { opacity: 0 },
        ], timing),
        layout.animate([
          { opacity: 0, transform: "translateY(12px)" },
          { opacity: 0, transform: "translateY(12px)", offset: .26, easing: "ease-out" },
          { opacity: 1, transform: "none" },
        ], timing),
      ];
    }

    if (!reduced.matches) {
      play(true);
      tracks[0].onfinish = () => {
        tracks.forEach(track => track.cancel());
        tracks = [];
      };
    }
    dismiss.current = action => {
      if (closing) return;
      closing = true;
      if (reduced.matches) return action();
      node.classList.add("account-closing");
      if (tracks.length) {
        // An early Escape should return from the current frame without jumping.
        tracks.forEach(track => track.reverse());
      } else {
        play(false);
      }
      tracks[0].onfinish = () => action();
    };
    return () => {
      tracks.forEach(track => { track.onfinish = null; track.cancel(); });
      node.close();
    };
  }, [dialog]);
  return action => dismiss.current(action);
}

export default function Account({ account, update, orders, store, money, basketTotal, toggle, onClose, onBill, onShop, onReorder, signOut }) {
  const [page, setPage] = useState("overview");
  const [notice, setNotice] = useState("");
  const dialog = useRef(null);
  const { profile, addresses, wishlist, preferences } = account;
  const saved = store.products.filter(item => wishlist.includes(item.id));
  const gifts = store.gifts.filter(item => item.active).sort((a, b) => a.minimumSpend - b.minimumSpend);
  const nextGift = gifts.find(item => item.minimumSpend > basketTotal);
  const initials = profile?.name.split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
  const exit = useAccountTransition(dialog);
  const close = () => exit(onClose);
  const origin = useRef(null);
  const overviewScroll = useRef(0);

  function go(key, trigger) {
    if (key === page) return;
    if (page === "overview") overviewScroll.current = dialog.current.scrollTop;
    const rect = trigger?.getBoundingClientRect();
    origin.current = rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null;
    setNotice("");
    setPage(key);
  }

  useLayoutEffect(() => {
    const node = dialog.current;
    const panel = node.querySelector(".account-main");
    const back = page === "overview";
    node.scrollTop = back ? overviewScroll.current : 0;
    panel.querySelector("h2").focus({ preventScroll: true });
    if (!origin.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Sidebar clicks enter through the nearest edge of the content panel.
    const box = panel.getBoundingClientRect();
    const x = Math.max(0, Math.min(box.width, origin.current.x - box.left));
    const y = Math.max(0, Math.min(box.height, origin.current.y - box.top));
    const radius = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));
    const easing = "cubic-bezier(.2,.76,.28,1)";
    const animations = [panel.animate([
      { clipPath: `circle(22px at ${x}px ${y}px)`, backgroundColor: "#e8d5bd" },
      { clipPath: `circle(${radius}px at ${x}px ${y}px)`, backgroundColor: "var(--paper)" },
    ], { duration: back ? 340 : 430, easing })];

    // Bring the title and the first few rows in together, even for long order histories.
    Array.from(panel.children).slice(0, 7).forEach((row, index) => {
      animations.push(row.animate([
        { opacity: 0, transform: `translateY(${back ? -9 : 12}px)` },
        { opacity: 1, transform: "translateY(0)" },
      ], { duration: 300, delay: Math.min(index * 30, 120), easing, fill: "backwards" }));
    });
    return () => animations.forEach(animation => animation.cancel());
  }, [page]);

  function orderRow(order) {
    return <article className="account-row" key={order.id}>
      <div className="account-between"><strong>{order.id}</strong><strong>{money(order.total)}</strong></div>
      <p>{new Date(order.createdAt).toLocaleDateString("en-IN")} · {order.items.map(line => `${line.quantity} × ${line.name}`).join(", ")}</p>
      <details className="order-progress"><summary>Track order</summary>
        <ol><li>Order placed</li><li>Packing</li><li>Out for delivery</li><li>Delivered</li></ol>
        <small>Demo tracking. Live updates are unavailable.</small>
      </details>
      <div className="account-actions"><button onClick={() => exit(() => onBill(order))}>View bill</button><button onClick={() => setNotice(onReorder(order.items))}>Buy again</button>
        {order.certificate && <button onClick={() => exit(() => onBill(order, true))}>Certificate</button>}
      </div>
    </article>;
  }
  const counts = { orders: orders.length, wishlist: saved.length, addresses: addresses.length };
  return (
    <dialog ref={dialog} className="shop-account" aria-labelledby="account-title" onCancel={event => { event.preventDefault(); close(); }}
      onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <span className="account-opener" aria-hidden="true"><SymbolIcon name="details" /></span>
      <div className="account-layout">
        <aside>
          <div className="account-identity"><span>{initials || <SymbolIcon name="details" />}</span>
            <div><strong>{profile?.name || "Guest shopper"}</strong><small>Ulavan Rice · Demo</small></div>
          </div>
          <nav aria-label="Account sections">
            {Object.entries(sections).map(([key, [title]]) => <button key={key} aria-current={page === key ? "page" : undefined} onClick={event => go(key, event.currentTarget)}>
              <SymbolIcon name={key} />{title}{counts[key] > 0 && <small>{counts[key]}</small>}
            </button>)}
          </nav>
          {profile && <button className="account-signout" onClick={event => go("logout", event.currentTarget)}>Log out</button>}
        </aside>
        <section className="account-main" key={page}>
          <header>
            {page !== "overview" && <button className="icon-button" onClick={event => go("overview", event.currentTarget)} aria-label="Account overview"><SymbolIcon name="back" /></button>}
            <h2 tabIndex="-1" id="account-title">{sections[page]?.[0] || "Log out"}</h2>
            <button className="icon-button" aria-label="Close profile" onClick={close}><SymbolIcon name="close" /></button>
          </header>
          {notice && <p className="account-notice" role="status">{notice}</p>}
          {page === "overview" && <>
            <div className="account-welcome">
              <small>MY ACCOUNT</small>
              <h3>{profile ? `Hello, ${profile.name.split(" ")[0]}` : "Welcome to Ulavan"}</h3>
              <button onClick={event => go("details", event.currentTarget)}>{profile ? "Edit my details" : "Log in to demo"} <SymbolIcon name="arrow" /></button>
            </div>
            <div className="account-shortcuts">
              {Object.entries(counts).map(([key, count]) => <button key={key} onClick={event => go(key, event.currentTarget)}><SymbolIcon name={key}/><b>{count}</b><span>{sections[key][0]}</span></button>)}
            </div>
            <div className="account-between"><h3>Latest order</h3><button onClick={event => go("orders", event.currentTarget)}>View all</button></div>
            {orders.length ? orderRow(orders[0]) : <div className="account-empty"><TiedSack /><div><strong>No orders yet</strong><p>Your orders and bills will appear here.</p><button onClick={() => exit(onShop)}>Shop rice <SymbolIcon name="arrow" /></button></div></div>}
            <div className="account-more">
              {["rewards","details","preferences","help"].map(key => <button key={key} onClick={event => go(key, event.currentTarget)}><SymbolIcon name={key} />{sections[key][0]}<SymbolIcon name="arrow" /></button>)}
              {profile && <button onClick={event => go("logout", event.currentTarget)}>Log out</button>}
            </div>
            <p className="account-footnote">Demo account. Details and order history reset on refresh.</p>
          </>}
          {page === "details" && <form onSubmit={e => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const name = data.get("name").trim();
            const phone = data.get("phone").trim();
            if (!name || phone.length < 7) return setNotice("Enter a name and a valid phone number.");
            const address = data.get("address").trim();
            update({ profile: { name, phone, email: data.get("email").trim() },
              addresses: address ? [{ label: addresses[0]?.label || "Home", address }, ...addresses.slice(1)] : addresses });
            go("overview", e.nativeEvent.submitter || e.currentTarget);
          }}>
            <p>Demo login. Your details fill in checkout until you refresh this page.</p>
            <label>Full name<input name="name" autoComplete="name" required maxLength={100} defaultValue={profile?.name} /></label>
            <label>Phone number<input name="phone" type="tel" autoComplete="tel" required minLength={7} maxLength={30} defaultValue={profile?.phone} /></label>
            <label>Email (optional)<input name="email" type="email" autoComplete="email" maxLength={160} defaultValue={profile?.email} /></label>
            <label>Default delivery address<textarea name="address" autoComplete="street-address" required={!!addresses.length} rows="3" maxLength={240} defaultValue={addresses[0]?.address} /></label>
            <button className="button button-primary">{profile ? "Save changes" : "Log in to demo"}</button>
          </form>}
          {page === "addresses" && <Addresses addresses={addresses} update={list => update({ addresses: list })} />}
          {page === "orders" && (orders.length ? orders.map(orderRow) : <>
            <p>No orders yet. Track deliveries and view bills here after checkout.</p>
            <details className="order-progress"><summary>Preview demo tracking</summary><ol><li>Order placed</li><li>Packing</li><li>Out for delivery</li><li>Delivered</li></ol></details>
            <button className="button button-primary" onClick={() => exit(onShop)}>Shop rice</button>
          </>)}
          {page === "wishlist" && <>
            {!saved.length && <p>Tap the heart on a rice pack to save it here.</p>}
            {saved.map(item => <article className="account-saved" key={item.id}>
              <TiedSack /><div><strong>{item.name}</strong><p>{item.weight} · {money(item.price)}</p>
              <button disabled={!item.stock} onClick={() => setNotice(onReorder([{ productId: item.id, quantity: 1 }]))}>{item.stock ? "Add to basket" : "Sold out"}</button></div>
              <SaveRice product={item} saved toggle={toggle} />
            </article>)}
            <button className="button button-outline" onClick={() => exit(onShop)}>Browse rice</button>
          </>}
          {page === "rewards" && <>
            <p>Basket total · <strong>{money(basketTotal)}</strong></p>
            {nextGift && <p>Spend {money(nextGift.minimumSpend - basketTotal)} more for {nextGift.name}.</p>}
            {gifts.map(gift => <article key={gift.id} className="account-row">
              <div className="account-between"><strong>{gift.name}</strong><span>{money(gift.minimumSpend)}</span></div>
              <progress value={Math.min(basketTotal,gift.minimumSpend)} max={gift.minimumSpend || 1} aria-label={gift.name} />
              <p>{gift.description}</p></article>)}
            <p>Only the highest qualifying gift is included. Orders from {money(store.settings.certificateThreshold)} also earn a farmer-welfare certificate.</p>
            <button className="button button-primary" onClick={() => exit(onShop)}>Shop rice</button>
          </>}
          {page === "preferences" && <>
            <p>Demo notification settings. No messages will be sent.</p>
            {["Order and delivery updates","Back in stock alerts","Offers and new varieties"].map(key => <label className="account-toggle" key={key}>{key}
              <input type="checkbox" checked={!!preferences[key]} onChange={e => update({ preferences: { ...preferences, [key]: e.target.checked } })} /></label>)}
          </>}
          {page === "help" && <>
            <details><summary>Where is my order?</summary><p>Open My orders and select Track order. This demo shows sample delivery stages.</p></details>
            <details><summary>How do I return an item?</summary><p>Returns and refunds are unavailable in this demo. Keep your order number and bill for reference.</p></details>
            <details><summary>How do I download a bill?</summary><p>Choose View bill in My orders, then Print bill. Select Save as PDF in your print options.</p></details>
            <details><summary>Can I change my delivery address?</summary><p>Choose Addresses to set the default for future checkouts. Existing orders keep their original address.</p></details>
          </>}
          {page === "logout" && <><p>Clear your demo details, saved addresses, wishlist and order history from this page? Your basket will stay.</p>
            <button className="button button-primary" onClick={() => exit(signOut)}>Log out and clear details</button></>}
        </section>
      </div>
    </dialog>
  );
}
