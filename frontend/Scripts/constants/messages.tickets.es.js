// Etiquetas, estilos, orden y textos de tickets. Acepta claves en español e inglés.
// Módulo puro: no accede al DOM y puede importarse en Node.

/** Normaliza una clave: recorta, pasa a mayúsculas y unifica "CRÍTICA" → "CRITICA". */
function normalizeKey(value) {
  const key = String(value ?? "").trim().toUpperCase();
  return key === "CRÍTICA" ? "CRITICA" : key;
}

export const CATEGORY_LABELS = Object.freeze({
  HARDWARE: "Hardware",
  SOFTWARE: "Software",
  REDES: "Redes",
  NETWORK: "Redes",
  ACCESOS: "Accesos",
  ACCESS: "Accesos",
  OTROS: "Otros",
  OTHER: "Otros",
});

export const PRIORITY_LABELS = Object.freeze({
  BAJA: "Baja",
  LOW: "Baja",
  MEDIA: "Media",
  MEDIUM: "Media",
  ALTA: "Alta",
  HIGH: "Alta",
  CRITICA: "Crítica",
  CRITICAL: "Crítica",
});

export const PRIORITY_ORDER = Object.freeze({
  CRITICA: 0,
  CRITICAL: 0,
  ALTA: 1,
  HIGH: 1,
  MEDIA: 2,
  MEDIUM: 2,
  BAJA: 3,
  LOW: 3,
});

const PRIORITY_CLASSES = Object.freeze({
  CRITICA: "critica",
  CRITICAL: "critica",
  ALTA: "alta",
  HIGH: "alta",
  MEDIA: "media",
  MEDIUM: "media",
  BAJA: "baja",
  LOW: "baja",
});

const API_CATEGORIES = Object.freeze({
  HARDWARE: "HARDWARE",
  SOFTWARE: "SOFTWARE",
  REDES: "NETWORK",
  NETWORK: "NETWORK",
  ACCESOS: "ACCESS",
  ACCESS: "ACCESS",
  OTROS: "OTHER",
  OTHER: "OTHER",
});

const API_PRIORITIES = Object.freeze({
  BAJA: "LOW",
  LOW: "LOW",
  MEDIA: "MEDIUM",
  MEDIUM: "MEDIUM",
  ALTA: "HIGH",
  HIGH: "HIGH",
  CRITICA: "CRITICAL",
  CRITICAL: "CRITICAL",
});

export const STATUS_LABELS = Object.freeze({
  OPEN: "Abierto",
  ASSIGNED: "Asignado",
  IN_PROGRESS: "En proceso",
  RESOLVED: "Resuelto",
  CLOSED: "Cerrado",
});

const STATUS_CLASSES = Object.freeze({
  OPEN: "open",
  ASSIGNED: "assigned",
  IN_PROGRESS: "in-progress",
  RESOLVED: "resolved",
  CLOSED: "closed",
});

export const TRANSITION_LABELS = Object.freeze({
  START_PROGRESS: "Iniciar atención",
  RESOLVE: "Marcar como resuelto",
  CONFIRM_CLOSE: "Confirmar cierre",
  ASSIGN: "Asignar",
  REASSIGN: "Reasignar",
});

export const HISTORY_ACTION_LABELS = Object.freeze({
  CREATION: "Creación",
  ASSIGNMENT: "Asignación",
  STATUS_TRANSITION: "Cambio de estado",
  CLOSURE: "Cierre",
});

export const CATEGORY_OPTIONS = Object.freeze([
  Object.freeze({ value: "HARDWARE", label: "Hardware" }),
  Object.freeze({ value: "SOFTWARE", label: "Software" }),
  Object.freeze({ value: "NETWORK", label: "Redes" }),
  Object.freeze({ value: "ACCESS", label: "Accesos" }),
  Object.freeze({ value: "OTHER", label: "Otros" }),
]);

export const PRIORITY_OPTIONS = Object.freeze([
  Object.freeze({ value: "LOW", label: "Baja" }),
  Object.freeze({ value: "MEDIUM", label: "Media" }),
  Object.freeze({ value: "HIGH", label: "Alta" }),
  Object.freeze({ value: "CRITICAL", label: "Crítica" }),
]);

/** Etiqueta en español de una categoría; si es desconocida devuelve el valor recibido. */
export function categoryLabel(key) {
  return CATEGORY_LABELS[normalizeKey(key)] ?? String(key ?? "");
}

/** Etiqueta en español de una prioridad; si es desconocida devuelve el valor recibido. */
export function priorityLabel(key) {
  return PRIORITY_LABELS[normalizeKey(key)] ?? String(key ?? "");
}

