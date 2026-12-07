import type { EntityManager } from 'typeorm';
import type { EventType } from './chat-types.js';

export async function queueChatEvents(
  db: EntityManager,
  id: string,
  type: EventType,
  sequence: string | null = null,
  departed: string | null = null,
) {
  // All chat mutation callers hold the conversation lock. Include the departed
  // member only for the revocation event and tag that delivery as inactive.
  await db.query(
    `
    INSERT INTO chat_outbox (id, conversation_id, event_type, recipient_id,
      recipient_membership_version, inactive_recipient, message_sequence)
    SELECT gen_random_uuid(), conversation_id, $2, user_id, membership_version,
      left_at IS NOT NULL, $3
    FROM chat_members
    WHERE conversation_id = $1 AND (left_at IS NULL OR user_id = $4)
  `,
    [id, type, sequence, departed],
  );
}
