/**
 * Entrada de create-ticket.html: registra <sd-user-portal> en modo "create-ticket".
 * Requirements 3.3, 18.2.
 */
import "../components/user-portal.js";

const portal = document.querySelector("sd-user-portal");
if (portal && portal.getAttribute("mode") !== "create-ticket") {
  portal.setAttribute("mode", "create-ticket");
}
