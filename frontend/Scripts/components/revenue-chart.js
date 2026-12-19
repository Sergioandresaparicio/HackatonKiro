/**
 * RevenueChart — gráfica anual de incidencias de superadmin.html (light DOM, no es Custom Element).
 *
 * Uso: `new RevenueChart(host, { template }).mount()` (ver modules/superadmin-dashboard.js).
 * Estilos: stylesheet/components/revenue-chart.css y card.css, cargados por main.css.
 *
 * Datos reales (sin simulación ni aleatoriedad):
 *  - KPIs desde GET /api/dashboard/stats.
 *  - Serie mensual: tickets de GET /api/tickets cuyo createdAt pertenece al año actual.
 *
 * Contrato de plantilla (superadmin.html debe contener exactamente este marcado; también se
 * exporta como REVENUE_CHART_TEMPLATE_HTML y se usa como respaldo si falta la plantilla):
 *
 * <template id="revenue-chart-template">
 *   <section class="revenue-chart card" aria-labelledby="revenue-chart-title">
 *     <h2 id="revenue-chart-title">Incidencias del año</h2>
 *     <div class="kpi-grid revenue-chart__kpis">
 *       <article class="kpi kpi--coral">
 *         <span class="kpi__label">Abiertos</span>
 *         <span class="kpi__value" data-kpi="open">—</span>
 *       </article>
 *       <article class="kpi kpi--cyan">
 *         <span class="kpi__label">En Proceso / Asignados</span>
 *         <span class="kpi__value" data-kpi="progress">—</span>
 *       </article>
 *       <article class="kpi kpi--emerald">
 *         <span class="kpi__label">Resueltos / Cerrados</span>
 *         <span class="kpi__value" data-kpi="done">—</span>
 *       </article>
 *       <article class="kpi kpi--violet">
 *         <span class="kpi__label">Tasa de Resolución</span>
 *         <span class="kpi__value" data-kpi="rate">—</span>
 *       </article>
 *     </div>
 *     <p class="revenue-chart__status" data-chart-status role="status" aria-live="polite"></p>
 *     <div class="revenue-chart__plot" data-chart-plot>
 *       <div data-chart-tooltip role="tooltip" hidden></div>
 *     </div>
 *     <p class="revenue-chart__range" data-chart-range></p>
 *   </section>
 * </template>
 */
import { escapeHtml } from "../utils/shadow-styles.js";
import { getDashboardStats, listTickets, groupByMonth } from "../services/ticket.service.js";

export const REVENUE_CHART_TEMPLATE_HTML = `
<section class="revenue-chart card" aria-labelledby="revenue-chart-title">
  <h2 id="revenue-chart-title">Incidencias del año</h2>
  <div class="kpi-grid revenue-chart__kpis">
    <article class="kpi kpi--coral">
      <span class="kpi__label">Abiertos</span>
      <span class="kpi__value" data-kpi="open">—</span>
    </article>
    <article class="kpi kpi--cyan">
      <span class="kpi__label">En Proceso / Asignados</span>
      <span class="kpi__value" data-kpi="progress">—</span>
    </article>
    <article class="kpi kpi--emerald">
      <span class="kpi__label">Resueltos / Cerrados</span>
      <span class="kpi__value" data-kpi="done">—</span>
    </article>
    <article class="kpi kpi--violet">
      <span class="kpi__label">Tasa de Resolución</span>
      <span class="kpi__value" data-kpi="rate">—</span>
    </article>
  </div>
  <p class="revenue-chart__status" data-chart-status role="status" aria-live="polite"></p>
  <div class="revenue-chart__plot" data-chart-plot>
    <div data-chart-tooltip role="tooltip" hidden></div>
  </div>
  <p class="revenue-chart__range" data-chart-range></p>
</section>
`.trim();

const SVG_NS = "http://www.w3.org/2000/svg";
const GRADIENT_ID = "chart-area-gradient";
const DEFAULT_ERROR = "No se pudieron cargar las métricas del panel.";

const VIEW = Object.freeze({ width: 720, height: 260, left: 44, right: 20, top: 20, bottom: 36 });

