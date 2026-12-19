/**
 * <sd-technician-directory>: carga activa, disponibilidad y especialidad de cada técnico.
 * Diálogos `#tech-edit-dialog` (perfil) y `#confirm-dialog` (baja, `409` inline).
 * Requirements 8.8, 15.1–15.5, 20, 21.
 */
import { attachStyles, escapeHtml } from "../utils/shadow-styles.js";
import {
  listTechnicians,
  updateTechnicianProfile,
  deleteTechnician,
} from "../services/technician.service.js";
import {
  AVAILABILITY_OPTIONS,
  availabilityLabel,
  availabilityClass,
  TECHNICIAN_MESSAGES,
} from "../constants/messages.technicians.es.js";
import { validateSpecialty, SPECIALTY_MAX } from "../validators/new-user.validator.js";
import { MESSAGES } from "../constants/messages.es.js";

const LOAD_MAX = 10;
const TOAST_MS = 4000;
const HISTORY_CONFLICT =
  "El técnico tiene historial operativo (tickets o asignaciones) y no puede eliminarse.";
const T = TECHNICIAN_MESSAGES;
const L = TECHNICIAN_MESSAGES.labels;

function formatDate(value) {
  if (!value) return L.never;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("es");
}

class SdTechnicianDirectory extends HTMLElement {
  #root = null;
  #ready = null;
  #requestId = 0;
  #timers = new Set();
  #busy = false;
  #technicians = [];
  #target = null;
  #opener = null;
  #toastTimer = null;

