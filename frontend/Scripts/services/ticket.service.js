/**
 * Servicio de tickets de Service Desk: CRUD, asignación, transiciones,
 * comentarios, historial y métricas. Requirements 6.9, 9.7–9.10.
 * Todos los parámetros de ruta pasan por encodeURIComponent().
 */
import { apiRequest } from "../config/http-client.js";

const BASE = "/api/tickets";

/** @param {string|number} id */
function ticketPath(id) {
  return `${BASE}/${encodeURIComponent(String(id))}`;
}

/**
 * Lista los tickets del alcance del usuario autenticado.
 * Los filtros vacíos se omiten de la query.
 * @param {{ status?: string, priority?: string, category?: string }} [filters]
 * @returns {Promise<object[]>} TicketResponse[]
 */
export async function listTickets({ status, priority, category } = {}) {
  const tickets = await apiRequest(BASE, { query: { status, priority, category } });
  return Array.isArray(tickets) ? tickets : [];
}

/**
 * @param {string|number} id
 * @returns {Promise<object>} TicketResponse
 */
export function getTicketById(id) {
  return apiRequest(ticketPath(id));
}

/**
 * @param {{ title: string, description: string, category: string, priority: string }} data
 * @returns {Promise<object>} TicketResponse (201)
 */
export function createTicket({ title, description, category, priority }) {
  return apiRequest(BASE, { method: "POST", body: { title, description, category, priority } });
}

/**
 * @param {string|number} id
 * @param {{ title: string, description: string, category: string, priority: string }} data
 * @returns {Promise<object>} TicketResponse
 */
export function updateTicket(id, { title, description, category, priority }) {
  return apiRequest(ticketPath(id), { method: "PUT", body: { title, description, category, priority } });
}

/**
 * Asignación inicial de un ticket OPEN.
 * @param {string|number} ticketId
 * @param {string} technicianUsername
 * @returns {Promise<object>} TicketAssignmentResponse
 */
export function assignTicket(ticketId, technicianUsername) {
  return apiRequest(`${ticketPath(ticketId)}/assign`, { method: "PUT", body: { technicianUsername } });
}

/**
 * Reasignación con justificación obligatoria.
 * @param {string|number} ticketId
 * @param {string} technicianUsername
 * @param {string} justification
 * @returns {Promise<object>} TicketAssignmentResponse
 */
export function reassignTicket(ticketId, technicianUsername, justification) {
  return apiRequest(`${ticketPath(ticketId)}/reassign`, {
    method: "PUT",
    body: { technicianUsername, justification },
  });
}

/**
 * Transición del ciclo de vida (ASSIGN, REASSIGN, START_PROGRESS, RESOLVE, CONFIRM_CLOSE).
 * @param {string|number} ticketId
 * @param {string} action
 * @param {{ technicianUsername?: string, status?: string }} [extra]
 * @returns {Promise<object>} StateTransitionResponse
 */
export function transitionTicket(ticketId, action, extra = {}) {
  return apiRequest(`${ticketPath(ticketId)}/transitions`, {
    method: "POST",
    body: { ...extra, action },
  });
}

/**
 * @param {string|number} ticketId
 * @returns {Promise<object[]>} CommentResponse[]
 */
export async function getTicketComments(ticketId) {
  const comments = await apiRequest(`${ticketPath(ticketId)}/comments`);
  return Array.isArray(comments) ? comments : [];
}

/**
 * @param {string|number} ticketId
 * @param {string} content
 * @param {"PUBLIC"|"INTERNAL"} [visibility]
 * @returns {Promise<object>} CommentResponse
 */
export function addTicketComment(ticketId, content, visibility = "PUBLIC") {
  return apiRequest(`${ticketPath(ticketId)}/comments`, { method: "POST", body: { content, visibility } });
}

/**
 * @param {string|number} ticketId
 * @returns {Promise<object[]>} StatusHistoryResponse[]
 */
export async function getTicketHistory(ticketId) {
  const history = await apiRequest(`${ticketPath(ticketId)}/history`);
  return Array.isArray(history) ? history : [];
}

/** @returns {Promise<object>} DashboardMetricsResponse */
export function getDashboardStats() {
  return apiRequest("/api/dashboard/stats");
}

export const MONTH_LABELS = Object.freeze([
  "Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic",
]);

/**
 * Agrupa tickets por mes de creación (hora local) para las gráficas.
 * Ignora tickets sin createdAt válido o de otro año.
 * @param {Array<{ createdAt?: string }>} tickets
 * @param {number} [year]
 * @returns {Array<{ month: number, label: string, count: number }>} 12 elementos
 */
export function groupByMonth(tickets, year = new Date().getFullYear()) {
  const series = MONTH_LABELS.map((name, month) => ({ month, label: `${name} ${year}`, count: 0 }));
  for (const ticket of Array.isArray(tickets) ? tickets : []) {
    if (!ticket?.createdAt) continue;
    const date = new Date(ticket.createdAt);
    if (Number.isNaN(date.getTime()) || date.getFullYear() !== year) continue;
    series[date.getMonth()].count += 1;
  }
  return series;
}
