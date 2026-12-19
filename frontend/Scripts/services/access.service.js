/**
 * Servicio de acceso por usuario: rol único y permisos adicionales.
 * Requirements 6.9, 9.3, 9.10, 14.2.
 */
import { apiRequest } from "../config/http-client.js";

const seg = (value) => encodeURIComponent(String(value ?? ""));

/**
 * Asigna el rol único de un usuario (`POST /api/user/assignRole`).
 * @param {string} username
 * @param {string} role
 * @returns {Promise<object>} `UserDto` actualizado.
 */
export function assignRole(username, role) {
  return apiRequest("/api/user/assignRole", { method: "POST", body: { username, role } });
}

/**
 * Añade un permiso adicional (`POST /api/user/assignPermission`).
 * @param {string} username
 * @param {string} permission
 * @returns {Promise<object>} `UserPermissionsDto`.
 */
export function assignPermission(username, permission) {
  return apiRequest("/api/user/assignPermission", { method: "POST", body: { username, permission } });
}

/**
 * Retira un permiso adicional (`DELETE /api/user/{username}/permissions/{permission}`).
 * @param {string} username
 * @param {string} permission
 * @returns {Promise<object>} `UserPermissionsDto`.
 */
export function removePermission(username, permission) {
  return apiRequest(`/api/user/${seg(username)}/permissions/${seg(permission)}`, { method: "DELETE" });
}

/**
 * Aplica en serie un `AccessDiff`: primero el rol (si cambió), luego altas y después bajas de permisos.
 * Se detiene y relanza el primer error.
 * @param {string} username
 * @param {{ roleChanged?: boolean, role?: string, addPermissions?: string[], removePermissions?: string[] }} diff
 * @returns {Promise<{ applied: number }>} número de llamadas completadas.
 */
export async function applyAccessChanges(username, diff = {}) {
  let applied = 0;
  if (diff.roleChanged) {
    await assignRole(username, diff.role);
    applied += 1;
  }
  for (const permission of Array.isArray(diff.addPermissions) ? diff.addPermissions : []) {
    await assignPermission(username, permission);
    applied += 1;
  }
  for (const permission of Array.isArray(diff.removePermissions) ? diff.removePermissions : []) {
    await removePermission(username, permission);
    applied += 1;
  }
  return { applied };
}
