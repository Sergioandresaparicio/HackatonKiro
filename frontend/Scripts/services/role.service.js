/**
 * Servicio del catálogo de roles (`/api/roles`). Requirements 6.9, 9.4, 9.10.
 */
import { apiRequest } from "../config/http-client.js";

const seg = (value) => encodeURIComponent(String(value ?? ""));

/** Roles que la UI no permite asignar ni editar. */
export const PROTECTED_ROLES = Object.freeze(["ADMIN"]);

/**
 * Indica si un rol está protegido (sin distinguir mayúsculas ni espacios exteriores).
 * @param {string} role
 * @returns {boolean}
 */
export function isProtectedRole(role) {
  return PROTECTED_ROLES.includes(String(role ?? "").trim().toUpperCase());
}

/**
 * Lista el catálogo de roles (`GET /api/roles`).
 * @returns {Promise<Array<{ name: string, permissions: string[] }>>} `RoleCatalogDto[]`.
 */
export async function listRoles() {
  const roles = await apiRequest("/api/roles");
  return Array.isArray(roles) ? roles : [];
}

/**
 * Roles asignables desde la UI: el catálogo sin los roles protegidos.
 * @returns {Promise<Array<{ name: string, permissions: string[] }>>}
 */
export async function listAssignableRoles() {
  const roles = await listRoles();
  return roles.filter((role) => !isProtectedRole(role?.name));
}

/**
 * Crea un rol (`POST /api/roles`). `permissions` solo se envía si es un arreglo no vacío.
 * @param {string} name
 * @param {string[]} [permissions]
 * @returns {Promise<{ name: string, permissions: string[] }>}
 */
export function createRole(name, permissions = []) {
  const body = { name };
  if (Array.isArray(permissions) && permissions.length > 0) body.permissions = [...permissions];
  return apiRequest("/api/roles", { method: "POST", body });
}

/**
 * Añade un permiso a un rol (`PUT /api/roles/{role}/permissions/{permission}`).
 * @param {string} role
 * @param {string} permission
 * @returns {Promise<{ name: string, permissions: string[] }>}
 */
export function addPermissionToRole(role, permission) {
  return apiRequest(`/api/roles/${seg(role)}/permissions/${seg(permission)}`, { method: "PUT" });
}

/**
 * Quita un permiso de un rol (`DELETE /api/roles/{role}/permissions/{permission}`).
 * @param {string} role
 * @param {string} permission
 * @returns {Promise<{ name: string, permissions: string[] }>}
 */
export function removePermissionFromRole(role, permission) {
  return apiRequest(`/api/roles/${seg(role)}/permissions/${seg(permission)}`, { method: "DELETE" });
}
