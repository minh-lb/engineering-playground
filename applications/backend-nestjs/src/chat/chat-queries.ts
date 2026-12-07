import type { EntityManager } from 'typeorm';
import { literalContains } from '../database/utils/literal-like.js';
import { ChatError } from './chat-types.js';
import type {
  Conversation,
  Member,
  Message,
  PublicUser,
} from './chat-types.js';

type RawConversation = Omit<Conversation, 'createdAt' | 'updatedAt'> & {
  createdAt: Date;
  updatedAt: Date;
};
type RawMember = Omit<Member, 'joinedAt'> & { joinedAt: Date };

const messageJson = `jsonb_build_object(
  'id', m.id, 'conversationId', m.conversation_id,
  'sender', jsonb_build_object('id', u.id, 'displayName', u.display_name),
  'content', m.content, 'clientMessageId', m.client_message_id,
  'sequence', m.sequence::text, 'createdAt', m.created_at
)`;

const activeConversations = `
  FROM chat_members me
  JOIN chat_conversations c ON c.id = me.conversation_id
  WHERE me.user_id = $1 AND me.left_at IS NULL AND c.closed_at IS NULL
`;

const conversationFields = `
  SELECT c.id, c.type, c.name, me.role,
    c.created_at AS "createdAt", c.updated_at AS "updatedAt",
    me.last_read_seq::text AS "lastReadSequence",
    me.membership_version AS "membershipVersion",
    (SELECT count(*)::integer FROM chat_members cm
      WHERE cm.conversation_id = c.id AND cm.left_at IS NULL) AS "memberCount",
    (SELECT min(cm.last_read_seq)::text FROM chat_members cm
      WHERE cm.conversation_id = c.id AND cm.left_at IS NULL AND cm.user_id <> me.user_id)
      AS "readThroughSequence",
    (SELECT count(*)::integer FROM chat_messages m
      WHERE m.conversation_id = c.id AND m.sequence > me.last_read_seq AND m.sender_id <> me.user_id)
      AS "unreadCount",
    (SELECT ${messageJson} FROM chat_messages m JOIN users u ON m.sender_id = u.id
      WHERE m.conversation_id = c.id AND m.sequence > me.joined_after_seq
      ORDER BY m.sequence DESC LIMIT 1) AS "lastMessage",
    (SELECT jsonb_build_object('id', u.id, 'displayName', u.display_name)
      FROM chat_members cm JOIN users u ON u.id = cm.user_id
      WHERE c.type = 'DIRECT' AND cm.conversation_id = c.id AND cm.user_id <> me.user_id) AS peer
`;

function conversation(row: RawConversation): Conversation {
  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function findChat(db: EntityManager, user: string, id: string) {
  const [row] = await db.query<RawConversation[]>(
    `${conversationFields} ${activeConversations} AND c.id = $2`,
    [user, id],
  );
  if (!row) throw new ChatError('CHAT_NOT_FOUND');
  return conversation(row);
}

export async function listChats(
  db: EntityManager,
  user: string,
  page: number,
  pageSize: number,
) {
  const [{ total }] = await db.query<{ total: number }[]>(
    `SELECT count(*)::integer AS total ${activeConversations}`,
    [user],
  );
  const rows = await db.query<RawConversation[]>(
    `${conversationFields} ${activeConversations}
      ORDER BY coalesce((SELECT m.created_at FROM chat_messages m
        WHERE m.conversation_id = c.id AND m.sequence > me.joined_after_seq
        ORDER BY m.sequence DESC LIMIT 1), c.created_at) DESC, c.id DESC
      LIMIT $2 OFFSET $3`,
    [user, pageSize, (page - 1) * pageSize],
  );
  return { items: rows.map(conversation), total, page, pageSize };
}

export async function listUsers(
  db: EntityManager,
  user: string,
  query: string,
  page: number,
  pageSize: number,
) {
  const where = `FROM users WHERE id <> $1 AND display_name ILIKE $2 ESCAPE '!'`;
  const pattern = literalContains(query);
  const [{ total }] = await db.query<{ total: number }[]>(
    `SELECT count(*)::integer AS total ${where}`,
    [user, pattern],
  );
  const items = await db.query<PublicUser[]>(
    `SELECT id, display_name AS "displayName" ${where}
      ORDER BY lower(display_name), id LIMIT $3 OFFSET $4`,
    [user, pattern, pageSize, (page - 1) * pageSize],
  );
  return { items, total, page, pageSize };
}

export async function activeMembers(
  db: EntityManager,
  id: string,
): Promise<{ items: Member[] }> {
  const rows = await db.query<RawMember[]>(
    `SELECT u.id, u.display_name AS "displayName", cm.role,
       cm.joined_at AS "joinedAt", cm.last_read_seq::text AS "lastReadSequence"
     FROM chat_members cm JOIN users u ON cm.user_id = u.id
     WHERE cm.conversation_id = $1 AND cm.left_at IS NULL
     ORDER BY cm.role DESC, cm.joined_at, cm.user_id`,
    [id],
  );
  return {
    items: rows.map((row) => ({
      ...row,
      joinedAt: row.joinedAt.toISOString(),
    })),
  };
}

export async function history(
  db: EntityManager,
  id: string,
  floor: string,
  before: string | null,
  limit: number,
) {
  const rows = await db.query<{ message: Message }[]>(
    `SELECT ${messageJson} AS message FROM chat_messages m JOIN users u ON m.sender_id = u.id
     WHERE m.conversation_id = $1 AND m.sequence > $2
       AND ($3::bigint IS NULL OR m.sequence < $3)
     ORDER BY m.sequence DESC LIMIT $4`,
    [id, floor, before, limit + 1],
  );
  const items = rows.slice(0, limit).map((row) => row.message);
  return {
    items,
    nextCursor: rows.length > limit ? (items.at(-1)?.sequence ?? null) : null,
  };
}

export async function messageByRetryKey(
  db: EntityManager,
  user: string,
  clientId: string,
) {
  const [row] = await db.query<{ message: Message }[]>(
    `SELECT ${messageJson} AS message FROM chat_messages m JOIN users u ON m.sender_id = u.id
     WHERE m.sender_id = $1 AND m.client_message_id = $2`,
    [user, clientId],
  );
  return row?.message;
}
