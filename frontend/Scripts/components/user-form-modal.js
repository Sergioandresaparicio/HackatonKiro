/**
 * <sd-user-form-modal>: dialog.modal de alta de usuario con rol y permisos adicionales.
 * Expone `open()` y `close()`; emite `user-created` con el usuario creado.
 * Requirements 12.5, 12.6, 12.7, 12.9, 12.10, 20, 21.
 */
import { attachStyles, escapeHtml } from "../utils/shadow-styles.js";
import { createUser } from "../services/user.service.js";
import { listAssignableRoles } from "../services/role.service.js";
import { listPermissions } from "../services/permission.service.js";
import { validateNewUser, USERNAME_MAX } from "../validators/new-user.validator.js";
import { MESSAGES } from "../constants/messages.es.js";
import { USERS_MESSAGES, roleLabel } from "../constants/messages.users.es.js";

const VISIBILITY_ICON = new URL("../../Assets/Icons/icon-visibility.svg", import.meta.url).href;
const FIELDS = ["username", "email", "password", "confirmPassword", "role"];
const DEFAULT_ROLE = "USER";

const upper = (value) => String(value ?? "").trim().toUpperCase();

class SdUserFormModal extends HTMLElement {
  #root = null;
  #ready = null;
  #requestId = 0;
  #timers = new Set();
  #busy = false;
  #dialog = null;
  #form = null;
  #opener = null;
  #roles = [];
  #permissions = [];
  #selectedPerms = new Set();

  async connectedCallback() {
    if (!this.#root) {
      this.#root = this.attachShadow({ mode: "open" });
      this.#ready = attachStyles(this.#root, "user-form-modal.css");
      await this.#ready;
      this.#renderShell();
      this.#bind();
    } else {
      await this.#ready;
    }
  }

