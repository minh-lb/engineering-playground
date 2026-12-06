import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/services/database.service.js';
import { literalContains } from '../database/utils/literal-like.js';
import type { AuditQuery } from './audit-query.js';
import { auditLogs } from './audit-record.js';
import type { AuditRow } from './audit-record.js';

export function auditSummary(row: AuditRow) {
  const {
    id,
    createdAt,
    userId,
    actorIdentifier,
    action,
    eventName,
    module,
    resourceType,
    resourceId,
    status,
  } = row;
  return {
    id,
    createdAt,
    userId,
    actorIdentifier,
    action,
    module,
    resourceType,
    resourceId,
    status,
    eventName,
    eventSource: row.module.toLowerCase(),
  };
}

@Injectable()
export class AuditReader {
  constructor(private readonly database: DatabaseService) {}

  list(input: AuditQuery) {
    return this.database.data.transaction(
      'REPEATABLE READ',
      async (manager) => {
        const query = manager
          .getRepository(auditLogs)
          .createQueryBuilder('log');
        if (input.q)
          query.andWhere(
            "(log.actorIdentifier ILIKE :q ESCAPE '!' OR log.resourceId ILIKE :q ESCAPE '!')",
            { q: literalContains(input.q) },
          );
        if (input.userId)
          query.andWhere('log.userId = :userId', { userId: input.userId });
        if (input.eventName)
          query.andWhere('log.eventName = :eventName', {
            eventName: input.eventName,
          });
        if (input.action)
          query.andWhere('log.action = :action', { action: input.action });
        if (input.module)
          query.andWhere('log.module = :module', { module: input.module });
        if (input.status)
          query.andWhere('log.status = :status', { status: input.status });
        if (input.from)
          query.andWhere('log.createdAt >= :from', { from: input.from });
        if (input.to) query.andWhere('log.createdAt <= :to', { to: input.to });
        const { page, pageSize } = input;
        const total = await query.getCount();
        const offset = (page - 1) * pageSize;
        const items =
          offset >= total
            ? []
            : await query
                .orderBy('log.createdAt', 'DESC')
                .addOrderBy('log.id', 'DESC')
                .offset(offset)
                .limit(pageSize)
                .getMany();
        return { total, page, pageSize, items: items.map(auditSummary) };
      },
    );
  }

  async detail(id: string) {
    const row = await this.database.data
      .getRepository(auditLogs)
      .findOneBy({ id });
    return row ? { ...row, eventSource: row.module.toLowerCase() } : null;
  }
}
