/*
 * What this file does:
 * Defines typed application errors so routes can convert business and auth failures into stable HTTP responses.
 * What calls it:
 * Services and middleware wrappers throw these errors, and src/lib/middleware/with-route-contract.ts catches them.
 * What it calls:
 * It only exports error helpers.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Throwing generic Error everywhere and forcing routes to guess which status code should be returned.
 */

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export function unauthorized(message = "Authentication is required.") {
  return new AppError(401, "UNAUTHORIZED", message);
}

export function forbidden(message = "You do not have permission to perform this action.") {
  return new AppError(403, "FORBIDDEN", message);
}

export function badRequest(message: string, details?: unknown) {
  return new AppError(400, "BAD_REQUEST", message, details);
}

export function notFound(message: string) {
  return new AppError(404, "NOT_FOUND", message);
}
