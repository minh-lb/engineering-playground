import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Chat1796480000005 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE TABLE chat_conversations (
        id uuid PRIMARY KEY,
        type varchar(6) NOT NULL CHECK (type IN ('DIRECT', 'GROUP')),
        name varchar(100),
        created_by uuid NOT NULL REFERENCES users(id),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        closed_at timestamptz,
        last_sequence bigint NOT NULL DEFAULT 0 CHECK (last_sequence >= 0),
        CHECK ((type = 'DIRECT' AND name IS NULL AND closed_at IS NULL)
          OR (type = 'GROUP' AND name IS NOT NULL AND length(trim(name)) > 0))
      );
      CREATE TABLE chat_direct_pairs (
        conversation_id uuid PRIMARY KEY REFERENCES chat_conversations(id) ON DELETE CASCADE,
        user_low_id uuid NOT NULL REFERENCES users(id),
        user_high_id uuid NOT NULL REFERENCES users(id),
        UNIQUE (user_low_id, user_high_id),
        CHECK (user_low_id < user_high_id)
      );
      CREATE TABLE chat_members (
        conversation_id uuid NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES users(id),
        role varchar(6) NOT NULL CHECK (role IN ('OWNER', 'MEMBER')),
        joined_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        left_at timestamptz,
        membership_version integer NOT NULL DEFAULT 1 CHECK (membership_version > 0),
        joined_after_seq bigint NOT NULL DEFAULT 0 CHECK (joined_after_seq >= 0),
        last_read_seq bigint NOT NULL DEFAULT 0 CHECK (last_read_seq >= joined_after_seq),
        PRIMARY KEY (conversation_id, user_id)
      );
      CREATE UNIQUE INDEX chat_active_owner_idx ON chat_members (conversation_id)
        WHERE role = 'OWNER' AND left_at IS NULL;
      CREATE INDEX chat_active_member_idx ON chat_members (user_id, conversation_id)
        WHERE left_at IS NULL;
      -- Check cross-table invariants at commit, after atomic create/transfer/close.
      CREATE FUNCTION chat_assert_membership() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE
        chat_id uuid;
        chat_kind varchar(6);
        closed timestamptz;
        active_count integer;
        owner_count integer;
      BEGIN
        IF TG_TABLE_NAME = 'chat_conversations' THEN
          chat_id := NEW.id;
        ELSIF TG_OP = 'DELETE' THEN
          chat_id := OLD.conversation_id;
        ELSE
          chat_id := NEW.conversation_id;
        END IF;
        SELECT type, closed_at INTO chat_kind, closed FROM chat_conversations WHERE id = chat_id;
        IF NOT FOUND THEN RETURN NULL; END IF;
        SELECT count(*) FILTER (WHERE left_at IS NULL),
               count(*) FILTER (WHERE left_at IS NULL AND role='OWNER')
          INTO active_count, owner_count FROM chat_members WHERE conversation_id = chat_id;
        IF chat_kind = 'DIRECT' THEN
          IF active_count <> 2 OR owner_count <> 0 OR NOT EXISTS (
            SELECT 1 FROM chat_direct_pairs p
            JOIN chat_members low ON low.conversation_id=p.conversation_id AND low.user_id=p.user_low_id
            JOIN chat_members high ON high.conversation_id=p.conversation_id AND high.user_id=p.user_high_id
            WHERE p.conversation_id=chat_id AND low.left_at IS NULL AND high.left_at IS NULL
          ) THEN
            RAISE EXCEPTION 'Invalid direct conversation membership' USING ERRCODE = '23514';
          END IF;
        ELSIF EXISTS (SELECT 1 FROM chat_direct_pairs WHERE conversation_id=chat_id)
          OR (closed IS NULL AND (active_count < 1 OR owner_count <> 1))
          OR (closed IS NOT NULL AND active_count <> 0) THEN
          RAISE EXCEPTION 'Invalid group conversation membership' USING ERRCODE = '23514';
        END IF;
        RETURN NULL;
      END;
      $$;
      CREATE CONSTRAINT TRIGGER chat_conversation_membership
        AFTER INSERT OR UPDATE OF type, closed_at ON chat_conversations
        DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION chat_assert_membership();
      CREATE CONSTRAINT TRIGGER chat_member_invariant
        AFTER INSERT OR UPDATE OF role, left_at OR DELETE ON chat_members
        DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION chat_assert_membership();
      CREATE CONSTRAINT TRIGGER chat_pair_invariant
        AFTER INSERT OR UPDATE OR DELETE ON chat_direct_pairs
        DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION chat_assert_membership();
      CREATE TABLE chat_messages (
        id uuid PRIMARY KEY,
        conversation_id uuid NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
        sender_id uuid NOT NULL REFERENCES users(id),
        client_message_id uuid NOT NULL,
        sequence bigint NOT NULL CHECK (sequence > 0),
        content text NOT NULL CHECK (length(content) BETWEEN 1 AND 2000),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        UNIQUE (conversation_id, sequence),
        UNIQUE (sender_id, client_message_id)
      );
      CREATE TABLE chat_outbox (
        id uuid PRIMARY KEY,
        conversation_id uuid NOT NULL,
        event_type varchar(30) NOT NULL CHECK (event_type IN ('message.created', 'conversation.created',
          'conversation.updated', 'conversation.read', 'member.added', 'member.removed', 'member.role_changed')),
        recipient_id uuid NOT NULL REFERENCES users(id),
        recipient_membership_version integer NOT NULL,
        inactive_recipient boolean NOT NULL DEFAULT false,
        message_sequence bigint,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        published_at timestamptz,
        retry_count integer NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
        next_attempt_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        FOREIGN KEY (conversation_id, recipient_id)
          REFERENCES chat_members(conversation_id, user_id) ON DELETE CASCADE,
        CHECK ((event_type = 'message.created') = (message_sequence IS NOT NULL)),
        CHECK (NOT inactive_recipient OR event_type = 'member.removed')
      );
      CREATE INDEX chat_outbox_pending_idx
        ON chat_outbox (next_attempt_at, id) WHERE published_at IS NULL;
      CREATE INDEX chat_outbox_retention_idx
        ON chat_outbox (published_at) WHERE published_at IS NOT NULL;
    `);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query(`
      DROP TABLE chat_outbox, chat_messages, chat_members, chat_direct_pairs, chat_conversations;
      DROP FUNCTION chat_assert_membership();
    `);
  }
}
