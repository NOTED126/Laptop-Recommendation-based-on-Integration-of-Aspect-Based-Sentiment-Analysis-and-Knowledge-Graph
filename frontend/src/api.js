const API_BASE_URL =
  import.meta.env?.VITE_API_BASE_URL || "http://127.0.0.1:8000";

async function request(path, options = {}) {
  const { timeoutMs = 0, signal, headers, ...fetchOptions } = options;
  const controller = new AbortController();
  const timer = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers: {
        ...(fetchOptions.body != null ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      ...fetchOptions,
      signal: signal ? AbortSignal.any([signal, controller.signal]) : controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error("The recommendation request timed out. The server may be unavailable; please try again.");
    }
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const body = await response.json();
      message =
        typeof body.detail === "string"
          ? body.detail
          : JSON.stringify(body.detail || body);
    } catch {}
    const error = new Error(message);
    error.status = response.status;
    const retryAfter = response.headers.get("Retry-After");
    if (retryAfter !== null) {
      const seconds = Number(retryAfter);
      const delay = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(retryAfter) - Date.now();
      if (Number.isFinite(delay)) error.retryAfterMs = Math.max(0, delay);
    }
    throw error;
  }

  return response.json();
}

export const getHealth = (signal) => request("/api/health", { signal });
export const getAspects = (signal) => request("/api/aspects", { signal });
export const getFilters = (signal) => request("/api/filters", { signal });

const STARTUP_TIMEOUT_MS = 240000;
const STARTUP_REQUEST_TIMEOUT_MS = 75000;
const STARTUP_RETRY_DELAYS_MS = [4000, 8000, 16000, 24000];

function waitForRetry(delayMs, signal) {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", cancel);
      resolve();
    }, Math.min(delayMs, STARTUP_TIMEOUT_MS));
    function cancel() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    signal.addEventListener("abort", cancel, { once: true });
  });
}

export async function loadInitialData(signal) {
  const startupSignal = AbortSignal.any([signal, AbortSignal.timeout(STARTUP_TIMEOUT_MS)]);
  // Let React development mode cancel the first effect before any request is sent.
  await Promise.resolve();
  // Retry until the shared deadline, even if Render returns errors immediately.
  for (let attempt = 0; ; attempt += 1) {
    startupSignal.throwIfAborted();
    const attemptController = new AbortController();
    const attemptSignal = AbortSignal.any([
      startupSignal,
      attemptController.signal,
      AbortSignal.timeout(STARTUP_REQUEST_TIMEOUT_MS),
    ]);

    let delay;
    try {
      const health = await getHealth(attemptSignal);
      if (health?.database_connected !== true) {
        throw new Error("The database connection is not ready.");
      }
      const [aspects, filters] = await Promise.all([
        getAspects(attemptSignal),
        getFilters(attemptSignal),
      ]);
      return { health, aspects, filters };
    } catch (error) {
      const backoff = STARTUP_RETRY_DELAYS_MS[
        Math.min(attempt, STARTUP_RETRY_DELAYS_MS.length - 1)
      ];
      const permanentError = error.status >= 400 && error.status < 500 &&
        error.status !== 408 && error.status !== 429;
      if (startupSignal.aborted || permanentError) throw error;
      delay = Math.max(backoff, error.retryAfterMs || 0);
    } finally {
      // Stop any parallel startup request that is still pending before a retry.
      attemptController.abort();
    }

    await waitForRetry(delay, startupSignal);
  }
}
export const getLaptop = (id) =>
  request(`/api/laptops/${encodeURIComponent(id)}`);

export const getRecommendations = (payload) =>
  request("/api/recommendations", {
    timeoutMs: 150000, // Allow Render cold starts without waiting indefinitely.
    method: "POST",
    body: JSON.stringify(payload),
  });

export const refineRecommendations = (payload) =>
  request("/api/recommendations/refine", {
    timeoutMs: 150000,
    method: "POST",
    body: JSON.stringify(payload),
  });


export const getAspectEvidence = (
  laptopId,
  aspectId,
  limit = 6
) =>
  request(
    `/api/laptops/${encodeURIComponent(
      laptopId
    )}/aspects/${encodeURIComponent(
      aspectId
    )}/evidence?limit=${encodeURIComponent(limit)}`
  );
