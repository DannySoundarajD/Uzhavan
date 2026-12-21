import { renderUpdates } from "./updates.js";
import { mountShopping } from "../RiceShop.jsx";
import shell from "./shell.html?raw";
import titles from "./titles.json";
import { mountTheme } from "./theme.js";
import "./theme.css";
import "./preview.css";

const pages = import.meta.glob("./pages/*.html", { query: "?raw", import: "default" });
const aliases = new Map([["/about", "/about-us"], ["/export", "/exports"], ["/contact", "/contact-us"]]);

export async function renderCompany(root, path) {
  if (path === "/the-forest-of-flavours-that-brings-people-together") return location.replace("/blog/");
  const route = aliases.get(path) || path;
  const slug = route === "/" ? "home" : route.slice(1);
  const load = pages[`./pages/${slug}.html`];
  document.title = load ? titles[slug] : "Page not found";
  // Only bundled, static templates are inserted. The URL selects a module.
  const styles = {
    "about-us": () => import("./about.css"),
    "contact-us": () => import("./contact.css"),
    "products": () => import("./products.css"),
    "exports": () => import("./export.css"),
    "events": () => import("./events.css"),
    "cooking-method": () => import("./cooking-method.css"),
    "the-forest-of-flavours-that-brings-people-together": () => import("./blog-single.css"),
  };
  const [content] = load ? await Promise.all([load(), styles[slug]?.()]) : [ '<main id="primary" class="missing"><h1>Page not found</h1><a href="/">Return home</a></main>'];
  root.innerHTML = shell;
  root.querySelector("#content").innerHTML = content;
  if (slug === "about-us") {
    const gallery = root.querySelector(".branch-openings");
    const photos = import.meta.glob("./inaugurations/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP}", { query: "?url", import: "default" });
    const files = Object.keys(photos).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
    for (const [index, file] of files.entries()) {
      const link = document.createElement("a");
      const image = new Image();
      image.alt = "Uzhavan branch inauguration, photo " + (index + 1);
      image.loading = "lazy";
      link.href = image.src = await photos[file]();
      link.target = "_blank";
      link.rel = "noopener";
      link.append(image);
      gallery.querySelector(".opening-photos").append(link);
    }
    gallery.hidden = !files.length;
  }
  for (const link of root.querySelectorAll("#primary-menu a, #mobileNavOverlay a")) {
    if ((link.pathname.replace(/\/+$/, "") || "/") === route) {
      link.parentElement.classList.add("current-menu-item");
      link.setAttribute("aria-current", "page");
    }
  }
  root.addEventListener("submit", event => {
    event.preventDefault();
    const status = event.target.querySelector(".preview-note");
    status.textContent = "Preview complete. No information was sent or saved.";
    status.scrollIntoView({ block: "nearest" });
  });
  renderUpdates(root);
  mountShopping(root);
  mountTheme();
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
