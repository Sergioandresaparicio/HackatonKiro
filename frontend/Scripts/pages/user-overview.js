/**
 * Entrada de user.html: registra <sd-user-dashboard> y completa el saludo.
 * El shell (guard, cabecera, sidebar y logout) lo inicializa modules/sidebar-toggle.js.
 * Requirements 3.3, 18.1.
 */
import "../components/user-dashboard.js";
import { readSession } from "../utils/user-page.utils.js";

function fillGreeting(doc = document) {
  const { username } = readSession();
  doc.querySelectorAll("[data-session-username]").forEach((el) => {
    if (!el.textContent.trim()) el.textContent = username ?? "";
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => fillGreeting(), { once: true });
} else {
  fillGreeting();
}
