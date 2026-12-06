import { Injectable, SetMetadata } from '@nestjs/common';
import type {
  CallHandler,
  ExecutionContext,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { from, lastValueFrom } from 'rxjs';
import type { AuditRequest } from './audit-access.js';
import type { AuditAction, AuditResource } from './audit-record.js';
import { AuditWriter } from './audit-writer.js';

const eventKey = Symbol('catalogAudit');
export const AuditCatalog = (
  action: AuditAction,
  resourceType: AuditResource,
) => SetMetadata(eventKey, { action, resourceType });

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly writer: AuditWriter,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    const event = this.reflector.get<
      { action: AuditAction; resourceType: AuditResource } | undefined
    >(eventKey, context.getHandler());
    if (!event) return next.handle();
    const http = context.switchToHttp();
    const request = http.getRequest<AuditRequest>();
    const resourceId = request.params.imageId ?? request.params.id;
    return from(
      this.writer.attempt(
        request,
        http.getResponse<Response>(),
        {
          ...event,
          module: 'CATALOG',
          resourceId: typeof resourceId === 'string' ? resourceId : undefined,
        },
        () => lastValueFrom(next.handle()),
      ),
    );
  }
}
