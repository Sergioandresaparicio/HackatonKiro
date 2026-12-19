/**
 * Diferencia de acceso (rol y permisos) entre el estado original y el editado.
 * Requirement 14.2.
 */

function normalizeRole(role) {
  return String(role ?? "").trim().toUpperCase();
}

function normalizePermissions(permissions) {
  const set = new Set();
  for (const p of Array.isArray(permissions) ? permissions : []) {
    const name = String(p ?? "").trim().toUpperCase();
    if (name) set.add(name);
  }
  return [...set].sort();
}

/**
 * @param {{ role?: string, permissions?: string[] }} original
 * @param {{ role?: string, permissions?: string[] }} edited
 * @returns {{ roleChanged: boolean, role: string, addPermissions: string[], removePermissions: string[], hasChanges: boolean }}
 */
export function diffAccess(original, edited) {
  const originalRole = normalizeRole(original?.role);
  const editedRole = normalizeRole(edited?.role);
  const before = normalizePermissions(original?.permissions);
  const after = normalizePermissions(edited?.permissions);
  const beforeSet = new Set(before);
  const afterSet = new Set(after);

  const addPermissions = after.filter((p) => !beforeSet.has(p));
  const removePermissions = before.filter((p) => !afterSet.has(p));
  const roleChanged = originalRole !== editedRole;

  return {
    roleChanged,
    role: editedRole,
    addPermissions,
    removePermissions,
    hasChanges: roleChanged || addPermissions.length > 0 || removePermissions.length > 0,
  };
}

/**
 * Aplica un diff sobre el estado original (función pura).
 * @returns {{ role: string, permissions: string[] }}
 */
export function applyDiff(original, diff) {
  const role = diff?.roleChanged ? normalizeRole(diff.role) : normalizeRole(original?.role);
  const set = new Set(normalizePermissions(original?.permissions));
  for (const p of diff?.removePermissions ?? []) set.delete(p);
  for (const p of diff?.addPermissions ?? []) set.add(p);
  return { role, permissions: [...set].sort() };
}
