import { siteRoutes } from "./site.js";
import express from "express";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const port = Number(process.env.PORT ?? 4000);
const dataDirectory = process.env.STORE_DATA_DIR || join(dirname(fileURLToPath(import.meta.url)), "data");
const dataFile = join(dataDirectory, "store.json");
const adminAccessCode = process.env.ADMIN_ACCESS_CODE ?? "Admin123$1";
if (process.env.NODE_ENV === "production" && !process.env.ADMIN_ACCESS_CODE) {
  throw new Error("Set ADMIN_ACCESS_CODE before starting the API in production.");
}
if (process.env.TRUST_PROXY === "1") {
  app.set("trust proxy", 1);
}
const adminSessionLifetime = 8 * 60 * 60 * 1000;
const adminSessions = new Map();
const loginAttempts = new Map();

const initialStore = {
  settings: {
    certificateThreshold: 2000,
  },
  products: [
    {
      id: "ponni-raw",
      name: "Ponni Raw Rice",
      description: "A familiar everyday grain with a soft bite and gentle aroma.",
      weight: "5 kg",
      price: 485,
      stock: 36,
      highlight: "Everyday favourite",
    },
    {
      id: "seeraga-samba",
      name: "Seeraga Samba",
      description: "Small-grain rice with a fragrant finish, made for a special biryani.",
      weight: "5 kg",
      price: 845,
      stock: 22,
      highlight: "For the feast",
    },
    {
      id: "red-matta",
      name: "Red Matta Rice",
      description: "A hearty red-husk grain with a pleasantly earthy character.",
      weight: "5 kg",
      price: 585,
      stock: 18,
      highlight: "Earthy & hearty",
    },
    {
      id: "sona-masuri",
      name: "Sona Masuri",
      description: "Light, tender grains that sit beautifully beside a weekday meal.",
      weight: "10 kg",
      price: 875,
      stock: 27,
      highlight: "A family staple",
    },
  ],
  gifts: [
    {
      id: "recipe-cards",
      name: "Tamil kitchen recipe cards",
      description: "A small set of everyday recipes to keep close to the stove.",
      minimumSpend: 1500,
      active: true,
    },
    {
      id: "market-tote",
      name: "Reusable market tote",
      description: "A sturdy carry-all for your next market morning.",
      minimumSpend: 2800,
      active: true,
    },
  ],
  orders: [],
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function requireText(value, label, maxLength = 120) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw new HttpError(400, `${label} is required and must be ${maxLength} characters or fewer.`);
  }
  return value.trim();
}

function requireNumber(value, label, { minimum = 0, maximum = Number.MAX_SAFE_INTEGER } = {}) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < minimum || parsed > maximum) {
    throw new HttpError(400, `${label} must be between ${minimum} and ${maximum}.`);
  }
  return parsed;
}

function requireWholeNumber(value, label, options) {
  const parsed = requireNumber(value, label, options);
  if (!Number.isInteger(parsed)) {
    throw new HttpError(400, `${label} must be a whole number.`);
  }
  return parsed;
}

async function saveStore(nextStore) {
  await mkdir(dirname(dataFile), { recursive: true });
  await writeFile(dataFile, `${JSON.stringify(nextStore, null, 2)}\n`, "utf8");
}

async function loadStore() {
  try {
    const saved = await readFile(dataFile, "utf8");
    const parsed = JSON.parse(saved);
    if (!parsed.settings || !Array.isArray(parsed.products) || !Array.isArray(parsed.gifts) || !Array.isArray(parsed.orders)) {
      throw new Error("The saved store data is missing required collections.");
    }
    const normalized = {
      ...parsed,
      settings: {
        certificateThreshold: parsed.settings.certificateThreshold ?? initialStore.settings.certificateThreshold,
      },
      orders: parsed.orders.map((order) => {
        if (!order.certificate) return order;
        const certificate = { ...order.certificate };
        delete certificate.contribution;
        delete certificate.contributionPercent;
        return { ...order, certificate };
      }),
    };
    if (JSON.stringify(parsed) !== JSON.stringify(normalized)) {
      await saveStore(normalized);
    }
    return normalized;
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
    await saveStore(initialStore);
    return structuredClone(initialStore);
  }
}

let store;
let mutationQueue = Promise.resolve();

function updateStore(mutator) {
  const update = mutationQueue.then(async () => {
    const nextStore = structuredClone(store);
    const result = await mutator(nextStore);
    await saveStore(nextStore);
    store = nextStore;
    return result;
  });
  mutationQueue = update.then(() => undefined, () => undefined);
  return update;
}

function publicStore(data) {
  return {
    settings: {
      certificateThreshold: data.settings.certificateThreshold,
    },
    products: data.products,
    gifts: data.gifts,
  };
}

