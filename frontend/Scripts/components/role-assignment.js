/**
 * <sd-role-assignment>: asignación de rol único y permisos adicionales por usuario,
 * más el panel de catálogo de roles y permisos. Requirements 14.1–14.8, 20, 21.
 */
import { attachStyles, escapeHtml } from "../utils/shadow-styles.js";
import { diffAccess } from "../utils/access-diff.js";
import { listUsers } from "../services/user.service.js";
import { applyAccessChanges } from "../services/access.service.js";
import {
  listRoles,
  isProtectedRole,
  createRole,
  addPermissionToRole,
  removePermissionFromRole,
} from "../services/role.service.js";
import { listPermissions, createPermission } from "../services/permission.service.js";
import { CATALOG_NAME_PATTERN, validateCatalogName } from "../validators/new-user.validator.js";
import { ACCESS_MESSAGES as M } from "../constants/messages.access.es.js";

const NOTICE_MS = 4000;
const upper = (value) => String(value ?? "").trim().toUpperCase();
const roleOf = (user) => upper(user?.role ?? user?.roles?.[0]);
const uniqueUpper = (list) => [...new Set((Array.isArray(list) ? list : []).map(upper).filter(Boolean))];

class SdRoleAssignment extends HTMLElement {
  #root = null;
  #ready = null;
  #requestId = 0;
  #timers = new Set();
  #busy = false;

  #users = [];
  #roles = [];
  #permissions = [];
  #search = "";
  #selected = "";
  #original = { role: "", permissions: [] };
  #edited = { role: "", permissions: [] };
  #pendingUsername = null;
  #catalogRole = "";
  #pendingToggles = new Set();
  #returnFocus = null;

  async connectedCallback() {
    if (!this.#root) {
      this.#root = this.attachShadow({ mode: "open" });
      this.#ready = attachStyles(this.#root, "role-assignment.css");
      this.#root.addEventListener("click", (e) => this.#onClick(e));
      this.#root.addEventListener("change", (e) => this.#onChange(e));
      this.#root.addEventListener("input", (e) => this.#onInput(e));
      this.#root.addEventListener("submit", (e) => this.#onSubmit(e));
      await this.#ready;
      this.#mountDialog();
    } else {
      await this.#ready;
    }
    this.load();
  }