/** Orden de prioridad (crítica 0 … baja 3); desconocida → 99. */
export function priorityRank(key) {
  return PRIORITY_ORDER[normalizeKey(key)] ?? 99;
}

/** Sufijo de clase CSS: "critica" | "alta" | "media" | "baja" | "". */
export function priorityClass(key) {
  return PRIORITY_CLASSES[normalizeKey(key)] ?? "";
}

/** Etiqueta en español de un estado; si es desconocido devuelve el valor recibido. */
export function statusLabel(status) {
  return STATUS_LABELS[normalizeKey(status)] ?? String(status ?? "");
}

/** Sufijo de clase CSS: "open" | "assigned" | "in-progress" | "resolved" | "closed" | "". */
export function statusClass(status) {
  return STATUS_CLASSES[normalizeKey(status)] ?? "";
}

/** Valor de API en inglés: HARDWARE | SOFTWARE | NETWORK | ACCESS | OTHER; desconocida → "". */
export function toApiCategory(key) {
  return API_CATEGORIES[normalizeKey(key)] ?? "";
}

/** Valor de API en inglés: LOW | MEDIUM | HIGH | CRITICAL; desconocida → "". */
export function toApiPriority(key) {
  return API_PRIORITIES[normalizeKey(key)] ?? "";
}

export const TICKET_MESSAGES = Object.freeze({
  validation: Object.freeze({
    titleRequired: "El título es obligatorio.",
    titleLength: "El título debe tener entre 5 y 150 caracteres.",
    descriptionRequired: "La descripción es obligatoria.",
    descriptionLength: "La descripción debe tener entre 10 y 2000 caracteres.",
    categoryRequired: "Selecciona una categoría.",
    priorityRequired: "Selecciona una prioridad.",
    technicianRequired: "Selecciona un técnico.",
    justificationRequired: "La justificación es obligatoria para reasignar.",
    justificationLength: "La justificación debe tener entre 1 y 300 caracteres.",
    commentRequired: "El comentario no puede estar vacío.",
  }),
  limits: Object.freeze({
    TITLE_MIN: 5,
    TITLE_MAX: 150,
    DESCRIPTION_MIN: 10,
    DESCRIPTION_MAX: 2000,
    JUSTIFICATION_MIN: 1,
    JUSTIFICATION_MAX: 300,
  }),
  empty: Object.freeze({
    tickets: "No hay tickets para mostrar.",
    assigned: "No tienes tickets asignados.",
    resolved: "No tienes tickets resueltos.",
    queue: "No hay tickets en la cola general.",
    unassigned: "No hay tickets pendientes de asignación.",
    comments: "Aún no hay comentarios.",
    history: "Sin movimientos registrados.",
    technicians: "No hay técnicos disponibles.",
  }),
  success: Object.freeze({
    created: "Ticket creado correctamente.",
    updated: "Ticket actualizado correctamente.",
    assigned: "Ticket asignado correctamente.",
    reassigned: "Ticket reasignado correctamente.",
    transitioned: "Estado del ticket actualizado.",
    commentAdded: "Comentario agregado.",
    closed: "Cierre confirmado. El ticket quedó cerrado.",
  }),
  labels: Object.freeze({
    title: "Título",
    description: "Descripción",
    category: "Categoría",
    priority: "Prioridad",
    status: "Estado",
    applicant: "Solicitante",
    technician: "Técnico",
    unassigned: "Sin asignar",
    createdAt: "Creado",
    updatedAt: "Actualizado",
    comments: "Comentarios",
    history: "Historial",
    justification: "Justificación",
    selectCategory: "Selecciona una categoría",
    selectPriority: "Selecciona una prioridad",
    selectTechnician: "Selecciona un técnico",
    allStatuses: "Todos los estados",
    allPriorities: "Todas las prioridades",
    allCategories: "Todas las categorías",
    search: "Buscar tickets",
    assign: "Asignar",
    reassign: "Reasignar",
    addComment: "Agregar comentario",
    commentPlaceholder: "Escribe un comentario...",
    detail: "Detalle del ticket",
    activeTickets: "Tickets activos",
  }),
  history: Object.freeze({
    initialStatus: "Inicio",
    changedBy: "por",
  }),
  visibility: Object.freeze({
    PUBLIC: "Público",
    INTERNAL: "Nota interna",
  }),
  confirm: Object.freeze({
    reassignTitle: "Confirmar reasignación",
    reassignBody: "El ticket cambiará de técnico y quedará registrado en el historial.",
  }),
});