function cookieValue(request, name) {
  const cookies = request.headers.cookie?.split(";") ?? [];
  const entry = cookies.map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(`${name}=`));
  return entry ? entry.slice(name.length + 1) : "";
}

function adminSession(request) {
  const now = Date.now();
  for (const [token, expiresAt] of adminSessions) {
    if (expiresAt <= now) adminSessions.delete(token);
  }
  const token = cookieValue(request, "ulavan_admin");
  const expiresAt = adminSessions.get(token);
  if (!expiresAt) return false;
  return true;
}

function secureCodeEquals(candidate) {
  const candidateHash = createHash("sha256").update(candidate).digest();
  const configuredHash = createHash("sha256").update(adminAccessCode).digest();
  return timingSafeEqual(candidateHash, configuredHash);
}

function loginIsBlocked(ip) {
  const now = Date.now();
  for (const [address, attempt] of loginAttempts) {
    if (attempt.resetAt <= now) loginAttempts.delete(address);
  }
  return (loginAttempts.get(ip)?.count ?? 0) >= 5;
}

function recordFailedLogin(ip) {
  const attempt = loginAttempts.get(ip);
  if (!attempt || attempt.resetAt <= Date.now()) {
    loginAttempts.set(ip, { count: 1, resetAt: Date.now() + 15 * 60 * 1000 });
    return;
  }
  attempt.count += 1;
}

function adminOnly(request, response, next) {
  if (!adminSession(request)) {
    response.status(401).json({ error: "Enter the admin access code to continue." });
    return;
  }
  next();
}

function productFromBody(body, existing = {}) {
  return {
    id: existing.id ?? randomUUID(),
    name: requireText(body.name, "Product name", 80),
    description: requireText(body.description, "Product description", 240),
    weight: requireText(body.weight, "Pack size", 40),
    price: requireWholeNumber(body.price, "Price", { minimum: 1, maximum: 1000000 }),
    stock: requireWholeNumber(body.stock, "Stock", { minimum: 0, maximum: 100000 }),
    highlight: requireText(body.highlight, "Product label", 40),
  };
}

function giftFromBody(body, existing = {}) {
  return {
    id: existing.id ?? randomUUID(),
    name: requireText(body.name, "Gift name", 80),
    description: requireText(body.description, "Gift description", 240),
    minimumSpend: requireWholeNumber(body.minimumSpend, "Minimum spend", { minimum: 1, maximum: 1000000 }),
    active: body.active === undefined ? true : body.active === true,
  };
}

app.use(siteRoutes(dataDirectory, adminOnly));
app.use(express.json({ limit: "32kb" }));

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.get("/api/store", (_request, response) => {
  response.json(publicStore(store));
});

app.get("/api/admin/session", (request, response) => {
  if (!adminSession(request)) {
    response.status(401).json({ error: "Enter the admin access code to continue." });
    return;
  }
  response.json({ authenticated: true });
});

app.post("/api/admin/login", (request, response) => {
  const ip = request.ip;
  if (loginIsBlocked(ip)) {
    response.status(429).json({ error: "Too many incorrect attempts. Please wait 15 minutes and try again." });
    return;
  }
  if (typeof request.body?.accessCode !== "string" || !secureCodeEquals(request.body.accessCode)) {
    recordFailedLogin(ip);
    response.status(401).json({ error: "That access code is not correct." });
    return;
  }
  loginAttempts.delete(ip);
  const token = randomBytes(32).toString("base64url");
  adminSessions.set(token, Date.now() + adminSessionLifetime);
  response.cookie("ulavan_admin", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/admin",
    maxAge: adminSessionLifetime,
  });
  response.json({ authenticated: true });
});

app.post("/api/admin/logout", (request, response) => {
  const token = cookieValue(request, "ulavan_admin");
  adminSessions.delete(token);
  response.clearCookie("ulavan_admin", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/admin",
  });
  response.status(204).end();
});

app.use("/api/admin", adminOnly);

app.get("/api/admin/orders", (_request, response) => {
  response.json(store.orders);
});

