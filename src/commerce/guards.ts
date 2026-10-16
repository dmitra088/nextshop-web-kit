// Shape checks for values read back from client-controlled storage (cookies, form posts). Client-safe, so the pure
// parsers in commerce/* and the server cookie store share them.

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const isString = (value: unknown): value is string => typeof value === "string";

export const isFiniteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
