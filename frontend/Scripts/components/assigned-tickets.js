/**
 * <sd-assigned-tickets>: tickets asignados al técnico con pestañas por estado, buscador
 * `#search-input` y modal `#ticket-modal` (detalle, transiciones, comentarios e historial).
 * API pública: `setFilter(status)` y `reload()`.
 * Requirements 17.2, 17.4–17.7, 20, 21.
 */
import { attachStyles, escapeHtml } from "../utils/shadow-styles.js";
import {
  listTickets,
  getTicketById,
  transitionTicket,
  getTicketComments,
  addTicketComment,
  getTicketHistory,
} from "../services/ticket.service.js";
import {
  statusLabel,
  statusClass,
  priorityLabel,
  priorityClass,
  categoryLabel,
  TRANSITION_LABELS,
  HISTORY_ACTION_LABELS,
  TICKET_MESSAGES,
} from "../constants/messages.tickets.es.js";

const FILTERS = Object.freeze(["ALL", "ASSIGNED", "IN_PROGRESS", "RESOLVED"]);
const FILTER_LABELS = Object.freeze({
  ALL: "Todos",
  ASSIGNED: statusLabel("ASSIGNED"),
  IN_PROGRESS: statusLabel("IN_PROGRESS"),
  RESOLVED: statusLabel("RESOLVED"),
});
/** Única transición disponible para el técnico según el estado actual. */
const TECH_TRANSITIONS = Object.freeze({ ASSIGNED: "START_PROGRESS", IN_PROGRESS: "RESOLVE" });
const SUCCESS_MS = 4000;
const M = TICKET_MESSAGES;
const L = TICKET_MESSAGES.labels;
const NO_MATCHES = "No hay tickets que coincidan con la búsqueda.";
const CLOSED_NOTE = "El ticket está cerrado: ya no admite comentarios.";

function upper(value) {
  return String(value ?? "").trim().toUpperCase();
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("es");
}

function toTime(value) {
  const time = new Date(value ?? "").getTime();
  return Number.isNaN(time) ? 0 : time;
}

function chronological(items, dateKey) {
  return [...items].sort((a, b) => toTime(a[dateKey]) - toTime(b[dateKey]) || (Number(a.id) || 0) - (Number(b.id) || 0));
}

function statusBadge(status) {
  const cls = statusClass(status);
  return `<span class="badge${cls ? ` badge--${escapeHtml(cls)}` : ""}">${escapeHtml(statusLabel(status))}</span>`;
}

function priorityBadge(priority) {
  const cls = priorityClass(priority);
  return `<span class="badge${cls ? ` badge--priority-${escapeHtml(cls)}` : ""}">${escapeHtml(priorityLabel(priority))}</span>`;
}

class SdAssignedTickets extends HTMLElement {
  #root = null;
  #ready = null;
  #requestId = 0;
  #detailRequestId = 0;
  #timers = new Set();
  #busy = false;
  #filter = "ALL";
  #query = "";
  #tickets = null;
  #loadError = "";
  #current = null;
  #opener = null;
  #dialog = null;

  async connectedCallback() {
    if (!this.#root) {
      this.#root = this.attachShadow({ mode: "open" });
      this.#ready = attachStyles(this.#root, "assigned-tickets.css");
      await this.#ready;
      this.#renderShell();
      this.#bindEvents();
    } else {
      await this.#ready;
    }
    this.load();
  }

