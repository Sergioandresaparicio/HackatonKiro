/**
 * Botones mostrar/ocultar contraseña: button.password-toggle[data-target="<id del input>"].
 */
const LABEL_SHOW = "Mostrar contraseña";
const LABEL_HIDE = "Ocultar contraseña";

function findInput(root, id) {
  if (!id) return null;
  if (typeof root.getElementById === "function") return root.getElementById(id);
  return root.querySelector(`#${CSS.escape(id)}`);
}

/** Enlaza cada toggle una sola vez (idempotente). */
export function bindPasswordToggles(root = document) {
  root.querySelectorAll("button.password-toggle[data-target]").forEach((button) => {
    if (button.dataset.toggleBound === "true") return;
    button.dataset.toggleBound = "true";
    if (!button.hasAttribute("type")) button.type = "button";
    button.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-label", LABEL_SHOW);
    button.addEventListener("click", () => {
      const input = findInput(root, button.dataset.target);
      if (!input) return;
      const reveal = input.type === "password";
      input.type = reveal ? "text" : "password";
      button.setAttribute("aria-pressed", String(reveal));
      button.setAttribute("aria-label", reveal ? LABEL_HIDE : LABEL_SHOW);
    });
  });
}
