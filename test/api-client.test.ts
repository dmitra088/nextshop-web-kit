import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

// server-only throws outside React Server Components, so it's stubbed. fetch is stubbed in every test, and readService
// gets hand-made Responses, so nothing here reaches a real service or the network.
vi.mock("server-only", () => ({}));

const {
  catalogFetch,
  isServiceError,
  isServiceUnavailable,
  readService,
  serviceBaseUrl,
  ServiceError,
  ServiceUnavailableError,
} = await import("../src/api/client.js");

const fetchMock = vi.fn<typeof fetch>();

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** readService with a canned answer instead of a call. */
const answer = <T>(response: Response | Promise<Response>, schema: z.ZodType<T>) =>
  readService("catalog", () => Promise.resolve(response), schema);

/** The error a promise rejects with. */
const rejection = (promise: Promise<unknown>) =>
  promise.then(
    () => expect.unreachable("expected a rejection"),
    (error: unknown) => error
  );

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("CATALOG_INTERNAL_URL", undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("serviceBaseUrl", () => {
  it("falls back to catalog-service's dev port outside production, blank counting as unset", () => {
    expect(serviceBaseUrl("catalog")).toBe("http://localhost:4001");
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("CATALOG_INTERNAL_URL", "  ");
    expect(serviceBaseUrl("catalog")).toBe("http://localhost:4001");
  });

  it("reads CATALOG_INTERNAL_URL on every call, never once at module load", () => {
    vi.stubEnv("CATALOG_INTERNAL_URL", "http://127.0.0.1:4101");
    expect(serviceBaseUrl("catalog")).toBe("http://127.0.0.1:4101");
    vi.stubEnv("CATALOG_INTERNAL_URL", "http://catalog-service:4000");
    expect(serviceBaseUrl("catalog")).toBe("http://catalog-service:4000");
  });

  it("throws in production when the URL is unset or blank, instead of falling back to localhost", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(() => serviceBaseUrl("catalog")).toThrow("CATALOG_INTERNAL_URL is required in production");
    vi.stubEnv("CATALOG_INTERNAL_URL", " ");
    expect(() => serviceBaseUrl("catalog")).toThrow("CATALOG_INTERNAL_URL is required in production");
    vi.stubEnv("CATALOG_INTERNAL_URL", "http://catalog-service:4000");
    expect(serviceBaseUrl("catalog")).toBe("http://catalog-service:4000");
  });

  it("refuses a value that isn't an http(s) URL", () => {
    for (const value of ["catalog-service:4000", "ftp://catalog-service", "not a url"]) {
      vi.stubEnv("CATALOG_INTERNAL_URL", value);
      expect(() => serviceBaseUrl("catalog")).toThrow("CATALOG_INTERNAL_URL must be an http(s) URL");
    }
  });
});

