import "./updates.css";

function element(tag, text, href) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (href) node.href = href;
  return node;
}

function showContact(root, contact) {
  const phone = contact.phone;
  const call = () => element("a", phone, "tel:" + phone.replace(/[^+0-9]/g, ""));
  for (const slot of root.querySelectorAll("[data-branch]")) {
    const branch = element("div", "");
    branch.append(element("strong", "Main Branch"), element("a", "Saravana Rice Mart HQ ↗", "https://share.google/pZi0mHlqqvdZlOoQQ"));
    if (contact.address) branch.append(element("span", contact.address));
    if (phone) branch.append(call());
    if (contact.email) branch.append(element("a", contact.email, "mailto:" + contact.email));
    slot.replaceChildren(branch);
    if (phone) for (const label of ["B2B", "Drumstick supply", "Exports"]) {
      const group = element("div", "");
      group.append(element("strong", label), call());
      slot.append(group);
    }
  }
  if (phone) for (const line of root.querySelectorAll("[data-call]")) {
    line.hidden = false;
    line.replaceChildren("Call us on ", call());
  }
  const social = root.querySelector("[data-social]");
  for (const name of ["Instagram", "Facebook", "YouTube"]) {
    const href = contact[name.toLowerCase()];
    if (!href) continue;
    const link = element("a", name, href);
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    social.hidden = false;
    social.append(link);
  }
  if (contact.credit) root.querySelector("[data-credit]").textContent = " by " + contact.credit;
}

export async function renderUpdates(root) {
  const section = root.querySelector("[data-updates]");
  showContact(root, {});
  let posts = [];
  let unavailable = false;
  try {
    const response = await fetch("/api/site", {cache:"no-store"});
    if (!response.ok) throw Error();
    const site = await response.json();
    showContact(root, site.contact);
    posts = site.posts.sort((a,b) => b.date.localeCompare(a.date));
  } catch { unavailable = true; }
  if (!section) return;
  const kind = section.dataset.updates;
  const home = kind === "all";
  const heading = home ? "Events, news & articles" : kind === "event" ? "Events" : "News & articles";
  section.append(element("h" + (home ? "2" : "1"), heading));
  const list = element("div", "");
  list.className = "updates-list";
  const entries = posts.filter(post => home || post.type === kind);
  if (!entries.length) list.append(element("p", unavailable ? "Updates are temporarily unavailable." : "Check back for the latest from Uzhavan."));
  for (const post of entries.slice(0, home ? 3 : entries.length)) {
    const card = element("details", "");
    const title = element("summary", "");
    const date = new Date(post.date + "T00:00:00").toLocaleDateString("en-IN", {day:"numeric",month:"short",year:"numeric"});
    title.append(element("small", (post.type === "event" ? "Event" : "News") + " · " + date), element("strong", post.title));
    card.append(title, element("p", post.body));
    list.append(card);
  }
  section.append(list);
  if (home) section.append(element("a","All events →","/events/"),element("a","All news →","/blog/"));
}
