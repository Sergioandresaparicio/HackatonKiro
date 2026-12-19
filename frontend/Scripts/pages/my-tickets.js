/**
 * Entrada de my-tickets.html: registra <sd-user-portal> en modo "my-tickets".
 * Requirements 3.3, 18.2.
 */
import "../components/user-portal.js";

const portal = document.querySelector("sd-user-portal");
if (portal && portal.getAttribute("mode") !== "my-tickets") {
  portal.setAttribute("mode", "my-tickets");
}
