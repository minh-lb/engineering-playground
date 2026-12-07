import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import { DatabaseService } from '../database/services/database.service.js';
import { queueChatEvents } from './chat-outbox-write.js';
import {
  activeMembers,
  findChat,
  history,
  listChats,
  listUsers,
  messageByRetryKey,
} from './chat-queries.js';
import { ChatError } from './chat-types.js';
import type { ChatType, Role } from './chat-types.js';

type Access = {
  type: ChatType;
  role: Role;
  floor: string;
  tail: string;
  read: string;
};

async function requireAccess(
  db: EntityManager,
  id: string,
  user: string,
  write: boolean,
): Promise<Access> {
  if (write) {
    const [locked] = await db.query<{ id: string }[]>(
      `
      SELECT id FROM chat_conversations c WHERE c.id = $1 AND c.closed_at IS NULL
        AND EXISTS (SELECT 1 FROM chat_members cm
         WHERE cm.conversation_id = c.id AND cm.user_id = $2 AND cm.left_at IS NULL)
      FOR UPDATE
    `,
      [id, user],
    );
    if (!locked) throw new ChatError('CHAT_NOT_FOUND');
  }
  // Evaluate membership after obtaining the lock in a fresh READ COMMITTED statement.
  const [row] = await db.query<Access[]>(
    `
    SELECT c.type, cm.role, cm.joined_after_seq::text AS floor,
      c.last_sequence::text AS tail, cm.last_read_seq::text AS read
    FROM chat_conversations c
    JOIN chat_members cm ON cm.conversation_id = c.id
    WHERE c.id = $1 AND c.closed_at IS NULL AND cm.user_id = $2 AND cm.left_at IS NULL
  `,
    [id, user],
  );
  if (!row) throw new ChatError('CHAT_NOT_FOUND');
  return row;
}

function group(access: Access, owner = false) {
  if (access.type !== 'GROUP') throw new ChatError('CHAT_GROUP_ONLY');
  if (owner && access.role !== 'OWNER')
    throw new ChatError('CHAT_OWNER_REQUIRED');
}

async function requireUsers(db: EntityManager, users: string[]) {
  const [{ count }] = await db.query<{ count: number }[]>(
    'SELECT count(*)::int AS count FROM users WHERE id = ANY($1::uuid[])',
    [users],
  );
  if (count !== users.length) throw new ChatError('CHAT_NOT_FOUND');
}

async function insertMembers(
  db: EntityManager,
  id: string,
  users: string[],
  floor: string,
) {
  await db.query(
    `
    INSERT INTO chat_members (conversation_id, user_id, role, joined_after_seq, last_read_seq)
    SELECT $1, u, 'MEMBER', $3, $3 FROM unnest($2::uuid[]) AS u
    ON CONFLICT (conversation_id, user_id) DO UPDATE SET role = 'MEMBER', left_at = NULL,
      joined_at = clock_timestamp(), membership_version = chat_members.membership_version + 1,
      joined_after_seq = excluded.joined_after_seq, last_read_seq = excluded.last_read_seq
    WHERE chat_members.left_at IS NOT NULL
  `,
    [id, users, floor],
  );
}

function maxMembers(): number {
  const value = Number(process.env.CHAT_MAX_MEMBERS ?? '20');
  if (!Number.isSafeInteger(value) || value < 2 || value > 100)
    throw new Error('CHAT_MAX_MEMBERS must be an integer between 2 and 100');
  return value;
}

@Injectable()
export class ChatService {
  readonly maxMembers = maxMembers();

  constructor(private readonly database: DatabaseService) {}

  users(user: string, q: string, page: number, size: number) {
    return this.database.data.transaction('REPEATABLE READ', (db) =>
      listUsers(db, user, q, page, size),
    );
  }

  list(user: string, page: number, size: number) {
    return this.database.data.transaction('REPEATABLE READ', (db) =>
      listChats(db, user, page, size),
    );
  }

