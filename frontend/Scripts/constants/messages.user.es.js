// Textos del portal USER (resumen, crear ticket, mis tickets).
// Módulo puro: no accede al DOM y puede importarse en Node.

export const USER_MESSAGES = Object.freeze({
  dashboard: Object.freeze({
    title: "Mi resumen",
    greeting: "Hola",
    chartTitle: "Flujo de Mis Solicitudes",
    chartSubtitle: "Tickets creados por mes en el año actual",
    recentTitle: "Solicitudes recientes",
    recentEmpty: "Aún no has creado solicitudes.",
    viewAll: "Ver todos mis tickets",
    createCta: "Crear ticket",
    kpis: Object.freeze({
      total: "Total",
      open: "Abiertos",
      inProgress: "En proceso",
      resolved: "Resueltos",
      closed: "Cerrados",
    }),
  }),
  create: Object.freeze({
    title: "Crear ticket",
    subtitle: "Describe la incidencia para que el equipo técnico pueda atenderla.",
    submit: "Enviar ticket",
    submitting: "Enviando...",
    reset: "Limpiar",
    titlePlaceholder: "Resumen breve de la incidencia",
    descriptionPlaceholder: "Describe qué ocurre, desde cuándo y cómo reproducirlo",
    success: "Ticket creado correctamente.",
    goToMyTickets: "Ver mis tickets",
  }),
  myTickets: Object.freeze({
    title: "Mis tickets",
    empty: "No tienes tickets en esta pestaña.",
    tabs: Object.freeze({
      ALL: "Todos",
      OPEN: "Abiertos",
      IN_PROGRESS: "En proceso",
      RESOLVED: "Resueltos",
      CLOSED: "Cerrados",
    }),
    detailTitle: "Detalle del ticket",
    view: "Ver detalle",
  }),
  edit: Object.freeze({
    action: "Editar",
    title: "Editar ticket",
    save: "Guardar cambios",
    onlyOpen: "Solo puedes editar el ticket mientras está abierto.",
    success: "Ticket actualizado correctamente.",
  }),
  confirmClose: Object.freeze({
    action: "Confirmar cierre",
    title: "Confirmar cierre",
    body: "El técnico marcó este ticket como resuelto. ¿Confirmas que la incidencia quedó solucionada?",
    confirm: "Sí, cerrar ticket",
    cancel: "Todavía no",
    success: "Cierre confirmado. El ticket quedó cerrado.",
  }),
  closedNoComments: "No se pueden agregar comentarios a un ticket cerrado.",
});
