/**
 * Enrutado por hash del portal TECHNICIAN (technician.html).
 * Requirements 17.1, 17.2.
 */
import { syncSessionHeader } from "../utils/user-page.utils.js";

export const DEFAULT_VIEW = "overview";

export const HASH_VIEWS = Object.freeze({
  overview: "view-overview",
  "assigned-tickets": "view-tickets",
  "resolved-tickets": "view-tickets",
  "general-queue": "view-queue",
});

const VIEW_TITLES = Object.freeze({
  overview: "Resumen",
  "assigned-tickets": "Tickets asignados",
  "resolved-tickets": "Tickets resueltos",
  "general-queue": "Cola general",
});

const VIEW_FILTERS = Object.freeze({
  "assigned-tickets": "ALL",
  "resolved-tickets": "RESOLVED",
});

/** Resuelve un hash a { key, sectionId, title, filter }; hash desconocido → overview. */
export function resolveView(hash) {
  const raw = String(hash ?? "").replace(/^#/, "").trim();
  const key = Object.hasOwn(HASH_VIEWS, raw) ? raw : DEFAULT_VIEW;
  return {
    key,
    sectionId: HASH_VIEWS[key],
    title: VIEW_TITLES[key],
    filter: VIEW_FILTERS[key] ?? null,
  };
}

async function applyFilter(doc, filter) {
  if (!filter || typeof customElements === "undefined") return;
  await customElements.whenDefined("sd-assigned-tickets");
  doc.querySelector("sd-assigned-tickets")?.setFilter(filter);
}

/** Muestra solo la vista activa y marca su enlace. */
export function renderView(doc = document, hash = location.hash) {
  const view = resolveView(hash);
  doc.querySelectorAll("section.tech-view").forEach((section) => {
    section.hidden = section.id !== view.sectionId;
  });
  doc.querySelectorAll("a[data-view-link]").forEach((link) => {
    const active = link.getAttribute("href") === `#${view.key}`;
    link.classList.toggle("superadmin-nav-link--active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  doc.querySelectorAll("[data-view-title]").forEach((el) => {
    el.textContent = view.title;
  });
  applyFilter(doc, view.filter).catch(() => {});
  return view;
}

export function initTechnicianNav(doc = document) {
  syncSessionHeader(doc);
  renderView(doc);
  window.addEventListener("hashchange", () => renderView(doc));
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initTechnicianNav(), { once: true });
  } else {
    initTechnicianNav();
  }
}
