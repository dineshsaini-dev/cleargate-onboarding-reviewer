import type { ErrorResponse } from '@cleargate/contracts';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { AppError } from './app-error.js';
import { describeError } from './describe-error.js';

const HTTP_ERRORS: Partial<Record<number, { code: string; message: string }>> = {
  [HttpStatus.BAD_REQUEST]: {
    code: 'MALFORMED_REQUEST',
    message: 'The request could not be read. Check that the body is valid JSON.',
  },
  [HttpStatus.NOT_FOUND]: { code: 'NOT_FOUND', message: 'This address does not exist.' },
  [HttpStatus.PAYLOAD_TOO_LARGE]: {
    code: 'PAYLOAD_TOO_LARGE',
    message: 'The request body is too large.',
  },
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: {
    code: 'UNSUPPORTED_MEDIA_TYPE',
    message: 'Send the request body as JSON.',
  },
};

/** Errors from Nest and from the body parser both carry an HTTP status. */
function httpStatusOf(error: unknown): number | undefined {
  if (error instanceof HttpException) {
    return error.getStatus();
  }
  if (error instanceof Error && 'statusCode' in error && typeof error.statusCode === 'number') {
    return error.statusCode;
  }
  return undefined;
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(error: unknown, host: ArgumentsHost): void {
    const { status, body } = this.toResponse(error);
    host.switchToHttp().getResponse<Response>().status(status).json(body);
  }

  private toResponse(error: unknown): { status: number; body: ErrorResponse } {
    if (error instanceof AppError) {
      const { status, code, message, fieldErrors } = error;
      return { status, body: { code, message, fieldErrors } };
    }
    const status = httpStatusOf(error);
    const known = status === undefined ? undefined : HTTP_ERRORS[status];
    if (status !== undefined && known !== undefined) {
      return { status, body: { ...known, fieldErrors: [] } };
    }
    this.logger.error(describeError(error));
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: {
        code: 'INTERNAL_ERROR',
        message: 'Something went wrong on our side. Try again.',
        fieldErrors: [],
      },
    };
  }
}
