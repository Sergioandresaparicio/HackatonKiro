/**
 * <sd-user-portal mode="create-ticket|my-tickets">: portal del solicitante.
 * - create-ticket: formulario con contadores N / 150 y N / 2000, validación inline y estado de éxito.
 * - my-tickets: pestañas por estado, buscador #mt-search y modal #mt-modal con detalle,
 *   edición inline (OPEN sin técnico), confirmación de cierre (RESOLVED), comentarios
 *   públicos e historial cronológico.
 * Requirements 8.5–8.7, 18.2–18.9, 20, 21.
 */
import { attachStyles, escapeHtml } from "../utils/shadow-styles.js";
import {
  listTickets,
  getTicketById,
  createTicket,
  updateTicket,
  transitionTicket,
  getTicketComments,
  addTicketComment,
  getTicketHistory,
} from "../services/ticket.service.js";
import {
  CATEGORY_OPTIONS,
  PRIORITY_OPTIONS,
  toApiCategory,
  toApiPriority,
  statusLabel,
  statusClass,
  categoryLabel,
  priorityLabel,
  priorityClass,
  TRANSITION_LABELS,
  HISTORY_ACTION_LABELS,
  TICKET_MESSAGES,
} from "../constants/messages.tickets.es.js";
import { USER_MESSAGES } from "../constants/messages.user.es.js";
import { validateTicket, TITLE_MAX, DESCRIPTION_MAX } from "../validators/new-user.validator.js";
import { MESSAGES } from "../constants/messages.es.js";

