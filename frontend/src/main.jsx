import React from "react";
import { createRoot } from "react-dom/client";
import { demoFetch } from "./demoApi.js";

const path = location.pathname.replace(/\/+$/, "") || "/";
const root = document.getElementById("root");
const demoMode = import.meta.env.VITE_DEMO_MODE === "true" || (import.meta.env.PROD && import.meta.env.VITE_DEMO_MODE !== "false");
if (demoMode) {
  const browserFetch = window.fetch.bind(window);
  window.fetch = (input, options) => {
    const requestUrl = new URL(typeof input === "string" || input instanceof URL ? input : input.url, location.href);
    if (requestUrl.origin === location.origin && requestUrl.pathname.startsWith("/api/")) {
      return demoFetch(requestUrl, options);
    }
    return browserFetch(input, options);
  };
  const notice = document.createElement("aside");
  notice.textContent = "CLIENT PREVIEW · Demo edits and orders stay in this browser. Please use test details only.";
  notice.setAttribute("role", "note");
  notice.style.cssText = "position:sticky;top:0;z-index:1000;padding:9px 16px;background:#321d17;color:#fff6ec;text-align:center;font:600 12px/1.5 'DM Sans',sans-serif;letter-spacing:.03em";
  document.body.prepend(notice);
}
const shop = path === "/shop";
const demo = shop || path === "/demo" || path === "/admin";
const fonts = document.createElement("link");
fonts.rel = "stylesheet";
fonts.href = "https://fonts.googleapis.com/css2?family=" + (demo
  ? "DM+Sans:wght@400;500;600;700&family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&display=swap"
  : "Google+Sans:ital,opsz,wght@0,17..18,400..700;1,17..18,400..700&family=Cormorant+Garamond:ital,wght@0,300..700;1,300..700&display=swap");
document.head.append(fonts);

if (demo) {
  document.title = shop ? "Shop rice | Uzhavan by Saravana Rice" : "Ulavan Rice — Good rice. Good roots.";
  document.querySelector('meta[name="description"]').content = "Traditional South Indian rice, thoughtfully sourced. Every qualifying order helps support the people who grow it.";
  Promise.all([import("./App.jsx"), import("./styles.css")]).then(([{ default: App }]) => {
    createRoot(root).render(<React.StrictMode><App /></React.StrictMode>);
  });
} else {
  import("./company/index.js").then(({ renderCompany }) => renderCompany(root, path));
}