  async connectedCallback() {
    if (!this.#root) {
      this.#root = this.attachShadow({ mode: "open" });
      this.#ready = attachStyles(this.#root, "technician-directory.css");
      this.#root.addEventListener("click", (e) => this.#onClick(e));
      await this.#ready;
      this.#renderShell();
      this.#bindDialogs();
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

  /** Vuelve a consultar el directorio. */
  reload() {
    return this.load();
  }

  async load() {
    await this.#ready;
    const requestId = ++this.#requestId;
    this.#renderState("loading");
    try {
      const technicians = await listTechnicians();
      if (requestId !== this.#requestId) return;
      this.#technicians = Array.isArray(technicians) ? technicians : [];
      this.#renderData();
    } catch (err) {
      if (requestId !== this.#requestId) return;
      this.#renderState("error", err?.message || MESSAGES.errors.unknown);
    }
  }

  // ---------- Render ----------

  #renderShell() {
    const options = AVAILABILITY_OPTIONS.map(
      (o) => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`,
    ).join("");
    this.#root.insertAdjacentHTML(
      "beforeend",
      `<header class="toolbar">
        <h2 class="sd-dialog__title" id="td-title">${escapeHtml(T.directoryTitle)}</h2>
      </header>
      <p class="field__hint" data-region="summary" role="status"></p>
      <p class="notice notice--success td-toast" role="status" hidden></p>
      <section data-region="content" aria-live="polite" aria-labelledby="td-title"></section>

      <dialog id="tech-edit-dialog" aria-labelledby="tech-edit-title">
        <form method="dialog" novalidate data-form="edit">
          <header class="sd-dialog__header">
            <h2 class="sd-dialog__title" id="tech-edit-title">${escapeHtml(T.editTitle)}</h2>
          </header>
          <div class="sd-dialog__body form-grid">
            <p class="field__hint" data-slot="edit-username"></p>
            <div class="field">
              <label class="field__label" for="tech-availability">${escapeHtml(L.availability)}</label>
              <select class="field__input" id="tech-availability" name="availabilityStatus"
                aria-describedby="tech-availability-error" autofocus>${options}</select>
              <p class="field__error" id="tech-availability-error" data-error-for="availabilityStatus" role="alert"></p>
            </div>
            <div class="field">
              <label class="field__label" for="tech-specialty">${escapeHtml(L.specialty)}</label>
              <input class="field__input" id="tech-specialty" name="specialty" type="text"
                maxlength="${escapeHtml(SPECIALTY_MAX)}" autocomplete="off"
                aria-describedby="tech-specialty-counter tech-specialty-error">
              <span class="field__counter" id="tech-specialty-counter" aria-live="polite">0 / ${escapeHtml(SPECIALTY_MAX)}</span>
              <p class="field__error" id="tech-specialty-error" data-error-for="specialty" role="alert"></p>
            </div>
            <p class="notice notice--error" data-slot="edit-error" role="alert" hidden></p>
          </div>
          <footer class="sd-dialog__footer form-actions">
            <button type="button" class="btn btn--secondary" data-action="close-edit">Cancelar</button>
            <button type="submit" class="btn btn--primary" data-slot="edit-submit">Guardar</button>
          </footer>
        </form>
      </dialog>

      <dialog id="confirm-dialog" aria-labelledby="confirm-title" aria-describedby="confirm-body">
        <header class="sd-dialog__header">
          <h2 class="sd-dialog__title" id="confirm-title">${escapeHtml(T.deleteTitle)}</h2>
        </header>
        <div class="sd-dialog__body">
          <p id="confirm-body">${escapeHtml(T.confirm.deleteBody)}</p>
          <p class="field__hint" data-slot="confirm-username"></p>
          <p class="notice notice--error" data-slot="confirm-error" role="alert" hidden></p>
        </div>
        <footer class="sd-dialog__footer form-actions">
          <button type="button" class="btn btn--secondary" data-action="close-confirm" autofocus>Cancelar</button>
          <button type="button" class="btn btn--danger" data-action="confirm-delete">Eliminar</button>
        </footer>
      </dialog>`,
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
    if (content) content.innerHTML = html;
    if (state !== "empty") this.#renderSummary(state === "loading" ? null : []);
  }

  #renderSummary(list) {
    const summary = this.#root.querySelector("[data-region='summary']");
    if (!summary) return;
    if (!list || !list.length) {
      summary.textContent = "";
      return;
    }
    const available = list.filter((t) => availabilityClass(t.availabilityStatus) === "available").length;
    const load = list.reduce((sum, t) => sum + (Number(t.activeTicketsCount) || 0), 0);
    summary.textContent = `Total: ${list.length} · Disponibles: ${available} · Carga total: ${load}`;
  }

  #renderData() {
    const list = this.#technicians;
    if (!list.length) {
      this.#renderState("empty", T.empty);
      this.#renderSummary([]);
      return;
    }
    const cards = list.map((t) => this.#cardHtml(t)).join("");
    const content = this.#content();
    if (content) {
      content.innerHTML = `<ul class="tech-grid" aria-label="${escapeHtml(T.directoryTitle)}">${cards}</ul>`;
    }
    this.#renderSummary(list);
  }

  #cardHtml(t) {
    const count = Math.max(0, Number(t.activeTicketsCount) || 0);
    const pct = Math.min(100, Math.round((count / LOAD_MAX) * 100));
    const statusClass = availabilityClass(t.availabilityStatus);
    const name = String(t.username ?? "");
    return `<li class="tech-card" data-username="${escapeHtml(name)}">
      <div class="tech-card__header">
        <h3 class="tech-card__name">${escapeHtml(name)}</h3>
        <span class="status${statusClass ? ` status--${escapeHtml(statusClass)}` : ""}">${escapeHtml(availabilityLabel(t.availabilityStatus))}</span>
      </div>
      <p class="tech-card__specialty">${escapeHtml(t.email || "—")}</p>
      <p class="tech-card__specialty">${escapeHtml(L.specialty)}: ${escapeHtml(t.specialty || L.noSpecialty)}</p>
      <div class="load-bar">
        <span class="load-bar__label"><span>${escapeHtml(L.activeTickets)}</span><span>${escapeHtml(count)} / ${escapeHtml(LOAD_MAX)}</span></span>
        <div class="load-bar__track" role="meter" aria-valuemin="0" aria-valuemax="${escapeHtml(LOAD_MAX)}"
          aria-valuenow="${escapeHtml(Math.min(count, LOAD_MAX))}"
          aria-label="${escapeHtml(`Carga activa de ${name}: ${count} tickets`)}">
          <div class="load-bar__fill" style="width: ${escapeHtml(pct)}%"></div>
        </div>
      </div>
      <p class="field__hint">${escapeHtml(L.lastAssignedAt)}: ${escapeHtml(formatDate(t.lastAssignedAt))}</p>
      ${t.hasProfile ? "" : `<p class="notice notice--info">Sin perfil técnico: se creará al guardar o al asignar tickets.</p>`}
      <div class="tech-card__actions">
        <button type="button" class="btn btn--secondary btn--sm" data-action="edit" data-username="${escapeHtml(name)}"
          aria-label="${escapeHtml(`Editar perfil de ${name}`)}">Editar perfil</button>
        <button type="button" class="btn btn--danger btn--sm" data-action="delete" data-username="${escapeHtml(name)}"
          aria-label="${escapeHtml(`Eliminar técnico ${name}`)}">Eliminar</button>
      </div>
    </li>`;
  }

  // ---------- Eventos ----------

  #onClick(e) {
    const el = e.target.closest("[data-action]");
    const action = el?.dataset.action;
    if (!action) return;
    if (action === "retry") this.load();
    else if (action === "edit") this.#openEdit(el.dataset.username, el);
    else if (action === "delete") this.#openConfirm(el.dataset.username, el);
    else if (action === "close-edit" && !this.#busy) this.#dialog("#tech-edit-dialog").close();
    else if (action === "close-confirm" && !this.#busy) this.#dialog("#confirm-dialog").close();
    else if (action === "confirm-delete") this.#submitDelete();
  }

  #dialog(selector) {
    return this.#root.querySelector(selector);
  }

  #bindDialogs() {
    for (const dialog of this.#root.querySelectorAll("dialog")) {
      dialog.addEventListener("click", (e) => {
        if (e.target === dialog && !this.#busy) dialog.close();
      });
      dialog.addEventListener("cancel", (e) => {
        if (this.#busy) e.preventDefault();
      });
      dialog.addEventListener("close", () => {
        this.#target = null;
        const opener = this.#opener;
        this.#opener = null;
        if (opener?.isConnected) opener.focus();
      });
    }
    const form = this.#root.querySelector("[data-form='edit']");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      this.#submitEdit();
    });
    const specialty = this.#root.querySelector("#tech-specialty");
    specialty.addEventListener("input", () => {
      this.#updateCounter();
      this.#setFieldError("specialty", "");
    });
  }

  #openDialog(dialog) {
    if (!dialog.open) dialog.showModal();
    (dialog.querySelector("[autofocus]") ?? dialog.querySelector("input, select, textarea, button"))?.focus();
  }

  #find(username) {
    return this.#technicians.find((t) => t.username === username) ?? null;
  }

  #openEdit(username, opener) {
    const tech = this.#find(username);
    if (!tech) return;
    this.#target = tech;
    this.#opener = opener ?? null;
    const dialog = this.#dialog("#tech-edit-dialog");
    dialog.querySelector("[data-slot='edit-username']").textContent = `${L.username}: ${tech.username}`;
    const select = dialog.querySelector("#tech-availability");
    const status = String(tech.availabilityStatus ?? "").toUpperCase();
    select.value = AVAILABILITY_OPTIONS.some((o) => o.value === status) ? status : "OFFLINE";
    dialog.querySelector("#tech-specialty").value = tech.specialty ?? "";
    this.#updateCounter();
    this.#setFieldError("availabilityStatus", "");
    this.#setFieldError("specialty", "");
    this.#setNotice("edit-error", "");
    this.#openDialog(dialog);
  }

  #openConfirm(username, opener) {
    const tech = this.#find(username);
    if (!tech) return;
    this.#target = tech;
    this.#opener = opener ?? null;
    const dialog = this.#dialog("#confirm-dialog");
    dialog.querySelector("[data-slot='confirm-username']").textContent = `${L.username}: ${tech.username}`;
    this.#setNotice("confirm-error", "");
    this.#openDialog(dialog);
  }

  #updateCounter() {
    const input = this.#root.querySelector("#tech-specialty");
    const counter = this.#root.querySelector("#tech-specialty-counter");
    counter.textContent = `${input.value.length} / ${SPECIALTY_MAX}`;
  }

  #setFieldError(field, message) {
    const slot = this.#root.querySelector(`[data-error-for="${field}"]`);
    if (!slot) return;
    slot.textContent = message || "";
    slot.closest(".field")?.classList.toggle("field--invalid", Boolean(message));
    const input = slot.closest(".field")?.querySelector(".field__input");
    if (message) input?.setAttribute("aria-invalid", "true");
    else input?.removeAttribute("aria-invalid");
  }

  #setNotice(slotName, message) {
    const slot = this.#root.querySelector(`[data-slot="${slotName}"]`);
    if (!slot) return;
    slot.textContent = message || "";
    slot.hidden = !message;
  }

  #setBusy(dialog, busy) {
    this.#busy = busy;
    dialog.querySelectorAll("button, input, select").forEach((el) => {
      el.disabled = busy;
    });
    if (busy) dialog.setAttribute("aria-busy", "true");
    else dialog.removeAttribute("aria-busy");
  }

  async #submitEdit() {
    if (this.#busy || !this.#target) return;
    const dialog = this.#dialog("#tech-edit-dialog");
    const availabilityStatus = dialog.querySelector("#tech-availability").value;
    const specialty = dialog.querySelector("#tech-specialty").value.trim();
    this.#setNotice("edit-error", "");
    this.#setFieldError("availabilityStatus", "");
    const specialtyError = validateSpecialty(specialty);
    this.#setFieldError("specialty", specialtyError || "");
    if (!AVAILABILITY_OPTIONS.some((o) => o.value === availabilityStatus)) {
      this.#setFieldError("availabilityStatus", T.validation.availabilityRequired);
      return;
    }
    if (specialtyError) return;

    const username = this.#target.username;
    this.#setBusy(dialog, true);
    try {
      const updated = await updateTechnicianProfile(username, { availabilityStatus, specialty });
      const tech = this.#find(username);
      if (tech) {
        Object.assign(tech, {
          availabilityStatus: updated?.availabilityStatus ?? availabilityStatus,
          specialty: updated?.specialty !== undefined ? updated.specialty : specialty || null,
          activeTicketsCount: updated?.activeTicketsCount ?? tech.activeTicketsCount,
          lastAssignedAt: updated?.lastAssignedAt !== undefined ? updated.lastAssignedAt : tech.lastAssignedAt,
          hasProfile: true,
        });
      }
      this.#setBusy(dialog, false);
      dialog.close();
      this.#renderData();
      this.#toast(T.success.updated);
    } catch (err) {
      this.#setBusy(dialog, false);
      const fieldErrors = err?.fieldErrors ?? {};
      for (const field of ["availabilityStatus", "specialty"]) {
        if (fieldErrors[field]) this.#setFieldError(field, String(fieldErrors[field]));
      }
      this.#setNotice("edit-error", err?.message || MESSAGES.errors.unknown);
    }
  }

  async #submitDelete() {
    if (this.#busy || !this.#target) return;
    const dialog = this.#dialog("#confirm-dialog");
    const username = this.#target.username;
    this.#setNotice("confirm-error", "");
    this.#setBusy(dialog, true);
    try {
      await deleteTechnician(username);
      this.#technicians = this.#technicians.filter((t) => t.username !== username);
      this.#setBusy(dialog, false);
      this.#opener = null;
      dialog.close();
      this.#renderData();
      this.#toast(T.success.deleted);
    } catch (err) {
      this.#setBusy(dialog, false);
      let message = err?.message || MESSAGES.errors.unknown;
      if (err?.status === 409) {
        message = err?.message && err.message !== HISTORY_CONFLICT ? `${HISTORY_CONFLICT} ${err.message}` : HISTORY_CONFLICT;
      }
      this.#setNotice("confirm-error", message);
    }
  }

  #toast(message) {
    const toast = this.#root.querySelector(".td-toast");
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

  #later(fn, ms) {
    const id = setTimeout(() => {
      this.#timers.delete(id);
      fn();
    }, ms);
    this.#timers.add(id);
    return id;
  }
}

if (!customElements.get("sd-technician-directory")) {
  customElements.define("sd-technician-directory", SdTechnicianDirectory);
}

export { SdTechnicianDirectory };