const MODES = Object.freeze(["create-ticket", "my-tickets"]);
const TABS = Object.freeze(["ALL", "OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]);
const FIELDS = Object.freeze(["title", "description", "category", "priority"]);
const NOTICE_MS = 4000;
const EDIT_CONFLICT = "El ticket ya fue asignado o cambió de estado; no puede editarse.";

const L = TICKET_MESSAGES.labels;
const C = USER_MESSAGES.create;
const M = USER_MESSAGES.myTickets;

function upper(value) {
  return String(value ?? "").trim().toUpperCase();
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("es");
}

function timeOf(value) {
  const t = new Date(value ?? "").getTime();
  return Number.isNaN(t) ? 0 : t;
}

function optionsHtml(options, selected, placeholder) {
  const first = `<option value="">${escapeHtml(placeholder)}</option>`;
  return (
    first +
    options
      .map(
        (o) =>
          `<option value="${escapeHtml(o.value)}"${o.value === selected ? " selected" : ""}>${escapeHtml(o.label)}</option>`,
      )
      .join("")
  );
}

/**
 * Campos de ticket compartidos por el alta y la edición inline.
 * @param {string} prefix prefijo de ids ("ct" o "mt-edit")
 */
function ticketFieldsHtml(prefix, { title = "", description = "", category = "", priority = "" } = {}) {
  const id = (f) => `${prefix}-${f}`;
  return `
    <div class="field" data-field="title">
      <div class="field__label-row">
        <label class="field__label" for="${id("title")}">${escapeHtml(L.title)}</label>
        <span class="counter" id="${id("title-counter")}" data-counter-for="title">${escapeHtml(
          `${title.length} / ${TITLE_MAX}`,
        )}</span>
      </div>
      <input class="field__input" id="${id("title")}" name="title" type="text" maxlength="${TITLE_MAX}"
        autocomplete="off" placeholder="${escapeHtml(C.titlePlaceholder)}" value="${escapeHtml(title)}"
        aria-describedby="${id("title-counter")} ${id("title-error")}" />
      <p class="field__error" id="${id("title-error")}" data-error-for="title"></p>
    </div>
    <div class="field" data-field="description">
      <div class="field__label-row">
        <label class="field__label" for="${id("description")}">${escapeHtml(L.description)}</label>
        <span class="counter" id="${id("description-counter")}" data-counter-for="description">${escapeHtml(
          `${description.length} / ${DESCRIPTION_MAX}`,
        )}</span>
      </div>
      <textarea class="field__input" id="${id("description")}" name="description" maxlength="${DESCRIPTION_MAX}"
        placeholder="${escapeHtml(C.descriptionPlaceholder)}"
        aria-describedby="${id("description-counter")} ${id("description-error")}">${escapeHtml(description)}</textarea>
      <p class="field__error" id="${id("description-error")}" data-error-for="description"></p>
    </div>
    <div class="form-grid">
      <div class="field" data-field="category">
        <label class="field__label" for="${id("category")}">${escapeHtml(L.category)}</label>
        <select class="field__input" id="${id("category")}" name="category" aria-describedby="${id("category-error")}">
          ${optionsHtml(CATEGORY_OPTIONS, category, L.selectCategory)}
        </select>
        <p class="field__error" id="${id("category-error")}" data-error-for="category"></p>
      </div>
      <div class="field" data-field="priority">
        <label class="field__label" for="${id("priority")}">${escapeHtml(L.priority)}</label>
        <select class="field__input" id="${id("priority")}" name="priority" aria-describedby="${id("priority-error")}">
          ${optionsHtml(PRIORITY_OPTIONS, priority, L.selectPriority)}
        </select>
        <p class="field__error" id="${id("priority-error")}" data-error-for="priority"></p>
      </div>
    </div>`;
}

function readTicketForm(form) {
  const value = (name) => String(form.elements.namedItem(name)?.value ?? "");
  return {
    title: value("title").trim(),
    description: value("description").trim(),
    category: value("category"),
    priority: value("priority"),
  };
}

function paintFieldErrors(form, errors = {}) {
  for (const name of FIELDS) {
    const message = errors[name] ? String(errors[name]) : "";
    const slot = form.querySelector(`[data-error-for="${name}"]`);
    if (slot) slot.textContent = message;
    form.querySelector(`[data-field="${name}"]`)?.classList.toggle("field--invalid", Boolean(message));
    const control = form.elements.namedItem(name);
    if (control) control.setAttribute("aria-invalid", message ? "true" : "false");
  }
}

function updateCounter(form, control) {
  const name = control?.name;
  const max = name === "title" ? TITLE_MAX : name === "description" ? DESCRIPTION_MAX : 0;
  if (!max) return;
  const counter = form.querySelector(`[data-counter-for="${name}"]`);
  if (!counter) return;
  const length = control.value.length;
  counter.textContent = `${length} / ${max}`;
  counter.classList.toggle("is-over", length > max);
}

class SdUserPortal extends HTMLElement {
  #root = null;
  #ready = null;
  #styled = false;
  #requestId = 0;
  #detailRequestId = 0;
  #timers = new Set();
  #busy = false;
  #content = null;
  #renderedMode = "";
  // my-tickets
  #tickets = [];
  #tab = "ALL";
  #query = "";
  #detail = null; // { ticket, comments, history }
  #detailId = null;
  #editing = false;
  #confirmingClose = false;
  #opener = null;

  static get observedAttributes() {
    return ["mode"];
  }

  async connectedCallback() {
    if (!this.#root) {
      this.#root = this.attachShadow({ mode: "open" });
      this.#ready = attachStyles(this.#root, "user-portal.css");
      this.#root.addEventListener("click", (e) => this.#onClick(e));
      this.#root.addEventListener("input", (e) => this.#onInput(e));
      this.#root.addEventListener("submit", (e) => this.#onSubmit(e));
      this.#root.addEventListener("keydown", (e) => this.#onKeydown(e));
      await this.#ready;
      this.#styled = true;
      this.#content = document.createElement("div");
      this.#content.dataset.region = "content";
      this.#root.append(this.#content);
    } else {
      await this.#ready;
    }
    this.#renderMode();
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (name !== "mode" || oldValue === newValue || !this.#styled) return;
    if (this.mode !== this.#renderedMode) this.#renderMode();
  }

  disconnectedCallback() {
    for (const id of this.#timers) clearTimeout(id);
    this.#timers.clear();
    this.#requestId += 1;
    this.#detailRequestId += 1;
  }

  /** Modo efectivo; cualquier valor no válido equivale a "create-ticket". */
  get mode() {
    const value = String(this.getAttribute("mode") ?? "").trim();
    return MODES.includes(value) ? value : "create-ticket";
  }

  /** Recarga la vista actual. */
  reload() {
    return this.mode === "my-tickets" ? this.load() : this.#renderMode();
  }

  #renderMode() {
    if (!this.#content) return;
    this.#requestId += 1;
    this.#detailRequestId += 1;
    this.#busy = false;
    this.#renderedMode = this.mode;
    if (this.#renderedMode === "my-tickets") {
      this.#renderMyTicketsShell();
      this.load();
    } else {
      this.#renderCreate();
    }
  }

  // =====================================================================
  // create-ticket
  // =====================================================================

  #renderCreate() {
    this.#content.innerHTML = `
      <section class="up-create" aria-labelledby="ct-heading">
        <header>
          <h2 id="ct-heading">${escapeHtml(C.title)}</h2>
          <p class="field__hint">${escapeHtml(C.subtitle)}</p>
        </header>
        <div class="card" data-region="create">${this.#createFormHtml()}</div>
      </section>`;
  }

  #createFormHtml() {
    return `<div class="card__body">
      <form class="up-form" data-form="create" novalidate>
        ${ticketFieldsHtml("ct")}
        <p class="notice notice--error" role="alert" data-role="form-error"></p>
        <div class="form-actions">
          <button type="button" class="btn btn--ghost" data-action="reset-create">${escapeHtml(C.reset)}</button>
          <button type="submit" class="btn btn--primary" data-role="submit">${escapeHtml(C.submit)}</button>
        </div>
      </form>
    </div>`;
  }

  #resetCreate() {
    const region = this.#root.querySelector("[data-region='create']");
    if (!region) return;
    region.innerHTML = this.#createFormHtml();
    region.querySelector("#ct-title")?.focus();
  }

  async #submitCreate(form) {
    if (this.#busy) return;
    const data = readTicketForm(form);
    const errorBox = form.querySelector("[data-role='form-error']");
    errorBox.textContent = "";
    const { valid, errors } = validateTicket(data);
    paintFieldErrors(form, errors);
    if (!valid) {
      const first = FIELDS.find((f) => errors[f]);
      form.elements.namedItem(first)?.focus();
      return;
    }
    const requestId = ++this.#requestId;
    const submit = form.querySelector("[data-role='submit']");
    this.#setFormBusy(form, submit, true, C.submitting);
    try {
      const created = await createTicket(data);
      if (requestId !== this.#requestId) return;
      this.#renderCreateSuccess(created ?? {}, data);
    } catch (err) {
      if (requestId !== this.#requestId) return;
      this.#setFormBusy(form, submit, false, C.submit);
      this.#showRequestError(form, errorBox, err);
    } finally {
      if (requestId === this.#requestId) this.#busy = false;
    }
  }

  #renderCreateSuccess(ticket, data) {
    const region = this.#root.querySelector("[data-region='create']");
    if (!region) return;
    const title = ticket.title ?? data.title;
    region.innerHTML = `<div class="success-state" role="status">
      <h3 class="success-state__title">${escapeHtml(C.success)}</h3>
      <p>Ticket <span class="success-state__id">#${escapeHtml(ticket.id ?? "")}</span>: ${escapeHtml(title)}</p>
      <div class="form-actions">
        <button type="button" class="btn btn--primary" data-action="create-another">Crear otro ticket</button>
        <a class="btn btn--secondary" href="./my-tickets.html">${escapeHtml(C.goToMyTickets)}</a>
      </div>
    </div>`;
    region.querySelector("[data-action='create-another']")?.focus();
  }

  // =====================================================================
  // my-tickets
  // =====================================================================

  #renderMyTicketsShell() {
    const tabs = TABS.map((tab) => {
      const selected = tab === this.#tab;
      return `<button type="button" class="tab" role="tab" id="mt-tab-${escapeHtml(tab)}" data-tab="${escapeHtml(tab)}"
        aria-selected="${selected ? "true" : "false"}" aria-controls="mt-panel" tabindex="${selected ? "0" : "-1"}">${escapeHtml(
          M.tabs[tab],
        )}</button>`;
    }).join("");
    this.#content.innerHTML = `
      <section aria-labelledby="mt-heading">
        <h2 id="mt-heading" class="sr-only">${escapeHtml(M.title)}</h2>
        <div class="mt-toolbar">
          <div class="tabs" role="tablist" aria-label="Filtrar mis tickets por estado">${tabs}</div>
          <label class="sr-only" for="mt-search">${escapeHtml(L.search)}</label>
          <input type="search" id="mt-search" class="search" placeholder="Buscar por título, ID o categoría"
            value="${escapeHtml(this.#query)}" autocomplete="off" />
        </div>
        <div id="mt-panel" role="tabpanel" aria-labelledby="mt-tab-${escapeHtml(this.#tab)}" aria-live="polite"
          data-region="list"></div>
      </section>
      <dialog id="mt-modal" class="sd-dialog" aria-labelledby="mt-modal-title">
        <header class="sd-dialog__header">
          <h2 class="sd-dialog__title" id="mt-modal-title">${escapeHtml(M.detailTitle)}</h2>
          <button type="button" class="btn btn--ghost btn--icon btn--sm" data-action="close-modal" aria-label="Cerrar">&times;</button>
        </header>
        <div class="sd-dialog__body" data-region="detail"></div>
      </dialog>`;
    this.#bindDialog(this.#root.querySelector("#mt-modal"));
  }

  async load() {
    await this.#ready;
    if (this.mode !== "my-tickets" || !this.#root.querySelector("[data-region='list']")) return;
    const requestId = ++this.#requestId;
    this.#renderListState("loading");
    try {
      const tickets = await listTickets();
      if (requestId !== this.#requestId) return;
      this.#tickets = Array.isArray(tickets) ? tickets : [];
      this.#renderList();
    } catch (err) {
      if (requestId !== this.#requestId) return;
      this.#renderListState("error", err?.message || MESSAGES.errors.unknown);
    }
  }

  #renderListState(state, message = "") {
    const region = this.#root.querySelector("[data-region='list']");
    if (!region) return;
    region.innerHTML = {
      loading: `<div class="state" aria-busy="true">Cargando...</div>`,
      empty: `<div class="state" role="status">${escapeHtml(message)}</div>`,
      error: `<div class="state"><p class="notice notice--error" role="alert">${escapeHtml(message)}</p>
        <button type="button" class="btn btn--secondary" data-action="retry">Reintentar</button></div>`,
    }[state];
  }

  #filtered() {
    const q = this.#query.trim().toLowerCase();
    return this.#tickets
      .filter((t) => this.#tab === "ALL" || upper(t?.status) === this.#tab)
      .filter((t) => {
        if (!q) return true;
        const haystack = [
          t?.id,
          `#${t?.id}`,
          t?.title,
          categoryLabel(t?.category),
          priorityLabel(t?.priority),
          statusLabel(t?.status),
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => timeOf(b?.createdAt) - timeOf(a?.createdAt));
  }

  #renderList() {
    const region = this.#root.querySelector("[data-region='list']");
    if (!region) return;
    if (!this.#tickets.length) {
      this.#renderListState("empty", TICKET_MESSAGES.empty.tickets);
      return;
    }
    const items = this.#filtered();
    if (!items.length) {
      this.#renderListState("empty", M.empty);
      return;
    }
    region.innerHTML = `<ul class="mt-list" aria-label="${escapeHtml(M.title)}">${items
      .map(
        (t) => `<li>
          <button type="button" class="mt-item" data-action="open" data-id="${escapeHtml(t.id)}"
            aria-label="${escapeHtml(`${M.view}: #${t.id} ${t.title ?? ""}`)}">
            <span class="mt-item__id">#${escapeHtml(t.id)}</span>
            <span class="mt-item__title">${escapeHtml(t.title)}</span>
            <span class="mt-item__meta">
              <span class="badge badge--priority-${escapeHtml(priorityClass(t.priority))}">${escapeHtml(priorityLabel(t.priority))}</span>
              <span class="badge badge--${escapeHtml(statusClass(t.status))}">${escapeHtml(statusLabel(t.status))}</span>
              <span>${escapeHtml(formatDate(t.createdAt))}</span>
            </span>
          </button>
        </li>`,
      )
      .join("")}</ul>`;
  }

  #selectTab(tab, { focus = false } = {}) {
    if (!TABS.includes(tab)) return;
    this.#tab = tab;
    for (const button of this.#root.querySelectorAll("[role='tab']")) {
      const selected = button.dataset.tab === tab;
      button.setAttribute("aria-selected", selected ? "true" : "false");
      button.tabIndex = selected ? 0 : -1;
      if (selected && focus) button.focus();
    }
    this.#root.querySelector("#mt-panel")?.setAttribute("aria-labelledby", `mt-tab-${tab}`);
    this.#renderList();
  }

  // ---------- Modal de detalle ----------

  #openDetail(id, opener) {
    const dialog = this.#root.querySelector("#mt-modal");
    if (!dialog) return;
    this.#opener = opener ?? null;
    this.#detailId = id;
    this.#detail = null;
    this.#editing = false;
    this.#confirmingClose = false;
    if (!dialog.open) dialog.showModal();
    this.#root.querySelector("[data-action='close-modal']")?.focus();
    this.#loadDetail(id);
  }

  async #loadDetail(id, { success = "", error = "" } = {}) {
    const region = this.#root.querySelector("[data-region='detail']");
    if (!region) return;
    const requestId = ++this.#detailRequestId;
    region.innerHTML = `<div class="state" aria-busy="true">Cargando...</div>`;
    try {
      const [ticket, comments, history] = await Promise.all([
        getTicketById(id),
        getTicketComments(id),
        getTicketHistory(id),
      ]);
      if (requestId !== this.#detailRequestId) return;
      this.#detail = { ticket: ticket ?? {}, comments, history };
      this.#renderDetail({ success, error });
    } catch (err) {
      if (requestId !== this.#detailRequestId) return;
      region.innerHTML = `<div class="state">
        ${error ? `<p class="notice notice--error" role="alert">${escapeHtml(error)}</p>` : ""}
        <p class="notice notice--error" role="alert">${escapeHtml(err?.message || MESSAGES.errors.unknown)}</p>
        <button type="button" class="btn btn--secondary" data-action="retry-detail">Reintentar</button>
      </div>`;
    }
  }

  #renderDetail({ success = "", error = "" } = {}) {
    const region = this.#root.querySelector("[data-region='detail']");
    if (!region || !this.#detail) return;
    const { ticket, comments, history } = this.#detail;
    const status = upper(ticket.status);
    const editable = status === "OPEN" && !ticket.technicianUsername;
    const resolved = status === "RESOLVED";
    const closed = status === "CLOSED";

    const title = this.#root.querySelector("#mt-modal-title");
    if (title) title.textContent = `${M.detailTitle} #${ticket.id ?? ""}`;

    const actions = [];
    if (editable && !this.#editing) {
      actions.push(
        `<button type="button" class="btn btn--secondary" data-action="edit">${escapeHtml(USER_MESSAGES.edit.action)}</button>`,
      );
    }
    if (resolved && !this.#confirmingClose) {
      actions.push(
        `<button type="button" class="btn btn--primary" data-action="confirm-close">${escapeHtml(
          TRANSITION_LABELS.CONFIRM_CLOSE,
        )}</button>`,
      );
    }

    region.innerHTML = `
      <p class="notice notice--success" role="status" data-role="detail-success">${escapeHtml(success)}</p>
      <p class="notice notice--error" role="alert" data-role="detail-error">${escapeHtml(error)}</p>
      <div class="mt-detail">
        <div>
          <p class="mt-item__meta">
            <span class="badge badge--${escapeHtml(statusClass(ticket.status))}">${escapeHtml(statusLabel(ticket.status))}</span>
            <span class="badge badge--priority-${escapeHtml(priorityClass(ticket.priority))}">${escapeHtml(priorityLabel(ticket.priority))}</span>
            <span class="chip">${escapeHtml(categoryLabel(ticket.category))}</span>
          </p>
          ${
            this.#editing
              ? this.#editFormHtml(ticket)
              : `<h3>${escapeHtml(ticket.title)}</h3>
                 <p class="mt-detail__description">${escapeHtml(ticket.description)}</p>`
          }
          ${actions.length ? `<div class="form-actions">${actions.join("")}</div>` : ""}
          ${resolved && this.#confirmingClose ? this.#confirmCloseHtml() : ""}
          <section aria-labelledby="mt-comments-title">
            <h3 id="mt-comments-title">${escapeHtml(L.comments)}</h3>
            ${this.#commentsHtml(comments)}
            ${
              closed
                ? `<p class="notice notice--info" role="status">${escapeHtml(USER_MESSAGES.closedNoComments)}</p>`
                : this.#commentFormHtml()
            }
          </section>
        </div>
        <aside>
          <dl>
            <dt class="field__label">ID</dt><dd class="mt-item__id">#${escapeHtml(ticket.id)}</dd>
            <dt class="field__label">${escapeHtml(L.status)}</dt><dd>${escapeHtml(statusLabel(ticket.status))}</dd>
            <dt class="field__label">${escapeHtml(L.applicant)}</dt><dd>${escapeHtml(ticket.applicantUsername)}</dd>
            <dt class="field__label">${escapeHtml(L.technician)}</dt><dd>${escapeHtml(ticket.technicianUsername || L.unassigned)}</dd>
            <dt class="field__label">${escapeHtml(L.createdAt)}</dt><dd>${escapeHtml(formatDate(ticket.createdAt))}</dd>
            <dt class="field__label">${escapeHtml(L.updatedAt)}</dt><dd>${escapeHtml(formatDate(ticket.updatedAt))}</dd>
          </dl>
          <section aria-labelledby="mt-history-title">
            <h3 id="mt-history-title">${escapeHtml(L.history)}</h3>
            ${this.#historyHtml(history)}
          </section>
        </aside>
      </div>`;

    if (success) {
      this.#later(() => {
        const box = this.#root.querySelector("[data-role='detail-success']");
        if (box) box.textContent = "";
      }, NOTICE_MS);
    }
  }

  #editFormHtml(ticket) {
    return `<form class="mt-edit" data-form="edit" novalidate aria-labelledby="mt-edit-heading">
      <h3 id="mt-edit-heading">${escapeHtml(USER_MESSAGES.edit.title)}</h3>
      ${ticketFieldsHtml("mt-edit", {
        title: String(ticket.title ?? ""),
        description: String(ticket.description ?? ""),
        category: toApiCategory(ticket.category),
        priority: toApiPriority(ticket.priority),
      })}
      <p class="notice notice--error" role="alert" data-role="form-error"></p>
      <div class="form-actions">
        <button type="button" class="btn btn--ghost" data-action="cancel-edit">Cancelar</button>
        <button type="submit" class="btn btn--primary" data-role="submit">${escapeHtml(USER_MESSAGES.edit.save)}</button>
      </div>
    </form>`;
  }

  #confirmCloseHtml() {
    const K = USER_MESSAGES.confirmClose;
    return `<div class="notice notice--info" role="group" aria-labelledby="mt-close-title">
      <div>
        <strong id="mt-close-title">${escapeHtml(K.title)}</strong>
        <p>${escapeHtml(K.body)}</p>
        <div class="form-actions">
          <button type="button" class="btn btn--ghost" data-action="cancel-close" autofocus>${escapeHtml(K.cancel)}</button>
          <button type="button" class="btn btn--primary" data-action="do-close">${escapeHtml(K.confirm)}</button>
        </div>
      </div>
    </div>`;
  }

  #commentsHtml(comments) {
    const visible = (Array.isArray(comments) ? comments : [])
      .filter((c) => upper(c?.visibility) !== "INTERNAL")
      .sort((a, b) => timeOf(a?.createdAt) - timeOf(b?.createdAt));
    if (!visible.length) {
      return `<p class="state" role="status">${escapeHtml(TICKET_MESSAGES.empty.comments)}</p>`;
    }
    return `<ul class="comments">${visible
      .map(
        (c) => `<li class="comment">
          <div class="comment__header">
            <span class="comment__author">${escapeHtml(c.authorUsername)}</span>
            <time datetime="${escapeHtml(c.createdAt)}">${escapeHtml(formatDate(c.createdAt))}</time>
          </div>
          <p class="comment__body">${escapeHtml(c.content)}</p>
        </li>`,
      )
      .join("")}</ul>`;
  }

  #commentFormHtml() {
    return `<form class="comment-form" data-form="comment" novalidate>
      <label class="field__label" for="mt-comment-content">${escapeHtml(L.addComment)}</label>
      <textarea class="field__input" id="mt-comment-content" name="content" rows="3"
        placeholder="${escapeHtml(L.commentPlaceholder)}" aria-describedby="mt-comment-error"></textarea>
      <p class="field__error" id="mt-comment-error" data-error-for="content"></p>
      <p class="notice notice--error" role="alert" data-role="form-error"></p>
      <div class="form-actions">
        <button type="submit" class="btn btn--secondary" data-role="submit">${escapeHtml(L.addComment)}</button>
      </div>
    </form>`;
  }

  #historyHtml(history) {
    const entries = (Array.isArray(history) ? history : []).sort(
      (a, b) => timeOf(a?.changedAt) - timeOf(b?.changedAt),
    );
    if (!entries.length) {
      return `<p class="state" role="status">${escapeHtml(TICKET_MESSAGES.empty.history)}</p>`;
    }
    return `<ol class="history">${entries
      .map((h) => {
        const action = HISTORY_ACTION_LABELS[upper(h.action)] ?? String(h.action ?? "");
        const previous = h.previousStatus == null ? TICKET_MESSAGES.history.initialStatus : statusLabel(h.previousStatus);
        return `<li class="history__item">
          <span class="history__dot" aria-hidden="true"></span>
          <strong>${escapeHtml(action)}</strong>: ${escapeHtml(previous)} → ${escapeHtml(statusLabel(h.newStatus))}
          ${h.changedBy ? `${escapeHtml(TICKET_MESSAGES.history.changedBy)} ${escapeHtml(h.changedBy)}` : ""}
          <time class="history__time" datetime="${escapeHtml(h.changedAt)}">${escapeHtml(formatDate(h.changedAt))}</time>
        </li>`;
      })
      .join("")}</ol>`;
  }

  // ---------- Acciones del modal ----------

  async #submitEdit(form) {
    if (this.#busy || !this.#detail) return;
    const id = this.#detail.ticket.id;
    const data = readTicketForm(form);
    const errorBox = form.querySelector("[data-role='form-error']");
    errorBox.textContent = "";
    const { valid, errors } = validateTicket(data);
    paintFieldErrors(form, errors);
    if (!valid) {
      form.elements.namedItem(FIELDS.find((f) => errors[f]))?.focus();
      return;
    }
    const payload = {
      title: data.title,
      description: data.description,
      category: toApiCategory(data.category),
      priority: toApiPriority(data.priority),
    };
    const submit = form.querySelector("[data-role='submit']");
    const detailId = this.#detailRequestId;
    this.#setFormBusy(form, submit, true);
    try {
      await updateTicket(id, payload);
      if (detailId !== this.#detailRequestId) return;
      this.#busy = false;
      this.#editing = false;
      this.#loadDetail(id, { success: USER_MESSAGES.edit.success });
      this.load();
    } catch (err) {
      if (detailId !== this.#detailRequestId) return;
      this.#setFormBusy(form, submit, false);
      if (err?.status === 409) {
        this.#editing = false;
        this.#loadDetail(id, { error: EDIT_CONFLICT });
        this.load();
        return;
      }
      this.#showRequestError(form, errorBox, err);
    } finally {
      this.#busy = false;
    }
  }

  async #confirmClose(button) {
    if (this.#busy || !this.#detail) return;
    const id = this.#detail.ticket.id;
    const region = this.#root.querySelector("[data-region='detail']");
    const detailId = this.#detailRequestId;
    this.#setFormBusy(region, button, true);
    try {
      await transitionTicket(id, "CONFIRM_CLOSE");
      if (detailId !== this.#detailRequestId) return;
      this.#busy = false;
      this.#confirmingClose = false;
      this.#loadDetail(id, { success: USER_MESSAGES.confirmClose.success });
      this.load();
    } catch (err) {
      if (detailId !== this.#detailRequestId) return;
      this.#setFormBusy(region, button, false);
      const box = region.querySelector("[data-role='detail-error']");
      if (box) box.textContent = err?.message || MESSAGES.errors.unknown;
    } finally {
      this.#busy = false;
    }
  }

  async #submitComment(form) {
    if (this.#busy || !this.#detail) return;
    const id = this.#detail.ticket.id;
    const control = form.elements.namedItem("content");
    const content = String(control?.value ?? "").trim();
    const fieldError = form.querySelector("[data-error-for='content']");
    const errorBox = form.querySelector("[data-role='form-error']");
    errorBox.textContent = "";
    fieldError.textContent = "";
    control?.setAttribute("aria-invalid", "false");
    if (!content) {
      fieldError.textContent = TICKET_MESSAGES.validation.commentRequired;
      control?.setAttribute("aria-invalid", "true");
      control?.focus();
      return;
    }
    const submit = form.querySelector("[data-role='submit']");
    const detailId = this.#detailRequestId;
    this.#setFormBusy(form, submit, true);
    try {
      await addTicketComment(id, content, "PUBLIC");
      if (detailId !== this.#detailRequestId) return;
      this.#busy = false;
      this.#loadDetail(id, { success: TICKET_MESSAGES.success.commentAdded });
    } catch (err) {
      if (detailId !== this.#detailRequestId) return;
      this.#setFormBusy(form, submit, false);
      if (err?.fieldErrors?.content) fieldError.textContent = String(err.fieldErrors.content);
      errorBox.textContent = err?.message || MESSAGES.errors.unknown;
    } finally {
      this.#busy = false;
    }
  }

  #closeModal() {
    const dialog = this.#root.querySelector("#mt-modal");
    if (dialog?.open) dialog.close();
  }

  #onModalClosed() {
    this.#detailRequestId += 1;
    this.#detail = null;
    this.#detailId = null;
    this.#editing = false;
    this.#confirmingClose = false;
    this.#busy = false;
    const opener = this.#opener;
    this.#opener = null;
    const id = opener?.dataset?.id;
    // El listado puede haberse re-renderizado: se busca el botón equivalente.
    const target =
      (opener?.isConnected && opener) ||
      (id && this.#root.querySelector(`.mt-item[data-id="${CSS.escape(id)}"]`)) ||
      null;
    target?.focus();
  }

  // ---------- Utilidades ----------

  #bindDialog(dialog) {
    if (!dialog) return;
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog && !this.#busy) dialog.close();
    });
    dialog.addEventListener("cancel", (e) => {
      if (this.#busy) e.preventDefault();
    });
    dialog.addEventListener("close", () => this.#onModalClosed());
  }

  #setFormBusy(scope, submit, busy, label) {
    this.#busy = busy;
    for (const el of scope?.querySelectorAll("button, input, select, textarea") ?? []) el.disabled = busy;
    const closeBtn = this.#root.querySelector("[data-action='close-modal']");
    if (closeBtn) closeBtn.disabled = busy;
    if (submit) {
      if (busy) submit.setAttribute("aria-busy", "true");
      else submit.removeAttribute("aria-busy");
      if (label) submit.textContent = label;
    }
  }

  #showRequestError(form, errorBox, err) {
    const fieldErrors = err?.fieldErrors ?? {};
    if (err?.status === 400 && Object.keys(fieldErrors).length) {
      paintFieldErrors(form, fieldErrors);
      const known = FIELDS.some((f) => fieldErrors[f]);
      errorBox.textContent = known ? "" : err.message || MESSAGES.errors.unknown;
      const first = FIELDS.find((f) => fieldErrors[f]);
      if (first) form.elements.namedItem(first)?.focus();
      return;
    }
    errorBox.textContent = err?.message || MESSAGES.errors.unknown;
  }

  #later(fn, ms) {
    const id = setTimeout(() => {
      this.#timers.delete(id);
      fn();
    }, ms);
    this.#timers.add(id);
  }

  // ---------- Eventos delegados ----------

  #onClick(e) {
    const tab = e.target.closest("[role='tab']");
    if (tab) {
      this.#selectTab(tab.dataset.tab);
      return;
    }
    const el = e.target.closest("[data-action]");
    if (!el) return;
    switch (el.dataset.action) {
      case "retry":
        this.load();
        break;
      case "reset-create": {
        const form = this.#root.querySelector("[data-form='create']");
        if (!form || this.#busy) break;
        this.#resetCreate();
        break;
      }
      case "create-another":
        this.#resetCreate();
        break;
      case "open":
        this.#openDetail(el.dataset.id, el);
        break;
      case "close-modal":
        if (!this.#busy) this.#closeModal();
        break;
      case "retry-detail":
        if (this.#detailId != null) this.#loadDetail(this.#detailId);
        break;
      case "edit":
        this.#editing = true;
        this.#renderDetail();
        this.#root.querySelector("[data-form='edit'] [name='title']")?.focus();
        break;
      case "cancel-edit":
        if (this.#busy) break;
        this.#editing = false;
        this.#renderDetail();
        this.#root.querySelector("[data-action='edit']")?.focus();
        break;
      case "confirm-close":
        this.#confirmingClose = true;
        this.#renderDetail();
        this.#root.querySelector("[data-action='cancel-close']")?.focus();
        break;
      case "cancel-close":
        if (this.#busy) break;
        this.#confirmingClose = false;
        this.#renderDetail();
        this.#root.querySelector("[data-action='confirm-close']")?.focus();
        break;
      case "do-close":
        this.#confirmClose(el);
        break;
      default:
        break;
    }
  }

  #onInput(e) {
    const target = e.target;
    if (target?.id === "mt-search") {
      this.#query = target.value;
      this.#renderList();
      return;
    }
    const form = target?.closest?.("form");
    if (!form) return;
    updateCounter(form, target);
    if (FIELDS.includes(target.name)) {
      const slot = form.querySelector(`[data-error-for="${target.name}"]`);
      if (slot?.textContent) {
        slot.textContent = "";
        form.querySelector(`[data-field="${target.name}"]`)?.classList.remove("field--invalid");
        target.setAttribute("aria-invalid", "false");
      }
    }
  }

  #onSubmit(e) {
    const form = e.target;
    e.preventDefault();
    switch (form?.dataset?.form) {
      case "create":
        this.#submitCreate(form);
        break;
      case "edit":
        this.#submitEdit(form);
        break;
      case "comment":
        this.#submitComment(form);
        break;
      default:
        break;
    }
  }

  #onKeydown(e) {
    const tab = e.target.closest?.("[role='tab']");
    if (!tab) return;
    const index = TABS.indexOf(tab.dataset.tab);
    let next = -1;
    if (e.key === "ArrowRight") next = (index + 1) % TABS.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TABS.length - 1;
    if (next < 0) return;
    e.preventDefault();
    this.#selectTab(TABS[next], { focus: true });
  }
}

if (!customElements.get("sd-user-portal")) customElements.define("sd-user-portal", SdUserPortal);
