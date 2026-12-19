/**
 * <sd-user-dashboard>: KPIs propios, curva SVG anual "Flujo de Mis Solicitudes"
 * (datos reales agrupados por mes) y solicitudes recientes.
 * Requirements 18.1, 19.3, 19.4, 20.
 */
import { attachStyles, escapeHtml } from "../utils/shadow-styles.js";
import { listTickets, getDashboardStats, groupByMonth } from "../services/ticket.service.js";
import { statusLabel, statusClass } from "../constants/messages.tickets.es.js";
import { USER_MESSAGES } from "../constants/messages.user.es.js";
import { MESSAGES } from "../constants/messages.es.js";

const D = USER_MESSAGES.dashboard;
const RECENT_LIMIT = 5;

// Geometría del SVG (unidades del viewBox).
const VIEW_W = 720;
const VIEW_H = 260;
const PAD = Object.freeze({ top: 20, right: 24, bottom: 40, left: 44 });

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("es");
}

function timeOf(value) {
  const t = new Date(value ?? "").getTime();
  return Number.isNaN(t) ? 0 : t;
}

function count(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function plural(n) {
  return n === 1 ? "1 solicitud" : `${n} solicitudes`;
}

class SdUserDashboard extends HTMLElement {
  #root = null;
  #ready = null;
  #requestId = 0;
  #timers = new Set();
  #busy = false;
  #content = null;

  async connectedCallback() {
    if (!this.#root) {
      this.#root = this.attachShadow({ mode: "open" });
      this.#ready = attachStyles(this.#root, "role-dashboard.css");
      this.#root.addEventListener("click", (e) => this.#onClick(e));
      this.#root.addEventListener("pointerover", (e) => this.#onPointOver(e));
      this.#root.addEventListener("pointerout", (e) => this.#onPointOut(e));
      this.#root.addEventListener("focusin", (e) => this.#onPointOver(e));
      this.#root.addEventListener("focusout", (e) => this.#onPointOut(e));
      this.#root.addEventListener("keydown", (e) => {
        if (e.key === "Escape") this.#hideTooltip();
      });
      await this.#ready;
      this.#content = document.createElement("div");
      this.#content.className = "dashboard";
      this.#content.setAttribute("aria-live", "polite");
      this.#root.append(this.#content);
    } else {
      await this.#ready;
    }
    this.load();
  }

  disconnectedCallback() {
    for (const id of this.#timers) clearTimeout(id);
    this.#timers.clear();
    this.#requestId += 1; // descarta respuestas pendientes
  }

  /** Vuelve a consultar métricas y tickets. */
  reload() {
    return this.load();
  }

  async load() {
    await this.#ready;
    this.#busy = true;
    const requestId = ++this.#requestId;
    this.#renderState("loading");
    try {
      const [stats, tickets] = await Promise.all([getDashboardStats(), listTickets()]);
      if (requestId !== this.#requestId) return;
      this.#render(stats ?? {}, Array.isArray(tickets) ? tickets : []);
    } catch (err) {
      if (requestId !== this.#requestId) return;
      this.#renderState("error", err?.message || MESSAGES.errors.unknown);
    } finally {
      if (requestId === this.#requestId) this.#busy = false;
    }
  }

  // ---------- Render ----------

  #renderState(state, message = "") {
    const html = {
      loading: `<div class="state" aria-busy="true">Cargando...</div>`,
      empty: `<div class="state" role="status">${escapeHtml(message)}</div>`,
      error: `<div class="state"><p class="notice notice--error" role="alert">${escapeHtml(message)}</p>
        <button type="button" class="btn btn--secondary" data-action="retry">Reintentar</button></div>`,
    }[state];
    this.#content.innerHTML = html;
  }

  #render(stats, tickets) {
    const year = new Date().getFullYear();
    const kpis = [
      { label: D.kpis.total, value: count(stats.totalTickets), tone: "coral" },
      { label: D.kpis.open, value: count(stats.openTickets), tone: "cyan" },
      {
        label: D.kpis.inProgress,
        value: count(stats.assignedTickets) + count(stats.inProgressTickets),
        tone: "amber",
      },
      { label: D.kpis.resolved, value: count(stats.resolvedTickets), tone: "emerald" },
      { label: D.kpis.closed, value: count(stats.closedTickets), tone: "violet" },
    ];
    const kpiHtml = kpis
      .map(
        (k) => `<article class="kpi kpi--${escapeHtml(k.tone)}">
          <p class="kpi__label">${escapeHtml(k.label)}</p>
          <p class="kpi__value">${escapeHtml(k.value)}</p>
        </article>`,
      )
      .join("");

    const series = groupByMonth(tickets, year);
    const recent = [...tickets]
      .sort((a, b) => timeOf(b?.createdAt) - timeOf(a?.createdAt))
      .slice(0, RECENT_LIMIT);

    this.#content.innerHTML = `
      <section class="kpi-grid" aria-label="${escapeHtml(D.title)}">${kpiHtml}</section>
      <div class="dashboard__grid">
        <section class="card" aria-labelledby="ud-chart-title">
          <header class="card__header">
            <div>
              <h2 class="card__title" id="ud-chart-title">${escapeHtml(D.chartTitle)}</h2>
              <p class="kpi__hint">${escapeHtml(D.chartSubtitle)} (${escapeHtml(year)})</p>
            </div>
          </header>
          <div class="card__body">${this.#chartHtml(series, year)}</div>
        </section>
        <section class="card" aria-labelledby="ud-recent-title">
          <header class="card__header">
            <h2 class="card__title" id="ud-recent-title">${escapeHtml(D.recentTitle)}</h2>
            <a class="btn btn--primary btn--sm" href="./create-ticket.html">${escapeHtml(D.createCta)}</a>
          </header>
          <div class="card__body">
            ${this.#recentHtml(recent)}
            <div class="form-actions">
              <a class="btn btn--secondary btn--sm" href="./my-tickets.html">${escapeHtml(D.viewAll)}</a>
            </div>
          </div>
        </section>
      </div>`;
  }

  #recentHtml(recent) {
    if (!recent.length) {
      return `<div class="state" role="status">${escapeHtml(D.recentEmpty)}</div>`;
    }
    const items = recent
      .map(
        (t) => `<li>
          <span class="recent__title" title="${escapeHtml(t.title)}">${escapeHtml(t.title)}</span>
          <span class="badge badge--${escapeHtml(statusClass(t.status))}">${escapeHtml(statusLabel(t.status))}</span>
          <span class="recent__meta">#${escapeHtml(t.id)} · ${escapeHtml(formatDate(t.createdAt))}</span>
        </li>`,
      )
      .join("");
    return `<ul class="recent">${items}</ul>`;
  }

  #chartHtml(series, year) {
    const total = series.reduce((sum, p) => sum + p.count, 0);
    if (total === 0) {
      return `<div class="state" role="status">${escapeHtml(`No hay solicitudes registradas en ${year}.`)}</div>`;
    }
    const max = Math.max(1, ...series.map((p) => p.count));
    const innerW = VIEW_W - PAD.left - PAD.right;
    const innerH = VIEW_H - PAD.top - PAD.bottom;
    const baseY = PAD.top + innerH;
    const x = (i) => PAD.left + (innerW * i) / (series.length - 1);
    const y = (v) => PAD.top + innerH - (innerH * v) / max;
    const pts = series.map((p, i) => ({ ...p, cx: x(i), cy: y(p.count) }));

    const line = pts.map((p, i) => `${i ? "L" : "M"}${p.cx.toFixed(1)},${p.cy.toFixed(1)}`).join(" ");
    const area = `${line} L${pts[pts.length - 1].cx.toFixed(1)},${baseY} L${pts[0].cx.toFixed(1)},${baseY} Z`;

    const ticks = [...new Set([0, Math.round(max / 2), max])];
    const grid = ticks
      .map((v) => {
        const gy = y(v).toFixed(1);
        return `<line class="chart-grid" x1="${PAD.left}" x2="${VIEW_W - PAD.right}" y1="${gy}" y2="${gy}"></line>
          <text class="chart-label" x="${PAD.left - 10}" y="${gy}" text-anchor="end" dominant-baseline="middle">${escapeHtml(v)}</text>`;
      })
      .join("");
    const labels = pts
      .map(
        (p) => `<text class="chart-label" x="${p.cx.toFixed(1)}" y="${VIEW_H - 14}" text-anchor="middle">${escapeHtml(
          p.label.split(" ")[0],
        )}</text>`,
      )
      .join("");
    const points = pts
      .map(
        (p) => `<circle class="chart-point" cx="${p.cx.toFixed(1)}" cy="${p.cy.toFixed(1)}" r="5" tabindex="0"
          role="img" aria-label="${escapeHtml(`${p.label}: ${plural(p.count)}`)}"
          data-label="${escapeHtml(p.label)}" data-count="${escapeHtml(p.count)}"></circle>`,
      )
      .join("");

    return `<div class="chart">
      <svg viewBox="0 0 ${VIEW_W} ${VIEW_H}" role="group" aria-label="${escapeHtml(`${D.chartTitle} ${year}`)}">
        <defs>
          <linearGradient id="chart-area-gradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" class="chart-gradient__start"></stop>
            <stop offset="100%" class="chart-gradient__end"></stop>
          </linearGradient>
        </defs>
        ${grid}
        <line class="chart-axis" x1="${PAD.left}" x2="${VIEW_W - PAD.right}" y1="${baseY}" y2="${baseY}"></line>
        <path class="chart-area" d="${area}"></path>
        <path class="chart-line" d="${line}"></path>
        ${points}
        ${labels}
      </svg>
      <div data-chart-tooltip aria-hidden="true"></div>
    </div>`;
  }

  // ---------- Tooltip ----------

  #onPointOver(e) {
    const point = e.target?.closest?.(".chart-point");
    if (!point) return;
    const chart = point.closest(".chart");
    const tooltip = chart?.querySelector("[data-chart-tooltip]");
    if (!tooltip) return;
    const n = count(point.dataset.count);
    tooltip.textContent = `${point.dataset.label}: ${plural(n)}`;
    const box = chart.getBoundingClientRect();
    const dot = point.getBoundingClientRect();
    tooltip.style.left = `${dot.left - box.left + dot.width / 2}px`;
    tooltip.style.top = `${dot.top - box.top}px`;
    tooltip.classList.add("is-visible");
    this.#root.querySelectorAll(".chart-point.is-active").forEach((el) => el.classList.remove("is-active"));
    point.classList.add("is-active");
  }

  #onPointOut(e) {
    if (!e.target?.closest?.(".chart-point")) return;
    this.#hideTooltip();
  }

  #hideTooltip() {
    this.#root.querySelector("[data-chart-tooltip]")?.classList.remove("is-visible");
    this.#root.querySelectorAll(".chart-point.is-active").forEach((el) => el.classList.remove("is-active"));
  }

  // ---------- Eventos ----------

  #onClick(e) {
    const action = e.target.closest("[data-action]")?.dataset.action;
    if (action === "retry") this.load();
  }
}

if (!customElements.get("sd-user-dashboard")) customElements.define("sd-user-dashboard", SdUserDashboard);
