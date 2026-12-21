import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./RiceShop.css";

export const basketKey = "uzhavan-basket";
export function readBasket() {
  try {
    const items = JSON.parse(localStorage.getItem(basketKey));
    return Array.isArray(items) ? items.filter(i => typeof i?.productId === "string" && Number.isInteger(i.quantity) && i.quantity > 0) : [];
  } catch { return []; }
}
const price = n => "₹" + n.toLocaleString("en-IN");

function Pack({ product }) {
  return <span className="grain-photo" aria-hidden="true">
    <span className="grain-pack"><b>Uzhavan</b><small>BY SARAVANA RICE</small>
      <span>{product.name}</span><img src="/uzhavan-fields.svg" alt="" />
      <small>{product.weight}</small>
    </span>
  </span>;
}

function Shelf({ products, onAdd, selected, onBuy, basket }) {
  return <div className="grain-grid">{products.map(product => {
    const held = basket.find(i => i.productId === product.id)?.quantity || 0;
    const full = held >= Math.min(100, product.stock);
    return <article className="grain-tile" data-pack={product.id} key={product.id}>
      <a href={"/shop?product=" + encodeURIComponent(product.id)} className="grain-product">
        <Pack product={product} />
        <strong>{product.name}</strong>
        <span>{product.weight} <b>{price(product.price)}</b></span>
      </a>
      {selected && <p>{product.description}</p>}
      <div className="grain-buttons">
        <button disabled={full} onClick={() => onAdd(product)}>{!product.stock ? "Sold out" : full ? "All available packs in cart" : "Add to cart"}</button>
        {selected && <button disabled={!product.stock} onClick={() => onBuy(product)}>Buy now</button>}
      </div>
    </article>;
  })}</div>;
}

export function RiceShop({ products, basket, onAdd, onBuy, openCart }) {
  const id = new URLSearchParams(location.search).get("product");
  const selected = products.find(p => p.id === id);
  return <div className="grain-shop">
    <header><a href="/">Uzhavan<small>BY SARAVANA RICE</small></a>
      <button className="cart-button" onClick={openCart}>Cart ({basket.reduce((n,i)=>n+i.quantity,0)})</button>
    </header>
    <main className="grain-shelf" id="our-rice">
      <a href={id ? "/shop" : "/#products"}>← {id ? "All rice varieties" : "Home"}</a>
      <h1>{selected ? selected.name : "Shop our rice"}</h1>
      {id && !selected && <p>This rice is no longer listed. Browse the available packs below.</p>}
      {!products.length && <p>There are no packs available today.</p>}
      <Shelf products={selected ? [selected] : products} basket={basket} selected={selected} onAdd={onAdd} onBuy={onBuy} />
    </main>
  </div>;
}

function Featured({ openCart }) {
  const [products, setProducts] = useState(null);
  const [basket, setBasket] = useState(readBasket);
  const [error, setError] = useState("");
  useEffect(() => {
    function load() {
      setBasket(readBasket());
      fetch("/api/store", {cache:"no-store"}).then(response => {
        if (!response.ok) throw Error();
        return response.json();
      }).then(store => { setProducts(store.products); setError(""); })
        .catch(() => setError("Rice prices are unavailable. Please try again."));
    }
    load();
    window.addEventListener("basketchange", load);
    window.addEventListener("pageshow", load);
    return () => {
      window.removeEventListener("pageshow", load);
      window.removeEventListener("basketchange", load);
    };
  }, []);
  function add(product) {
    const items = readBasket();
    const line = items.find(i => i.productId === product.id);
    if (line) line.quantity = Math.min(line.quantity + 1, product.stock, 100);
    else items.push({ productId: product.id, quantity: 1 });
    setBasket(items);
    openCart(items);
  }
  if (error) return <p role="alert">{error} <button onClick={()=>location.reload()}>Retry</button></p>;
  if (!products) return <p>Loading rice varieties…</p>;
  if (!products.length) return <p>There are no packs available today.</p>;
  function move(direction) {
    const grid = document.querySelector("#featured-store .grain-grid");
    const stride = grid.children[1].offsetLeft - grid.children[0].offsetLeft;
    const index = Math.round(grid.scrollLeft / stride);
    grid.scrollTo({ left: ((index + direction + products.length) % products.length) * stride,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  return <>
    <Shelf products={products} basket={basket} onAdd={add} />
    <div className="grain-controls">
      {products.length > 1 && <button aria-label="Previous rice" onClick={() => move(-1)}>←</button>}
      <a className="grain-all" href="/shop">Shop all rice →</a>
      {products.length > 1 && <button aria-label="Next rice" onClick={() => move(1)}>→</button>}
    </div>
  </>;
}

export function mountShopping(root) {
  const slot = root.querySelector("#featured-store");
  const trigger = root.querySelector(".grain-cart");
  async function openCart(items) {
    if (document.querySelector(".basket-window")) return;
    const dialog = document.createElement("dialog");
    dialog.className = "basket-window";
    dialog.setAttribute("aria-label", "Shopping cart");
    dialog.innerHTML = '<div class="basket-loading"><button type="button" aria-label="Close basket">×</button><p>Opening your basket…</p></div>';
    dialog.querySelector("button").onclick = () => dialog.close();
    document.body.append(dialog);
    dialog.addEventListener("close", () => {
      dialog.remove();
      window.dispatchEvent(new Event("basketchange"));
    }, { once: true });
    dialog.showModal();
    try {
      localStorage.setItem(basketKey, JSON.stringify(items));
      sync();
      const [module, response] = await Promise.all([
        import("./BasketPopup.jsx"), fetch("/api/store", { cache: "no-store" })
      ]);
      if (!response.ok) throw Error();
      const store = await response.json();
      if (dialog.open) module.showBasket(dialog, store, items, sync);
    } catch {
      const message = dialog.querySelector("p");
      if (message) message.textContent = "Unable to open the basket. Please close and try again.";
    }
  }
  trigger.addEventListener("click", event => {
    event.preventDefault();
    openCart(readBasket());
  });
  if (slot) createRoot(slot).render(<Featured openCart={openCart} />);
  const count = root.querySelector(".grain-count");
  const sync = () => { count.textContent = readBasket().reduce((n,i)=>n+i.quantity,0); };
  sync();
  window.addEventListener("pageshow", sync);
  window.addEventListener("storage", sync);
}
