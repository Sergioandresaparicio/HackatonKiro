// Textos de técnicos y etiquetas de disponibilidad.
// Módulo puro: no accede al DOM y puede importarse en Node.

export const AVAILABILITY_LABELS = Object.freeze({
  AVAILABLE: "Disponible",
  BUSY: "Ocupado",
  ON_LEAVE: "De permiso",
  OFFLINE: "Desconectado",
});

const AVAILABILITY_CLASSES = Object.freeze({
  AVAILABLE: "available",
  BUSY: "busy",
  ON_LEAVE: "on-leave",
  OFFLINE: "offline",
});

export const AVAILABILITY_OPTIONS = Object.freeze(
  Object.entries(AVAILABILITY_LABELS).map(([value, label]) => Object.freeze({ value, label })),
);

function normalizeStatus(status) {
  return String(status ?? "").trim().toUpperCase();
}

/** Etiqueta en español de la disponibilidad; desconocida → valor recibido. */
export function availabilityLabel(status) {
  return AVAILABILITY_LABELS[normalizeStatus(status)] ?? String(status ?? "");
}

/** Clase CSS: "available" | "busy" | "on-leave" | "offline" ("" si es desconocida). */
export function availabilityClass(status) {
  return AVAILABILITY_CLASSES[normalizeStatus(status)] ?? "";
}

export const TECHNICIAN_MESSAGES = Object.freeze({
  title: "Técnicos",
  directoryTitle: "Directorio de técnicos",
  search: "Buscar técnico",
  empty: "No hay técnicos registrados.",
  noResults: "Ningún técnico coincide con la búsqueda.",
  editTitle: "Editar técnico",
  deleteTitle: "Eliminar técnico",
  labels: Object.freeze({
    username: "Técnico",
    email: "Email",
    specialty: "Especialidad",
    noSpecialty: "Sin especialidad",
    availability: "Disponibilidad",
    activeTickets: "Tickets activos",
    lastAssignedAt: "Última asignación",
    never: "Nunca",
    actions: "Acciones",
  }),
  validation: Object.freeze({
    specialtyLength: "La especialidad no puede superar 100 caracteres.",
    availabilityRequired: "Selecciona una disponibilidad.",
  }),
  limits: Object.freeze({ SPECIALTY_MAX: 100 }),
  success: Object.freeze({
    updated: "Perfil del técnico actualizado.",
    deleted: "Técnico eliminado correctamente.",
  }),
  confirm: Object.freeze({
    deleteBody: "Se eliminará el técnico y su perfil. ¿Deseas continuar?",
  }),
});
