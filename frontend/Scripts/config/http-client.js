/**
 * Cliente HTTP único de Service Desk (Fetch API).
 * Requirements 6.2–6.8. Importable en Node: solo toca window, sessionStorage
 * y location dentro de funciones y tras comprobar que existen.
 */
import { API_BASE_URL, TOKEN_STORAGE_KEY } from "./api.config.js";
import { MESSAGES } from "../constants/messages.es.js";

export class ApiError extends Error {
  constructor(status, message, fieldErrors = {}, payload = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors ?? {};
    this.payload = payload;
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Mensaje legible para un error HTTP.
 * Orden: payload.errors (unidos con " · ") → payload.message → payload.error
 * → texto plano → MESSAGES.errors.byStatus[status] → MESSAGES.errors.unknown.
 */
export function extractMessage(payload, status) {
  const errors = payload?.errors;
  if (isPlainObject(errors) && Object.keys(errors).length > 0) {
    return Object.values(errors).map(String).join(" · ");
  }
  if (typeof payload?.message === "string" && payload.message.trim()) return payload.message;
  if (typeof payload?.error === "string" && payload.error.trim()) return payload.error;
  if (typeof payload === "string" && payload.trim()) return payload.trim();
  return MESSAGES.errors.byStatus?.[status] ?? MESSAGES.errors.unknown;
}

/** `/` y `/index.html` (también el índice de un subdirectorio) son públicas. */
export function isPublicPath(pathname) {
  const p = String(pathname ?? "");
  return p === "" || p === "/" || p.endsWith("/") || p.endsWith("/index.html");
}

/** 401: limpia la sesión y vuelve al login salvo que ya se esté en él. */
export function handleUnauthorized() {
  if (typeof location === "undefined") return;
  if (isPublicPath(location.pathname)) return;
  if (typeof sessionStorage !== "undefined") sessionStorage.clear();
  location.replace("./index.html");
}

function storedToken() {
  if (typeof sessionStorage === "undefined") return null;
  return sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

function buildUrl(path, query) {
  const url = new URL(API_BASE_URL + path);
  if (isPlainObject(query)) {
    for (const [key, value] of Object.entries(query)) {
      if (value === null || value === undefined || value === "") continue;
      url.searchParams.append(key, String(value));
    }
  }
  return url.href;
}

async function parseBody(response) {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  const type = response.headers.get("content-type") ?? "";
  if (type.includes("json")) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
}

export async function apiRequest(path, { method = "GET", body, token, query, headers = {} } = {}) {
  const explicitToken = typeof token === "string" && token.length > 0;
  const finalHeaders = { Accept: "application/json", ...headers };
  const init = { method, headers: finalHeaders };

  if (body !== undefined) {
    init.body = JSON.stringify(body);
    finalHeaders["Content-Type"] = "application/json";
  }

  const bearer = explicitToken ? token : storedToken();
  if (bearer) finalHeaders.Authorization = `Bearer ${bearer}`;

  let response;
  try {
    response = await fetch(buildUrl(path, query), init);
  } catch {
    throw new ApiError(0, MESSAGES.errors.network);
  }

  const payload = await parseBody(response);

  if (!response.ok) {
    if (response.status === 401 && !explicitToken) handleUnauthorized();
    const fieldErrors = isPlainObject(payload?.errors) ? payload.errors : {};
    throw new ApiError(response.status, extractMessage(payload, response.status), fieldErrors, payload);
  }

  return payload;
}
