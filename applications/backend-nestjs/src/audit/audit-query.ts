import { actions, modules, statuses } from './audit-record.js';
import type {
  AuditAction,
  AuditModuleName,
  AuditStatus,
} from './audit-record.js';
import { safeId } from './audit-writer.js';

export interface AuditQuery {
  page: number;
  pageSize: number;
  q?: string;
  userId?: string;
  eventName?: string;
  action?: AuditAction;
  module?: AuditModuleName;
  status?: AuditStatus;
  from?: Date;
  to?: Date;
}

export class InvalidAuditQuery extends Error {}

function value(query: Record<string, unknown>, key: string) {
  const raw = query[key];
  if (raw === undefined || typeof raw === 'string') return raw;
  throw new InvalidAuditQuery();
}

function choice<T extends string>(
  raw: string | undefined,
  allowed: readonly T[],
): T | undefined {
  if (raw === undefined) return undefined;
  const found = allowed.find((item) => item === raw);
  if (found) return found;
  throw new InvalidAuditQuery();
}

function integer(input: string | undefined, max: number, fallback: number) {
  if (input === undefined) return fallback;
  if (!/^[1-9]\d{0,6}$/.test(input) || Number(input) > max)
    throw new InvalidAuditQuery();
  return Number(input);
}

function date(raw?: string) {
  if (raw === undefined) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(raw))
    throw new InvalidAuditQuery();
  const date = new Date(raw);
  if (
    !Number.isFinite(date.valueOf()) ||
    date.toISOString().slice(0, 19) !== raw.slice(0, 19)
  )
    throw new InvalidAuditQuery();
  return date;
}

export function parseAuditQuery(query: Record<string, unknown>): AuditQuery {
  const user = value(query, 'userId');
  const userId = safeId(user);
  const q = value(query, 'q')?.trim();
  const eventName = value(query, 'eventName')?.trim() || undefined;
  if (eventName && !/^[A-Z][a-zA-Z0-9]{0,99}$/.test(eventName))
    throw new InvalidAuditQuery();
  const from = date(value(query, 'from'));
  const to = date(value(query, 'to'));
  if (
    (user !== undefined && !userId) ||
    (q && (q.length > 100 || q.includes('\0'))) ||
    (from && to && from > to)
  )
    throw new InvalidAuditQuery();
  return {
    page: integer(value(query, 'page'), 1_000_000, 1),
    pageSize: integer(value(query, 'pageSize'), 50, 10),
    q: q || undefined,
    eventName,
    userId: userId ?? undefined,
    action: choice(value(query, 'action'), actions),
    module: choice(value(query, 'module'), modules),
    status: choice(value(query, 'status'), statuses),
    from,
    to,
  };
}

export function literalContains(value: string): string {
  return `%${value.replace(/[!%_]/g, '!$&')}%`;
}
