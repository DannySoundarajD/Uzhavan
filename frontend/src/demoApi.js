import { initialHubs, editHub, parcelDetails, assignTracking } from "../../backend/parcel.js";
const storeKey = "ulavan-client-demo-store-v1";
const siteKey = "ulavan-client-demo-site-v1";
const adminKey = "ulavan-client-demo-admin-v1";

const initialStore = {
  products: [
    { id: "ponni-raw", name: "Ponni Raw Rice", description: "A familiar everyday grain with a soft bite and gentle aroma.", weight: "5 kg", price: 485, stock: 36, highlight: "Everyday favourite" },
    { id: "seeraga-samba", name: "Seeraga Samba", description: "Small-grain rice with a fragrant finish, made for a special biryani.", weight: "5 kg", price: 845, stock: 22, highlight: "For the feast" },
    { id: "red-matta", name: "Red Matta Rice", description: "A hearty red-husk grain with a pleasantly earthy character.", weight: "5 kg", price: 585, stock: 18, highlight: "Earthy & hearty" },
    { id: "sona-masuri", name: "Sona Masuri", description: "Light, tender grains that sit beautifully beside a weekday meal.", weight: "10 kg", price: 875, stock: 27, highlight: "A family staple" },
  ],
  gifts: [
    { id: "recipe-cards", name: "Tamil kitchen recipe cards", description: "A small set of everyday recipes to keep close to the stove.", minimumSpend: 1500, active: true },
    { id: "market-tote", name: "Reusable market tote", description: "A sturdy carry-all for your next market morning.", minimumSpend: 2800, active: true },
  ],
  orders: [],
};

const emptySite = {
  contact: { address: "", phone: "", email: "", instagram: "", facebook: "", youtube: "", credit: "" },
  posts: [],
};

function readData(key, initialValue) {
  const saved = localStorage.getItem(key);
  const data = saved === null ? structuredClone(initialValue) : JSON.parse(saved);
  if (key === storeKey) data.hubs ??= structuredClone(initialHubs);
  return data;
}

function writeData(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
  return value;
}

function jsonResponse(body, status = 200) {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: body === null ? undefined : { "content-type": "application/json" },
  });
}

function requestBody(init) {
  if (!init?.body) return {};
  try {
    return typeof init.body === "string" ? JSON.parse(init.body) : init.body;
  } catch {
    throw Object.assign(new Error("The request body must be valid JSON."), { status: 400 });
  }
}

function requireText(value, label, limit) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > limit) {
    throw Object.assign(new Error(`${label} is required and must be ${limit} characters or fewer.`), { status: 400 });
  }
  return value.trim();
}

function requireWholeNumber(value, label, minimum, maximum = 1000000) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw Object.assign(new Error(`${label} must be a whole number between ${minimum} and ${maximum}.`), { status: 400 });
  }
  return parsed;
}

function requireAdmin() {
  if (localStorage.getItem(adminKey) !== "true") {
    throw Object.assign(new Error("Enter the admin access code to continue."), { status: 401 });
  }
}

function productFromBody(body, existing = {}) {
  return {
    id: existing.id ?? crypto.randomUUID(),
    name: requireText(body.name, "Product name", 80),
    description: requireText(body.description, "Product description", 240),
    weight: requireText(body.weight, "Pack size", 40),
    price: requireWholeNumber(body.price, "Price", 1),
    stock: requireWholeNumber(body.stock, "Stock", 0, 100000),
    highlight: requireText(body.highlight, "Product label", 40),
  };
}

function giftFromBody(body, existing = {}) {
  return {
    id: existing.id ?? crypto.randomUUID(),
    name: requireText(body.name, "Gift name", 80),
    description: requireText(body.description, "Gift description", 240),
    minimumSpend: requireWholeNumber(body.minimumSpend, "Minimum spend", 1),
    active: body.active === undefined ? true : body.active === true,
  };
}

function pathId(pathname, prefix) {
  const match = pathname.match(new RegExp(`^${prefix}/([^/]+)$`));
  return match ? decodeURIComponent(match[1]) : null;
}

