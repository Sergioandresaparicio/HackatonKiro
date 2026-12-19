/**
 * <sd-technician-dashboard>: KPIs del técnico, curva anual "Rendimiento Técnico"
 * (datos reales agrupados por mes) y cola prioritaria de tickets activos.
 * Requirements 17.3, 19.3, 19.4, 20.
 */
import { attachStyles, escapeHtml } from "../utils/shadow-styles.js";
import {
  listTickets,
  getDashboardStats,
  groupByMonth,
  MONTH_LABELS,
} from "../services/ticket.service.js";
import {
  statusLabel,
  statusClass,
  priorityLabel,
  priorityClass,
  priorityRank,
  TICKET_MESSAGES,
} from "../constants/messages.tickets.es.js";

const ACTIVE_STATUSES = new Set(["ASSIGNED", "IN_PROGRESS"]);
const CHART = Object.freeze({ width: 720, height: 260, top: 20, right: 24, bottom: 40, left: 44 });
const GRID_STEPS = 4;
const EMPTY_CHART = "No hay tickets registrados en el año actual.";
const EMPTY_QUEUE = "No tienes tickets activos en cola.";

const KPIS = Object.freeze([
  { key: "assignedTickets", label: "Asignados", tone: "violet" },
  { key: "inProgressTickets", label: "En proceso", tone: "amber" },
  { key: "resolvedTickets", label: "Resueltos", tone: "emerald" },
  { key: "closedTickets", label: "Cerrados", tone: "cyan" },
  { key: "totalTickets", label: "Total", tone: "coral" },
]);

function toTime(value) {
  const time = new Date(value ?? "").getTime();
  return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time;
}

/** Tickets ASSIGNED / IN_PROGRESS ordenados por prioridad (ES/EN) y antigüedad. */
function priorityQueue(tickets) {
  return tickets
    .filter((t) => ACTIVE_STATUSES.has(String(t?.status ?? "").toUpperCase()))
    .sort(
      (a, b) =>
        priorityRank(a.priority) - priorityRank(b.priority) || toTime(a.createdAt) - toTime(b.createdAt)
    );
}

function formatNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString("es") : "0";
}

class SdTechnicianDashboard extends HTMLElement {
  #root = null;
  #ready = null;
  #requestId = 0;
  #timers = new Set();
  #busy = false;
  #points = [];

  async connectedCallback() {
    if (!this.#root) {
      this.#root = this.attachShadow({ mode: "open" });
      this.#ready = attachStyles(this.#root, "role-dashboard.css");
      this.#root.addEventListener("click", (e) => this.#onClick(e));
      this.#root.addEventListener("pointerover", (e) => this.#onPointPointer(e, true));
      this.#root.addEventListener("pointerout", (e) => this.#onPointPointer(e, false));
      this.#root.addEventListener("focusin", (e) => this.#onPointFocus(e, true));
      this.#root.addEventListener("focusout", (e) => this.#onPointFocus(e, false));
    }
    await this.#ready;
    this.load();
  }

