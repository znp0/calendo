import { Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';

const errorCodes: Readonly<Record<number, string>> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  405: 'METHOD_NOT_ALLOWED',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  415: 'UNSUPPORTED_MEDIA_TYPE',
  429: 'TOO_MANY_REQUESTS',
  503: 'SERVICE_UNAVAILABLE',
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const status = this.getStatus(exception);
    const requestId = String(response.getHeader('X-Request-Id') ?? 'unknown');

    if (status >= 500) {
      this.logger.error(`Request failed [${requestId}] with status ${status}.`);
      response.status(status).json({
        code: errorCodes[status] ?? 'INTERNAL_ERROR',
        message: 'The service could not complete the request.',
        requestId,
      });
      return;
    }

    const body =
      exception instanceof HttpException ? exception.getResponse() : undefined;
    let code = errorCodes[status] ?? 'HTTP_ERROR';
    let message = 'The request could not be completed.';
    let fieldErrors: unknown;

    if (typeof body === 'string') {
      message = body;
    } else if (body && typeof body === 'object') {
      if ('code' in body && typeof body.code === 'string') {
        code = body.code;
      }

      if ('message' in body && typeof body.message === 'string') {
        message = body.message;
      }

      if ('fieldErrors' in body) {
        fieldErrors = body.fieldErrors;
      }
    }

    // Parser and router errors can contain submitted values or URL query strings.
    if (code === 'BAD_REQUEST') {
      message = 'The request body or parameters are invalid.';
    }

    if (code === 'NOT_FOUND') {
      message = 'The requested resource was not found.';
    }

    if (code === 'PAYLOAD_TOO_LARGE') {
      message = 'The request body is too large.';
    }

    response.status(status).json({
      code,
      message,
      ...(fieldErrors ? { fieldErrors } : {}),
      requestId,
    });
  }

  private getStatus(exception: unknown): number {
    if (exception instanceof HttpException) {
      return exception.getStatus();
    }

    // Express body-parser errors are HTTP errors without extending Nest's exception class.
    if (exception instanceof Error && 'statusCode' in exception) {
      const status = exception.statusCode;

      if (
        typeof status === 'number' &&
        Number.isInteger(status) &&
        status >= 400 &&
        status < 500
      ) {
        return status;
      }
    }

    return HttpStatus.INTERNAL_SERVER_ERROR;
  }
}
