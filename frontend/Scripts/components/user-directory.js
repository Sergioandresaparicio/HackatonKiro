/**
 * <sd-user-directory>: directorio de usuarios finales (rol distinto de ADMIN y TECHNICIAN).
 * Editar (#edit-dialog), restablecer clave (#reset-dialog) y eliminar (#confirm-dialog).
 * Requirements 13.1–13.7, 8.3, 20, 21.
 */
import { attachStyles, escapeHtml } from "../utils/shadow-styles.js";
import {
  listUsers,
  updateUser,
  deleteUser,
  resetUserPassword,
  getUserPermissions,
} from "../services/user.service.js";
import { listAssignableRoles } from "../services/role.service.js";
import { toUserViews } from "../mappers/user-view.mapper.js";
import { PASSWORD_PATTERN, validateEmail, validatePassword } from "../validators/new-user.validator.js";
import { USERS_MESSAGES as M } from "../constants/messages.users.es.js";

/** Roles excluidos del directorio (administradores y técnicos, con sus alias). */
const EXCLUDED_ROLES = new Set(["ADMIN", "SUPERADMIN", "TECHNICIAN", "TECH", "TECNICO"]);
const SUCCESS_TIMEOUT_MS = 4000;
const DEFAULT_TEMP_PASSWORD = "Temporal123!";

const STATUS_BADGE = Object.freeze({
  Activo: "badge--resolved",
  Bloqueado: "badge--priority-critica",
  Deshabilitado: "badge--closed",
});

const TEMPLATE = `
  <div class="toolbar">
    <label class="sr-only" for="ud-search">${escapeHtml(M.search)}</label>
    <input id="ud-search" class="search" type="search" placeholder="${escapeHtml(M.search)}" autocomplete="off">
    <span class="toolbar__spacer"></span>
  </div>
  <p class="notice notice--success" data-region="notice" role="status"></p>
  <section data-region="content" aria-live="polite"></section>

  <dialog id="confirm-dialog" class="sd-dialog" aria-labelledby="confirm-dialog-title">
    <form method="dialog" data-form="confirm" novalidate>
      <header class="sd-dialog__header">
        <h2 id="confirm-dialog-title" class="sd-dialog__title">${escapeHtml(M.deleteTitle)}</h2>
      </header>
      <div class="sd-dialog__body">
        <p data-slot="confirm-question"></p>
        <p>${escapeHtml(M.confirm.deleteBody)}</p>
        <p class="notice notice--error" data-error="confirm" role="alert"></p>
      </div>
      <footer class="sd-dialog__footer">
        <button type="button" class="btn btn--secondary" data-action="close-dialog" autofocus>Cancelar</button>
        <button type="submit" class="btn btn--danger" data-submit>Eliminar</button>
      </footer>
    </form>
  </dialog>

  <dialog id="edit-dialog" class="sd-dialog" aria-labelledby="edit-dialog-title">
    <form data-form="edit" novalidate>
      <header class="sd-dialog__header">
        <h2 id="edit-dialog-title" class="sd-dialog__title">${escapeHtml(M.editUserTitle)}</h2>
      </header>
      <div class="sd-dialog__body">
        <p><span class="ud-username" data-slot="edit-username"></span></p>
        <p class="notice notice--error" data-error="edit" role="alert"></p>
        <div class="form-grid">
          <div class="field field--full">
            <label class="field__label" for="edit-email">${escapeHtml(M.labels.email)}</label>
            <input id="edit-email" name="email" class="field__input" type="email" autocomplete="off"
              required aria-describedby="edit-email-error" autofocus>
            <p id="edit-email-error" class="field__error" data-error-for="email" role="alert"></p>
          </div>
          <div class="field field--full">
            <label class="field__label" for="edit-role">${escapeHtml(M.labels.role)}</label>
            <select id="edit-role" name="role" class="field__input" required aria-describedby="edit-role-error"></select>
            <p id="edit-role-error" class="field__error" data-error-for="role" role="alert"></p>
          </div>
          <div class="field field--full">
            <label class="field__label" for="edit-password">Nueva contraseña (opcional)</label>
            <input id="edit-password" name="password" class="field__input" type="password"
              autocomplete="new-password" aria-describedby="edit-password-hint edit-password-error">
            <p id="edit-password-hint" class="field__hint">${escapeHtml(M.validation.passwordRule)}</p>
            <p id="edit-password-error" class="field__error" data-error-for="password" role="alert"></p>
          </div>
          <div class="field">
            <label class="checkbox"><input type="checkbox" name="locked"> ${escapeHtml(M.labels.locked)}</label>
          </div>
          <div class="field">
            <label class="checkbox"><input type="checkbox" name="disabled"> ${escapeHtml(M.labels.disabled)}</label>
          </div>
          <div class="field field--full">
            <span class="field__label" id="edit-perms-label">Permisos efectivos</span>
            <div data-region="perms" aria-labelledby="edit-perms-label" aria-live="polite"></div>
          </div>
        </div>
      </div>
      <footer class="sd-dialog__footer">
        <button type="button" class="btn btn--secondary" data-action="close-dialog">Cancelar</button>
        <button type="submit" class="btn btn--primary" data-submit>Guardar cambios</button>
      </footer>
    </form>
  </dialog>

  <dialog id="reset-dialog" class="sd-dialog" aria-labelledby="reset-dialog-title">
    <form data-form="reset" novalidate>
      <header class="sd-dialog__header">
        <h2 id="reset-dialog-title" class="sd-dialog__title">${escapeHtml(M.resetPasswordTitle)}</h2>
      </header>
      <div class="sd-dialog__body">
        <p><span class="ud-username" data-slot="reset-username"></span></p>
        <div data-region="reset-form">
          <p>${escapeHtml(M.confirm.resetBody)}</p>
          <div class="field">
            <label class="field__label" for="reset-password">${escapeHtml(M.labels.temporaryPassword)}</label>
            <input id="reset-password" name="temporaryPassword" class="field__input" type="text"
              autocomplete="off" placeholder="${escapeHtml(DEFAULT_TEMP_PASSWORD)}"
              aria-describedby="reset-password-hint reset-password-error" autofocus>
            <p id="reset-password-hint" class="field__hint">Si lo dejas vacío se usará la clave temporal por defecto.</p>
            <p id="reset-password-error" class="field__error" data-error-for="temporaryPassword" role="alert"></p>
          </div>
        </div>
        <div data-region="reset-result" hidden>
          <p role="status">${escapeHtml(M.success.passwordReset)}</p>
          <p>${escapeHtml(M.temporaryPasswordLabel)}</p>
          <code class="temp-password" data-slot="temp-password"></code>
          <p class="field__hint" data-slot="must-change"></p>
        </div>
        <p class="notice notice--error" data-error="reset" role="alert"></p>
      </div>
      <footer class="sd-dialog__footer">
        <button type="button" class="btn btn--secondary" data-action="close-dialog" data-slot="reset-cancel">Cancelar</button>
        <button type="submit" class="btn btn--primary" data-submit>Restablecer</button>
      </footer>
    </form>
  </dialog>
`;

