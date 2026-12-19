/**
 * Servicio de técnicos de Service Desk. Requirements 9.7–9.10.
 * Une el directorio de usuarios con los perfiles técnicos y expone
 * disponibilidad, edición de perfil y baja.
 */
import { apiRequest } from "../config/http-client.js";
import { listUsers, deleteUser } from "./user.service.js";

const BASE = "/api/technicians";

function roleOf(user) {
  return String(user?.role ?? user?.roles?.[0] ?? "").trim().toUpperCase();
}

/**
 * Perfiles técnicos tal como los devuelve el backend.
 * @returns {Promise<object[]>} TechnicianResponse[]
 */
export async function listTechnicianProfiles() {
  const profiles = await apiRequest(BASE);
  return Array.isArray(profiles) ? profiles : [];
}

/**
 * Técnicos combinados (usuarios con rol TECHNICIAN + perfiles), ordenados por username.
 * Incluye perfiles cuyo usuario no aparece en el directorio.
 * @returns {Promise<Array<{ username: string, email: string|null, locked: boolean, disabled: boolean,
 *   specialty: string|null, availabilityStatus: string, activeTicketsCount: number,
 *   lastAssignedAt: string|null, hasProfile: boolean }>>}
 */
export async function listTechnicians() {
  const [users, profiles] = await Promise.all([listUsers(), listTechnicianProfiles()]);
  const profileByUsername = new Map(profiles.map((p) => [p.username, p]));
  const merged = new Map();

  const build = (user, profile) => ({
    username: user?.username ?? profile?.username,
    email: user?.email ?? null,
    locked: Boolean(user?.locked),
    disabled: Boolean(user?.disabled),
    specialty: profile?.specialty ?? null,
    availabilityStatus: profile?.availabilityStatus ?? "OFFLINE",
    activeTicketsCount: profile?.activeTicketsCount ?? 0,
    lastAssignedAt: profile?.lastAssignedAt ?? null,
    hasProfile: Boolean(profile),
  });

  for (const user of Array.isArray(users) ? users : []) {
    if (roleOf(user) !== "TECHNICIAN") continue;
    merged.set(user.username, build(user, profileByUsername.get(user.username)));
  }
  for (const profile of profiles) {
    if (!merged.has(profile.username)) merged.set(profile.username, build(null, profile));
  }

  return [...merged.values()].sort((a, b) => String(a.username).localeCompare(String(b.username)));
}

/**
 * Técnicos disponibles ordenados por menor carga activa.
 * @returns {Promise<Array<{ username: string, specialty: string|null, activeTicketsCount: number }>>}
 */
export async function listAvailableTechnicians() {
  const list = await apiRequest(`${BASE}/available`);
  return (Array.isArray(list) ? list : [])
    .slice()
    .sort((a, b) => (a.activeTicketsCount ?? 0) - (b.activeTicketsCount ?? 0));
}

/**
 * Actualiza disponibilidad y/o especialidad; omite los campos undefined.
 * @param {string} username
 * @param {{ availabilityStatus?: string, specialty?: string }} changes
 * @returns {Promise<object>} TechnicianResponse
 */
export function updateTechnicianProfile(username, { availabilityStatus, specialty } = {}) {
  const body = {};
  if (availabilityStatus !== undefined) body.availabilityStatus = availabilityStatus;
  if (specialty !== undefined) body.specialty = specialty;
  return apiRequest(`${BASE}/${encodeURIComponent(username)}`, { method: "PATCH", body });
}

/**
 * Baja de un técnico (elimina el usuario y su perfil).
 * @param {string} name
 */
export function deleteTechnician(name) {
  return deleteUser(name);
}