  detail(user: string, id: string) {
    return findChat(this.database.data.manager, user, id);
  }

  direct(user: string, peer: string) {
    if (user === peer) throw new ChatError('CHAT_INVALID_INPUT');
    const pair = [user, peer].sort();
    return this.database.data.transaction(async (db) => {
      await requireUsers(db, pair);
      // Serialize pair creation even before a conversation row exists. The
      // unique pair constraint also protects against accidental duplicates.
      await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
        `chat/direct/${pair.join('/')}`,
      ]);
      const [existing] = await db.query<{ id: string }[]>(
        'SELECT conversation_id AS id FROM chat_direct_pairs WHERE user_low_id=$1 AND user_high_id=$2',
        pair,
      );
      if (existing) return findChat(db, user, existing.id);
      const id = randomUUID();
      await db.query(
        "INSERT INTO chat_conversations (id,type,created_by) VALUES ($1,'DIRECT',$2)",
        [id, user],
      );
      await db.query('INSERT INTO chat_direct_pairs VALUES ($1,$2,$3)', [
        id,
        ...pair,
      ]);
      await insertMembers(db, id, pair, '0');
      await queueChatEvents(db, id, 'conversation.created');
      return findChat(db, user, id);
    });
  }

  createGroup(user: string, name: string, members: string[]) {
    if (members.includes(user)) throw new ChatError('CHAT_INVALID_INPUT');
    if (members.length + 1 > this.maxMembers)
      throw new ChatError('CHAT_GROUP_LIMIT');
    return this.database.data.transaction(async (db) => {
      await requireUsers(db, members);
      const id = randomUUID();
      await db.query(
        "INSERT INTO chat_conversations (id,type,name,created_by) VALUES ($1,'GROUP',$2,$3)",
        [id, name, user],
      );
      await db.query(
        "INSERT INTO chat_members (conversation_id,user_id,role) VALUES ($1,$2,'OWNER')",
        [id, user],
      );
      await insertMembers(db, id, members, '0');
      await queueChatEvents(db, id, 'conversation.created');
      return findChat(db, user, id);
    });
  }

  rename(user: string, id: string, name: string) {
    return this.database.data.transaction(async (db) => {
      group(await requireAccess(db, id, user, true), true);
      const changed = await db.query<{ id: string }[]>(
        `WITH changed AS (UPDATE chat_conversations SET name=$2, updated_at=clock_timestamp()
         WHERE id=$1 AND name<>$2 RETURNING id) SELECT id FROM changed`,
        [id, name],
      );
      if (changed.length) await queueChatEvents(db, id, 'conversation.updated');
      return findChat(db, user, id);
    });
  }

  members(user: string, id: string) {
    return this.database.data.transaction('REPEATABLE READ', async (db) => {
      group(await requireAccess(db, id, user, false));
      return activeMembers(db, id);
    });
  }

  add(user: string, id: string, members: string[]) {
    return this.database.data.transaction(async (db) => {
      const access = await requireAccess(db, id, user, true);
      group(access, true);
      const current = await activeMembers(db, id);
      const currentIds = new Set(current.items.map((member) => member.id));
      const additions = members.filter((member) => !currentIds.has(member));
      if (!additions.length) return current;
      if (currentIds.size + additions.length > this.maxMembers)
        throw new ChatError('CHAT_GROUP_LIMIT');
      await requireUsers(db, additions);
      await insertMembers(db, id, additions, access.tail);
      await queueChatEvents(db, id, 'member.added');
      return activeMembers(db, id);
    });
  }

  remove(user: string, id: string, target: string) {
    return this.database.data.transaction(async (db) => {
      const access = await requireAccess(db, id, user, true);
      group(access, user !== target);
      const { items } = await activeMembers(db, id);
      const removed = items.find((member) => member.id === target);
      if (!removed) throw new ChatError('CHAT_NOT_FOUND');
      if (removed.role === 'OWNER' && items.length > 1)
        throw new ChatError('CHAT_TRANSFER_REQUIRED');
      await db.query(
        'UPDATE chat_members SET left_at=clock_timestamp() WHERE conversation_id=$1 AND user_id=$2',
        [id, target],
      );
      if (items.length === 1)
        await db.query(
          'UPDATE chat_conversations SET closed_at=clock_timestamp() WHERE id=$1',
          [id],
        );
      await queueChatEvents(db, id, 'member.removed', null, target);
    });
  }

  transfer(user: string, id: string, target: string) {
    return this.database.data.transaction(async (db) => {
      group(await requireAccess(db, id, user, true), true);
      const { items } = await activeMembers(db, id);
      if (target === user) throw new ChatError('CHAT_INVALID_INPUT');
      if (!items.some((member) => member.id === target))
        throw new ChatError('CHAT_NOT_FOUND');
      await db.query(
        "UPDATE chat_members SET role='MEMBER' WHERE conversation_id=$1 AND user_id=$2",
        [id, user],
      );
      await db.query(
        "UPDATE chat_members SET role='OWNER' WHERE conversation_id=$1 AND user_id=$2",
        [id, target],
      );
      await queueChatEvents(db, id, 'member.role_changed');
      return activeMembers(db, id);
    });
  }

  messages(user: string, id: string, before: string | null, limit: number) {
    return this.database.data.transaction('REPEATABLE READ', async (db) => {
      const { floor } = await requireAccess(db, id, user, false);
      return history(db, id, floor, before, limit);
    });
  }

  send(user: string, id: string, clientId: string, content: string) {
    return this.database.data.transaction(async (db) => {
      const { floor } = await requireAccess(db, id, user, true);
      await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
        `chat/message/${user}/${clientId}`,
      ]);
      const existing = await messageByRetryKey(db, user, clientId);
      if (existing) {
        if (
          existing.conversationId !== id ||
          existing.content !== content ||
          BigInt(existing.sequence) <= BigInt(floor)
        )
          throw new ChatError('CHAT_IDEMPOTENCY_CONFLICT');
        return existing;
      }
      const [{ sequence }] = await db.query<{ sequence: string }[]>(
        `WITH bumped AS (
          UPDATE chat_conversations SET last_sequence=last_sequence+1, updated_at=clock_timestamp()
          WHERE id=$1 RETURNING last_sequence
        ) SELECT last_sequence::text AS sequence FROM bumped`,
        [id],
      );
      await db.query(
        `
        INSERT INTO chat_messages (id,conversation_id,sender_id,client_message_id,sequence,content)
        VALUES ($1,$2,$3,$4,$5,$6)
      `,
        [randomUUID(), id, user, clientId, sequence, content],
      );
      await queueChatEvents(db, id, 'message.created', sequence);
      const message = await messageByRetryKey(db, user, clientId);
      if (!message) throw new ChatError('CHAT_UNAVAILABLE');
      return message;
    });
  }

  read(user: string, id: string, messageId: string) {
    return this.database.data.transaction(async (db) => {
      const access = await requireAccess(db, id, user, true);
      const [message] = await db.query<{ sequence: string }[]>(
        'SELECT sequence::text AS sequence FROM chat_messages WHERE conversation_id=$1 AND id=$2 AND sequence>$3',
        [id, messageId, access.floor],
      );
      if (!message) throw new ChatError('CHAT_NOT_FOUND');
      if (BigInt(message.sequence) <= BigInt(access.read))
        return { lastReadSequence: access.read };
      await db.query(
        'UPDATE chat_members SET last_read_seq=$3 WHERE conversation_id=$1 AND user_id=$2',
        [id, user, message.sequence],
      );
      await queueChatEvents(db, id, 'conversation.read');
      return { lastReadSequence: message.sequence };
    });
  }
}