class SdUserDirectory extends HTMLElement {
  #root = null;
  #ready = null;
  #requestId = 0;
  #permsRequestId = 0;
  #timers = new Set();
  #busy = false;
  #users = [];
  #roles = [];
  #query = "";
  #current = null;
  #trigger = null;
  #resetDone = false;

  async connectedCallback() {
    if (!this.#root) {
      this.#root = this.attachShadow({ mode: "open" });
      this.#ready = attachStyles(this.#root, "user-directory.css");
      await this.#ready;
      this.#root.insertAdjacentHTML("beforeend", TEMPLATE);
      this.#root.addEventListener("click", (e) => this.#onClick(e));
      this.#root.addEventListener("submit", (e) => this.#onSubmit(e));
      this.#root.querySelector("#ud-search").addEventListener("input", (e) => {
        this.#query = e.target.value.trim().toLowerCase();
        this.#renderTable();
      });
      for (const dialog of this.#root.querySelectorAll("dialog")) this.#bindDialog(dialog);
    }
    await this.#ready;
    this.load();
  }

  disconnectedCallback() {
    for (const id of this.#timers) clearTimeout(id);
    this.#timers.clear();
  }

  /** Recarga usuarios y catálogo de roles asignables. */
  async load() {
    const requestId = ++this.#requestId;
    this.#renderState("loading");
    try {
      const [users, roles] = await Promise.all([
        listUsers(),
        listAssignableRoles().catch(() => []),
      ]);
      if (requestId !== this.#requestId) return;
      this.#roles = Array.isArray(roles) ? roles : [];
      this.#users = toUserViews(users, this.#roles).filter((u) => !EXCLUDED_ROLES.has(u.role));
      this.#renderTable();
    } catch (err) {
      if (requestId !== this.#requestId) return;
      this.#renderState("error", err?.message || "No se pudo cargar el directorio de usuarios.");
    }
  }

  // ---------- Render ----------

  #content() {
    return this.#root.querySelector("[data-region='content']");
  }

  #renderState(state, message = "") {
    const html = {
      loading: `<div class="state" aria-busy="true">Cargando...</div>`,
      empty: `<div class="state" role="status">${escapeHtml(message)}</div>`,
      error: `<div class="notice notice--error" role="alert">${escapeHtml(message)}
        <button type="button" class="btn btn--secondary btn--sm" data-action="retry">Reintentar</button></div>`,
    }[state];
    this.#content().innerHTML = html;
  }

  #renderTable() {
    if (!this.#users.length) {
      this.#renderState("empty", M.empty);
      return;
    }
    const q = this.#query;
    const rows = q
      ? this.#users.filter(
          (u) => u.username.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
        )
      : this.#users;
    if (!rows.length) {
      this.#renderState("empty", M.noResults);
      return;
    }
    const body = rows
      .map((u) => {
        const name = escapeHtml(u.username);
        const badge = STATUS_BADGE[u.status] ?? "";
        return `<tr data-username="${name}">
          <th scope="row"><span class="ud-username">${name}</span></th>
          <td class="ud-col-email"><span class="ud-email">${escapeHtml(u.email)}</span></td>
          <td><span class="badge">${escapeHtml(u.roleLabel)}</span></td>
          <td><span class="badge ${escapeHtml(badge)}">${escapeHtml(u.status)}</span></td>
          <td><div class="ud-actions">
            <button type="button" class="btn btn--secondary btn--sm" data-action="edit" data-id="${name}"
              aria-label="Editar a ${name}">Editar</button>
            <button type="button" class="btn btn--ghost btn--sm" data-action="reset" data-id="${name}"
              aria-label="Restablecer clave de ${name}">Restablecer clave</button>
            <button type="button" class="btn btn--danger btn--sm" data-action="delete" data-id="${name}"
              aria-label="Eliminar a ${name}">Eliminar</button>
          </div></td>
        </tr>`;
      })
      .join("");
    this.#content().innerHTML = `<div class="table-wrap">
      <table class="sd-table ud-table">
        <caption class="sr-only">${escapeHtml(M.directoryTitle)}</caption>
        <thead><tr>
          <th scope="col">${escapeHtml(M.labels.username)}</th>
          <th scope="col" class="ud-col-email">${escapeHtml(M.labels.email)}</th>
          <th scope="col">${escapeHtml(M.labels.role)}</th>
          <th scope="col">${escapeHtml(M.labels.status)}</th>
          <th scope="col" class="ud-col-actions">${escapeHtml(M.labels.actions)}</th>
        </tr></thead>
        <tbody>${body}</tbody>
      </table>
    </div>`;
  }

  #notify(message) {
    const notice = this.#root.querySelector("[data-region='notice']");
    notice.textContent = message;
    this.#later(() => {
      notice.textContent = "";
    }, SUCCESS_TIMEOUT_MS);
  }

  // ---------- Eventos ----------

  #onClick(e) {
    const button = e.target.closest("[data-action]");
    if (!button) return;
    const { action, id } = button.dataset;
    if (action === "retry") return void this.load();
    if (action === "close-dialog") {
      if (!this.#busy) button.closest("dialog")?.close();
      return;
    }
    const user = this.#users.find((u) => u.username === id);
    if (!user) return;
    this.#current = user;
    this.#trigger = button;
    if (action === "delete") this.#openConfirm(user);
    else if (action === "edit") this.#openEdit(user);
    else if (action === "reset") this.#openReset(user);
  }

  #onSubmit(e) {
    const form = e.target.closest("form[data-form]");
    if (!form) return;
    e.preventDefault();
    if (this.#busy || !this.#current) return;
    const kind = form.dataset.form;
    if (kind === "confirm") this.#submitDelete();
    else if (kind === "edit") this.#submitEdit(form);
    else if (kind === "reset") this.#submitReset(form);
  }

  // ---------- Eliminar ----------

  #openConfirm(user) {
    const dialog = this.#root.querySelector("#confirm-dialog");
    dialog.querySelector("[data-slot='confirm-question']").textContent = `¿Eliminar a ${user.username}?`;
    dialog.querySelector("[data-error='confirm']").textContent = "";
    this.#openDialog(dialog);
  }

  async #submitDelete() {
    const dialog = this.#root.querySelector("#confirm-dialog");
    const errorBox = dialog.querySelector("[data-error='confirm']");
    const username = this.#current.username;
    errorBox.textContent = "";
    await this.#withBusy(dialog, async () => {
      try {
        await deleteUser(username);
        this.#users = this.#users.filter((u) => u.username !== username);
        this.#busy = false;
        dialog.close();
        this.#renderTable();
        this.#notify(M.success.deleted);
      } catch (err) {
        errorBox.textContent = err?.message || "No se pudo eliminar el usuario.";
      }
    });
  }

  // ---------- Editar ----------

  #openEdit(user) {
    const dialog = this.#root.querySelector("#edit-dialog");
    const form = dialog.querySelector("form");
    form.reset();
    this.#clearErrors(dialog);
    dialog.querySelector("[data-slot='edit-username']").textContent = user.username;
    form.elements.email.value = user.email;
    form.elements.locked.checked = user.locked;
    form.elements.disabled.checked = user.disabled;
    this.#fillRoles(form.elements.role, user.role);
    this.#openDialog(dialog);
    this.#loadPermissions(user.username);
  }

  #fillRoles(select, currentRole) {
    const names = this.#roles
      .map((r) => String(r?.name ?? "").trim().toUpperCase())
      .filter((n) => n && n !== "ADMIN");
    if (currentRole && currentRole !== "ADMIN" && !names.includes(currentRole)) names.unshift(currentRole);
    select.innerHTML =
      `<option value="">${escapeHtml(M.labels.selectRole)}</option>` +
      names.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join("");
    select.value = names.includes(currentRole) ? currentRole : "";
  }

  async #loadPermissions(username) {
    const requestId = ++this.#permsRequestId;
    const region = this.#root.querySelector("#edit-dialog [data-region='perms']");
    region.innerHTML = `<div class="state" aria-busy="true">Cargando...</div>`;
    try {
      const data = await getUserPermissions(username);
      if (requestId !== this.#permsRequestId) return;
      const perms = Array.isArray(data?.effectivePermissions) ? data.effectivePermissions : [];
      region.innerHTML = `<ul class="perm-chips">${perms
        .map((p) => `<li class="chip">${escapeHtml(p)}</li>`)
        .join("")}</ul>`;
    } catch (err) {
      if (requestId !== this.#permsRequestId) return;
      region.innerHTML = `<div class="notice notice--error" role="alert">${escapeHtml(
        err?.message || "No se pudieron cargar los permisos.",
      )} <button type="button" class="btn btn--secondary btn--sm" data-action="retry-perms">Reintentar</button></div>`;
      region.querySelector("[data-action='retry-perms']").addEventListener("click", (ev) => {
        ev.stopPropagation();
        this.#loadPermissions(username);
      });
    }
  }

  async #submitEdit(form) {
    const dialog = form.closest("dialog");
    this.#clearErrors(dialog);
    const email = form.elements.email.value.trim();
    const role = form.elements.role.value.trim().toUpperCase();
    const password = form.elements.password.value;
    const errors = {};
    const emailError = validateEmail(email);
    if (emailError) errors.email = emailError;
    if (!role || role === "ADMIN") errors.role = M.validation.roleRequired;
    if (password && !PASSWORD_PATTERN.test(password)) errors.password = validatePassword(password);
    if (Object.keys(errors).length) {
      this.#showFieldErrors(dialog, errors);
      return;
    }
    const payload = {
      username: this.#current.username,
      email,
      role,
      locked: form.elements.locked.checked,
      disabled: form.elements.disabled.checked,
    };
    if (password) payload.password = password;
    await this.#withBusy(dialog, async () => {
      try {
        await updateUser(payload);
        this.#busy = false;
        dialog.close();
        this.#notify(M.success.updated);
        this.load();
      } catch (err) {
        const fieldErrors = err?.fieldErrors ?? {};
        if (err?.status === 400 && Object.keys(fieldErrors).length) {
          const shown = this.#showFieldErrors(dialog, fieldErrors);
          if (!shown) dialog.querySelector("[data-error='edit']").textContent = err.message;
        } else {
          dialog.querySelector("[data-error='edit']").textContent =
            err?.message || "No se pudo actualizar el usuario.";
        }
      }
    });
  }

  // ---------- Restablecer clave ----------

  #openReset(user) {
    const dialog = this.#root.querySelector("#reset-dialog");
    const form = dialog.querySelector("form");
    form.reset();
    this.#clearErrors(dialog);
    this.#resetDone = false;
    dialog.querySelector("[data-slot='reset-username']").textContent = user.username;
    dialog.querySelector("[data-region='reset-form']").hidden = false;
    dialog.querySelector("[data-region='reset-result']").hidden = true;
    dialog.querySelector("[data-slot='temp-password']").textContent = "";
    dialog.querySelector("[data-slot='reset-cancel']").hidden = false;
    dialog.querySelector("[data-submit]").textContent = "Restablecer";
    this.#openDialog(dialog);
  }

  async #submitReset(form) {
    const dialog = form.closest("dialog");
    if (this.#resetDone) {
      dialog.close();
      return;
    }
    this.#clearErrors(dialog);
    const temp = form.elements.temporaryPassword.value.trim();
    if (temp && !PASSWORD_PATTERN.test(temp)) {
      this.#showFieldErrors(dialog, { temporaryPassword: validatePassword(temp) });
      return;
    }
    await this.#withBusy(dialog, async () => {
      try {
        const result = await resetUserPassword(this.#current.username, temp || undefined);
        this.#resetDone = true;
        dialog.querySelector("[data-region='reset-form']").hidden = true;
        dialog.querySelector("[data-region='reset-result']").hidden = false;
        dialog.querySelector("[data-slot='temp-password']").textContent =
          result?.temporaryPassword ?? (temp || DEFAULT_TEMP_PASSWORD);
        dialog.querySelector("[data-slot='must-change']").textContent =
          result?.mustChangePassword === false
            ? ""
            : "El usuario deberá cambiar la contraseña en su próximo ingreso.";
        dialog.querySelector("[data-slot='reset-cancel']").hidden = true;
      } catch (err) {
        const fieldErrors = err?.fieldErrors ?? {};
        if (!(err?.status === 400 && this.#showFieldErrors(dialog, fieldErrors))) {
          dialog.querySelector("[data-error='reset']").textContent =
            err?.message || "No se pudo restablecer la contraseña.";
        }
      }
    });
    const submit = dialog.querySelector("[data-submit]");
    if (this.#resetDone) {
      submit.textContent = "Cerrar";
      submit.focus();
      this.load();
    }
  }

  // ---------- Utilidades de diálogo ----------

  async #withBusy(dialog, fn) {
    const submit = dialog.querySelector("[data-submit]");
    this.#busy = true;
    submit.disabled = true;
    submit.setAttribute("aria-busy", "true");
    try {
      await fn();
    } finally {
      this.#busy = false;
      submit.disabled = false;
      submit.removeAttribute("aria-busy");
    }
  }

  #clearErrors(dialog) {
    for (const el of dialog.querySelectorAll("[data-error], [data-error-for]")) el.textContent = "";
    for (const el of dialog.querySelectorAll(".field--invalid")) el.classList.remove("field--invalid");
    for (const el of dialog.querySelectorAll("[aria-invalid]")) el.removeAttribute("aria-invalid");
  }

  /** Pinta errores por campo; devuelve true si alguno tenía destino en el formulario. */
  #showFieldErrors(dialog, errors) {
    let shown = false;
    let first = null;
    for (const [field, message] of Object.entries(errors ?? {})) {
      const slot = dialog.querySelector(`[data-error-for="${CSS.escape(field)}"]`);
      if (!slot) continue;
      shown = true;
      slot.textContent = String(message ?? "");
      slot.closest(".field")?.classList.add("field--invalid");
      const input = dialog.querySelector(`[name="${CSS.escape(field)}"]`);
      input?.setAttribute("aria-invalid", "true");
      first ??= input;
    }
    first?.focus();
    return shown;
  }

  #openDialog(dialog) {
    if (!dialog.open) dialog.showModal();
    (dialog.querySelector("[autofocus]") ?? dialog.querySelector("input, select, textarea, button"))?.focus();
  }

  #bindDialog(dialog) {
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog && !this.#busy) dialog.close();
    });
    dialog.addEventListener("cancel", (e) => {
      if (this.#busy) e.preventDefault();
    });
    dialog.addEventListener("close", () => {
      if (dialog.id === "edit-dialog") this.#permsRequestId++;
      const trigger = this.#trigger;
      if (trigger?.isConnected) trigger.focus();
    });
  }

  #later(fn, ms) {
    const id = setTimeout(() => {
      this.#timers.delete(id);
      fn();
    }, ms);
    this.#timers.add(id);
  }
}

if (!customElements.get("sd-user-directory")) customElements.define("sd-user-directory", SdUserDirectory);
