// Convierte UserDto del backend en el modelo de vista usado por los componentes de usuarios.
import { roleLabel, roleBadgeClass } from "../constants/messages.users.es.js";

const upper = (value) => String(value ?? "").trim().toUpperCase();

export function toUserView(user, rolesCatalog = []) {
  const u = user ?? {};
  const role = upper(u.role ?? u.roles?.[0]) || "USER";
  const entry = (Array.isArray(rolesCatalog) ? rolesCatalog : []).find(
    (r) => upper(r?.name) === role,
  );
  const rolePermissions = Array.isArray(entry?.permissions) ? [...entry.permissions] : [];
  const additionalPermissions = Array.isArray(u.additionalPermissions)
    ? [...u.additionalPermissions]
    : [];
  const permissions = [...new Set([...rolePermissions, ...additionalPermissions])].sort((a, b) =>
    String(a).localeCompare(String(b), "es"),
  );
  const locked = !!u.locked;
  const disabled = !!u.disabled;
  return {
    username: u.username ?? "",
    email: u.email ?? "",
    role,
    roleLabel: roleLabel(role),
    roleClass: roleBadgeClass(role),
    rolePermissions,
    additionalPermissions,
    permissions,
    locked,
    disabled,
    mustChangePassword: !!u.mustChangePassword,
    status: locked ? "Bloqueado" : disabled ? "Deshabilitado" : "Activo",
  };
}

export function toUserViews(users, rolesCatalog = []) {
  return (Array.isArray(users) ? users : [])
    .map((user) => toUserView(user, rolesCatalog))
    .sort((a, b) => a.username.localeCompare(b.username, "es"));
}