function toCount(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Calcula los textos de los KPIs a partir de DashboardMetricsResponse. */
export function computeKpis(stats = {}) {
  const open = toCount(stats?.openTickets);
  const assigned = toCount(stats?.assignedTickets);
  const inProgress = toCount(stats?.inProgressTickets);
  const resolved = toCount(stats?.resolvedTickets);
  const closed = toCount(stats?.closedTickets);
  const total = toCount(stats?.totalTickets) || open + assigned + inProgress + resolved + closed;
  const rate = total > 0 ? Math.round(((resolved + closed) / total) * 100) : 0;
  return {
    open: String(open),
    progress: `${inProgress} / ${assigned}`,
    done: `${resolved} / ${closed}`,
    rate: `${rate}%`,
  };
}

function svgEl(name, attrs = {}) {
  const el = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  return el;
}

export class RevenueChart {
  #host;
  #template;
  #requestId = 0;
  #root = null;
  #year = new Date().getFullYear();

  /**
   * @param {HTMLElement} host contenedor (#revenue-chart)
   * @param {{ template?: HTMLTemplateElement | null }} [options]
   */
  constructor(host, { template = null } = {}) {
    if (!host) throw new TypeError("RevenueChart requiere un elemento host.");
    this.#host = host;
    this.#template = template;
  }

  async mount() {
    const requestId = ++this.#requestId;
    this.#year = new Date().getFullYear();
    this.#render();
    this.#setLoading(true);
    try {
      const [stats, tickets] = await Promise.all([getDashboardStats(), listTickets()]);
      if (requestId !== this.#requestId) return this;
      this.#renderKpis(computeKpis(stats));
      this.#renderSeries(groupByMonth(Array.isArray(tickets) ? tickets : [], this.#year));
      this.#setStatus("");
    } catch (err) {
      if (requestId !== this.#requestId) return this;
      this.#renderError(err);
    } finally {
      if (requestId === this.#requestId) this.#setLoading(false);
    }
    return this;
  }

  #render() {
    let template = this.#template;
    if (!(template instanceof HTMLTemplateElement)) {
      template = document.createElement("template");
      template.innerHTML = REVENUE_CHART_TEMPLATE_HTML;
    }
    this.#host.replaceChildren(template.content.cloneNode(true));
    this.#root = this.#host.querySelector(".revenue-chart") ?? this.#host;
  }

  #q(selector) {
    return this.#root?.querySelector(selector) ?? null;
  }

  #setLoading(loading) {
    if (loading) {
      this.#host.setAttribute("aria-busy", "true");
      this.#setStatus("Cargando...");
    } else {
      this.#host.removeAttribute("aria-busy");
    }
  }

  #setStatus(text) {
    const status = this.#q("[data-chart-status]");
    if (!status) return;
    status.setAttribute("role", "status");
    status.textContent = text;
    status.hidden = !text;
  }

  #renderKpis(kpis) {
    for (const [key, value] of Object.entries(kpis)) {
      const el = this.#q(`[data-kpi="${key}"]`);
      if (el) el.textContent = value;
    }
  }

  #renderError(err) {
    const status = this.#q("[data-chart-status]");
    if (!status) return;
    const message = (err && typeof err.message === "string" && err.message) || DEFAULT_ERROR;
    status.hidden = false;
    status.setAttribute("role", "alert");
    status.innerHTML = `<span>${escapeHtml(message)}</span>
      <button type="button" class="btn btn--secondary" data-chart-retry>Reintentar</button>`;
    status.querySelector("[data-chart-retry]").addEventListener("click", () => this.mount(), { once: true });
  }

  #renderSeries(series) {
    const range = this.#q("[data-chart-range]");
    if (range) range.textContent = `${series[0].label} - ${series[series.length - 1].label}`;

    const plot = this.#q("[data-chart-plot]");
    if (!plot) return;
    const tooltip = plot.querySelector("[data-chart-tooltip]");
    plot.querySelector(".revenue-chart__svg, .revenue-chart__empty")?.remove();

    const total = series.reduce((sum, point) => sum + point.count, 0);
    if (total === 0) {
      const empty = document.createElement("p");
      empty.className = "revenue-chart__empty";
      empty.setAttribute("role", "status");
      empty.textContent = `No hay incidencias registradas en ${this.#year}.`;
      plot.insertBefore(empty, tooltip);
      return;
    }
    plot.insertBefore(this.#buildSvg(series, plot, tooltip), tooltip);
  }

  #buildSvg(series, plot, tooltip) {
    const { width, height, left, right, top, bottom } = VIEW;
    const innerW = width - left - right;
    const innerH = height - top - bottom;
    const baseY = top + innerH;
    const maxCount = Math.max(...series.map((p) => p.count));
    const niceMax = Math.max(4, Math.ceil(maxCount / 4) * 4);
    const step = innerW / (series.length - 1);
    const xAt = (i) => left + i * step;
    const yAt = (count) => baseY - (count / niceMax) * innerH;

    const svg = svgEl("svg", {
      class: "revenue-chart__svg",
      viewBox: `0 0 ${width} ${height}`,
      preserveAspectRatio: "xMidYMid meet",
      role: "group",
      "aria-label": `Incidencias por mes de ${this.#year}`,
    });

    const defs = svgEl("defs");
    const gradient = svgEl("linearGradient", { id: GRADIENT_ID, x1: 0, y1: 0, x2: 0, y2: 1 });
    gradient.append(
      svgEl("stop", { offset: "0%", class: "chart-gradient__start" }),
      svgEl("stop", { offset: "100%", class: "chart-gradient__end" }),
    );
    defs.append(gradient);
    svg.append(defs);

    for (let i = 0; i <= 4; i += 1) {
      const value = (niceMax / 4) * i;
      const y = yAt(value);
      svg.append(svgEl("line", { class: i === 0 ? "chart-axis" : "chart-grid", x1: left, x2: width - right, y1: y, y2: y }));
      const label = svgEl("text", { class: "chart-label", x: left - 8, y: y + 4, "text-anchor": "end" });
      label.textContent = String(value);
      svg.append(label);
    }

    const coords = series.map((p, i) => [xAt(i), yAt(p.count)]);
    const linePath = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
    const areaPath = `${linePath} L${coords[coords.length - 1][0].toFixed(1)},${baseY} L${coords[0][0].toFixed(1)},${baseY} Z`;
    svg.append(
      svgEl("path", { class: "chart-area", d: areaPath, fill: `url(#${GRADIENT_ID})` }),
      svgEl("path", { class: "chart-line", d: linePath }),
    );

    series.forEach((point, i) => {
      const [x, y] = coords[i];
      const monthLabel = svgEl("text", { class: "chart-label", x, y: height - 12, "text-anchor": "middle" });
      monthLabel.textContent = point.label.split(" ")[0];
      svg.append(monthLabel);

      const circle = svgEl("circle", {
        class: "chart-point",
        cx: x,
        cy: y,
        r: 5,
        tabindex: 0,
        role: "img",
        "aria-label": `${point.label}: ${point.count} incidencias`,
      });
      const show = () => this.#showTooltip(circle, point, plot, tooltip, svg);
      const hide = () => this.#hideTooltip(circle, tooltip);
      circle.addEventListener("pointerenter", show);
      circle.addEventListener("focus", show);
      circle.addEventListener("pointerleave", hide);
      circle.addEventListener("blur", hide);
      circle.addEventListener("keydown", (e) => {
        if (e.key === "Escape") hide();
      });
      svg.append(circle);
    });

    return svg;
  }

  #showTooltip(circle, point, plot, tooltip, svg) {
    if (!tooltip) return;
    svg.querySelectorAll(".chart-point.is-active").forEach((el) => el.classList.remove("is-active"));
    circle.classList.add("is-active");
    tooltip.textContent = `${point.label} · ${point.count} incidencias`;
    const plotRect = plot.getBoundingClientRect();
    const pointRect = circle.getBoundingClientRect();
    tooltip.style.left = `${pointRect.left + pointRect.width / 2 - plotRect.left}px`;
    tooltip.style.top = `${pointRect.top - plotRect.top}px`;
    tooltip.hidden = false;
    tooltip.classList.add("is-visible");
  }

  #hideTooltip(circle, tooltip) {
    circle.classList.remove("is-active");
    if (!tooltip) return;
    tooltip.classList.remove("is-visible");
    tooltip.hidden = true;
  }
}