  disconnectedCallback() {
    for (const id of this.#timers) clearTimeout(id);
    this.#timers.clear();
  }

  // ---------------------------------------------------------------- carga

  async load() {
    const requestId = ++this.#requestId;
    this.#renderState("loading");
    try {
      const [users, roles, permissions] = await Promise.all([listUsers(), listRoles(), listPermissions()]);
      if (requestId !== this.#requestId) return;
      this.#setUsers(users);
      this.#setRoles(roles);
      this.#permissions = uniqueUpper((permissions ?? []).map((p) => p?.name ?? p));
      if (!this.#users.some((u) => u.username === this.#selected)) {
        this.#selected = this.#users[0]?.username ?? "";
      }
      this.#resetEditor();
      if (!this.#roles.some((r) => r.name === this.#catalogRole)) this.#catalogRole = this.#roles[0]?.name ?? "";
      this.#renderLayout();
    } catch (err) {
      if (requestId !== this.#requestId) return;
      this.#renderState("error", err?.message);
    }
  }

  async #reloadUsers() {
    this.#setUsers(await listUsers());
  }

  async #reloadCatalog() {
    const [roles, permissions] = await Promise.all([listRoles(), listPermissions()]);
    this.#setRoles(roles);
    this.#permissions = uniqueUpper((permissions ?? []).map((p) => p?.name ?? p));
    if (!this.#roles.some((r) => r.name === this.#catalogRole)) this.#catalogRole = this.#roles[0]?.name ?? "";
  }

  #setUsers(users) {
    this.#users = (Array.isArray(users) ? users : [])
      .filter((u) => u && u.username)
      .sort((a, b) => String(a.username).localeCompare(String(b.username)));
  }

  #setRoles(roles) {
    this.#roles = (Array.isArray(roles) ? roles : [])
      .filter((r) => r && r.name)
      .map((r) => ({ name: upper(r.name), permissions: uniqueUpper(r.permissions) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  #userByName(username) {
    return this.#users.find((u) => u.username === username) ?? null;
  }

  #rolePermissions(roleName) {
    return this.#roles.find((r) => r.name === upper(roleName))?.permissions ?? [];
  }

  // ---------------------------------------------------------------- editor: estado

  #resetEditor() {
    const user = this.#userByName(this.#selected);
    this.#original = { role: roleOf(user), permissions: uniqueUpper(user?.additionalPermissions) };
    this.#edited = { role: this.#original.role, permissions: [...this.#original.permissions] };
  }

  /** Diff que excluye los permisos heredados del rol editado. */
  #currentDiff() {
    const inherited = new Set(this.#rolePermissions(this.#edited.role));
    const strip = (list) => list.filter((p) => !inherited.has(p));
    return diffAccess(
      { role: this.#original.role, permissions: strip(this.#original.permissions) },
      { role: this.#edited.role, permissions: strip(this.#edited.permissions) }
    );
  }

  #hasChanges() {
    return Boolean(this.#selected) && this.#currentDiff().hasChanges;
  }

  // ---------------------------------------------------------------- render

  #content() {
    let region = this.#root.querySelector("[data-region='content']");
    if (!region) {
      region = document.createElement("section");
      region.dataset.region = "content";
      region.setAttribute("aria-live", "polite");
      // Tras los <link> de estilos y antes del <dialog>.
      const links = this.#root.querySelectorAll("link");
      if (links.length) links[links.length - 1].after(region);
      else this.#root.prepend(region);
    }
    return region;
  }

  #renderState(state, message = "") {
    const html = {
      loading: `<div class="state" aria-busy="true">Cargando...</div>`,
      empty: `<div class="state" role="status">${escapeHtml(message)}</div>`,
      error: `<div class="notice notice--error" role="alert">${escapeHtml(message || "Error inesperado.")}
        <button type="button" class="btn btn--secondary btn--sm" data-action="retry">Reintentar</button></div>`,
    }[state];
    this.#content().innerHTML = html;
  }

  #renderLayout() {
    this.#content().innerHTML = `
      <div class="ra-layout">
        <section class="ra-panel" aria-labelledby="ra-users-title">
          <h2 id="ra-users-title" class="ra-panel__title">${escapeHtml(M.selectUser)}</h2>
          <label class="sr-only" for="ra-search">Buscar usuario</label>
          <input id="ra-search" class="search" type="search" placeholder="Buscar usuario..."
            autocomplete="off" value="${escapeHtml(this.#search)}">
          <ul class="ra-user-list" data-region="users" aria-label="Usuarios"></ul>
        </section>
        <section class="ra-panel ra-editor" data-region="editor" aria-labelledby="ra-editor-title"></section>
        <aside class="ra-panel ra-catalog" data-region="catalog" aria-labelledby="ra-catalog-title"></aside>
      </div>`;
    this.#renderUsers();
    this.#renderEditor();
    this.#renderCatalog();
  }

  #renderUsers() {
    const list = this.#root.querySelector("[data-region='users']");
    if (!list) return;
    if (this.#users.length === 0) {
      list.innerHTML = `<li class="state" role="status">${escapeHtml(M.emptyUsers)}</li>`;
      return;
    }
    const term = this.#search.trim().toLowerCase();
    const visible = this.#users.filter(
      (u) => !term || String(u.username).toLowerCase().includes(term) || String(u.email ?? "").toLowerCase().includes(term)
    );
    if (visible.length === 0) {
      list.innerHTML = `<li class="state" role="status">No hay usuarios que coincidan con la búsqueda.</li>`;
      return;
    }
    list.innerHTML = visible
      .map((u) => {
        const current = u.username === this.#selected ? ` aria-current="true"` : "";
        return `<li><button type="button" data-action="select-user" data-username="${escapeHtml(u.username)}"${current}>
          <span>${escapeHtml(u.username)}</span>
          <span class="ra-user-list__role">${escapeHtml(roleOf(u) || "—")}</span>
        </button></li>`;
      })
      .join("");
  }

  #renderEditor() {
    const editor = this.#root.querySelector("[data-region='editor']");
    if (!editor) return;
    if (!this.#selected) {
      editor.innerHTML = `<h2 id="ra-editor-title" class="ra-panel__title">${escapeHtml(M.assignmentTitle)}</h2>
        <p class="state" role="status">${escapeHtml(this.#users.length ? M.noUserSelected : M.emptyUsers)}</p>`;
      return;
    }
    const isProtected = isProtectedRole(this.#original.role);
    const options = this.#roles
      .filter((r) => isProtected || !isProtectedRole(r.name))
      .map((r) => r.name);
    if (this.#edited.role && !options.includes(this.#edited.role)) options.unshift(this.#edited.role);
    const optionsHtml = [
      this.#edited.role ? "" : `<option value="" selected disabled>${escapeHtml(M.validation.roleRequired)}</option>`,
      ...options.map(
        (name) =>
          `<option value="${escapeHtml(name)}"${name === this.#edited.role ? " selected" : ""}>${escapeHtml(name)}</option>`
      ),
    ].join("");

    editor.innerHTML = `
      <h2 id="ra-editor-title" class="ra-panel__title">${escapeHtml(M.assignmentTitle)}:
        <span class="ra-user-list__role">${escapeHtml(this.#selected)}</span></h2>
      <p class="notice notice--error" role="alert" data-region="editor-error"></p>
      <p class="notice notice--success" role="status" data-region="editor-success"></p>
      <div class="field">
        <label class="field__label" for="ra-role">${escapeHtml(M.labels.role)}</label>
        <select id="ra-role" class="field__input" data-action="user-role"${isProtected ? " disabled" : ""}
          ${isProtected ? `aria-describedby="ra-role-note"` : ""}>${optionsHtml}</select>
        ${isProtected ? `<p id="ra-role-note" class="field__hint">${escapeHtml(M.protectedRole)}</p>` : ""}
      </div>
      <h3 class="ra-panel__title" id="ra-perms-title">${escapeHtml(M.labels.additionalPermissions)}</h3>
      <fieldset class="ra-perm-grid" data-region="user-perms" aria-labelledby="ra-perms-title"></fieldset>
      <div class="form-actions">
        <button type="button" class="btn btn--secondary" data-action="discard">${escapeHtml(M.labels.discardChanges)}</button>
        <button type="button" class="btn btn--primary" data-action="save">${escapeHtml(M.labels.saveChanges)}</button>
      </div>`;
    this.#renderUserPerms();
  }

  #renderUserPerms() {
    const grid = this.#root.querySelector("[data-region='user-perms']");
    if (!grid) return;
    if (this.#permissions.length === 0) {
      grid.innerHTML = `<p class="state" role="status">${escapeHtml(M.emptyPermissions)}</p>`;
    } else {
      const inherited = new Set(this.#rolePermissions(this.#edited.role));
      const own = new Set(this.#edited.permissions);
      grid.innerHTML = this.#permissions
        .map((name) => {
          if (inherited.has(name)) {
            return `<label class="ra-perm ra-perm--inherited" title="${escapeHtml(M.labels.inherited)}">
              <input type="checkbox" value="${escapeHtml(name)}" checked disabled>
              <span>${escapeHtml(name)}</span><span class="sr-only">(${escapeHtml(M.labels.inherited)})</span>
            </label>`;
          }
          return `<label class="ra-perm">
            <input type="checkbox" data-action="user-perm" value="${escapeHtml(name)}"${own.has(name) ? " checked" : ""}>
            <span>${escapeHtml(name)}</span>
          </label>`;
        })
        .join("");
    }
    this.#syncSaveButton();
  }

  #syncSaveButton() {
    const changed = this.#hasChanges();
    const save = this.#root.querySelector("[data-action='save']");
    const discard = this.#root.querySelector("[data-action='discard']");
    if (save) save.disabled = this.#busy || !changed;
    if (discard) discard.disabled = this.#busy || !changed;
  }

  #renderCatalog() {
    const catalog = this.#root.querySelector("[data-region='catalog']");
    if (!catalog) return;
    const roleOptions = this.#roles
      .map(
        (r) =>
          `<option value="${escapeHtml(r.name)}"${r.name === this.#catalogRole ? " selected" : ""}>${escapeHtml(r.name)}</option>`
      )
      .join("");
    const nameField = (id, form, label, button) => `
      <form data-form="${form}" novalidate>
        <div class="field">
          <label class="field__label" for="${id}">${escapeHtml(label)}</label>
          <div class="ra-catalog__form">
            <input id="${id}" name="name" class="field__input" type="text" maxlength="50" autocomplete="off"
              pattern="${escapeHtml(CATALOG_NAME_PATTERN.source.replace(/^\^|\$$/g, ""))}"
              aria-describedby="${id}-hint ${id}-error">
            <button type="submit" class="btn btn--secondary btn--sm">${escapeHtml(button)}</button>
          </div>
          <p id="${id}-hint" class="field__hint">${escapeHtml(M.validation.nameHint)} Se guardará en MAYÚSCULAS.</p>
          <p id="${id}-error" class="field__error" data-error-for="name"></p>
        </div>
      </form>`;
    catalog.innerHTML = `
      <h2 id="ra-catalog-title" class="ra-panel__title">${escapeHtml(M.catalogTitle)}</h2>
      <p class="notice notice--error" role="alert" data-region="catalog-error"></p>
      <p class="notice notice--success" role="status" data-region="catalog-success"></p>
      ${nameField("ra-new-role", "create-role", M.labels.newRole, M.labels.createRole)}
      ${nameField("ra-new-permission", "create-permission", M.labels.newPermission, M.labels.createPermission)}
      ${
        this.#roles.length === 0
          ? `<p class="state" role="status">${escapeHtml(M.emptyRoles)}</p>`
          : `<div class="field">
              <label class="field__label" for="ra-catalog-role">${escapeHtml(M.labels.rolePermissions)}</label>
              <select id="ra-catalog-role" class="field__input" data-action="catalog-role">${roleOptions}</select>
            </div>
            <fieldset class="ra-perm-grid" data-region="catalog-perms" aria-labelledby="ra-catalog-perms-title">
            </fieldset>`
      }`;
    this.#renderCatalogPerms();
  }

  #renderCatalogPerms() {
    const grid = this.#root.querySelector("[data-region='catalog-perms']");
    if (!grid) return;
    if (this.#permissions.length === 0) {
      grid.innerHTML = `<p class="state" role="status">${escapeHtml(M.emptyPermissions)}</p>`;
      return;
    }
    const assigned = new Set(this.#rolePermissions(this.#catalogRole));
    grid.innerHTML =
      `<legend id="ra-catalog-perms-title" class="sr-only">${escapeHtml(M.labels.rolePermissions)} ${escapeHtml(this.#catalogRole)}</legend>` +
      this.#permissions
        .map((name) => {
          const pending = this.#pendingToggles.has(`${this.#catalogRole}|${name}`);
          return `<label class="ra-perm">
            <input type="checkbox" data-action="role-perm" value="${escapeHtml(name)}"
              ${assigned.has(name) ? " checked" : ""}${pending ? ` disabled aria-busy="true"` : ""}>
            <span>${escapeHtml(name)}</span>
          </label>`;
        })
        .join("");
  }

  // ---------------------------------------------------------------- avisos

  #notice(region, message, kind) {
    const errorEl = this.#root.querySelector(`[data-region='${region}-error']`);
    const successEl = this.#root.querySelector(`[data-region='${region}-success']`);
    if (errorEl) errorEl.textContent = kind === "error" ? message : "";
    if (successEl) successEl.textContent = kind === "success" ? message : "";
    if (kind === "success" && successEl) {
      this.#later(() => {
        if (successEl.textContent === message) successEl.textContent = "";
      }, NOTICE_MS);
    }
  }

