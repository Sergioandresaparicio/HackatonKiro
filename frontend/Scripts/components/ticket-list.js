/**
 * <sd-ticket-list heading="..." scope="all|queue">: tabla de tickets con insignias de estado.
 * Columnas ID, Solicitante, Asunto / Categoría, Técnico Asignado y Estado; filtro por estado
 * y búsqueda locales. El alcance real lo aplica el backend según el usuario autenticado;
 * `scope="queue"` solo ajusta los textos (cola general del portal técnico).
 * Requirements 16.6, 20.
 */
import { attachStyles, escapeHtml } from "../utils/shadow-styles.js";
import { listTickets } from "../services/ticket.service.js";
import {
  STATUS_LABELS,
  statusLabel,
  statusClass,
  categoryLabel,
  TICKET_MESSAGES,
} from "../constants/messages.tickets.es.js";
import { MESSAGES } from "../constants/messages.es.js";

const L = TICKET_MESSAGES.labels;
const DEFAULT_HEADING = "Tickets";
const QUEUE_HEADING = "Cola general";

function normalize(value) {
  return String(value ?? "").trim().toUpperCase();
}

class SdTicketList extends HTMLElement {
  #root = null;
  #ready = null;
  #requestId = 0;
  #timers = new Set();
  #busy = false;
  #tickets = [];
  #status = "";
  #query = "";

  static get observedAttributes() {
    return ["heading", "scope"];
  }

  async connectedCallback() {
    if (!this.#root) {
      this.#root = this.attachShadow({ mode: "open" });
      this.#ready = attachStyles(this.#root, "ticket-list.css");
      this.#root.addEventListener("click", (e) => this.#onClick(e));
      this.#root.addEventListener("input", (e) => this.#onFilter(e));
      this.#root.addEventListener("change", (e) => this.#onFilter(e));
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
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue || !this.#root?.querySelector("[data-region='content']")) return;
    const title = this.#root.querySelector("#tl-title");
    if (title) title.textContent = this.#heading();
    if (this.#tickets.length) this.#renderData();
  }

  /** Vuelve a consultar los tickets. */
  reload() {
    return this.load();
  }

  async load() {
    await this.#ready;
    const requestId = ++this.#requestId;
    this.#renderState("loading");
    try {
      const tickets = await listTickets();
      if (requestId !== this.#requestId) return;
      this.#tickets = (Array.isArray(tickets) ? tickets : [])
        .slice()
        .sort((a, b) => Number(b.id) - Number(a.id));
      this.#renderData();
    } catch (err) {
      if (requestId !== this.#requestId) return;
      this.#renderState("error", err?.message || MESSAGES.errors.unknown);
    }
  }

  // ---------- Render ----------

  #isQueue() {
    return normalize(this.getAttribute("scope")) === "QUEUE";
  }

  #heading() {
    return this.getAttribute("heading") || (this.#isQueue() ? QUEUE_HEADING : DEFAULT_HEADING);
  }

  #emptyMessage() {
    return this.#isQueue() ? TICKET_MESSAGES.empty.queue : TICKET_MESSAGES.empty.tickets;
  }

  #renderShell() {
    const options = Object.entries(STATUS_LABELS)
      .map(([value, label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`)
      .join("");
    this.#root.insertAdjacentHTML(
      "beforeend",
      `<header class="toolbar">
        <h2 class="sd-dialog__title" id="tl-title">${escapeHtml(this.#heading())}</h2>
        <span class="toolbar__spacer"></span>
        <label class="sr-only" for="tl-status">${escapeHtml(L.status)}</label>
        <select class="field__input" id="tl-status" data-filter="status">
          <option value="">${escapeHtml(L.allStatuses)}</option>${options}
        </select>
        <label class="sr-only" for="tl-search">${escapeHtml(L.search)}</label>
        <input class="search" id="tl-search" type="search" data-filter="query"
          placeholder="${escapeHtml(L.search)}" autocomplete="off">
      </header>
      <section data-region="content" aria-live="polite" aria-labelledby="tl-title"></section>`,
    );
  }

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
    const content = this.#content();
    content.setAttribute("aria-busy", state === "loading" ? "true" : "false");
    content.innerHTML = html;
  }

  #filtered() {
    const query = this.#query.trim().toLowerCase();
    return this.#tickets.filter((t) => {
      if (this.#status && normalize(t.status) !== this.#status) return false;
      if (!query) return true;
      return [t.id, t.title, t.applicantUsername, t.technicianUsername, categoryLabel(t.category)]
        .some((v) => String(v ?? "").toLowerCase().includes(query));
    });
  }

  #row(ticket) {
    const sClass = statusClass(ticket.status);
    const badge = sClass ? ` badge--${escapeHtml(sClass)} status-badge status-badge--${escapeHtml(sClass)}` : "";
    const technician = ticket.technicianUsername
      ? escapeHtml(ticket.technicianUsername)
      : `<span class="ticket-unassigned">${escapeHtml(L.unassigned)}</span>`;
    return `<tr data-id="${escapeHtml(ticket.id)}">
      <th scope="row" class="col-id mono">#${escapeHtml(ticket.id)}</th>
      <td class="col-requester">${escapeHtml(ticket.applicantUsername)}</td>
      <td>
        <div class="ticket-subject">
          <span class="ticket-subject__title" title="${escapeHtml(ticket.title)}">${escapeHtml(ticket.title)}</span>
          <small class="ticket-subject__category">${escapeHtml(categoryLabel(ticket.category))}</small>
        </div>
      </td>
      <td class="col-technician">${technician}</td>
      <td class="col-status"><span class="badge${badge}">${escapeHtml(statusLabel(ticket.status))}</span></td>
    </tr>`;
  }

  #renderData() {
    if (!this.#tickets.length) {
      this.#renderState("empty", this.#emptyMessage());
      return;
    }
    const rows = this.#filtered();
    if (!rows.length) {
      this.#renderState("empty", "No hay tickets que coincidan con los filtros.");
      return;
    }
    const content = this.#content();
    content.setAttribute("aria-busy", "false");
    content.innerHTML = `<div class="table-wrap">
      <table class="sd-table ticket-table">
        <caption>${escapeHtml(this.#heading())} (${escapeHtml(rows.length)})</caption>
        <thead>
          <tr>
            <th scope="col" class="col-id">ID</th>
            <th scope="col" class="col-requester">${escapeHtml(L.applicant)}</th>
            <th scope="col">Asunto / Categoría</th>
            <th scope="col" class="col-technician">Técnico Asignado</th>
            <th scope="col" class="col-status">${escapeHtml(L.status)}</th>
          </tr>
        </thead>
        <tbody>${rows.map((t) => this.#row(t)).join("")}</tbody>
      </table>
    </div>`;
  }

  // ---------- Eventos ----------

  #onClick(e) {
    const action = e.target.closest("[data-action]")?.dataset.action;
    if (action === "retry") this.load();
  }

  #onFilter(e) {
    const filter = e.target.dataset?.filter;
    if (!filter) return;
    if (filter === "status") this.#status = normalize(e.target.value);
    else this.#query = e.target.value;
    if (this.#tickets.length) this.#renderData();
  }
}

if (!customElements.get("sd-ticket-list")) customElements.define("sd-ticket-list", SdTicketList);
