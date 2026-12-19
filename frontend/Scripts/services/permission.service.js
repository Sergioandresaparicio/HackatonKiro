/**
 * Servicio del catálogo de permisos. Requirements 6.9, 9.5, 9.6, 9.10.
 */
import { apiRequest, ApiError } from "../config/http-client.js";

/**
 * Normaliza `string[]` o `{ name }[]` a `{ name }[]` sin duplicados, ordenado por nombre.
 * @param {unknown} list
 * @returns {Array<{ name: string }>}
 */
function normalizePermissions(list) {
  const names = new Set();
  for (const item of Array.isArray(list) ? list : []) {
    const raw = typeof item === "string" ? item : item?.name;
    const name = typeof raw === "string" ? raw.trim() : "";
    if (name) names.add(name);
  }
  return [...names].sort((a, b) => a.localeCompare(b)).map((name) => ({ name }));
}

/**
 * Lista el catálogo de permisos (`GET /api/permissions`). Si responde `403`, usa
 * `GET /api/user/permissions` (`string[]`). Ambas respuestas se normalizan a `{ name }[]`.
 * @returns {Promise<Array<{ name: string }>>}
 */
export async function listPermissions() {
  try {
    return normalizePermissions(await apiRequest("/api/permissions"));
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 403) throw err;
    return normalizePermissions(await apiRequest("/api/user/permissions"));
  }
}

/**
 * Crea un permiso (`POST /api/permissions`).
 * @param {string} name
 * @returns {Promise<{ name: string }>}
 */
export function createPermission(name) {
  return apiRequest("/api/permissions", { method: "POST", body: { name } });
}
