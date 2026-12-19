/**
 * <sd-ticket-assign>: asignación y reasignación de tickets OPEN/ASSIGNED.
 * Lista de tickets (listbox) y panel de técnicos ordenados por menor carga.
 * Requirements 16.1–16.5, 20, 21.
 */
import { attachStyles, escapeHtml } from "../utils/shadow-styles.js";
import {
  listTickets,
  getTicketById,
  assignTicket,
  reassignTicket,
} from "../services/ticket.service.js";
import { listTechnicians, listAvailableTechnicians } from "../services/technician.service.js";
import {
  statusLabel,
  categoryLabel,
  priorityLabel,
  priorityClass,
  priorityRank,
  TICKET_MESSAGES,
} from "../constants/messages.tickets.es.js";
import { availabilityLabel, TECHNICIAN_MESSAGES } from "../constants/messages.technicians.es.js";
import { validateJustification, JUSTIFICATION_MAX } from "../validators/new-user.validator.js";
import { MESSAGES } from "../constants/messages.es.js";

const NOTICE_MS = 4000;
const AUTO_JUSTIFICATION =
  "Reasignación automática: el ticket ya estaba asignado al momento de asignar.";
const ASSIGNABLE = new Set(["OPEN", "ASSIGNED"]);
const L = TICKET_MESSAGES.labels;
const V = TICKET_MESSAGES.validation;

function statusOf(ticket) {
  return String(ticket?.status ?? "").trim().toUpperCase();
}

class SdTicketAssign extends HTMLElement {
  #root = null;
  #ready = null;
  #requestId = 0;
  #timers = new Set();
  #busy = false;
  #tickets = [];
  #available = [];
  #technicians = [];
  #selectedId = null;
  #noticeTimer = null;

