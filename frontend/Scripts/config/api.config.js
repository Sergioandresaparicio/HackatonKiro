/**
 * Configuración de la API de Service Desk.
 * Requirement 6.1.
 */
export const API_BASE_URL = "http://localhost:8051";

export const TOKEN_STORAGE_KEY = "authToken";

export const SESSION_KEYS = Object.freeze({
  token: "authToken",
  role: "userRole",
  username: "username",
  user: "currentUser",
});

/** Rutas públicas: en ellas un 401 no provoca redirección. */
export const PUBLIC_PATHS = Object.freeze(["/", "/index.html"]);
