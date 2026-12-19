// Textos de administración de usuarios y etiquetas de rol.
// Módulo puro: no accede al DOM y puede importarse en Node.

export const ROLE_LABELS = Object.freeze({
  ADMIN: "Administrador",
  TECHNICIAN: "Técnico",
  USER: "Usuario",
});

const ROLE_BADGES = Object.freeze({
  ADMIN: "admin",
  TECHNICIAN: "technician",
  USER: "user",
});

function normalizeRole(role) {
  return String(role ?? "").trim().toUpperCase();
}

/** Etiqueta en español de un rol base; los roles personalizados se devuelven tal cual. */
export function roleLabel(role) {
  return ROLE_LABELS[normalizeRole(role)] ?? String(role ?? "").trim();
}

/** Clase de insignia: "admin" | "technician" | "user" | "custom". */
export function roleBadgeClass(role) {
  return ROLE_BADGES[normalizeRole(role)] ?? "custom";
}

export const USERS_MESSAGES = Object.freeze({
  title: "Usuarios",
  directoryTitle: "Directorio de usuarios",
  addUser: "Agregar usuario",
  newUserTitle: "Nuevo usuario",
  editUserTitle: "Editar usuario",
  resetPasswordTitle: "Restablecer contraseña",
  deleteTitle: "Eliminar usuario",
  search: "Buscar por usuario o email",
  empty: "No hay usuarios para mostrar.",
  noResults: "Ningún usuario coincide con la búsqueda.",
  labels: Object.freeze({
    username: "Usuario",
    email: "Email",
    password: "Contraseña temporal",
    role: "Rol",
    permissions: "Permisos adicionales",
    status: "Estado",
    actions: "Acciones",
    locked: "Bloqueado",
    disabled: "Deshabilitado",
    active: "Activo",
    mustChangePassword: "Debe cambiar la clave",
    selectRole: "Selecciona un rol",
    temporaryPassword: "Contraseña temporal (opcional)",
  }),
  validation: Object.freeze({
    usernameRequired: "El usuario es obligatorio.",
    usernameLength: "El usuario debe tener entre 3 y 50 caracteres.",
    emailRequired: "El email es obligatorio.",
    emailInvalid: "Ingresa un email válido.",
    passwordRequired: "La contraseña es obligatoria.",
    passwordRule: "Mínimo 6 caracteres, una mayúscula y un carácter especial.",
    roleRequired: "Selecciona un rol.",
  }),
  success: Object.freeze({
    created: "Usuario creado correctamente.",
    updated: "Usuario actualizado correctamente.",
    deleted: "Usuario eliminado correctamente.",
    passwordReset: "Contraseña restablecida. Comparte la clave temporal con el usuario.",
  }),
  confirm: Object.freeze({
    deleteBody: "Esta acción elimina al usuario de forma permanente. ¿Deseas continuar?",
    resetBody: "Se generará una contraseña temporal y el usuario deberá cambiarla al ingresar.",
  }),
  temporaryPasswordLabel: "Contraseña temporal:",
});
