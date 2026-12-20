/**
 * Cliente HTTP tipado para la API REST versionada (/api/v1/*).
 * El token Bearer se mantiene exclusivamente en memoria JavaScript (nunca en localStorage).
 */

let inMemoryBearerToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryBearerToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryBearerToken;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const TRANSIENT_STATUS_CODES = new Set([502, 503, 504]);

function formatHttpErrorMessage(status: number): string {
  if (status === 502 || status === 503 || status === 504) {
    return `El servidor no respondió temporalmente (HTTP ${status}). Intenta de nuevo en unos segundos.`;
  }
  return `Error HTTP ${status}`;
}

export async function apiRequest<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const headers = new Headers(options?.headers || {});
  if (inMemoryBearerToken) {
    headers.set('Authorization', `Bearer ${inMemoryBearerToken}`);
  }
  const isFormData = options?.body instanceof FormData;
  if (!isFormData && options?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const method = (options?.method || 'GET').toUpperCase();
  const maxAttempts = method === 'GET' ? 3 : 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let response: Response;
    try {
      response = await fetch(`/api/v1${path}`, {
        ...options,
        headers,
      });
    } catch {
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 400));
        continue;
      }
      throw new ApiError(
        'No se pudo conectar con el servidor. Verifica tu conexión e intenta de nuevo.',
        0,
        'NETWORK_ERROR'
      );
    }

    if (TRANSIENT_STATUS_CODES.has(response.status) && attempt < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, attempt * 450));
      continue;
    }

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new ApiError(
        payload?.error || formatHttpErrorMessage(response.status),
        response.status,
        payload?.code
      );
    }
    return payload as T;
  }

  throw new ApiError(formatHttpErrorMessage(502), 502, 'BAD_GATEWAY');
}

export function buildQueryString(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      search.set(k, String(v));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}
