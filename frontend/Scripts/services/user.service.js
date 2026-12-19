/**
 * Servicio de usuarios (`/api/user`). Requirements 6.9, 9.2, 9.10.
 * Todas las llamadas pasan por `apiRequest()` y cada parámetro de ruta por `encodeURIComponent()`.
 */
import { apiRequest } from "../config/http-client.js";

const seg = (value) => encodeURIComponent(String(value ?? ""));

/** Copia `payload` sin las claves cuyo valor es `undefined`. */
function stripUndefined(payload) {
  const out = {};
  for (const [key, value] of Object.entries(payload ?? {})) {
    if (value !== undefined) out[key] = value;
  }
  return out;
}

/**
 * Lista todos los usuarios.
 * @returns {Promise<Array<object>>} `UserDto[]` de `GET /api/user/all`.
 */
export function listUsers() {
  return apiRequest("/api/user/all");
}

/**
 * Crea un usuario (`POST /api/user/add`).
 * `mustChangePassword` vale `true` si no se indica; `role` y `roles: [role]` solo se envían si hay rol;
 * `additionalPermissions` solo si es un arreglo no vacío.
 * @param {{ username: string, email: string, password: string, role?: string,
 *           additionalPermissions?: string[], mustChangePassword?: boolean,
 *           locked?: boolean, disabled?: boolean }} payload
 * @returns {Promise<object>} `UserDto` creado.
 */
export function createUser(payload = {}) {
  const { role, roles: _roles, additionalPermissions, mustChangePassword, ...rest } = payload;
  const body = stripUndefined(rest);
  body.mustChangePassword = mustChangePassword === undefined ? true : Boolean(mustChangePassword);
  const roleName = typeof role === "string" ? role.trim() : "";
  if (roleName) {
    body.role = roleName;
    body.roles = [roleName];
  }
  if (Array.isArray(additionalPermissions) && additionalPermissions.length > 0) {
    body.additionalPermissions = [...additionalPermissions];
  }
  return apiRequest("/api/user/add", { method: "POST", body });
}

/**
 * Actualiza un usuario (`PUT /api/user/update`). Omite claves `undefined` y `password` vacía.
 * @param {{ username: string, email?: string, password?: string, role?: string,
 *           locked?: boolean, disabled?: boolean, mustChangePassword?: boolean }} payload
 * @returns {Promise<object>} `UserDto` actualizado.
 */
export function updateUser(payload = {}) {
  const body = stripUndefined(payload);
  if (body.password === "" || body.password === null) delete body.password;
  return apiRequest("/api/user/update", { method: "PUT", body });
}

/**
 * Elimina un usuario (`DELETE /api/user/delete/{name}`).
 * @param {string} name
 * @returns {Promise<{ message: string, username: string }>}
 */
export function deleteUser(name) {
  return apiRequest(`/api/user/delete/${seg(name)}`, { method: "DELETE" });
}

/**
 * Restablece la contraseña (`POST /api/user/{username}/reset-password`).
 * El cuerpo es opcional en el backend: solo se envía `{ temporaryPassword }` si no está vacía.
 * @param {string} username
 * @param {string} [temporaryPassword]
 * @returns {Promise<{ message: string, temporaryPassword: string, mustChangePassword: boolean }>}
 */
export function resetUserPassword(username, temporaryPassword) {
  const pwd = typeof temporaryPassword === "string" ? temporaryPassword.trim() : "";
  const options = { method: "POST" };
  if (pwd) options.body = { temporaryPassword: pwd };
  return apiRequest(`/api/user/${seg(username)}/reset-password`, options);
}

/**
 * Permisos de un usuario (`GET /api/user/{username}/permissions`).
 * @param {string} username
 * @returns {Promise<{ username: string, role: string, rolePermissions: string[],
 *                     additionalPermissions: string[], effectivePermissions: string[] }>}
 */
export function getUserPermissions(username) {
  return apiRequest(`/api/user/${seg(username)}/permissions`);
}