  async connectedCallback() {
    if (!this.#root) {
      this.#root = this.attachShadow({ mode: "open" });
      this.#ready = attachStyles(this.#root, "ticket-assign.css");
      this.#root.addEventListener("click", (e) => this.#onClick(e));
      this.#root.addEventListener("keydown", (e) => this.#onKeydown(e));
      this.#root.addEventListener("submit", (e) => this.#onSubmit(e));
      this.#root.addEventListener("input", (e) => this.#onInput(e));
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
    this.#noticeTimer = null;
  }

  /** Vuelve a consultar tickets y técnicos. */
  reload() {
    return this.load();
  }

  async load() {
    await this.#ready;
    const requestId = ++this.#requestId;
    this.#renderState("loading");
    try {
      const [tickets, available, technicians] = await Promise.all([
        listTickets(),
        listAvailableTechnicians(),
        listTechnicians(),
      ]);
      if (requestId !== this.#requestId) return;
      this.#tickets = (Array.isArray(tickets) ? tickets : [])
        .filter((t) => ASSIGNABLE.has(statusOf(t)))
        .sort(
          (a, b) =>
            (statusOf(a) === "OPEN" ? 0 : 1) - (statusOf(b) === "OPEN" ? 0 : 1) ||
            priorityRank(a.priority) - priorityRank(b.priority) ||
            Number(a.id) - Number(b.id),
        );
      this.#available = Array.isArray(available) ? available : [];
      this.#technicians = Array.isArray(technicians) ? technicians : [];
      if (!this.#tickets.length) {
        this.#selectedId = null;
        this.#renderState("empty", TICKET_MESSAGES.empty.unassigned);
        return;
      }
      if (!this.#tickets.some((t) => String(t.id) === String(this.#selectedId))) {
        this.#selectedId = this.#tickets[0].id;
      }
      this.#renderData();
    } catch (err) {
      if (requestId !== this.#requestId) return;
      this.#renderState("error", err?.message || MESSAGES.errors.unknown);
    }
  }

  // ---------- Render ----------

  #renderShell() {
    this.#root.insertAdjacentHTML(
      "beforeend",
      `<p class="notice notice--success" data-region="notice" role="status"></p>
      <section data-region="content" aria-live="polite"></section>`,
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

  #renderData() {
    const content = this.#content();
    content.setAttribute("aria-busy", "false");
    content.innerHTML = `<div class="assign-layout">
        <section aria-labelledby="assign-tickets-title">
          <h2 class="assign-panel__title" id="assign-tickets-title">Tickets por asignar</h2>
          <ul class="assign-tickets" role="listbox" aria-labelledby="assign-tickets-title">
            ${this.#tickets.map((t) => this.#ticketItem(t)).join("")}
          </ul>
        </section>
        <aside class="assign-panel" data-region="panel" aria-labelledby="assign-panel-title"></aside>
      </div>`;
    this.#renderPanel();
  }

  #ticketItem(ticket) {
    const selected = String(ticket.id) === String(this.#selectedId);
    const assigned = statusOf(ticket) === "ASSIGNED";
    const label = assigned
      ? `<span class="assign-label assign-label--assigned">[Asignado a ${escapeHtml(ticket.technicianUsername || L.unassigned)}]</span>`
      : `<span class="assign-label assign-label--unassigned">[Sin asignar]</span>`;
    const pClass = priorityClass(ticket.priority);
    return `<li role="presentation">
      <button type="button" class="assign-ticket" role="option"
        aria-selected="${selected ? "true" : "false"}" tabindex="${selected ? "0" : "-1"}"
        data-action="select" data-id="${escapeHtml(ticket.id)}">
        <span class="assign-ticket__id">#${escapeHtml(ticket.id)}</span>
        <span class="assign-ticket__title">${escapeHtml(ticket.title)}</span>
        <span class="assign-ticket__meta">
          ${label}
          <span class="badge${pClass ? ` badge--priority-${escapeHtml(pClass)}` : ""}">${escapeHtml(priorityLabel(ticket.priority))}</span>
          <span>${escapeHtml(categoryLabel(ticket.category))}</span>
        </span>
      </button>
    </li>`;
  }

  #selectedTicket() {
    return this.#tickets.find((t) => String(t.id) === String(this.#selectedId)) ?? null;
  }

  /** Disponibles (menor carga primero) y después el resto; excluye al técnico actual. */
  #technicianOptions(ticket) {
    const current = statusOf(ticket) === "ASSIGNED" ? ticket.technicianUsername : null;
    const byName = new Map(this.#technicians.map((t) => [t.username, t]));
    const availableNames = new Set(this.#available.map((t) => t.username));
    const first = this.#available
      .filter((t) => t.username && t.username !== current)
      .map((t) => ({
        username: t.username,
        specialty: t.specialty ?? byName.get(t.username)?.specialty ?? null,
        activeTicketsCount: t.activeTicketsCount ?? 0,
        availabilityStatus: t.availabilityStatus ?? byName.get(t.username)?.availabilityStatus ?? "AVAILABLE",
        available: true,
      }));
    const rest = this.#technicians
      .filter((t) => t.username && t.username !== current && !availableNames.has(t.username))
      .map((t) => ({ ...t, available: false }));
    return [...first, ...rest];
  }

  #techOption(tech) {
    const count = Number(tech.activeTicketsCount ?? 0);
    return `<label class="tech-option${tech.available ? "" : " tech-option--unavailable"}">
      <input type="radio" name="technician" value="${escapeHtml(tech.username)}">
      <span class="tech-option__name">${escapeHtml(tech.username)}
        <span class="tech-option__specialty">${escapeHtml(tech.specialty || TECHNICIAN_MESSAGES.labels.noSpecialty)}</span>
      </span>
      <span class="tech-option__load">${escapeHtml(availabilityLabel(tech.availabilityStatus))} · ${escapeHtml(count)} ${escapeHtml(count === 1 ? "activo" : "activos")}</span>
    </label>`;
  }

  #renderPanel() {
    const panel = this.#root.querySelector("[data-region='panel']");
    if (!panel) return;
    const ticket = this.#selectedTicket();
    if (!ticket) {
      panel.innerHTML = `<div class="state" role="status">${escapeHtml(L.selectTechnician)}</div>`;
      return;
    }
    const assigned = statusOf(ticket) === "ASSIGNED";
    const options = this.#technicianOptions(ticket);
    const actionLabel = assigned ? L.reassign : L.assign;
    const techList = options.length
      ? options.map((t) => this.#techOption(t)).join("")
      : `<div class="state" role="status">${escapeHtml(TICKET_MESSAGES.empty.technicians)}</div>`;
    const justification = assigned
      ? `<div class="field assign-justification">
          <label class="field__label" for="assign-justification">${escapeHtml(L.justification)}</label>
          <textarea class="field__input" id="assign-justification" name="justification"
            maxlength="${escapeHtml(JUSTIFICATION_MAX)}" required
            aria-describedby="assign-justification-counter assign-justification-error"></textarea>
          <span class="field__counter" id="assign-justification-counter" aria-live="polite">0 / ${escapeHtml(JUSTIFICATION_MAX)}</span>
          <p class="field__error" id="assign-justification-error" data-error-for="justification" role="alert"></p>
        </div>`
      : "";
    panel.innerHTML = `<h2 class="assign-panel__title" id="assign-panel-title">${escapeHtml(actionLabel)} ticket #${escapeHtml(ticket.id)}</h2>
      <p class="field__hint">${escapeHtml(ticket.title)} · ${escapeHtml(statusLabel(ticket.status))}</p>
      <form novalidate data-form="assign">
        <fieldset class="tech-options" aria-describedby="assign-technician-error">
          <legend class="field__label">${escapeHtml(L.selectTechnician)}</legend>
          ${techList}
        </fieldset>
        <p class="field__error" id="assign-technician-error" data-error-for="technicianUsername" role="alert"></p>
        ${justification}
        <p class="notice notice--error" data-slot="panel-error" role="alert" hidden></p>
        <div class="form-actions">
          <button type="submit" class="btn btn--primary" data-slot="submit"${options.length ? "" : " disabled"}>${escapeHtml(actionLabel)}</button>
        </div>
      </form>`;
  }

  // ---------- Eventos ----------

  #onClick(e) {
    const target = e.target.closest("[data-action]");
    if (!target) return;
    const action = target.dataset.action;
    if (action === "retry") this.load();
    else if (action === "select") this.#select(target.dataset.id);
  }

