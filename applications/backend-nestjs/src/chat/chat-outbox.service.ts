import { Injectable, Logger } from '@nestjs/common';
import type { OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from '../database/services/database.service.js';
import { ChatRealtime } from './realtime-provider.js';
import type { EventType } from './chat-types.js';

type Pending = {
  id: string;
  conversationId: string;
  type: EventType;
  occurredAt: Date;
  recipientId: string;
  version: number;
  inactive: boolean;
  sequence: string | null;
  retries: number;
};
type Eligibility = {
  active: boolean;
  floor: string;
  version: number;
  closed: boolean;
};

@Injectable()
export class ChatOutbox implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(ChatOutbox.name);
  private timer?: ReturnType<typeof setTimeout>;
  private running?: Promise<void>;
  private stopping = false;
  private pruneAfter = 0;
  private warnAfter = 0;

  constructor(
    private readonly database: DatabaseService,
    private readonly realtime: ChatRealtime,
  ) {}

  onModuleInit() {
    if (process.env.PGHOST) this.schedule();
  }

  async onApplicationShutdown() {
    this.stopping = true;
    clearTimeout(this.timer);
    await this.running;
  }

  private schedule() {
    if (this.stopping) return;
    this.timer = setTimeout(() => {
      this.running = this.drain()
        .catch(() => this.warn('Chat outbox database operation failed'))
        .finally(() => this.schedule());
    }, 400);
    this.timer.unref();
  }

  private async drain() {
    await Promise.all([this.batch(), this.batch()]);
    if (!this.stopping && Date.now() >= this.pruneAfter) {
      this.pruneAfter = Date.now() + 60 * 60 * 1000;
      await this.database.data.query(`
        DELETE FROM chat_outbox WHERE id IN (
          SELECT id FROM chat_outbox WHERE published_at < now() - interval '1 day' LIMIT 10000
        )
      `);
    }
  }

  private async batch() {
    for (let i = 0; i < 12 && !this.stopping; i++) {
      if (!(await this.processOne())) break;
    }
  }

  async processOne() {
    return this.database.data.transaction(async (db) => {
      const [row] = await db.query<Pending[]>(`
        SELECT id, conversation_id AS "conversationId", event_type AS type,
          created_at AS "occurredAt", recipient_id AS "recipientId",
          recipient_membership_version AS version, inactive_recipient AS inactive,
          message_sequence::text AS sequence, retry_count AS retries
        FROM chat_outbox WHERE published_at IS NULL AND next_attempt_at <= now()
        ORDER BY next_attempt_at, id LIMIT 1 FOR UPDATE SKIP LOCKED
      `);
      if (!row) return false;

      // Hold a shared conversation lock until publish finishes. Membership writes
      // lock that same row exclusively, so we never begin publishing on a stale
      // authorization snapshot. In-flight deliveries are metadata only.
      await db.query(
        'SELECT id FROM chat_conversations WHERE id=$1 FOR SHARE',
        [row.conversationId],
      );
      const [member] = await db.query<Eligibility[]>(
        `
        SELECT cm.left_at IS NULL AS active, cm.joined_after_seq::text AS floor,
          cm.membership_version AS version, c.closed_at IS NOT NULL AS closed
        FROM chat_members cm JOIN chat_conversations c ON c.id = cm.conversation_id
        WHERE cm.conversation_id = $1 AND cm.user_id = $2
      `,
        [row.conversationId, row.recipientId],
      );

      if (eligible(row, member)) {
        try {
          await this.realtime.publish(row.recipientId, {
            eventId: row.id,
            type: row.type,
            conversationId: row.conversationId,
            occurredAt: row.occurredAt.toISOString(),
            ...(row.sequence ? { payload: { sequence: row.sequence } } : {}),
          });
        } catch {
          this.warn('Chat realtime publish failed; outbox will retry');
          const seconds = Math.min(60, 2 ** Math.min(row.retries, 6));
          await db.query(
            `
            UPDATE chat_outbox SET retry_count = retry_count + 1,
              next_attempt_at = clock_timestamp() + $2 * interval '1 second'
            WHERE id = $1
          `,
            [row.id, seconds],
          );
          return true;
        }
      }
      // Ineligible entries are terminally discarded, not sent.
      await db.query(
        'UPDATE chat_outbox SET published_at=clock_timestamp() WHERE id=$1',
        [row.id],
      );
      return true;
    });
  }

  private warn(message: string) {
    if (Date.now() < this.warnAfter) return;
    this.warnAfter = Date.now() + 30_000;
    this.logger.warn(message);
  }
}

export function eligible(
  row: Pick<Pending, 'version' | 'inactive' | 'sequence'>,
  member?: Eligibility,
): boolean {
  if (!member || row.version !== member.version) return false;
  if (row.inactive) return !member.active;
  return (
    member.active &&
    !member.closed &&
    (row.sequence === null || BigInt(row.sequence) > BigInt(member.floor))
  );
}