app.post("/api/orders", async (request, response) => {
  const customerInput = request.body?.customer ?? {};
  const customer = {
    name: requireText(customerInput.name, "Name", 100),
    phone: requireText(customerInput.phone, "Phone number", 30),
    address: requireText(customerInput.address, "Delivery address", 240),
    email: typeof customerInput.email === "string" ? customerInput.email.trim() : "",
  };
  if (customer.email.length > 160) {
    throw new HttpError(400, "Email address must be 160 characters or fewer.");
  }
  if (!/^[+()\d\s-]{7,30}$/.test(customer.phone)) {
    throw new HttpError(400, "Enter a valid phone number.");
  }
  if (customer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
    throw new HttpError(400, "Enter a valid email address.");
  }
  if (!Array.isArray(request.body?.items) || request.body.items.length === 0 || request.body.items.length > 30) {
    throw new HttpError(400, "Add at least one rice pack before placing your order.");
  }

  const order = await updateStore((next) => {
    const lines = request.body.items.map((item) => {
      if (!item || typeof item !== "object") {
        throw new HttpError(400, "Each order item must include a rice pack and quantity.");
      }
      const product = next.products.find((candidate) => candidate.id === item.productId);
      const quantity = requireWholeNumber(item.quantity, "Quantity", { minimum: 1, maximum: 100 });
      if (!product) {
        throw new HttpError(400, "One of the selected rice packs is no longer available.");
      }
      if (product.stock < quantity) {
        throw new HttpError(400, `Only ${product.stock} ${product.weight} pack(s) of ${product.name} are in stock.`);
      }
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
    const subtotal = lines.reduce((total, line) => total + line.lineTotal, 0);
    const gift = next.gifts
      .filter((candidate) => candidate.active && subtotal >= candidate.minimumSpend)
      .sort((left, right) => right.minimumSpend - left.minimumSpend)[0] ?? null;
    const certificateEligible = subtotal >= next.settings.certificateThreshold;
    const createdOrder = {
      id: `UR-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 5).toUpperCase()}`,
      createdAt: new Date().toISOString(),
      customer,
      items: lines,
      subtotal,
      total: subtotal,
      gift: gift ? { name: gift.name, description: gift.description } : null,
      certificate: certificateEligible
        ? {
            customerName: customer.name,
            orderId: null,
            issuedAt: new Date().toISOString(),
          }
        : null,
    };
    if (createdOrder.certificate) {
      createdOrder.certificate.orderId = createdOrder.id;
    }
    next.orders.unshift(createdOrder);
    return createdOrder;
  });
  response.status(201).json(order);
});

app.post("/api/admin/products", async (request, response) => {
  const product = productFromBody(request.body ?? {});
  await updateStore((next) => {
    next.products.unshift(product);
  });
  response.status(201).json(product);
});

app.put("/api/admin/products/:id", async (request, response) => {
  const product = await updateStore((next) => {
    const index = next.products.findIndex((candidate) => candidate.id === request.params.id);
    if (index < 0) {
      throw new HttpError(404, "That rice pack could not be found.");
    }
    next.products[index] = productFromBody(request.body ?? {}, next.products[index]);
    return next.products[index];
  });
  response.json(product);
});

app.delete("/api/admin/products/:id", async (request, response) => {
  await updateStore((next) => {
    const index = next.products.findIndex((candidate) => candidate.id === request.params.id);
    if (index < 0) {
      throw new HttpError(404, "That rice pack could not be found.");
    }
    next.products.splice(index, 1);
  });
  response.status(204).end();
});

app.post("/api/admin/gifts", async (request, response) => {
  const gift = giftFromBody(request.body ?? {});
  await updateStore((next) => {
    next.gifts.push(gift);
  });
  response.status(201).json(gift);
});

app.put("/api/admin/gifts/:id", async (request, response) => {
  const gift = await updateStore((next) => {
    const index = next.gifts.findIndex((candidate) => candidate.id === request.params.id);
    if (index < 0) {
      throw new HttpError(404, "That gift could not be found.");
    }
    next.gifts[index] = giftFromBody(request.body ?? {}, next.gifts[index]);
    return next.gifts[index];
  });
  response.json(gift);
});

app.delete("/api/admin/gifts/:id", async (request, response) => {
  await updateStore((next) => {
    const index = next.gifts.findIndex((candidate) => candidate.id === request.params.id);
    if (index < 0) {
      throw new HttpError(404, "That gift could not be found.");
    }
    next.gifts.splice(index, 1);
  });
  response.status(204).end();
});

app.put("/api/admin/settings", async (request, response) => {
  const settings = {
    certificateThreshold: requireWholeNumber(request.body?.certificateThreshold, "Certificate minimum spend", {
      minimum: 1,
      maximum: 1000000,
    }),
  };
  await updateStore((next) => {
    next.settings = settings;
  });
  response.json(settings);
});

app.use((error, _request, response, _next) => {
  if (error instanceof HttpError) {
    response.status(error.status).json({ error: error.message });
    return;
  }
  if (error instanceof SyntaxError && "body" in error) {
    response.status(400).json({ error: "The request body must be valid JSON." });
    return;
  }
  console.error(error);
  response.status(500).json({ error: "The request could not be completed. Please try again." });
});

store = await loadStore();
app.listen(port, () => {
  console.log(`Ulavan Rice API listening on http://localhost:${port}`);
});
