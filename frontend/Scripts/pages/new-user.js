/**
 * Entrada de newuser.html: une <sd-user-list> con <sd-user-form-modal>.
 *  - `user-add-requested` (desde la lista) → abre el modal de alta.
 *  - `user-created` (desde el modal) → recarga la lista y muestra un aviso de éxito.
 */
import "../components/user-list.js";
import "../components/user-form-modal.js";

async function initNewUserPage(doc = document) {
  const list = doc.querySelector("sd-user-list");
  const form = doc.querySelector("sd-user-form-modal");
  if (!list || !form) return;

  await Promise.all([
    customElements.whenDefined("sd-user-list"),
    customElements.whenDefined("sd-user-form-modal"),
  ]);

  doc.addEventListener("user-add-requested", () => {
    form.open();
  });

  doc.addEventListener("user-created", (e) => {
    list.reload();
    list.notify(`Usuario ${e.detail?.username ?? ""} creado. Deberá cambiar su contraseña en el primer ingreso.`);
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => initNewUserPage(), { once: true });
} else {
  initNewUserPage();
}
