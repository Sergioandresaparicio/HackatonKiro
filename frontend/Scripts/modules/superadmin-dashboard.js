/**
 * Monta RevenueChart en superadmin.html (#revenue-chart + #revenue-chart-template).
 */
import { RevenueChart } from "../components/revenue-chart.js";

export function initSuperadminDashboard(doc = document) {
  const host = doc.querySelector("#revenue-chart");
  const template = doc.querySelector("#revenue-chart-template");
  if (!host || !template) return null;
  const chart = new RevenueChart(host, { template });
  chart.mount();
  return chart;
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initSuperadminDashboard(), { once: true });
  } else {
    initSuperadminDashboard();
  }
}