  #later(fn, ms) {
    const id = setTimeout(() => {
      this.#timers.delete(id);
      fn();
    }, ms);
    this.#timers.add(id);
  }

  // ---------------------------------------------------------------- eventos

  #onClick(e) {
    const target = e.target.closest("[data-action]");
    const action = target?.dataset.action;
    if (!action) return;
    if (action === "retry") this.load();
    else if (action === "select-user") this.#requestUser(target.dataset.username, target);
    else if (action === "save") this.#save();
    else if (action === "discard") {
      this.#resetEditor();
      this.#renderEditor();
    }
  }

  #onChange(e) {
    const action = e.target?.dataset?.action;
    if (action === "user-role") {
      this.#edited.role = upper(e.target.value);
      this.#renderUserPerms();
    } else if (action === "user-perm") {
      const name = upper(e.target.value);
      const set = new Set(this.#edited.permissions);
      if (e.target.checked) set.add(name);
      else set.delete(name);
      this.#edited.permissions = [...set].sort();
      this.#syncSaveButton();
    } else if (action === "catalog-role") {
      this.#catalogRole = upper(e.target.value);
      this.#renderCatalogPerms();
    } else if (action === "role-perm") {
      this.#toggleRolePermission(e.target);
    }
  }

  #onInput(e) {
    if (e.target?.id === "ra-search") {
      this.#search = e.target.value;
      this.#renderUsers();
    } else if (e.target?.name === "name" && e.target.closest("form[data-form]")) {
      this.#setFieldError(e.target, "");
    }
  }

  #onSubmit(e) {
    const form = e.target.closest("form[data-form]");
    if (!form) return;
    e.preventDefault();
    this.#createCatalogEntry(form);
  }

  // ---------------------------------------------------------------- selección de usuario

  #requestUser(username, opener) {
    if (!username || username === this.#selected || this.#busy) return;
    if (this.#hasChanges()) {
      this.#pendingUsername = username;
      this.#returnFocus = opener ?? null;
      const dialog = this.#root.querySelector("#ra-confirm-dialog");
      if (!dialog.open) dialog.showModal();
      dialog.querySelector("[autofocus]")?.focus();
      return;
    }
    this.#selectUser(username);
  }

  #selectUser(username) {
    this.#selected = username;
    this.#resetEditor();
    this.#renderUsers();
    this.#renderEditor();
  }

  #mountDialog() {
    if (this.#root.querySelector("#ra-confirm-dialog")) return;
    this.#root.insertAdjacentHTML(
      "beforeend",
      `<dialog id="ra-confirm-dialog" class="confirm sd-dialog" aria-labelledby="ra-confirm-title"
          aria-describedby="ra-confirm-body">
        <header class="sd-dialog__header">
          <h2 id="ra-confirm-title" class="sd-dialog__title">${escapeHtml(M.unsaved.title)}</h2>
        </header>
        <div class="sd-dialog__body"><p id="ra-confirm-body">${escapeHtml(M.unsaved.body)}</p></div>
        <footer class="sd-dialog__footer">
          <button type="button" class="btn btn--danger" data-confirm="discard">${escapeHtml(M.unsaved.discard)}</button>
          <button type="button" class="btn btn--primary" data-confirm="keep" autofocus>${escapeHtml(M.unsaved.keepEditing)}</button>
        </footer>
      </dialog>`
    );
    const dialog = this.#root.querySelector("#ra-confirm-dialog");
    dialog.addEventListener("click", (e) => {
      e.stopPropagation();
      if (e.target === dialog) return this.#closeConfirm(false);
      const choice = e.target.closest("[data-confirm]")?.dataset.confirm;
      if (choice) this.#closeConfirm(choice === "discard");
    });
    // Escape: se permite cerrar, se descarta el usuario pendiente y se mantiene el actual.
    dialog.addEventListener("cancel", () => {
      this.#pendingUsername = null;
    });
    dialog.addEventListener("close", () => {
      this.#pendingUsername = null;
      const focusTarget = this.#returnFocus;
      this.#returnFocus = null;
      if (focusTarget?.isConnected) focusTarget.focus();
      else this.#root.querySelector(".ra-user-list button[aria-current='true']")?.focus();
    });
  }

  #closeConfirm(discard) {
    const dialog = this.#root.querySelector("#ra-confirm-dialog");
    const pending = this.#pendingUsername;
    this.#pendingUsername = null;
    if (discard && pending) {
      this.#returnFocus = null;
      this.#selectUser(pending);
      this.#returnFocus = this.#root.querySelector(".ra-user-list button[aria-current='true']");
    } else {
      this.#returnFocus = null;
    }
    dialog.close();
  }

  // ---------------------------------------------------------------- guardar

  async #save() {
    if (this.#busy || !this.#selected) return;
    const diff = this.#currentDiff();
    if (!diff.hasChanges) {
      this.#notice("editor", M.noChanges, "error");
      return;
    }
    const username = this.#selected;
    const total = (diff.roleChanged ? 1 : 0) + diff.addPermissions.length + diff.removePermissions.length;
    const save = this.#root.querySelector("[data-action='save']");
    this.#busy = true;
    save?.setAttribute("aria-busy", "true");
    this.#syncSaveButton();
    try {
      await applyAccessChanges(username, diff);
      await this.#reloadUsers().catch(() => undefined);
      if (this.#selected !== username) return;
      this.#resetEditor();
      this.#renderUsers();
      this.#busy = false;
      this.#renderEditor();
      this.#notice("editor", M.success.saved, "success");
    } catch (err) {
      // Recarga para conocer cuántas llamadas se aplicaron y conservar la edición pendiente.
      const edited = { role: this.#edited.role, permissions: [...this.#edited.permissions] };
      let applied = 0;
      try {
        await this.#reloadUsers();
        const user = this.#userByName(username);
        this.#original = { role: roleOf(user), permissions: uniqueUpper(user?.additionalPermissions) };
        this.#edited = edited;
        const remaining = this.#currentDiff();
        applied = Math.max(
          0,
          total - ((remaining.roleChanged ? 1 : 0) + remaining.addPermissions.length + remaining.removePermissions.length)
        );
      } catch {
        applied = 0;
      }
      this.#busy = false;
      this.#renderUsers();
      this.#renderEditor();
      this.#notice(
        "editor",
        `No se pudieron guardar todos los cambios (${applied} de ${total} aplicados). ${err?.message ?? ""}`.trim(),
        "error"
      );
    } finally {
      this.#busy = false;
      this.#root.querySelector("[data-action='save']")?.removeAttribute("aria-busy");
      this.#syncSaveButton();
    }
  }

  // ---------------------------------------------------------------- catálogo

  #setFieldError(input, message) {
    const field = input.closest(".field");
    const error = field?.querySelector("[data-error-for='name']");
    if (error) error.textContent = message;
    field?.classList.toggle("field--invalid", Boolean(message));
    if (message) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }

  async #createCatalogEntry(form) {
    const input = form.querySelector("input[name='name']");
    const button = form.querySelector("button[type='submit']");
    const isRole = form.dataset.form === "create-role";
    const raw = input.value.trim();
    const problem = raw
      ? validateCatalogName(raw)
      : isRole
        ? M.validation.roleNameRequired
        : M.validation.permissionNameRequired;
    if (problem) {
      this.#setFieldError(input, problem);
      input.focus();
      return;
    }
    const name = raw.toUpperCase();
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    try {
      if (isRole) await createRole(name);
      else await createPermission(name);
      if (isRole) this.#catalogRole = name;
      await this.#reloadCatalog();
      this.#renderCatalog();
      this.#renderUserPerms();
      this.#notice("catalog", isRole ? M.success.roleCreated : M.success.permissionCreated, "success");
      // Refresca también el selector de rol del editor con el nuevo catálogo.
      if (isRole && this.#selected) {
        this.#renderEditor();
      }
    } catch (err) {
      const fieldMessage = err?.fieldErrors?.name;
      if (fieldMessage) this.#setFieldError(input, String(fieldMessage));
      this.#notice("catalog", err?.message ?? "No se pudo completar la operación.", "error");
    } finally {
      if (button.isConnected) {
        button.disabled = false;
        button.removeAttribute("aria-busy");
      }
    }
  }

  async #toggleRolePermission(checkbox) {
    const role = this.#catalogRole;
    const permission = upper(checkbox.value);
    const key = `${role}|${permission}`;
    if (!role || this.#pendingToggles.has(key)) return;
    const add = checkbox.checked; // estado optimista ya aplicado por el navegador
    this.#pendingToggles.add(key);
    checkbox.disabled = true;
    checkbox.setAttribute("aria-busy", "true");
    this.#notice("catalog", "", "error");

    const findBox = () =>
      this.#catalogRole === role
        ? [...this.#root.querySelectorAll("input[data-action='role-perm']")].find((el) => upper(el.value) === permission)
        : null;

    try {
      const result = add ? await addPermissionToRole(role, permission) : await removePermissionFromRole(role, permission);
      const entry = this.#roles.find((r) => r.name === role);
      if (entry) {
        if (Array.isArray(result?.permissions)) entry.permissions = uniqueUpper(result.permissions);
        else {
          const set = new Set(entry.permissions);
          if (add) set.add(permission);
          else set.delete(permission);
          entry.permissions = [...set];
        }
      }
      this.#pendingToggles.delete(key);
      const box = findBox();
      if (box) {
        box.checked = this.#rolePermissions(role).includes(permission);
        box.disabled = false;
        box.removeAttribute("aria-busy");
      }
      if (this.#edited.role === role) this.#renderUserPerms();
      this.#notice("catalog", add ? M.success.permissionAddedToRole : M.success.permissionRemovedFromRole, "success");
    } catch (err) {
      this.#pendingToggles.delete(key);
      const box = findBox();
      if (box) {
        box.checked = !add;
        box.disabled = false;
        box.removeAttribute("aria-busy");
      }
      this.#notice("catalog", err?.message ?? "No se pudo actualizar el permiso del rol.", "error");
    }
  }
}

if (!customElements.get("sd-role-assignment")) customElements.define("sd-role-assignment", SdRoleAssignment);
