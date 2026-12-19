/**
 * Utilidades de sesión para las páginas autenticadas.
 * Todo acceso al DOM y a sessionStorage ocurre dentro de las funciones.
 */
import { SESSION_KEYS } from "../config/api.config.js";

const ROLE_LABELS = Object.freeze({
  ADMIN: "Administrador",
  TECHNICIAN: "Técnico",
  USER: "Usuario",
});

const LOGOUT_SELECTOR = "a.superadmin-nav-link--danger, #nav-logout, [data-logout]";

/** Lee la sesión actual de sessionStorage. */
export function readSession() {
  const store = typeof sessionStorage !== "undefined" ? sessionStorage : null;
  const get = (key) => store?.getItem(key) ?? null;
  let user = null;
  const raw = get(SESSION_KEYS.user);
  if (raw) {
    try {
      user = JSON.parse(raw);
    } catch {
      user = null;
    }
  }
  return {
    token: get(SESSION_KEYS.token),
    role: get(SESSION_KEYS.role),
    username: get(SESSION_KEYS.username),
    user,
  };
}

/** Hasta 2 iniciales en mayúsculas a partir de un nombre. */
export function initials(name) {
  const parts = String(name ?? "")
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean);
  if (parts.length === 0) return "";
  const letters = parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[1][0];
  return letters.toUpperCase();
}

function roleLabel(role) {
  const key = String(role ?? "").trim().toUpperCase();
  return ROLE_LABELS[key] ?? String(role ?? "");
}

/** Pinta rol, avatar y nombre de usuario en la cabecera. */
export function syncSessionHeader(doc = document) {
  const { role, username } = readSession();
  const roleEl = doc.querySelector("#header-role");
  if (roleEl) roleEl.textContent = roleLabel(role);
  const avatar = doc.querySelector("#header-avatar");
  if (avatar) {
    avatar.textContent = initials(username);
    avatar.title = username ?? "";
  }
  doc.querySelectorAll("[data-session-username]").forEach((el) => {
    el.textContent = username ?? "";
  });
}

/** Limpia la sesión en todo enlace/botón de cierre de sesión. */
export function bindLogout(doc = document) {
  doc.querySelectorAll(LOGOUT_SELECTOR).forEach((el) => {
    if (el.dataset.logoutBound === "true") return;
    el.dataset.logoutBound = "true";
    el.addEventListener("click", (event) => {
      sessionStorage.clear();
      const href = el.getAttribute("href");
      if (!href) {
        event.preventDefault();
        location.replace("./index.html");
      }
    });
  });
}

/** Inicializa cabecera y logout; devuelve la sesión. */
export function initUserPage(doc = document) {
  syncSessionHeader(doc);
  bindLogout(doc);
  return readSession();
}