  disconnectedCallback() {
    for (const id of this.#timers) clearTimeout(id);
    this.#timers.clear();
    this.#requestId += 1;
    this.#detailRequestId += 1;
  }

  /** Cambia la pestaña activa. Puede llamarse antes de que termine la carga. */
  setFilter(status) {
    const value = upper(status);
    if (!FILTERS.includes(value)) return false;
    this.#filter = value;
    if (this.#root?.querySelector("[role='tablist']")) {
      this.#syncTabs();
      this.#renderList();
    }
    return true;
  }

  reload() {
    return this.load();
  }

  async load() {
    if (!this.#root?.querySelector("[data-region='list']")) return;
    const requestId = ++this.#requestId;
    this.#tickets = null;
    this.#loadError = "";
    this.#renderList();
    try {
      const tickets = await listTickets();
      if (requestId !== this.#requestId) return;
      this.#tickets = tickets;
    } catch (err) {
      if (requestId !== this.#requestId) return;
      this.#loadError = err?.message || "No se pudieron cargar los tickets.";
    }
    this.#renderList();
  }

  // ---------- Estructura ----------

  #renderShell() {
    const tabs = FILTERS.map(
      (f) => `<button type="button" class="tab" role="tab" id="tab-${escapeHtml(f)}" data-filter="${escapeHtml(f)}"
        aria-controls="assigned-panel" aria-selected="false" tabindex="-1">${escapeHtml(FILTER_LABELS[f])}</button>`
    ).join("");

    this.#root.insertAdjacentHTML(
      "beforeend",
      `<div class="assigned__layout">
        <div class="assigned__header">
          <div class="tabs" role="tablist" aria-label="Filtrar tickets por estado">${tabs}</div>
        </div>
        <div class="toolbar">
          <label class="sr-only" for="search-input">${escapeHtml(L.search)}</label>
          <input type="search" id="search-input" class="search" autocomplete="off"
            placeholder="Buscar por título, descripción, ID o solicitante">
        </div>
        <section id="assigned-panel" role="tabpanel" data-region="list" aria-live="polite"></section>
      </div>
      <dialog id="ticket-modal" class="sd-dialog" aria-labelledby="ticket-modal-title">
        <header class="sd-dialog__header">
          <h2 class="sd-dialog__title" id="ticket-modal-title">${escapeHtml(L.detail)}</h2>
          <button type="button" class="btn btn--ghost btn--sm" data-action="close" aria-label="Cerrar detalle" autofocus>✕</button>
        </header>
        <div class="sd-dialog__body">
          <p class="notice notice--error" role="alert" data-region="modal-error"></p>
          <p class="notice notice--success" role="status" data-region="modal-success"></p>
          <div data-region="detail" aria-live="polite"></div>
        </div>
      </dialog>`
    );
    this.#dialog = this.#root.querySelector("#ticket-modal");
    this.#syncTabs();
  }

  #bindEvents() {
    this.#root.addEventListener("click", (e) => this.#onClick(e));
    this.#root.querySelector("[role='tablist']").addEventListener("keydown", (e) => this.#onTabKey(e));
    this.#root.querySelector("#search-input").addEventListener("input", (e) => {
      this.#query = e.target.value;
      this.#renderList();
    });
    this.#dialog.addEventListener("click", (e) => {
      if (e.target === this.#dialog && !this.#busy) this.#dialog.close();
    });
    this.#dialog.addEventListener("cancel", (e) => {
      if (this.#busy) e.preventDefault();
    });
    this.#dialog.addEventListener("close", () => this.#onDialogClosed());
    this.#dialog.addEventListener("submit", (e) => {
      if (e.target.matches("[data-form='comment']")) {
        e.preventDefault();
        this.#submitComment(e.target);
      }
    });
  }

  #syncTabs() {
    for (const tab of this.#root.querySelectorAll("[role='tab']")) {
      const active = tab.dataset.filter === this.#filter;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
    }
    this.#root.querySelector("#assigned-panel")?.setAttribute("aria-labelledby", `tab-${this.#filter}`);
  }

  #onTabKey(e) {
    const tabs = [...this.#root.querySelectorAll("[role='tab']")];
    const index = tabs.indexOf(e.target.closest("[role='tab']"));
    if (index < 0) return;
    let next = null;
    if (e.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    if (next === null) return;
    e.preventDefault();
    tabs[next].focus();
    this.setFilter(tabs[next].dataset.filter);
  }

  // ---------- Listado ----------

  #visibleTickets() {
    const q = this.#query.trim().toLowerCase();
    return (this.#tickets ?? []).filter((t) => {
      if (this.#filter !== "ALL" && upper(t.status) !== this.#filter) return false;
      if (!q) return true;
      return [t.title, t.description, t.id, t.applicantUsername].some((v) =>
        String(v ?? "").toLowerCase().includes(q)
      );
    });
  }

  #renderList() {
    const region = this.#root?.querySelector("[data-region='list']");
    if (!region) return;
    if (this.#loadError) {
      region.innerHTML = `<div class="state"><p class="notice notice--error" role="alert">${escapeHtml(this.#loadError)}</p>
        <button type="button" class="btn btn--secondary" data-action="retry">Reintentar</button></div>`;
      return;
    }
    if (this.#tickets === null) {
      region.innerHTML = `<div class="state" aria-busy="true">Cargando...</div>`;
      return;
    }
    const tickets = this.#visibleTickets();
    if (!tickets.length) {
      const message = this.#query.trim()
        ? NO_MATCHES
        : this.#filter === "RESOLVED"
          ? M.empty.resolved
          : M.empty.assigned;
      region.innerHTML = `<div class="state" role="status">${escapeHtml(message)}</div>`;
      return;
    }
    region.innerHTML = `<ul class="ticket-cards" aria-label="Tickets asignados">${tickets
      .map(
        (t) => `<li><button type="button" class="ticket-card" data-action="open" data-id="${escapeHtml(t.id)}"
          aria-label="${escapeHtml(`Abrir ticket #${t.id}: ${t.title ?? ""}`)}">
          <span class="ticket-card__id">#${escapeHtml(t.id)}</span>
          <h3 class="ticket-card__title">${escapeHtml(t.title)}</h3>
          <span class="ticket-card__meta">
            ${statusBadge(t.status)} ${priorityBadge(t.priority)}
            <span class="chip">${escapeHtml(categoryLabel(t.category))}</span>
          </span>
          <span class="ticket-card__meta">
            <span>${escapeHtml(L.applicant)}: ${escapeHtml(t.applicantUsername)}</span>
            <span>${escapeHtml(formatDate(t.createdAt))}</span>
          </span>
        </button></li>`
      )
      .join("")}</ul>`;
  }

  // ---------- Eventos ----------

  #onClick(e) {
    const el = e.target.closest?.("[data-action], [role='tab']");
    if (!el) return;
    if (el.getAttribute("role") === "tab") {
      this.setFilter(el.dataset.filter);
      return;
    }
    switch (el.dataset.action) {
      case "retry":
        this.load();
        break;
      case "open":
        this.#openTicket(el.dataset.id, el);
        break;
      case "close":
        if (!this.#busy) this.#dialog.close();
        break;
      case "retry-detail":
        if (this.#current) this.#loadDetail(this.#current.id);
        break;
      case "transition":
        this.#runTransition(el.dataset.transition);
        break;
      default:
        break;
    }
  }

  // ---------- Modal de detalle ----------

  #openTicket(id, opener) {
    this.#opener = opener ?? null;
    this.#current = { id };
    this.#setModalError("");
    this.#setModalSuccess("");
    this.#root.querySelector("[data-region='detail']").replaceChildren(); // sin borradores del ticket anterior
    if (!this.#dialog.open) this.#dialog.showModal();
    (this.#dialog.querySelector("[autofocus]") ?? this.#dialog.querySelector("button, input, select, textarea"))?.focus();
    this.#loadDetail(id);
  }

  #onDialogClosed() {
    this.#detailRequestId += 1; // descarta respuestas pendientes
    this.#current = null;
    const opener = this.#opener;
    this.#opener = null;
    if (opener?.isConnected) opener.focus();
    else {
      const id = opener?.dataset?.id;
      if (id) this.#root.querySelector(`.ticket-card[data-id="${CSS.escape(id)}"]`)?.focus();
    }
  }

  async #loadDetail(id) {
    const requestId = ++this.#detailRequestId;
    const region = this.#root.querySelector("[data-region='detail']");
    const draft = this.#readDraft();
    region.innerHTML = `<div class="state" aria-busy="true">Cargando...</div>`;
    try {
      const [ticket, comments, history] = await Promise.all([
        getTicketById(id),
        getTicketComments(id),
        getTicketHistory(id),
      ]);
      if (requestId !== this.#detailRequestId) return;
      this.#current = ticket ?? { id };
      this.#renderDetail(this.#current, comments, history, draft);
    } catch (err) {
      if (requestId !== this.#detailRequestId) return;
      region.innerHTML = `<div class="state"><p class="notice notice--error" role="alert">${escapeHtml(
        err?.message || "No se pudo cargar el ticket."
      )}</p><button type="button" class="btn btn--secondary" data-action="retry-detail">Reintentar</button></div>`;
    }
  }

  #readDraft() {
    const form = this.#root.querySelector("[data-form='comment']");
    if (!form) return null;
    return { content: form.elements.content?.value ?? "", visibility: form.elements.visibility?.value ?? "PUBLIC" };
  }

  #renderDetail(ticket, comments, history, draft) {
    const status = upper(ticket.status);
    const transition = TECH_TRANSITIONS[status];
    const actions = transition
      ? `<button type="button" class="btn btn--primary" data-action="transition" data-transition="${escapeHtml(transition)}">${escapeHtml(
          TRANSITION_LABELS[transition]
        )}</button>`
      : `<p class="notice notice--info" role="status">No hay acciones disponibles para este estado.</p>`;

    const commentForm =
      status === "CLOSED"
        ? `<p class="notice notice--info" role="status">${escapeHtml(CLOSED_NOTE)}</p>`
        : `<form class="comment-form" data-form="comment" novalidate>
            <div class="field">
              <label class="field__label" for="comment-content">${escapeHtml(L.addComment)}</label>
              <textarea id="comment-content" name="content" class="field__input" rows="3" required
                placeholder="${escapeHtml(L.commentPlaceholder)}" aria-describedby="comment-content-error">${escapeHtml(
                  draft?.content ?? ""
                )}</textarea>
              <p class="field__error" id="comment-content-error" data-error-for="content" role="alert"></p>
            </div>
            <div class="field">
              <label class="field__label" for="comment-visibility">Visibilidad</label>
              <select id="comment-visibility" name="visibility" class="field__input">
                <option value="PUBLIC">${escapeHtml(M.visibility.PUBLIC)}</option>
                <option value="INTERNAL">${escapeHtml(M.visibility.INTERNAL)}</option>
              </select>
            </div>
            <div class="form-actions">
              <button type="submit" class="btn btn--primary" data-role="comment-submit">${escapeHtml(L.addComment)}</button>
            </div>
          </form>`;

    this.#root.querySelector("[data-region='detail']").innerHTML = `
      <div class="ticket-detail">
        <div class="ticket-detail__main">
          <div>
            <span class="ticket-card__id">#${escapeHtml(ticket.id)}</span>
            <h3 class="ticket-card__title">${escapeHtml(ticket.title)}</h3>
          </div>
          <p class="ticket-detail__description">${escapeHtml(ticket.description)}</p>
          <div id="lifecycle-actions" class="lifecycle-actions">${actions}</div>
          <section aria-labelledby="ticket-comments-title">
            <h4 id="ticket-comments-title">${escapeHtml(L.comments)}</h4>
            <div data-region="comments">${this.#commentsHtml(comments)}</div>
          </section>
          ${commentForm}
        </div>
        <aside class="ticket-detail__aside">
          <dl class="ticket-detail__facts">
            <dt>${escapeHtml(L.status)}</dt><dd>${statusBadge(ticket.status)}</dd>
            <dt>${escapeHtml(L.priority)}</dt><dd>${priorityBadge(ticket.priority)}</dd>
            <dt>${escapeHtml(L.category)}</dt><dd>${escapeHtml(categoryLabel(ticket.category))}</dd>
            <dt>${escapeHtml(L.applicant)}</dt><dd>${escapeHtml(ticket.applicantUsername)}</dd>
            <dt>${escapeHtml(L.technician)}</dt><dd>${escapeHtml(ticket.technicianUsername || L.unassigned)}</dd>
            <dt>${escapeHtml(L.createdAt)}</dt><dd>${escapeHtml(formatDate(ticket.createdAt))}</dd>
            <dt>${escapeHtml(L.updatedAt)}</dt><dd>${escapeHtml(formatDate(ticket.updatedAt))}</dd>
          </dl>
          <section aria-labelledby="ticket-history-title">
            <h4 id="ticket-history-title">${escapeHtml(L.history)}</h4>
            ${this.#historyHtml(history)}
          </section>
        </aside>
      </div>`;

    const select = this.#root.querySelector("#comment-visibility");
    if (select && draft?.visibility) select.value = draft.visibility === "INTERNAL" ? "INTERNAL" : "PUBLIC";
    this.#setBusyControls(this.#busy);
  }

  #commentsHtml(comments) {
    if (!comments.length) return `<p class="state" role="status">${escapeHtml(M.empty.comments)}</p>`;
    return `<ul class="comments">${chronological(comments, "createdAt")
      .map((c) => {
        const internal = upper(c.visibility) === "INTERNAL";
        return `<li class="comment${internal ? " comment--internal" : ""}">
          <div class="comment__header">
            <span class="comment__author">${escapeHtml(c.authorUsername)}</span>
            <time datetime="${escapeHtml(c.createdAt)}">${escapeHtml(formatDate(c.createdAt))}</time>
            ${internal
              ? `<span class="chip">${escapeHtml(M.visibility.INTERNAL)}</span>`
              : `<span class="sr-only">${escapeHtml(M.visibility.PUBLIC)}</span>`}
          </div>
          <p class="comment__body">${escapeHtml(c.content)}</p>
        </li>`;
      })
      .join("")}</ul>`;
  }

  #historyHtml(history) {
    if (!history.length) return `<p class="state" role="status">${escapeHtml(M.empty.history)}</p>`;
    return `<ol class="history">${chronological(history, "changedAt")
      .map((h) => {
        const previous = h.previousStatus == null ? M.history.initialStatus : statusLabel(h.previousStatus);
        const action = HISTORY_ACTION_LABELS[upper(h.action)] ?? String(h.action ?? "");
        return `<li class="history__item">
          <span class="history__dot" aria-hidden="true"></span>
          <strong>${escapeHtml(previous)} → ${escapeHtml(statusLabel(h.newStatus))}</strong>
          <span> · ${escapeHtml(action)}</span>
          ${h.changedBy ? `<span> ${escapeHtml(M.history.changedBy)} ${escapeHtml(h.changedBy)}</span>` : ""}
          <time class="history__time" datetime="${escapeHtml(h.changedAt)}">${escapeHtml(formatDate(h.changedAt))}</time>
        </li>`;
      })
      .join("")}</ol>`;
  }

  // ---------- Acciones ----------

  async #runTransition(action) {
    const ticket = this.#current;
    if (this.#busy || !ticket || TECH_TRANSITIONS[upper(ticket.status)] !== action) return;
    const requestId = this.#detailRequestId;
    this.#setBusy(true);
    this.#setModalError("");
    this.#setModalSuccess("");
    try {
      await transitionTicket(ticket.id, action);
      if (requestId !== this.#detailRequestId) return;
      this.#setModalSuccess(M.success.transitioned);
      this.load();
      await this.#loadDetail(ticket.id);
    } catch (err) {
      if (requestId !== this.#detailRequestId) return;
      this.#setModalError(err?.message || "No se pudo actualizar el estado del ticket.");
    } finally {
      this.#setBusy(false);
    }
  }

  async #submitComment(form) {
    const ticket = this.#current;
    if (this.#busy || !ticket) return;
    const content = form.elements.content.value.trim();
    const visibility = form.elements.visibility.value === "INTERNAL" ? "INTERNAL" : "PUBLIC";
    const errorEl = form.querySelector("[data-error-for='content']");
    errorEl.textContent = "";
    form.querySelector(".field")?.classList.remove("field--invalid");
    this.#setModalError("");
    this.#setModalSuccess("");
    if (!content) {
      errorEl.textContent = M.validation.commentRequired;
      form.querySelector(".field")?.classList.add("field--invalid");
      form.elements.content.focus();
      return;
    }
    const requestId = this.#detailRequestId;
    this.#setBusy(true);
    try {
      await addTicketComment(ticket.id, content, visibility);
      if (requestId !== this.#detailRequestId) return;
      form.elements.content.value = "";
      this.#setModalSuccess(M.success.commentAdded);
      const comments = await getTicketComments(ticket.id);
      if (requestId !== this.#detailRequestId) return;
      const region = this.#root.querySelector("[data-region='comments']");
      if (region) region.innerHTML = this.#commentsHtml(comments);
    } catch (err) {
      if (requestId !== this.#detailRequestId) return;
      const fieldMessage = err?.fieldErrors?.content;
      if (fieldMessage) {
        errorEl.textContent = String(fieldMessage);
        form.querySelector(".field")?.classList.add("field--invalid");
      } else {
        this.#setModalError(err?.message || "No se pudo agregar el comentario.");
      }
    } finally {
      this.#setBusy(false);
    }
  }

  #setBusy(busy) {
    this.#busy = busy;
    this.#dialog?.setAttribute("aria-busy", String(busy));
    this.#setBusyControls(busy);
  }

  #setBusyControls(busy) {
    this.#dialog
      ?.querySelectorAll("[data-action='transition'], [data-action='close'], [data-role='comment-submit']")
      .forEach((btn) => {
        btn.disabled = busy;
      });
  }

  #setModalError(message) {
    const el = this.#root.querySelector("[data-region='modal-error']");
    if (el) el.textContent = message;
  }

  #setModalSuccess(message) {
    const el = this.#root.querySelector("[data-region='modal-success']");
    if (!el) return;
    el.textContent = message;
    if (message) this.#later(() => { if (el.textContent === message) el.textContent = ""; }, SUCCESS_MS);
  }

  #later(fn, ms) {
    const id = setTimeout(() => {
      this.#timers.delete(id);
      fn();
    }, ms);
    this.#timers.add(id);
  }
}

if (!customElements.get("sd-assigned-tickets")) {
  customElements.define("sd-assigned-tickets", SdAssignedTickets);
}