  disconnectedCallback() {
    for (const id of this.#timers) clearTimeout(id);
    this.#timers.clear();
  }

  /** Abre el diálogo, reinicia el formulario y recarga roles y permisos. */
  async open() {
    await this.#ready;
    if (!this.#dialog) return;
    this.#opener = deepActiveElement();
    this.#resetForm();
    if (!this.#dialog.open) this.#dialog.showModal();
    this.#loadCatalog();
  }

  /** Cierra el diálogo salvo que haya un envío en curso. */
  close() {
    if (this.#busy || !this.#dialog?.open) return;
    this.#dialog.close();
  }

  async #loadCatalog() {
    const requestId = ++this.#requestId;
    this.#renderCatalogState("loading");
    try {
      const [roles, permissions] = await Promise.all([listAssignableRoles(), listPermissions()]);
      if (requestId !== this.#requestId) return;
      this.#roles = roles;
      this.#permissions = permissions;
      if (!roles.length) {
        this.#renderCatalogState("empty", "No hay roles asignables disponibles.");
        return;
      }
      this.#renderCatalog();
      this.#renderCatalogState("data");
      this.#focusFirst();
    } catch (err) {
      if (requestId !== this.#requestId) return;
      this.#renderCatalogState("error", err?.message || MESSAGES.errors.unknown);
    }
  }

  #renderShell() {
    const L = USERS_MESSAGES.labels;
    this.#root.insertAdjacentHTML(
      "beforeend",
      `<dialog class="modal sd-dialog" aria-labelledby="ufm-title">
        <form class="ufm-form" novalidate>
          <header class="sd-dialog__header">
            <h2 class="sd-dialog__title" id="ufm-title">${escapeHtml(USERS_MESSAGES.newUserTitle)}</h2>
            <button type="button" class="btn btn--ghost btn--icon" data-action="cancel" aria-label="${escapeHtml(MESSAGES.common.close)}">✕</button>
          </header>
          <div class="sd-dialog__body">
            <p class="notice notice--error" role="alert" data-general-error></p>
            <div data-region="catalog" aria-live="polite"></div>
            <div data-region="fields" hidden>
              <div class="form-grid">
                ${field("username", L.username, `<input class="field__input" id="ufm-username" name="username" type="text" autocomplete="off" maxlength="${escapeHtml(USERNAME_MAX)}" required aria-describedby="ufm-username-error">`)}
                ${field("email", L.email, `<input class="field__input" id="ufm-email" name="email" type="email" autocomplete="off" required aria-describedby="ufm-email-error">`)}
                ${field("password", L.password, passwordInput("password"))}
                ${field("confirmPassword", "Confirmar contraseña", passwordInput("confirmPassword"))}
                ${field("role", L.role, `<select class="field__input" id="ufm-role" name="role" required aria-describedby="ufm-role-error"></select>`)}
                <div class="field field--full">
                  <label class="checkbox">
                    <input type="checkbox" name="mustChangePassword" checked>
                    <span>${escapeHtml(L.mustChangePassword)} en el primer ingreso</span>
                  </label>
                </div>
              </div>
              <h3 class="ufm-section-title" id="ufm-perms-title">${escapeHtml(L.permissions)}</h3>
              <fieldset class="perm-grid" aria-labelledby="ufm-perms-title" data-perms></fieldset>
              <p class="perm-hidden-note" data-perm-note hidden></p>
              <p class="field__hint" data-perm-empty hidden>No hay permisos adicionales disponibles para este rol.</p>
            </div>
          </div>
          <footer class="sd-dialog__footer">
            <button type="button" class="btn btn--secondary" data-action="cancel">${escapeHtml(MESSAGES.common.cancel)}</button>
            <button type="submit" class="btn btn--primary" data-submit disabled>${escapeHtml(MESSAGES.common.create)}</button>
          </footer>
        </form>
      </dialog>`,
    );
    this.#dialog = this.#root.querySelector("dialog.modal");
    this.#form = this.#dialog.querySelector("form");
  }

  #bind() {
    const dialog = this.#dialog;
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog && !this.#busy) dialog.close();
    });
    dialog.addEventListener("cancel", (e) => {
      if (this.#busy) e.preventDefault();
    });
    dialog.addEventListener("close", () => {
      this.#requestId++;
      const opener = this.#opener;
      this.#opener = null;
      if (opener?.isConnected && typeof opener.focus === "function") opener.focus();
    });
    this.#root.addEventListener("click", (e) => this.#onClick(e));
    this.#form.addEventListener("submit", (e) => {
      e.preventDefault();
      this.#submit();
    });
    this.#form.addEventListener("change", (e) => {
      const target = e.target;
      if (target.name === "role") {
        this.#renderPermissions();
      } else if (target.name === "permission") {
        if (target.checked) this.#selectedPerms.add(target.value);
        else this.#selectedPerms.delete(target.value);
      }
    });
    this.#form.addEventListener("input", (e) => {
      const name = e.target?.name;
      if (FIELDS.includes(name)) this.#setFieldError(name, "");
    });
  }

  #onClick(e) {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === "cancel") this.close();
    else if (action === "retry") this.#loadCatalog();
    else if (action === "toggle-password") {
      const input = this.#root.getElementById(btn.dataset.target);
      if (!input) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.setAttribute("aria-pressed", String(show));
      btn.setAttribute("aria-label", show ? "Ocultar contraseña" : "Mostrar contraseña");
    }
  }

  #resetForm() {
    this.#form.reset();
    this.#selectedPerms.clear();
    this.#setBusy(false);
    this.#setGeneralError("");
    for (const name of FIELDS) this.#setFieldError(name, "");
    for (const btn of this.#root.querySelectorAll('[data-action="toggle-password"]')) {
      const input = this.#root.getElementById(btn.dataset.target);
      if (input) input.type = "password";
      btn.setAttribute("aria-pressed", "false");
      btn.setAttribute("aria-label", "Mostrar contraseña");
    }
  }

  #renderCatalogState(state, message = "") {
    const region = this.#root.querySelector("[data-region='catalog']");
    const fields = this.#root.querySelector("[data-region='fields']");
    const submit = this.#root.querySelector("[data-submit]");
    const html = {
      loading: `<div class="state" aria-busy="true">${escapeHtml(MESSAGES.states.loading)}</div>`,
      empty: `<div class="state" role="status">${escapeHtml(message)}</div>`,
      error: `<div class="notice notice--error" role="alert">
          <span>${escapeHtml(message)}</span>
          <button type="button" class="btn btn--secondary btn--sm" data-action="retry">${escapeHtml(MESSAGES.states.retry)}</button>
        </div>`,
      data: "",
    }[state];
    region.innerHTML = html;
    region.hidden = state === "data";
    fields.hidden = state !== "data";
    submit.disabled = state !== "data" || this.#busy;
  }

  #renderCatalog() {
    const select = this.#form.elements.role;
    const names = this.#roles.map((r) => upper(r?.name)).filter(Boolean);
    const selected = names.includes(DEFAULT_ROLE) ? DEFAULT_ROLE : names[0] ?? "";
    select.innerHTML = names
      .map(
        (name) =>
          `<option value="${escapeHtml(name)}"${name === selected ? " selected" : ""}>${escapeHtml(roleLabel(name))}${roleLabel(name) !== name ? ` (${escapeHtml(name)})` : ""}</option>`,
      )
      .join("");
    select.value = selected;
    this.#renderPermissions();
  }

  #rolePermissions(roleName) {
    const role = this.#roles.find((r) => upper(r?.name) === upper(roleName));
    return new Set(Array.isArray(role?.permissions) ? role.permissions : []);
  }

  /** Oculta los permisos heredados del rol seleccionado y los descarta de la selección. */
  #renderPermissions() {
    const inherited = this.#rolePermissions(this.#form.elements.role.value);
    const visible = this.#permissions.filter((p) => !inherited.has(p.name));
    const hiddenCount = this.#permissions.length - visible.length;
    for (const name of [...this.#selectedPerms]) {
      if (inherited.has(name)) this.#selectedPerms.delete(name);
    }
    const grid = this.#root.querySelector("[data-perms]");
    grid.innerHTML = visible
      .map(
        (p) => `<label>
          <input type="checkbox" name="permission" value="${escapeHtml(p.name)}"${this.#selectedPerms.has(p.name) ? " checked" : ""}>
          <span>${escapeHtml(p.name)}</span>
        </label>`,
      )
      .join("");
    grid.hidden = visible.length === 0;
    this.#root.querySelector("[data-perm-empty]").hidden = visible.length !== 0;
    const note = this.#root.querySelector("[data-perm-note]");
    note.hidden = hiddenCount === 0;
    note.textContent =
      hiddenCount === 1 ? "1 permiso ya heredado del rol" : `${hiddenCount} permisos ya heredados del rol`;
  }

  async #submit() {
    if (this.#busy) return;
    const el = this.#form.elements;
    const values = {
      username: el.username.value.trim(),
      email: el.email.value.trim(),
      password: el.password.value,
      confirmPassword: el.confirmPassword.value,
      role: el.role.value,
    };
    this.#setGeneralError("");
    for (const name of FIELDS) this.#setFieldError(name, "");
    const { valid, errors } = validateNewUser(values);
    if (!values.role) errors.role = USERS_MESSAGES.validation.roleRequired;
    if (!valid || errors.role) {
      for (const [name, message] of Object.entries(errors)) this.#setFieldError(name, message);
      this.#focusField(Object.keys(errors)[0]);
      return;
    }
    const inherited = this.#rolePermissions(values.role);
    const additionalPermissions = [...this.#selectedPerms].filter((p) => !inherited.has(p));
    this.#setBusy(true);
    try {
      const created = await createUser({
        username: values.username,
        email: values.email,
        password: values.password,
        role: values.role,
        mustChangePassword: el.mustChangePassword.checked,
        additionalPermissions,
      });
      this.#setBusy(false);
      this.#dialog.close();
      this.#emit("user-created", created ?? { username: values.username });
    } catch (err) {
      this.#setBusy(false);
      this.#showSubmitError(err);
    }
  }

  #showSubmitError(err) {
    const fieldErrors = err?.fieldErrors && typeof err.fieldErrors === "object" ? err.fieldErrors : {};
    const unmapped = [];
    let first = null;
    if (err?.status === 400) {
      for (const [key, message] of Object.entries(fieldErrors)) {
        const name = key === "roles" ? "role" : key;
        if (FIELDS.includes(name)) {
          this.#setFieldError(name, String(message));
          first ??= name;
        } else {
          unmapped.push(String(message));
        }
      }
    }
    if (first && !unmapped.length) {
      this.#focusField(first);
      return;
    }
    const general =
      unmapped.join(" · ") ||
      err?.message ||
      MESSAGES.errors.byStatus[err?.status] ||
      MESSAGES.errors.unknown;
    this.#setGeneralError(general);
    if (first) this.#focusField(first);
  }

  #setBusy(busy) {
    this.#busy = busy;
    const submit = this.#root.querySelector("[data-submit]");
    const fieldsReady = !this.#root.querySelector("[data-region='fields']")?.hidden;
    submit.disabled = busy || !fieldsReady;
    submit.textContent = busy ? MESSAGES.common.saving : MESSAGES.common.create;
    for (const btn of this.#root.querySelectorAll('[data-action="cancel"]')) btn.disabled = busy;
    this.#form.setAttribute("aria-busy", String(busy));
    for (const control of this.#form.querySelectorAll("input, select")) control.disabled = busy;
  }

  #setGeneralError(message) {
    const box = this.#root.querySelector("[data-general-error]");
    if (box) box.textContent = message ?? "";
  }

  #setFieldError(name, message) {
    const box = this.#root.querySelector(`[data-error-for="${name}"]`);
    if (!box) return;
    box.textContent = message ?? "";
    box.closest(".field")?.classList.toggle("field--invalid", Boolean(message));
    this.#form.elements[name]?.setAttribute("aria-invalid", message ? "true" : "false");
  }

  #focusField(name) {
    this.#form.elements[name]?.focus();
  }

  #focusFirst() {
    (this.#dialog.querySelector("[autofocus]") ?? this.#form.elements.username)?.focus();
  }

  #emit(name, detail) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }
}

function field(name, label, control) {
  return `<div class="field">
    <label class="field__label" for="ufm-${escapeHtml(name)}">${escapeHtml(label)}</label>
    ${control}
    <p class="field__error" id="ufm-${escapeHtml(name)}-error" data-error-for="${escapeHtml(name)}"></p>
  </div>`;
}

function passwordInput(name) {
  const id = `ufm-${name}`;
  return `<div class="toolbar" style="margin:0;flex-wrap:nowrap">
    <input class="field__input" style="flex:1;min-width:0" id="${escapeHtml(id)}" name="${escapeHtml(name)}" type="password" autocomplete="new-password" required aria-describedby="${escapeHtml(id)}-error">
    <button type="button" class="btn btn--ghost btn--icon" data-action="toggle-password" data-target="${escapeHtml(id)}" aria-pressed="false" aria-label="Mostrar contraseña">
      <img src="${escapeHtml(VISIBILITY_ICON)}" alt="" width="18" height="18">
    </button>
  </div>`;
}

/** Elemento enfocado atravesando Shadow DOM (para devolver el foco al cerrar). */
function deepActiveElement() {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

if (!customElements.get("sd-user-form-modal")) customElements.define("sd-user-form-modal", SdUserFormModal);

export { SdUserFormModal };
