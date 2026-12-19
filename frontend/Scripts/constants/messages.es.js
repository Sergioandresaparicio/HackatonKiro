// Agregado de mensajes de Service Desk. Los helpers se importan desde cada archivo específico.
// Módulo puro: no accede al DOM y puede importarse en Node.

import { ACCESS_MESSAGES } from "./messages.access.es.js";
import { TECHNICIAN_MESSAGES } from "./messages.technicians.es.js";
import { TICKET_MESSAGES } from "./messages.tickets.es.js";
import { USER_MESSAGES } from "./messages.user.es.js";
import { USERS_MESSAGES } from "./messages.users.es.js";

const PASSWORD_RULE = "Mínimo 6 caracteres, una mayúscula y un carácter especial.";

export const MESSAGES = Object.freeze({
  login: Object.freeze({
    title: "Iniciar sesión",
    identifierLabel: "Usuario o email",
    passwordLabel: "Contraseña",
    submit: "Ingresar",
    submitting: "Ingresando...",
    identifierRequired: "Ingresa tu usuario o email.",
    passwordRequired: "Ingresa tu contraseña.",
    invalidCredentials: "Usuario o contraseña incorrectos.",
    accountUnavailable: "Tu cuenta está bloqueada o deshabilitada. Contacta al administrador.",
    mustChangePassword: "Debes cambiar tu contraseña antes de continuar.",
    register: Object.freeze({
      open: "Crear cuenta",
      title: "Registro",
      submit: "Registrarme",
      submitting: "Registrando...",
      usernameLabel: "Usuario",
      emailLabel: "Email",
      passwordLabel: "Contraseña",
      confirmLabel: "Confirmar contraseña",
      usernameRequired: "El usuario es obligatorio.",
      usernameLength: "El usuario debe tener entre 3 y 50 caracteres.",
      emailRequired: "El email es obligatorio.",
      emailInvalid: "Ingresa un email válido.",
      passwordRequired: "La contraseña es obligatoria.",
      passwordRule: PASSWORD_RULE,
      confirmRequired: "Confirma tu contraseña.",
      confirmMismatch: "Las contraseñas no coinciden.",
      success: "Cuenta creada correctamente. Ya puedes iniciar sesión.",
    }),
  }),
  password: Object.freeze({
    title: "Cambiar contraseña",
    requiredTitle: "Cambio de contraseña obligatorio",
    requiredBody: "Por seguridad debes definir una nueva contraseña antes de continuar.",
    headerButton: "Cambiar contraseña",
    currentLabel: "Contraseña actual",
    newLabel: "Nueva contraseña",
    confirmLabel: "Confirmar nueva contraseña",
    submit: "Actualizar contraseña",
    submitting: "Actualizando...",
    currentRequired: "Ingresa tu contraseña actual.",
    newRequired: "Ingresa la nueva contraseña.",
    rule: PASSWORD_RULE,
    sameAsCurrent: "La nueva contraseña debe ser distinta de la actual.",
    confirmMismatch: "Las contraseñas no coinciden.",
    success: "Contraseña actualizada correctamente.",
  }),
  errors: Object.freeze({
    network:
      "No se pudo conectar con el servidor de Service Desk. Verifica que la API esté disponible en http://localhost:8051.",
    unknown: "Ocurrió un error inesperado.",
    byStatus: Object.freeze({
      400: "La solicitud contiene datos inválidos.",
      401: "Tu sesión expiró o las credenciales no son válidas.",
      403: "No tienes permisos para realizar esta acción.",
      404: "El recurso solicitado no existe.",
      409: "La operación entra en conflicto con el estado actual.",
      500: "Error interno del servidor. Inténtalo más tarde.",
    }),
  }),
  states: Object.freeze({
    loading: "Cargando...",
    retry: "Reintentar",
    empty: "No hay datos para mostrar.",
  }),
  common: Object.freeze({
    save: "Guardar",
    saving: "Guardando...",
    cancel: "Cancelar",
    close: "Cerrar",
    delete: "Eliminar",
    deleting: "Eliminando...",
    edit: "Editar",
    confirm: "Confirmar",
    create: "Crear",
    add: "Agregar",
    remove: "Quitar",
    search: "Buscar",
    back: "Volver",
    yes: "Sí",
    no: "No",
    logout: "Cerrar sesión",
    actions: "Acciones",
    required: "Este campo es obligatorio.",
  }),
  access: ACCESS_MESSAGES,
  technicians: TECHNICIAN_MESSAGES,
  tickets: TICKET_MESSAGES,
  user: USER_MESSAGES,
  users: USERS_MESSAGES,
});
