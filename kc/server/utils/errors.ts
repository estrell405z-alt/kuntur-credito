export class AppError extends Error {
  constructor(message: string, public readonly status = 400) {
    super(message)
  }
}
export class ValidationError extends AppError {
  constructor(message: string) { super(message, 422) }
}
export class NotFoundError extends AppError {
  constructor(message: string) { super(message, 404) }
}
export class UnauthorizedError extends AppError {
  constructor(message = 'Debes iniciar sesión.') { super(message, 401) }
}
export class ForbiddenError extends AppError {
  constructor(message = 'Tu rol no tiene permiso para esta acción.') { super(message, 403) }
}
export class ConflictError extends AppError {
  constructor(message: string) { super(message, 409) }
}
/** Se lanza cuando el estado del préstamo no admite la operación solicitada (patrón State). */
export class OperacionNoPermitidaException extends AppError {
  constructor(message: string) { super(message, 409) }
}
