import "server-only";
import type { z } from "zod";
import { isRecord, isString } from "../commerce/guards.js";

// How zone server code reaches the backend services: straight to each service's internal URL, with the same
// /api/<svc>/... paths the browser would use, never through the gateway. readService turns a call that fails into one
// of two errors, so a page can tell "not found" (a ServiceError 404) from an outage (ServiceUnavailableError).
//
// Only catalog-service is called from here so far. The order-service client (serviceFetch, which forwards the
// shopper's cookie) and ORDER_INTERNAL_URL come with the cart, wishlist and orders.

export type ServiceName = "catalog";

/** Each service's base URL variable and its local fallback, which matches .env.example and the service's dev port. */
const SERVICE_CONFIG = {
  catalog: { label: "catalog-service", env: "CATALOG_INTERNAL_URL", local: "http://localhost:4001" },
} as const satisfies Record<ServiceName, { label: string; env: string; local: string }>;

/** Every call gives up after 5 s, so a stuck service fails the page instead of hanging it. */
const TIMEOUT_MS = 5000;

/**
 * How long a zone's fetch cache keeps a catalog read. The storefront can lag an admin edit by up to 30 s, stock on the
 * product page included; place-order is authoritative.
 */
const CATALOG_REVALIDATE_SECONDS = 30;

/** A 4xx from a service, parsed from service-kit's error envelope. Branch on `status` and `code`, never `message`. */
export class ServiceError extends Error {
  readonly service: ServiceName;
  readonly status: number;
  /** The envelope's lower-case snake_case code, such as `not_found`; `http_<status>` when the body isn't one. */
  readonly code: string;
  /** The envelope's other fields, such as `issues` for `validation_failed`. */
  readonly details: Record<string, unknown>;

