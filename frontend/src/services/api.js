import axios from 'axios';

/**
 * Resolved API base URL.
 * Defaults to "/api" so Vite's dev/preview proxy forwards requests to
 * http://localhost:8081 without requiring CORS changes on the existing backend.
 */
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? '/api' : 'http://localhost:8081');

export const SWAGGER_URL =
  import.meta.env.VITE_SWAGGER_URL || 'http://localhost:8081/swagger-ui/index.html';

export const PROXY_TARGET = import.meta.env.VITE_PROXY_TARGET || 'http://localhost:8081';

const API_TIMEOUT_MS = Number(import.meta.env.VITE_API_TIMEOUT_MS) || 15000;

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

function isCrossOriginBaseUrl() {
  if (!API_BASE_URL.startsWith('http://') && !API_BASE_URL.startsWith('https://')) {
    return false;
  }
  try {
    return new URL(API_BASE_URL).origin !== window.location.origin;
  } catch {
    return false;
  }
}

function extractBackendMessage(data) {
  if (!data) return null;
  if (typeof data === 'string') {
    const trimmed = data.trim();
    if (!trimmed) return null;
    // Avoid dumping raw HTML error pages
    if (trimmed.startsWith('<!') || trimmed.startsWith('<html')) return null;
    return trimmed;
  }
  if (typeof data === 'object') {
    if (typeof data.message === 'string' && data.message.trim()) return data.message.trim();
    if (typeof data.error === 'string' && data.error.trim()) return data.error.trim();
    if (typeof data.detail === 'string' && data.detail.trim()) return data.detail.trim();
    if (Array.isArray(data.errors) && data.errors.length > 0) {
      return data.errors
        .map((err) => err?.defaultMessage || err?.message || String(err))
        .join('; ');
    }
  }
  return null;
}

/**
 * Normalizes Axios errors into a consistent, interview-grade diagnostic object
 * distinguishing network/CORS failures, timeouts, HTTP 400/404/409/500 responses.
 */
export function normalizeApiError(error, context = {}) {
  const isTimeout =
    error?.code === 'ECONNABORTED' ||
    (typeof error?.message === 'string' && error.message.toLowerCase().includes('timeout'));

  if (isTimeout) {
    return {
      status: null,
      code: 'TIMEOUT',
      isNetworkError: true,
      isCorsLikely: false,
      isUncertainOutcome: true,
      title: 'Request Timed Out',
      message: `The backend did not respond within ${API_TIMEOUT_MS / 1000}s. Do NOT generate a new Idempotency-Key — retry safely with the same key so Redis can deduplicate any committed posting.`,
      details: error?.message || null,
    };
  }

  if (!error?.response) {
    const crossOrigin = isCrossOriginBaseUrl();
    return {
      status: null,
      code: 'NETWORK_ERROR',
      isNetworkError: true,
      isCorsLikely: crossOrigin,
      isUncertainOutcome: true,
      title: crossOrigin ? 'Network or CORS Error' : 'Backend Unreachable',
      message: crossOrigin
        ? `Browser could not reach ${API_BASE_URL}. This is often caused by missing CORS headers on the Spring Boot backend (which blocks cross-origin calls and the Idempotency-Key header) or the server being offline.`
        : `Could not connect to the IdemVault backend via ${API_BASE_URL} (proxied to ${PROXY_TARGET}). Ensure Spring Boot is running on port 8081 along with PostgreSQL and Redis.`,
      details: error?.message || 'ERR_NETWORK',
    };
  }

  const { status, data } = error.response;
  const backendMsg = extractBackendMessage(data);

  switch (status) {
    case 400:
      return {
        status,
        code: 'BAD_REQUEST',
        isNetworkError: false,
        isCorsLikely: false,
        isUncertainOutcome: false,
        title: 'Validation Error (HTTP 400)',
        message:
          backendMsg ||
          'The request payload or headers failed backend validation. Verify account UUID format, positive amount, transaction type, and Idempotency-Key header.',
        details: data,
      };
    case 404:
      return {
        status,
        code: 'NOT_FOUND',
        isNetworkError: false,
        isCorsLikely: false,
        isUncertainOutcome: false,
        title: 'Resource Not Found (HTTP 404)',
        message:
          backendMsg ||
          'The requested endpoint or ledger account could not be found on the backend.',
        details: data,
      };
    case 409:
      return {
        status,
        code: 'CONFLICT',
        isNetworkError: false,
        isCorsLikely: false,
        isUncertainOutcome: false,
        title: 'Conflict (HTTP 409)',
        message:
          backendMsg ||
          'The request conflicted with the current ledger or idempotency state. Wait briefly and retry with the same Idempotency-Key if needed.',
        details: data,
      };
    case 500: {
      // Note: The existing Spring Boot backend throws IllegalArgumentException("account not found")
      // without a @RestControllerAdvice handler, which surfaces as HTTP 500.
      const accountContextHint =
        context.operation === 'balance' || context.operation === 'transaction'
          ? ' Note: if the account UUID does not exist, the current backend throws IllegalArgumentException which Spring Boot returns as HTTP 500.'
          : '';
      return {
        status,
        code: 'SERVER_ERROR',
        isNetworkError: false,
        isCorsLikely: false,
        isUncertainOutcome: context.operation === 'transaction',
        title: 'Server Error (HTTP 500)',
        message:
          (backendMsg
            ? `${backendMsg}.${accountContextHint}`
            : `The backend encountered an internal error while processing the request.${accountContextHint}`),
        details: data,
      };
    }
    default:
      return {
        status,
        code: `HTTP_${status}`,
        isNetworkError: false,
        isCorsLikely: false,
        isUncertainOutcome: status >= 502 && status <= 504,
        title: `Request Failed (HTTP ${status})`,
        message: backendMsg || error?.message || `Unexpected response status ${status}.`,
        details: data,
      };
  }
}

