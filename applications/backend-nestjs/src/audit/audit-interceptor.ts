import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type {
  CallHandler,
  ExecutionContext,
  NestInterceptor,
} from '@nestjs/common';
import type { Response } from 'express';
import { defer, lastValueFrom } from 'rxjs';
import type { AuditRequest } from './audit-access.js';
import { auditPolicy } from './audit-policy.js';
import { AuditWriter } from './audit-writer.js';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(private readonly writer: AuditWriter) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    if (context.getType() !== 'http') return next.handle();
    const http = context.switchToHttp();
    const request = http.getRequest<AuditRequest>();
    const route = request.route as { path?: unknown } | undefined;
    const path = typeof route?.path === 'string' ? route.path : undefined;
    const decision = auditPolicy(request.method, path);
    if (decision.kind === 'skip') return next.handle();
    if (decision.kind === 'unclassified') {
      // Reject before the controller can mutate data. Only the framework route is logged.
      this.logger.error(
        `Unclassified audit route ${request.method} ${path ?? '(unknown)'}`,
      );
      throw new ServiceUnavailableException(
        'Audit policy is not configured for this operation',
      );
    }
    const resourceId =
      request.params.imageId ??
      request.params.id ??
      Object.values(request.params)[0];
    return defer(() =>
      this.writer.attempt(
        request,
        http.getResponse<Response>(),
        {
          ...decision.event,
          resourceId: typeof resourceId === 'string' ? resourceId : undefined,
        },
        () => lastValueFrom(next.handle()),
      ),
    );
  }
}