  constructor(
    service: ServiceName,
    status: number,
    code: string,
    message: string,
    details: Record<string, unknown> = {}
  ) {
    super(message);
    this.name = "ServiceError";
    this.service = service;
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * The service couldn't answer: unreachable, timed out, a 5xx, or a 2xx whose body fails its schema. It never means
 * "not found". Pages let it reach the zone's error boundary unless they choose to degrade.
 */
export class ServiceUnavailableError extends Error {
  readonly service: ServiceName;
  /** Set when the service did answer: a 5xx, or a 2xx whose body didn't match. */
  readonly status?: number;
  /** The envelope's code when a 5xx carried one, such as `db_busy`. */
  readonly code?: string;

  constructor(
    service: ServiceName,
    message: string,
    options: { status?: number; code?: string; cause?: unknown } = {}
  ) {
    super(message, { cause: options.cause });
    this.name = "ServiceUnavailableError";
    this.service = service;
    this.status = options.status;
    this.code = options.code;
  }
}

// By name, as the zones' isAuthUnavailable does: instanceof fails when two copies of a web-kit module are loaded.

export const isServiceError = (error: unknown, code?: string): error is ServiceError =>
  error instanceof Error &&
  error.name === "ServiceError" &&
  (code === undefined || (error as ServiceError).code === code);

export const isServiceUnavailable = (error: unknown): error is ServiceUnavailableError =>
  error instanceof Error && error.name === "ServiceUnavailableError";

const isHttpUrl = (value: string) => URL.canParse(value) && /^https?:$/.test(new URL(value).protocol);

/**
 * The service's internal base URL, read on every call and never at module load, so one build runs anywhere. In
 * production it's required: an unset value throws rather than falling back to localhost, which also makes an
 * accidental build-time call fail the build instead of baking in data. Elsewhere it falls back to the dev port.
 *
 * Its errors are plain Errors on purpose: a misconfigured zone is a bug to fix, not an outage to render around.
 */
export function serviceBaseUrl(service: ServiceName): string {
  const { env, local } = SERVICE_CONFIG[service];
  const value = process.env[env]?.trim();
  if (!value) {
    if (process.env.NODE_ENV === "production") throw new Error(`${env} is required in production`);
    return local;
  }
  if (!isHttpUrl(value)) throw new Error(`${env} must be an http(s) URL`);
  return value;
}

/**
 * Public catalog GETs. They send no headers at all (no Cookie, X-Forwarded-For, Origin or X-Request-Id): Next puts
 * request headers in the fetch-cache key, so forwarding any would give every session or request its own entry and no
 * hits, and the public reads need no identity anyway. No tags either: each zone is its own Next process, so
 * revalidateTag in one zone couldn't reach another's cache.
 */
export async function catalogFetch(path: string): Promise<Response> {
  return fetch(new URL(path, serviceBaseUrl("catalog")), {
    next: { revalidate: CATALOG_REVALIDATE_SECONDS },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/**
 * What fetch and reading a body reject with when the call itself fails: a TypeError for a network error, and the
 * signal's TimeoutError (or an AbortError) when it fires. Anything else, such as a missing base URL or one of Next's
 * own control-flow errors, must keep propagating as it is.
 */
const isCallFailure = (error: unknown) =>
  error instanceof TypeError ||
  (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError"));

/** service-kit's `{ error: { code, message, ...details } }`, if `text` is one. */
function errorEnvelope(text: string): (Record<string, unknown> & { code: string }) | undefined {
  try {
    const body: unknown = JSON.parse(text);
    if (!isRecord(body) || !isRecord(body.error)) return undefined;
    const { code } = body.error;
    return isString(code) && code !== "" ? { ...body.error, code } : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Runs a request and parses the answer: a 2xx goes through `schema` (a 204 or an empty body as undefined); a 4xx
 * becomes a ServiceError; a 5xx, a network error, a timeout, or a 2xx body that isn't JSON or fails its schema becomes
 * a ServiceUnavailableError.
 */
export async function readService<T>(
  service: ServiceName,
  request: () => Promise<Response>,
  schema: z.ZodType<T>
): Promise<T> {
  const { label } = SERVICE_CONFIG[service];
  let status: number;
  let text: string;
  try {
    const response = await request();
    status = response.status;
    // Inside the try: the timeout covers the body too, so a service that sends its headers and then stalls times out.
    text = await response.text();
  } catch (error) {
    if (!isCallFailure(error)) throw error;
    const reason = error instanceof Error && error.name === "TimeoutError" ? "timed out" : "is unreachable";
    throw new ServiceUnavailableError(service, `${label} ${reason}`, { cause: error });
  }

  if (status >= 400 && status < 500) {
    const envelope = errorEnvelope(text);
    const fallback = `${label} responded ${status}`;
    if (!envelope) throw new ServiceError(service, status, `http_${status}`, fallback);
    const { code, message, ...details } = envelope;
    throw new ServiceError(service, status, code, isString(message) ? message : fallback, details);
  }
  if (status < 200 || status >= 300) {
    throw new ServiceUnavailableError(service, `${label} responded ${status}`, {
      status,
      code: errorEnvelope(text)?.code,
    });
  }

  let body: unknown;
  try {
    body = text === "" ? undefined : JSON.parse(text);
  } catch {
    throw new ServiceUnavailableError(service, `${label} responded ${status} with a body that isn't JSON`, { status });
  }
  const result = schema.safeParse(body);
  if (!result.success) {
    const mismatch = `${label} responded ${status} with a body that doesn't match its schema`;
    // Issue paths only, never the values: web-kit doesn't log response data.
    const paths = result.error.issues.map((issue) => issue.path.map(String).join(".") || "(root)");
    const shown = paths.slice(0, 5).join(", ") + (paths.length > 5 ? ` and ${paths.length - 5} more` : "");
    console.warn(`[web-kit] ${mismatch} at ${shown}.`);
    throw new ServiceUnavailableError(service, mismatch, { status });
  }
  return result.data;
}
