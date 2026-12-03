// Petite boîte à outils d'interface partagée par les écrans du Lot 1.
// Aucune icône emoji : uniquement des SVG en trait, dessinés ici.
// Aucun texte n'est inventé côté écran : les messages viennent des pages.

export const ICONS = {
  back: '<path d="M15 18l-6-6 6-6"/>',
  forward: '<path d="M9 6l6 6-6 6"/>',
  arrow: '<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',
  shield: '<path d="M12 3l7 3v6c0 4.6-3 7.6-7 9-4-1.4-7-4.4-7-9V6l7-3z"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M10.9 12.1L20 3"/><path d="M17 6l2 2"/><path d="M15 8l2 2"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3z"/><path d="M20 14v1"/><path d="M14 20v1"/><path d="M20 20h1"/>',
  link: '<path d="M10.5 13.5a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4L12 5.6"/><path d="M13.5 10.5a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.5-1.5"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V5.5A2.5 2.5 0 0 1 7.5 3H15"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  refresh: '<path d="M20.5 12a8.5 8.5 0 1 1-2.5-6"/><path d="M21 4v4.5h-4.5"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  unlock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 7.5-2"/>',
  camera: '<path d="M4 8h3l1.4-2h7.2L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.4"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M21 16l-5-5-6 6"/>',
  trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
  alert: '<path d="M12 3.5l9 15.5H3z"/><path d="M12 9.5v4.5"/><path d="M12 17.2h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.8h.01"/>',
  scan: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8"/><path d="M20 8V5.5A1.5 1.5 0 0 0 18.5 4H16"/><path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20H8"/><path d="M20 16v2.5A1.5 1.5 0 0 1 18.5 20H16"/><path d="M3 12h18"/>',
  door: '<path d="M4 21h16"/><path d="M6.5 21V5a1.5 1.5 0 0 1 1.5-1.5h8A1.5 1.5 0 0 1 17.5 5v16"/><path d="M13.6 12.4h.01"/>',
  phone: '<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M11 18.6h2"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3L8 21M16 3l-2 18"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  chat: '<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
  send: '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/>'
};

const SVG_NS = "http://www.w3.org/2000/svg";

// Renvoie un <svg> prêt à insérer. `size` en pixels, couleur = currentColor.
export function icon(name, size = 20, extraClass = "") {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.7");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("class", ["sis-i", extraClass].filter(Boolean).join(" "));
  svg.innerHTML = ICONS[name] || ICONS.info;
  return svg;
}

// Place une icône dans un conteneur existant (bouton, rangée…).
export function paintIcon(host, name, size = 20) {
  if (!host) return null;
  const svg = icon(name, size);
  host.replaceChildren(svg);
  return svg;
}

// Remplit tous les <span data-icon="nom"> de la page.
export function hydrateIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach((host) => {
    paintIcon(host, host.dataset.icon, Number(host.dataset.iconSize) || 20);
  });
}

// Copie un texte, avec un repli quand l'API presse-papiers est absente
// (WebView ancien). Renvoie true si la copie a réussi.
export async function copyText(text) {
  const value = String(text || "");
  if (!value) return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch (e) {
    // on tente le repli ci-dessous
  }
  try {
    const area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch (e) {
    return false;
  }
}

// Message court en bas de l'écran. `kind` : "ok" (défaut) ou "err".
let toastTimer = 0;
export function toast(message, kind = "ok") {
  let node = document.getElementById("sisToast");
  if (!node) {
    node = document.createElement("div");
    node.id = "sisToast";
    node.className = "sis-toast";
    node.setAttribute("role", "status");
    node.setAttribute("aria-live", "polite");
    document.body.appendChild(node);
  }
  node.textContent = message;
  node.style.background = kind === "err" ? "var(--sis-alert)" : "var(--sis-chalk)";
  node.style.color = kind === "err" ? "#FFFFFF" : "var(--sis-bg)";
  void node.offsetWidth;
  node.classList.add("is-on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove("is-on"), 3200);
}

// Date lisible en français simple : « 3 décembre 2026 ».
export function formatDate(iso) {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

// Le code de vérification arrive sous la forme « A1B2 C3D4 … ».
// On l'affiche en cases pour qu'il se lise et se recopie facilement.
export function codeGroups(code) {
  return String(code || "").trim().toUpperCase().split(/\s+/).filter(Boolean);
}

// Normalise ce que l'user recopie : espaces, tirets, minuscules.
export function normalizeCodeInput(value) {
  return String(value || "").replace(/[^a-z0-9]/gi, "").toUpperCase();
}

// Petit raccourci DOM : h("p", {class: "x"}, "texte").
export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key === "html") node.innerHTML = value;
    else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else node.setAttribute(key, String(value));
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

// Ligne « icône + titre + sous-titre », utilisée par les listes.
export function listRow({ iconName, title, meta, onClick, href }) {
  const node = href ? h("a", { class: "sis-row", href }) : h(onClick ? "button" : "div", { class: "sis-row", type: onClick ? "button" : null });
  const badge = h("span", { class: "sis-row__icon" });
  paintIcon(badge, iconName, 19);
  const text = h("span", { class: "sis-row__text" },
    h("span", { class: "sis-row__title", text: title }),
    meta ? h("span", { class: "sis-row__meta", text: meta }) : null
  );
  node.append(badge, text);
  if (onClick) node.addEventListener("click", onClick);
  return node;
}

// Ombre discrète sous la barre du haut dès qu'on fait défiler la page.
export function watchScroll() {
  const top = document.querySelector(".sis-top");
  if (!top) return;
  const update = () => top.classList.toggle("is-scrolled", window.scrollY > 4);
  window.addEventListener("scroll", update, { passive: true });
  update();
}

hydrateIcons();