describe("catalogFetch", () => {
  it("sends no headers at all and caches for 30 s without tags, with a 5 s timeout", async () => {
    vi.stubEnv("CATALOG_INTERNAL_URL", "http://catalog-service:4000");
    const timeout = vi.spyOn(AbortSignal, "timeout");
    fetchMock.mockResolvedValue(json({}));

    await catalogFetch("/api/catalog/products?q=lamp");

    expect(fetchMock).toHaveBeenCalledOnce();
    const [input, init] = fetchMock.mock.calls[0];
    expect(String(input)).toBe("http://catalog-service:4000/api/catalog/products?q=lamp");
    expect(timeout).toHaveBeenCalledWith(5000);
    // Exactly these options: no headers (no Cookie, X-Forwarded-For, Origin or X-Request-Id), no cache mode, no tags.
    expect(init).toStrictEqual({ next: { revalidate: 30 }, signal: timeout.mock.results[0].value });
    const sent = new Headers(init?.headers);
    for (const name of ["cookie", "x-forwarded-for", "origin", "x-request-id"]) expect(sent.has(name)).toBe(false);
  });

  it("calls the dev fallback outside production", async () => {
    fetchMock.mockResolvedValue(json({}));
    await catalogFetch("/api/catalog/departments");
    expect(String(fetchMock.mock.calls[0][0])).toBe("http://localhost:4001/api/catalog/departments");
  });

  it("in production with no CATALOG_INTERNAL_URL, throws without calling fetch, and not as an outage", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await expect(catalogFetch("/api/catalog/departments")).rejects.toThrow("CATALOG_INTERNAL_URL is required");

    const error = await rejection(readService("catalog", () => catalogFetch("/api/catalog/departments"), z.unknown()));
    expect(error).toBeInstanceOf(Error);
    expect(isServiceUnavailable(error)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("readService", () => {
  it("parses a 2xx body with its schema, which drops fields it doesn't name", async () => {
    expect(await answer(json({ total: 3, currency: "USD" }), z.object({ total: z.number() }))).toEqual({ total: 3 });
  });

  it("reads a 204 or an empty body as undefined", async () => {
    expect(await answer(new Response(null, { status: 204 }), z.undefined())).toBeUndefined();
    expect(await answer(new Response("", { status: 200 }), z.undefined())).toBeUndefined();
  });

  it("turns a 4xx envelope into a ServiceError with its code, message and other fields", async () => {
    const issues = [{ location: "query", path: "min", message: "Too small", code: "too_small" }];
    const error = await rejection(
      answer(
        json({ error: { code: "validation_failed", message: "Some fields are missing or invalid.", issues } }, 400),
        z.unknown()
      )
    );
    expect(error).toBeInstanceOf(ServiceError);
    expect(error).toMatchObject({
      name: "ServiceError",
      service: "catalog",
      status: 400,
      code: "validation_failed",
      message: "Some fields are missing or invalid.",
      details: { issues },
    });
    expect((error as InstanceType<typeof ServiceError>).details).not.toHaveProperty("code");
    expect(isServiceError(error)).toBe(true);
    expect(isServiceError(error, "validation_failed")).toBe(true);
    expect(isServiceError(error, "not_found")).toBe(false);
    expect(isServiceUnavailable(error)).toBe(false);
  });

  it("codes a 4xx that isn't an envelope http_<status>", async () => {
    const error = await rejection(answer(new Response("<h1>Not Found</h1>", { status: 404 }), z.unknown()));
    expect(error).toMatchObject({
      status: 404,
      code: "http_404",
      message: "catalog-service responded 404",
      details: {},
    });
  });

  it("treats a 5xx as an outage, keeping the status and the envelope's code", async () => {
    const busy = await rejection(
      answer(json({ error: { code: "db_busy", message: "The database is busy." } }, 503), z.unknown())
    );
    expect(busy).toBeInstanceOf(ServiceUnavailableError);
    expect(busy).toMatchObject({
      name: "ServiceUnavailableError",
      service: "catalog",
      status: 503,
      code: "db_busy",
      message: "catalog-service responded 503",
    });
    expect(isServiceError(busy)).toBe(false);

    const crashed = await rejection(answer(new Response("Bad gateway", { status: 502 }), z.unknown()));
    expect(crashed).toMatchObject({ status: 502, code: undefined });
    expect(isServiceUnavailable(crashed)).toBe(true);
  });

  it("treats a network error as an outage", async () => {
    const cause = new TypeError("fetch failed");
    const error = await rejection(readService("catalog", () => Promise.reject(cause), z.unknown()));
    expect(error).toBeInstanceOf(ServiceUnavailableError);
    expect(error).toMatchObject({ message: "catalog-service is unreachable", status: undefined, cause });
  });

  it("treats a timeout as an outage, including one while reading the body", async () => {
    const timeout = () => new DOMException("The operation was aborted due to timeout", "TimeoutError");
    const beforeHeaders = await rejection(readService("catalog", () => Promise.reject(timeout()), z.unknown()));
    expect(beforeHeaders).toBeInstanceOf(ServiceUnavailableError);
    expect(beforeHeaders).toMatchObject({ message: "catalog-service timed out" });

    const stalled = new Response(new ReadableStream({ start: (controller) => controller.error(timeout()) }));
    const duringBody = await rejection(answer(stalled, z.unknown()));
    expect(duringBody).toBeInstanceOf(ServiceUnavailableError);
    expect(duringBody).toMatchObject({ message: "catalog-service timed out" });
  });

  it("treats a 2xx body that fails its schema as an outage, logging the paths and never the values", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const schema = z.object({ total: z.number(), items: z.array(z.object({ name: z.string() })) });

    const error = await rejection(answer(json({ total: "three hundred", items: [{ name: 42 }] }), schema));

    expect(error).toBeInstanceOf(ServiceUnavailableError);
    expect(error).toMatchObject({ status: 200 });
    expect(warn).toHaveBeenCalledOnce();
    const logged = String(warn.mock.calls[0][0]);
    expect(logged).toContain("catalog-service");
    expect(logged).toContain("total");
    expect(logged).toContain("items.0.name");
    expect(logged).not.toContain("three hundred");
    expect(logged).not.toContain("42");
  });

  it("treats a 2xx body that isn't JSON as an outage", async () => {
    const error = await rejection(answer(new Response("<html>", { status: 200 }), z.unknown()));
    expect(error).toBeInstanceOf(ServiceUnavailableError);
    expect(error).toMatchObject({ status: 200, message: "catalog-service responded 200 with a body that isn't JSON" });
  });

  it("lets anything else through untouched: a misconfiguration, or one of Next's own control-flow errors", async () => {
    const misconfigured = new Error("CATALOG_INTERNAL_URL is required in production");
    const dynamic = Object.assign(new Error("Dynamic server usage"), { digest: "DYNAMIC_SERVER_USAGE" });
    for (const thrown of [misconfigured, dynamic]) {
      expect(await rejection(readService("catalog", () => Promise.reject(thrown), z.unknown()))).toBe(thrown);
    }
  });
});

describe("isServiceError and isServiceUnavailable", () => {
  it("match by name, so an error from another copy of web-kit still counts", () => {
    const notFound = Object.assign(new Error("Not found."), { name: "ServiceError", code: "not_found" });
    expect(isServiceError(notFound)).toBe(true);
    expect(isServiceError(notFound, "not_found")).toBe(true);
    expect(isServiceError(notFound, "conflict")).toBe(false);
    expect(isServiceUnavailable(Object.assign(new Error("down"), { name: "ServiceUnavailableError" }))).toBe(true);
  });

  it("refuse everything else", () => {
    expect(isServiceError(new ServiceUnavailableError("catalog", "down"))).toBe(false);
    expect(isServiceUnavailable(new ServiceError("catalog", 404, "not_found", "Not found."))).toBe(false);
    for (const value of [undefined, null, "ServiceError", { name: "ServiceError" }, new Error("boom")]) {
      expect(isServiceError(value)).toBe(false);
      expect(isServiceUnavailable(value)).toBe(false);
    }
  });
});
