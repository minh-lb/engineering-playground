import type { Request } from 'express';

export function canViewAuditLogs(email: string): boolean {
  return (process.env.AUDIT_READER_EMAILS ?? '')
    .split(',')
    .some((allowed) => allowed.trim().toLowerCase() === email.toLowerCase());
}

const auditActor = Symbol('auditActor');
export type AuditRequest = Request & { [auditActor]?: string };

export function setAuditActor(request: AuditRequest, id: string): void {
  request[auditActor] = id;
}

export function getAuditActor(request: AuditRequest): string | undefined {
  return request[auditActor];
}