  #onKeydown(e) {
    const option = e.target.closest?.(".assign-ticket");
    if (!option) return;
    const options = [...this.#root.querySelectorAll(".assign-ticket")];
    const index = options.indexOf(option);
    let next = -1;
    if (e.key === "ArrowDown") next = Math.min(index + 1, options.length - 1);
    else if (e.key === "ArrowUp") next = Math.max(index - 1, 0);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = options.length - 1;
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      this.#select(option.dataset.id);
      return;
    }
    if (next >= 0) {
      e.preventDefault();
      options[next].focus();
    }
  }

  #onInput(e) {
    if (e.target.id !== "assign-justification") return;
    const counter = this.#root.querySelector("#assign-justification-counter");
    if (counter) counter.textContent = `${e.target.value.length} / ${JUSTIFICATION_MAX}`;
    this.#setFieldError("justification", "");
  }

  #select(id) {
    if (this.#busy || id === undefined) return;
    this.#selectedId = id;
    for (const option of this.#root.querySelectorAll(".assign-ticket")) {
      const selected = option.dataset.id === String(id);
      option.setAttribute("aria-selected", selected ? "true" : "false");
      option.tabIndex = selected ? 0 : -1;
    }
    this.#renderPanel();
  }

  #setFieldError(field, message) {
    const el = this.#root.querySelector(`[data-error-for="${field}"]`);
    if (!el) return;
    el.textContent = message;
    el.closest(".field")?.classList.toggle("field--invalid", Boolean(message));
  }

  #setPanelError(message) {
    const el = this.#root.querySelector("[data-slot='panel-error']");
    if (!el) return;
    el.textContent = message;
    el.hidden = !message;
  }

  #showNotice(message) {
    const notice = this.#root.querySelector("[data-region='notice']");
    if (!notice) return;
    notice.textContent = message;
    if (this.#noticeTimer !== null) {
      clearTimeout(this.#noticeTimer);
      this.#timers.delete(this.#noticeTimer);
    }
    this.#noticeTimer = this.#later(() => {
      this.#noticeTimer = null;
      notice.textContent = "";
    }, NOTICE_MS);
  }

  async #onSubmit(e) {
    if (e.target.dataset.form !== "assign") return;
    e.preventDefault();
    if (this.#busy) return;
    const ticket = this.#selectedTicket();
    if (!ticket) return;
    const form = e.target;
    const technician = form.querySelector("input[name='technician']:checked")?.value ?? "";
    const assigned = statusOf(ticket) === "ASSIGNED";
    const justification = form.querySelector("#assign-justification")?.value.trim() ?? "";

    this.#setPanelError("");
    this.#setFieldError("technicianUsername", technician ? "" : V.technicianRequired);
    const justificationError = assigned ? validateJustification(justification) : "";
    this.#setFieldError("justification", justificationError);
    if (!technician || justificationError) return;

    const submit = form.querySelector("[data-slot='submit']");
    this.#busy = true;
    submit?.setAttribute("aria-busy", "true");
    if (submit) submit.disabled = true;
    try {
      let reassigned = assigned;
      if (assigned) {
        await reassignTicket(ticket.id, technician, justification);
      } else {
        try {
          await assignTicket(ticket.id, technician);
        } catch (err) {
          if (err?.status !== 400) throw err;
          const fresh = await getTicketById(ticket.id);
          if (statusOf(fresh) !== "ASSIGNED") throw err;
          await reassignTicket(ticket.id, technician, justification || AUTO_JUSTIFICATION);
          reassigned = true;
        }
      }
      this.#busy = false;
      this.#showNotice(reassigned ? TICKET_MESSAGES.success.reassigned : TICKET_MESSAGES.success.assigned);
      await this.load();
    } catch (err) {
      const fieldErrors = err?.fieldErrors ?? {};
      for (const [field, message] of Object.entries(fieldErrors)) this.#setFieldError(field, String(message));
      this.#setPanelError(err?.message || MESSAGES.errors.unknown);
    } finally {
      this.#busy = false;
      if (submit?.isConnected) {
        submit.removeAttribute("aria-busy");
        submit.disabled = false;
      }
    }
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

if (!customElements.get("sd-ticket-assign")) customElements.define("sd-ticket-assign", SdTicketAssign);
