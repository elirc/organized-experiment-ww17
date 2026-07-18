/*
 * What this file does:
 * Provides a thin fetch wrapper for client hooks so they all share the same JSON and error-handling behavior.
 * What calls it:
 * Client hooks in src/hooks.
 * What it calls:
 * The browser fetch API.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Repeating ad hoc response parsing in every hook and ending up with inconsistent error handling.
 */

export async function apiFetch<TResponse>(
  input: RequestInfo,
  init?: RequestInit,
): Promise<TResponse> {
  const response = await fetch(input, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const payload: unknown = await response.json();
  const errorMessage =
    typeof payload === "object"
    && payload !== null
    && "error" in payload
    && typeof payload.error === "object"
    && payload.error !== null
    && "message" in payload.error
    && typeof payload.error.message === "string"
      ? payload.error.message
      : null;

  if (!response.ok) {
    throw new Error(errorMessage ?? "Request failed.");
  }

  return payload as TResponse;
}
