/** An error that is safe to show to the person who caused it. */
export class AppError extends Error {
  constructor(public status: number, public code: string, message: string, public extra: Record<string, unknown> = {}) {
    super(message);
  }
}
export const bad = (m: string, code = "invalid", extra = {}) => new AppError(400, code, m, extra);
export const forbidden = (m = "You do not have access to this.") => new AppError(403, "forbidden", m);
export const notFound = (m = "We could not find that.") => new AppError(404, "not_found", m);
export const conflict = (m: string, code = "conflict", extra = {}) => new AppError(409, code, m, extra);
