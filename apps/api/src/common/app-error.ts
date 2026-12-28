import type { ErrorResponse } from '@cleargate/contracts';
import { HttpStatus } from '@nestjs/common';

type FieldErrors = ErrorResponse['fieldErrors'];

/** An expected error whose message is safe to return to the client. */
export class AppError extends Error {
  constructor(
    readonly status: HttpStatus,
    readonly code: string,
    message: string,
    readonly fieldErrors: FieldErrors = [],
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function validationError(fieldErrors: FieldErrors): AppError {
  return new AppError(
    HttpStatus.BAD_REQUEST,
    'VALIDATION_FAILED',
    'Some fields are missing or invalid.',
    fieldErrors,
  );
}

export function notFoundError(entity: string): AppError {
  return new AppError(HttpStatus.NOT_FOUND, 'NOT_FOUND', `${entity} not found.`);
}

export function conflictError(code: string, message: string): AppError {
  return new AppError(HttpStatus.CONFLICT, code, message);
}
