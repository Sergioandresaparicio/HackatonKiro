/**
 * <sd-user-list>: listado de usuarios con insignia de rol y permisos plegables.
 * Emite `user-add-requested`; expone `reload()` y `notify(message)`.
 * Requirements 12.1, 12.2, 12.3, 20.
 */
import { attachStyles, escapeHtml } from "../utils/shadow-styles.js";
import { listUsers } from "../services/user.service.js";
import { listRoles } from "../services/role.service.js";
import { toUserViews } from "../mappers/user-view.mapper.js";
import { MESSAGES } from "../constants/messages.es.js";
import { USERS_MESSAGES } from "../constants/messages.users.es.js";

const ADD_ICON = new URL("../../Assets/Icons/assign-user-plus.svg", import.meta.url).href;
const TOAST_MS = 4000;

class SdUserList extends HTMLElement {
  #root = null;
  #ready = null;
  #requestId = 0;
  #timers = new Set();
  #toastTimer = null;

  async connectedCallback() {
    if (!this.#root) {
      this.#root = this.attachShadow({ mode: "open" });
      this.#ready = attachStyles(this.#root, "user-list.css");
      this.#root.addEventListener("click", (e) => this.#onClick(e));
      await this.#ready;
      this.#renderShell();
    } else {
      await this.#ready;
    }
    this.load();
  }

  disconnectedCallback() {
    for (const id of this.#timers) clearTimeout(id);
    this.#timers.clear();
    this.#toastTimer = null;
  }

  /** Vuelve a consultar usuarios y roles. */
  reload() {
    return this.load();
  }

  /** Muestra un aviso de éxito que se oculta solo. */
  async notify(message) {
    await this.#ready;
    const toast = this.#root?.querySelector(".ul-toast");
    if (!toast) return;
    toast.textContent = String(message ?? "");
    toast.hidden = false;
    if (this.#toastTimer) {
      clearTimeout(this.#toastTimer);
      this.#timers.delete(this.#toastTimer);
    }
    this.#toastTimer = this.#later(() => {
      toast.hidden = true;
      this.#toastTimer = null;
    }, TOAST_MS);
  }

  async load() {
    await this.#ready;
    const requestId = ++this.#requestId;
    this.#renderState("loading");
    try {
      const [users, roles] = await Promise.all([listUsers(), listRoles()]);
      if (requestId !== this.#requestId) return;
      const views = toUserViews(users, roles);
      if (views.length) this.#render(views);
      else this.#renderState("empty", USERS_MESSAGES.empty);
    } catch (err) {
      if (requestId !== this.#requestId) return;
      this.#renderState("error", err?.message || MESSAGES.errors.unknown);
    }
  }

  #renderShell() {
    this.#root.insertAdjacentHTML(
      "beforeend",
      `<header class="ul-header">
        <h2 class="ul-header__title" id="ul-title">${escapeHtml(USERS_MESSAGES.title)}</h2>
        <button type="button" class="btn btn--primary" data-action="add">
          <img src="${escapeHtml(ADD_ICON)}" alt="" width="18" height="18">
          <span>${escapeHtml(USERS_MESSAGES.newUserTitle)}</span>
        </button>
      </header>
      <section data-region="content" aria-live="polite" aria-labelledby="ul-title"></section>
      <p class="notice notice--success ul-toast" role="status" hidden></p>`,
    );
  }

  #content() {
    return this.#root.querySelector("[data-region='content']");
  }

  #renderState(state, message = "") {
    const html = {
      loading: `<div class="state" aria-busy="true">${escapeHtml(MESSAGES.states.loading)}</div>`,
      empty: `<div class="state" role="status">${escapeHtml(message)}</div>`,
      error: `<div class="notice notice--error" role="alert">
          <span>${escapeHtml(message)}</span>
          <button type="button" class="btn btn--secondary btn--sm" data-action="retry">${escapeHtml(MESSAGES.states.retry)}</button>
        </div>`,
    }[state];
    const content = this.#content();
    if (content) {
      content.removeAttribute("aria-busy");
      content.innerHTML = html;
    }
  }

  #render(views) {
    const labels = USERS_MESSAGES.labels;
    const cards = views
      .map((u) => {
        const perms = u.permissions.length
          ? `<ul class="ul-perms">${u.permissions
              .map((p) => {
                const extra = u.additionalPermissions.includes(p) && !u.rolePermissions.includes(p);
                return `<li class="chip"${extra ? ' title="Permiso adicional"' : ""}>${escapeHtml(p)}${extra ? " +" : ""}</li>`;
              })
              .join("")}</ul>`
          : `<p class="field__hint">Sin permisos asignados.</p>`;
        return `<li class="ul-card" data-username="${escapeHtml(u.username)}">
          <h3 class="ul-card__name">${escapeHtml(u.username)}</h3>
          <p class="ul-card__email" title="${escapeHtml(u.email)}">${escapeHtml(u.email)}</p>
          <span class="role-badge role-badge--${escapeHtml(u.roleClass)}">${escapeHtml(u.roleLabel)}</span>
          <p class="field__hint">${escapeHtml(labels.status)}: ${escapeHtml(u.status)}</p>
          <details>
            <summary>Permisos (${escapeHtml(u.permissions.length)})</summary>
            ${perms}
          </details>
        </li>`;
      })
      .join("");
    const content = this.#content();
    if (content) content.innerHTML = `<ul class="ul-grid" aria-label="${escapeHtml(USERS_MESSAGES.title)}">${cards}</ul>`;
  }

  #onClick(e) {
    const action = e.target.closest("[data-action]")?.dataset.action;
    if (action === "retry") this.load();
    else if (action === "add") this.#emit("user-add-requested", {});
  }

  #emit(name, detail) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  #later(fn, ms) {
    const id = setTimeout(() => {
      this.#timers.delete(id);
      fn();
    }, ms);
    this.#timers.add(id);
    return id;
  }
}

if (!customElements.get("sd-user-list")) customElements.define("sd-user-list", SdUserList);

export { SdUserList };