function nowMs() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

/**
 * Checks live backend availability via SpringDoc OpenAPI specification endpoint.
 * Returns 200 OK with zero backend changes and zero console errors when backend is running.
 */
export async function checkBackendHealth() {
  const start = nowMs();
  try {
    const response = await apiClient.get('/v3/api-docs', { timeout: 5000 });
    const latencyMs = Math.round(nowMs() - start);
    const paths = response?.data?.paths ? Object.keys(response.data.paths) : [];
    return {
      online: true,
      latencyMs,
      paths,
      openApiTitle: response?.data?.info?.title || 'OpenAPI definition',
      checkedAt: new Date().toISOString(),
    };
  } catch (error) {
    return {
      online: false,
      latencyMs: null,
      paths: [],
      error: normalizeApiError(error, { operation: 'health' }),
      checkedAt: new Date().toISOString(),
    };
  }
}

/**
 * POST /accounts
 * Request:  { name: string, initialBalance: number }
 * Response: 201 Created -> { accountId: UUID, name: string, balance: number }
 */
export async function createAccount({ name, initialBalance }) {
  const start = nowMs();
  try {
    const response = await apiClient.post('/accounts', {
      name: name.trim(),
      initialBalance: Number(initialBalance),
    });
    return {
      httpStatus: response.status,
      latencyMs: Math.round(nowMs() - start),
      data: response.data,
    };
  } catch (error) {
    throw normalizeApiError(error, { operation: 'createAccount' });
  }
}

/**
 * GET /accounts/{id}/balance
 * Response: 200 OK -> { accountId: UUID, name: string, balance: number }
 */
export async function getAccountBalance(accountId) {
  const start = nowMs();
  try {
    const response = await apiClient.get(`/accounts/${encodeURIComponent(accountId.trim())}/balance`);
    return {
      httpStatus: response.status,
      latencyMs: Math.round(nowMs() - start),
      data: response.data,
    };
  } catch (error) {
    throw normalizeApiError(error, { operation: 'balance' });
  }
}

/**
 * POST /transactions
 * Required Header: Idempotency-Key
 * Request:  { accountId: UUID, amount: number, type: 'DEBIT' | 'CREDIT' }
 * Response:
 *   201 Created -> First-seen instruction evaluated (status COMPLETED or FAILED)
 *   200 OK      -> Duplicate Idempotency-Key replayed from Redis cache
 * Body: { transactionId: UUID | null, status: string, newBalance: number, message: string | null }
 */
export async function processTransaction({ accountId, amount, type, idempotencyKey }) {
  const start = nowMs();
  try {
    const response = await apiClient.post(
      '/transactions',
      {
        accountId: accountId.trim(),
        amount: Number(amount),
        type,
      },
      {
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
      }
    );

    const httpStatus = response.status;
    return {
      httpStatus,
      isReplay: httpStatus === 200,
      latencyMs: Math.round(nowMs() - start),
      data: response.data,
      idempotencyKey,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    throw normalizeApiError(error, { operation: 'transaction' });
  }
}