function createOrder(body, store) {
  const {customer, hub} = parcelDetails(store, body);
  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 30) {
    throw Object.assign(new Error("Add at least one rice pack before placing your order."), { status: 400 });
  }

  const items = body.items.map((item) => {
    const product = store.products.find((candidate) => candidate.id === item.productId);
    const quantity = requireWholeNumber(item.quantity, "Quantity", 1, 100);
    if (!product) throw Object.assign(new Error("One of the selected rice packs is no longer available."), { status: 400 });
    if (product.stock < quantity) throw Object.assign(new Error(`Only ${product.stock} ${product.weight} pack(s) of ${product.name} are in stock.`), { status: 400 });
    product.stock -= quantity;
    return {
      productId: product.id,
      name: product.name,
      weight: product.weight,
      quantity,
      unitPrice: product.price,
      lineTotal: product.price * quantity,
    };
  });
  const subtotal = items.reduce((total, item) => total + item.lineTotal, 0);
  const gift = store.gifts
    .filter((candidate) => candidate.active && subtotal >= candidate.minimumSpend)
    .sort((left, right) => right.minimumSpend - left.minimumSpend)[0] ?? null;
  const id = `UR-DEMO-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const order = {
    id,
    createdAt: new Date().toISOString(),
    customer, hub, payment: "demo", whatsappStatus: "demo", trackingToken: crypto.randomUUID(),
    freight: items.reduce((sum, line) => sum + line.quantity * hub.freight, 0),
    items,
    subtotal,
    total: subtotal,
    gift: gift ? { name: gift.name, description: gift.description } : null,
    certificate: { customerName: customer.name, orderId: id, issuedAt: new Date().toISOString() },
  };
  store.orders.unshift(order);
  return order;
}

export async function demoFetch(requestUrl, init = {}) {
  const pathname = requestUrl.pathname;
  const method = (init.method ?? "GET").toUpperCase();

  try {
    if (pathname === "/api/health" && method === "GET") return jsonResponse({ status: "ok", mode: "browser-demo" });
    if (pathname === "/api/store" && method === "GET") {
      const store = readData(storeKey, initialStore);
      return jsonResponse({ hubs: store.hubs.filter(h => h.active), paymentMode: "demo", products: store.products, gifts: store.gifts });
    }
    if (pathname === "/api/site" && method === "GET") {
      const site = readData(siteKey, emptySite);
      return jsonResponse({ contact: site.contact, posts: site.posts.filter((post) => post.published) });
    }
    if (pathname === "/api/admin/login" && method === "POST") {
      const body = requestBody(init);
      if (body.accessCode !== (import.meta.env.VITE_DEMO_ADMIN_CODE || "Admin123$1")) {
        throw Object.assign(new Error("That access code is not correct."), { status: 401 });
      }
      localStorage.setItem(adminKey, "true");
      return jsonResponse({ authenticated: true });
    }
    if (pathname === "/api/admin/logout" && method === "POST") {
      localStorage.removeItem(adminKey);
      return jsonResponse(null, 204);
    }
    if (pathname === "/api/admin/session" && method === "GET") {
      requireAdmin();
      return jsonResponse({ authenticated: true });
    }
    if (pathname === "/api/admin/orders" && method === "GET") {
      requireAdmin();
      return jsonResponse(readData(storeKey, initialStore).orders);
    }
    if (pathname === "/api/orders" && method === "POST") {
      const store = readData(storeKey, initialStore);
      const order = createOrder(requestBody(init), store);
      writeData(storeKey, store);
      return jsonResponse(order, 201);
    }

    const store = readData(storeKey, initialStore);
    if (pathname.startsWith("/api/tracking/")) {
      const order = store.orders.find(o => o.trackingToken === pathname.split("/").pop());
      return jsonResponse({gc: order?.gc || ""});
    }
    if (pathname === "/api/admin/hubs" || pathname.startsWith("/api/admin/hubs/")) {
      requireAdmin();
      if (method === "GET") return jsonResponse(store.hubs);
      const hub = editHub(store, method, pathname.split("/").pop(), requestBody(init), crypto.randomUUID());
      writeData(storeKey, store);
      return jsonResponse(hub);
    }
    if (pathname.startsWith("/api/admin/orders/") && pathname.endsWith("/tracking") && method === "PUT") {
      requireAdmin();
      const order = assignTracking(store, pathname.split("/")[4], requestBody(init));
      writeData(storeKey, store);
      return jsonResponse(order);
    }
    if (pathname === "/api/admin/products" && method === "POST") {
      requireAdmin();
      const product = productFromBody(requestBody(init));
      store.products.unshift(product);
      writeData(storeKey, store);
      return jsonResponse(product, 201);
    }
    const productId = pathId(pathname, "/api/admin/products");
    if (productId && ["PUT", "DELETE"].includes(method)) {
      requireAdmin();
      const index = store.products.findIndex((product) => product.id === productId);
      if (index < 0) throw Object.assign(new Error("That rice pack could not be found."), { status: 404 });
      if (method === "DELETE") {
        store.products.splice(index, 1);
        writeData(storeKey, store);
        return jsonResponse(null, 204);
      }
      const product = productFromBody(requestBody(init), store.products[index]);
      store.products[index] = product;
      writeData(storeKey, store);
      return jsonResponse(product);
    }
    if (pathname === "/api/admin/gifts" && method === "POST") {
      requireAdmin();
      const gift = giftFromBody(requestBody(init));
      store.gifts.push(gift);
      writeData(storeKey, store);
      return jsonResponse(gift, 201);
    }
    const giftId = pathId(pathname, "/api/admin/gifts");
    if (giftId && ["PUT", "DELETE"].includes(method)) {
      requireAdmin();
      const index = store.gifts.findIndex((gift) => gift.id === giftId);
      if (index < 0) throw Object.assign(new Error("That gift could not be found."), { status: 404 });
      if (method === "DELETE") {
        store.gifts.splice(index, 1);
        writeData(storeKey, store);
        return jsonResponse(null, 204);
      }
      const gift = giftFromBody(requestBody(init), store.gifts[index]);
      store.gifts[index] = gift;
      writeData(storeKey, store);
      return jsonResponse(gift);
    }
    if (pathname === "/api/admin/site" && method === "GET") {
      requireAdmin();
      return jsonResponse(readData(siteKey, emptySite));
    }
    if (pathname === "/api/admin/site" && method === "PUT") {
      requireAdmin();
      const site = requestBody(init);
      if (!site.contact || !Array.isArray(site.posts)) throw Object.assign(new Error("Invalid homepage content."), { status: 400 });
      writeData(siteKey, site);
      return jsonResponse(site);
    }
    throw Object.assign(new Error("Demo API route not found."), { status: 404 });
  } catch (error) {
    if (error instanceof DOMException && error.name === "QuotaExceededError") {
      return jsonResponse({ error: "This browser is out of demo storage. Clear the preview data and try again." }, 507);
    }
    console.error("Browser demo API error:", error);
    return jsonResponse({ error: error.message || "The demo request failed." }, error.status ?? 500);
  }
}