  disconnectedCallback() {
    for (const id of this.#timers) clearTimeout(id);
    this.#timers.clear();
    this.#requestId += 1; // invalida respuestas en vuelo
  }

  async load() {
    const requestId = ++this.#requestId;
    this.#busy = true;
    this.#renderState("loading");
    try {
      const [stats, tickets] = await Promise.all([getDashboardStats(), listTickets()]);
      if (requestId !== this.#requestId) return;
      this.#render(stats ?? {}, Array.isArray(tickets) ? tickets : []);
    } catch (err) {
      if (requestId !== this.#requestId) return;
      this.#renderState("error", err?.message || "No se pudo cargar el panel.");
    } finally {
      if (requestId === this.#requestId) this.#busy = false;
    }
  }

  #content() {
    let region = this.#root.querySelector("[data-region='content']");
    if (!region) {
      region = document.createElement("section");
      region.dataset.region = "content";
      region.setAttribute("aria-live", "polite");
      this.#root.append(region);
    }
    return region;
  }

  #renderState(state, message = "") {
    const html = {
      loading: `<div class="state" aria-busy="true">Cargando...</div>`,
      empty: `<div class="state" role="status">${escapeHtml(message)}</div>`,
      error: `<div class="state"><p class="notice notice--error" role="alert">${escapeHtml(message)}</p>
        <button type="button" class="btn btn--secondary" data-action="retry">Reintentar</button></div>`,
    }[state];
    this.#content().innerHTML = html;
  }

  #render(stats, tickets) {
    const year = new Date().getFullYear();
    const series = groupByMonth(tickets, year);
    const queue = priorityQueue(tickets);

    const kpis = KPIS.map(
      (kpi) => `<article class="kpi kpi--${escapeHtml(kpi.tone)}" role="listitem">
          <p class="kpi__label">${escapeHtml(kpi.label)}</p>
          <p class="kpi__value">${escapeHtml(formatNumber(stats[kpi.key]))}</p>
        </article>`
    ).join("");

    this.#content().innerHTML = `
      <div class="dashboard">
        <div class="kpi-grid" role="list" aria-label="Indicadores del técnico">${kpis}</div>
        <div class="dashboard__grid">
          <section class="card" aria-labelledby="tech-chart-title">
            <header class="card__header">
              <h2 class="card__title" id="tech-chart-title">Rendimiento Técnico</h2>
              <span class="chip">${escapeHtml(year)}</span>
            </header>
            <div class="card__body">${this.#chartHtml(series)}</div>
          </section>
          <section class="card" aria-labelledby="tech-queue-title">
            <header class="card__header">
              <h2 class="card__title" id="tech-queue-title">Cola prioritaria</h2>
              <span class="chip">${escapeHtml(queue.length)}</span>
            </header>
            <div class="card__body">${this.#queueHtml(queue)}</div>
          </section>
        </div>
      </div>`;
  }

  #chartHtml(series) {
    this.#points = [];
    if (!series.some((p) => p.count > 0)) {
      return `<div class="chart"><div class="state" role="status">${escapeHtml(EMPTY_CHART)}</div></div>`;
    }
    const { width, height, top, right, bottom, left } = CHART;
    const plotW = width - left - right;
    const plotH = height - top - bottom;
    const rawMax = Math.max(...series.map((p) => p.count));
    const max = Math.max(GRID_STEPS, Math.ceil(rawMax / GRID_STEPS) * GRID_STEPS);
    const baseY = top + plotH;
    const stepX = plotW / (series.length - 1);

    this.#points = series.map((p, i) => ({
      x: left + i * stepX,
      y: baseY - (p.count / max) * plotH,
      label: p.label,
      count: p.count,
    }));

    const fmt = (n) => n.toFixed(1);
    const line = this.#points.map((p, i) => `${i ? "L" : "M"}${fmt(p.x)},${fmt(p.y)}`).join(" ");
    const area = `${line} L${fmt(this.#points.at(-1).x)},${fmt(baseY)} L${fmt(this.#points[0].x)},${fmt(baseY)} Z`;

    const grid = Array.from({ length: GRID_STEPS + 1 }, (_, i) => {
      const value = (max / GRID_STEPS) * i;
      const y = baseY - (value / max) * plotH;
      return `<line class="chart-grid" x1="${fmt(left)}" y1="${fmt(y)}" x2="${fmt(width - right)}" y2="${fmt(y)}"></line>
        <text class="chart-label" x="${fmt(left - 8)}" y="${fmt(y + 4)}" text-anchor="end">${escapeHtml(value)}</text>`;
    }).join("");

    const labels = this.#points
      .map(
        (p, i) =>
          `<text class="chart-label" x="${fmt(p.x)}" y="${fmt(height - 12)}" text-anchor="middle">${escapeHtml(MONTH_LABELS[i])}</text>`
      )
      .join("");

    const points = this.#points
      .map(
        (p, i) =>
          `<circle class="chart-point" data-point="${escapeHtml(i)}" cx="${fmt(p.x)}" cy="${fmt(p.y)}" r="5"
            tabindex="0" role="img" aria-label="${escapeHtml(`${p.label}: ${p.count} tickets`)}"></circle>`
      )
      .join("");

    return `<div class="chart">
        <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" role="group"
          aria-label="Tickets por mes del año actual">
          <defs>
            <linearGradient id="chart-area-gradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" class="chart-gradient__start"></stop>
              <stop offset="100%" class="chart-gradient__end"></stop>
            </linearGradient>
          </defs>
          ${grid}
          <line class="chart-axis" x1="${fmt(left)}" y1="${fmt(baseY)}" x2="${fmt(width - right)}" y2="${fmt(baseY)}"></line>
          <path class="chart-area" d="${escapeHtml(area)}"></path>
          <path class="chart-line" d="${escapeHtml(line)}"></path>
          ${labels}
          ${points}
        </svg>
        <div data-chart-tooltip role="tooltip"></div>
      </div>`;
  }

  #queueHtml(queue) {
    if (!queue.length) return `<div class="state" role="status">${escapeHtml(EMPTY_QUEUE)}</div>`;
    return `<ul class="queue">${queue
      .map((t) => {
        const pClass = priorityClass(t.priority);
        return `<li class="queue__item">
          <span class="priority-dot${pClass ? ` priority-dot--${escapeHtml(pClass)}` : ""}"
            aria-label="${escapeHtml(`${TICKET_MESSAGES.labels.priority}: ${priorityLabel(t.priority)}`)}" role="img"></span>
          <span class="queue__label">
            <span class="queue__count">#${escapeHtml(t.id)}</span> ${escapeHtml(t.title)}
          </span>
          <span class="badge badge--${escapeHtml(statusClass(t.status))}">${escapeHtml(statusLabel(t.status))}</span>
        </li>`;
      })
      .join("")}</ul>`;
  }

  #pointFrom(target) {
    const el = target instanceof Element ? target.closest("[data-point]") : null;
    return el ? { el, point: this.#points[Number(el.dataset.point)] } : null;
  }

  #onPointPointer(e, show) {
    const hit = this.#pointFrom(e.target);
    if (!hit) return;
    if (show) this.#showTooltip(hit.el, hit.point);
    else if (this.#root.activeElement !== hit.el) this.#hideTooltip(hit.el);
  }

  #onPointFocus(e, show) {
    const hit = this.#pointFrom(e.target);
    if (!hit) return;
    if (show) this.#showTooltip(hit.el, hit.point);
    else this.#hideTooltip(hit.el);
  }

  #showTooltip(el, point) {
    const tooltip = this.#root.querySelector("[data-chart-tooltip]");
    if (!tooltip || !point) return;
    this.#root.querySelectorAll(".chart-point.is-active").forEach((p) => p.classList.remove("is-active"));
    el.classList.add("is-active");
    tooltip.textContent = `${point.label}: ${point.count} tickets`;
    tooltip.style.left = `${(point.x / CHART.width) * 100}%`;
    tooltip.style.top = `${(point.y / CHART.height) * 100}%`;
    tooltip.classList.add("is-visible");
  }

  #hideTooltip(el) {
    el.classList.remove("is-active");
    this.#root.querySelector("[data-chart-tooltip]")?.classList.remove("is-visible");
  }

  #onClick(e) {
    const action = e.target.closest?.("[data-action]")?.dataset.action;
    if (action === "retry" && !this.#busy) this.load();
  }
}

if (!customElements.get("sd-technician-dashboard")) {
  customElements.define("sd-technician-dashboard", SdTechnicianDashboard);
}
