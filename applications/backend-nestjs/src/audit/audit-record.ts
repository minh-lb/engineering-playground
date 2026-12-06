import { EntitySchema } from 'typeorm';

export const actions = [
  'LOGIN',
  'LOGOUT',
  'CREATE',
  'UPDATE',
  'DELETE',
] as const;
export const modules = ['AUTH', 'CATALOG'] as const;
export const statuses = ['SUCCESS', 'FAILURE'] as const;
export type AuditAction = (typeof actions)[number];
export type AuditModuleName = (typeof modules)[number];
export type AuditStatus = (typeof statuses)[number];
export type AuditResource =
  'SESSION' | 'USER' | 'CATEGORY' | 'PRODUCT' | 'PRODUCT_IMAGE';
export type Snapshot = Record<
  string,
  string | number | boolean | null | string[]
>;

export interface AuditEvent {
  action: AuditAction;
  eventName: string;
  module: AuditModuleName;
  resourceType: AuditResource;
  resourceId?: string;
}

export interface AuditRow extends Required<
  Omit<AuditEvent, 'resourceId' | 'eventName'>
> {
  id: string;
  resourceId: string | null;
  eventName: string | null;
  userId: string | null;
  actorIdentifier: string | null;
  oldValues: Snapshot | null;
  newValues: Snapshot | null;
  status: AuditStatus;
  errorMessage: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  requestId: string;
  createdAt: Date;
}

export const auditLogs = new EntitySchema<AuditRow>({
  name: 'AuditLog',
  tableName: 'audit_logs',
  columns: {
    id: { type: 'uuid', primary: true },
    userId: { name: 'user_id', type: 'uuid', nullable: true },
    actorIdentifier: {
      name: 'actor_identifier',
      type: 'varchar',
      length: 255,
      nullable: true,
    },
    action: { type: 'varchar', length: 50 },
    eventName: {
      name: 'event_name',
      type: 'varchar',
      length: 100,
      nullable: true,
    },
    module: { type: 'varchar', length: 100 },
    resourceType: { name: 'resource_type', type: 'varchar', length: 100 },
    resourceId: {
      name: 'resource_id',
      type: 'varchar',
      length: 255,
      nullable: true,
    },
    oldValues: { name: 'old_values', type: 'jsonb', nullable: true },
    newValues: { name: 'new_values', type: 'jsonb', nullable: true },
    status: { type: 'varchar', length: 20 },
    errorMessage: { name: 'error_message', type: 'text', nullable: true },
    ipAddress: {
      name: 'ip_address',
      type: 'varchar',
      length: 45,
      nullable: true,
    },
    userAgent: { name: 'user_agent', type: 'text', nullable: true },
    requestId: { name: 'request_id', type: 'varchar', length: 100 },
    createdAt: { name: 'created_at', type: 'timestamptz' },
  },
});
