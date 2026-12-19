/**
 * Shell de las páginas autenticadas: guard de sesión/rol, sidebar, logout global
 * y botón de cambio de clave voluntario.
 * Requirements 7.1–7.8, 10.1, 10.2.
 *
 * No accede al DOM en el nivel superior del módulo para poder importarse en Node.
 */
import { SESSION_KEYS } from "../config/api.config.js";
import { syncSessionHeader, bindLogout } from "../utils/user-page.utils.js";

const SMALL_SCREEN_QUERY = "(max-width: 959.98px)";

/** Única clasificación de rol del frontend. */
export function homeForRole(role) {
  const r = String(role ?? "").trim().toUpperCase();
  if (r === "ADMIN" || r === "SUPERADMIN") return "superadmin.html";
  if (r === "TECHNICIAN" || r === "TECH" || r === "TECNICO") return "technician.html";
  return "user.html";
}

const PORTAL_BY_HOME = Object.freeze({
  "superadmin.html": "admin",
  "technician.html": "technician",
  "user.html": "user",
});

/** Portal ("admin" | "technician" | "user") derivado de homeForRole(). */
export function portalForRole(role) {
  return PORTAL_BY_HOME[homeForRole(role)];
}

/** `/` y cualquier ruta terminada en `/index.html` son públicas. */
export function isPublicPath(pathname) {
  const path = String(pathname ?? "");
  return path === "/" || path === "" || path.endsWith("/index.html");
}

/** Redirige si no hay sesión o si el portal de la página no corresponde al rol. */
export function enforceSessionGuard(doc = document) {
  if (isPublicPath(location.pathname)) return true;
  const token = sessionStorage.getItem(SESSION_KEYS.token);
  if (!token) {
    location.replace("./index.html");
    return false;
  }
  const role = sessionStorage.getItem(SESSION_KEYS.role);
  const portal = doc.body?.dataset.portal;
  if (portal && portal !== portalForRole(role)) {
    location.replace("./" + homeForRole(role));
    return false;
  }
  return true;
}

/** Toggle del sidebar con backdrop, Escape y cierre al navegar en pantallas pequeñas. */
export function initSidebar(doc = document) {
  const sidebar = doc.querySelector("[data-sidebar]");
  const toggles = [...doc.querySelectorAll("[data-sidebar-toggle]")];
  const backdrop = doc.querySelector("[data-sidebar-backdrop]");
  if (!sidebar || toggles.length === 0) return;
  if (sidebar.dataset.sidebarBound === "true") return;
  sidebar.dataset.sidebarBound = "true";

  const isOpen = () => sidebar.classList.contains("is-open");
  const setOpen = (open) => {
    sidebar.classList.toggle("is-open", open);
    doc.body.classList.toggle("sidebar-open", open);
    toggles.forEach((btn) => btn.setAttribute("aria-expanded", String(open)));
    if (backdrop) backdrop.hidden = !open;
  };

  setOpen(false);
  toggles.forEach((btn) => btn.addEventListener("click", () => setOpen(!isOpen())));
  backdrop?.addEventListener("click", () => setOpen(false));
  doc.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isOpen()) {
      setOpen(false);
      toggles[0]?.focus();
    }
  });
  sidebar.addEventListener("click", (event) => {
    const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!link) return;
    const small = typeof matchMedia === "function" && matchMedia(SMALL_SCREEN_QUERY).matches;
    if (small) setOpen(false);
  });
}

/** Añade el botón #header-change-pwd-btn que abre <sd-change-password-modal> voluntario. */
export function injectChangePasswordButton(doc = document) {
  const userBox = doc.querySelector(".app-header__user");
  if (!userBox || doc.querySelector("#header-change-pwd-btn")) return;

  const button = doc.createElement("button");
  button.type = "button";
  button.id = "header-change-pwd-btn";
  button.className = "btn btn--ghost btn--sm";
  button.textContent = "Cambiar clave";
  userBox.prepend(button);

  button.addEventListener("click", async () => {
    if (button.disabled) return;
    button.disabled = true;
    button.removeAttribute("title");
    try {
      await import("../components/change-password-modal.js");
      let modal = doc.querySelector("sd-change-password-modal");
      if (!modal) {
        modal = doc.createElement("sd-change-password-modal");
        doc.body.append(modal);
      }
      await customElements.whenDefined("sd-change-password-modal");
      await modal.promptChangePassword({
        token: sessionStorage.getItem(SESSION_KEYS.token),
        username: sessionStorage.getItem(SESSION_KEYS.username),
        voluntary: true,
      });
    } catch {
      button.title = "No se pudo abrir el cambio de clave.";
    } finally {
      button.disabled = false;
    }
  });
}

/** Inicializa el shell completo de la página. */
export function initShell(doc = document) {
  if (!enforceSessionGuard(doc)) return;
  syncSessionHeader(doc);
  bindLogout(doc);
  initSidebar(doc);
  injectChangePasswordButton(doc);
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initShell(), { once: true });
  } else {
    initShell();
  }
}
