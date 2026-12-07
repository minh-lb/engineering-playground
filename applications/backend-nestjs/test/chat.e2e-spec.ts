import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { newToken, tokenHash } from '../src/auth/utils/auth-crypto.js';
import { ChatOutbox } from '../src/chat/chat-outbox.service.js';
import type { Conversation, Message } from '../src/chat/chat-types.js';
import { ChatRealtime } from '../src/chat/realtime-provider.js';
import { DatabaseService } from '../src/database/services/database.service.js';

type Actor = { id: string; cookie: string };
const origin = 'http://localhost:3000';
const namespace = '/api/chat';
const delivered: { recipient: string; payload: Record<string, unknown> }[] = [];

describe.skipIf(process.env.CHAT_DATABASE_E2E !== '1')(
  'chat over HTTP and PostgreSQL',
  () => {
    let app: INestApplication<App>;
    let db: DatabaseService;
    let outbox: ChatOutbox;
    let owner: Actor, member: Actor, third: Actor;

    async function account(name: string): Promise<Actor> {
      const id = randomUUID();
      const token = newToken();
      await db.data.query(
        `INSERT INTO users (id,email,display_name,password_hash,created_at)
       VALUES ($1,$2,$3,'test-account',now())`,
        [id, `${id}@chat-test.example`, name],
      );
      await db.data.query(
        `INSERT INTO auth_sessions (user_id,token_hash,created_at,expires_at)
       VALUES ($1,$2,now(),now()+interval '10 minutes')`,
        [id, tokenHash(token)],
      );
      return { id, cookie: `ep_session=${token}` };
    }

    function action(
      actor: Actor,
      verb: 'get' | 'post' | 'patch' | 'delete',
      path: string,
    ) {
      return request(app.getHttpServer())
        [verb](`${namespace}${path}`)
        .set('Cookie', actor.cookie)
        .set('Origin', origin)
        .set('Accept-Language', 'en');
    }

    async function group(...accounts: Actor[]) {
      const res = await action(owner, 'post', '/conversations')
        .send({
          type: 'GROUP',
          name: 'Team',
          memberIds: accounts.map((a) => a.id),
        })
        .expect(200);
      return res.body as Conversation;
    }

    const messages = (id: string) => `/conversations/${id}/messages`;
    const send = (
      who: Actor,
      id: string,
      content: string,
      clientMessageId = randomUUID(),
    ) => action(who, 'post', messages(id)).send({ content, clientMessageId });

    beforeAll(async () => {
      vi.stubEnv('CHAT_REALTIME_MODE', 'local');
      vi.stubEnv('APP_ORIGIN', origin);
      vi.spyOn(ChatOutbox.prototype, 'onModuleInit').mockImplementation(
        () => undefined,
      );
      const module = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();
      app = module.createNestApplication();
      await app.init();
      db = app.get(DatabaseService);
      outbox = app.get(ChatOutbox);
      vi.spyOn(app.get(ChatRealtime), 'publish').mockImplementation(
        (recipient, payload) => {
          delivered.push({
            recipient,
            payload: payload as Record<string, unknown>,
          });
          return Promise.resolve();
        },
      );
      [owner, member, third] = await Promise.all([
        account('Owner'),
        account('Member'),
        account('Third'),
      ]);
    });

    afterAll(async () => {
      await app?.close();
      vi.restoreAllMocks();
      vi.unstubAllEnvs();
    });

    it('reuses one direct pair, enforces membership, paginates and never rewinds a read position', async () => {
      const [first, second] = await Promise.all([
        action(owner, 'post', '/conversations')
          .send({ type: 'DIRECT', userId: member.id })
          .expect(200),
        action(member, 'post', '/conversations')
          .send({ type: 'DIRECT', userId: owner.id })
          .expect(200),
      ]);
      const { id } = first.body as Conversation;
      expect(second.body).toMatchObject({
        id,
        memberCount: 2,
        peer: { id: owner.id },
      });
      await action(third, 'get', messages(id)).expect(404);
      await action(owner, 'get', `/conversations/${id}/members`).expect(409);
      await action(owner, 'post', '/realtime/token').expect(200, {
        mode: 'local',
      });

      const key = randomUUID();
      const initial = await send(owner, id, 'First', key).expect(200);
      await send(owner, id, 'First', key).expect(200, initial.body);
      await send(owner, id, 'Different', key).expect(409);
      const next = await send(owner, id, 'Second').expect(200);
      const latest = await action(
        member,
        'get',
        `${messages(id)}?limit=1`,
      ).expect(200);
      expect(latest.body).toEqual({ items: [next.body], nextCursor: '2' });
      await action(member, 'get', `${messages(id)}?before=2&limit=1`).expect(
        200,
        { items: [initial.body], nextCursor: null },
      );
      const inbox = await action(member, 'get', '/conversations').expect(200);
      expect(inbox.body).toMatchObject({ items: [{ id, unreadCount: 2 }] });
      await action(member, 'post', `/conversations/${id}/read`)
        .send({ messageId: (next.body as Message).id })
        .expect(200, { lastReadSequence: '2' });
      await action(member, 'post', `/conversations/${id}/read`)
        .send({ messageId: (initial.body as Message).id })
        .expect(200, { lastReadSequence: '2' });
      await action(owner, 'get', `/conversations/${id}`)
        .expect(200)
        .expect(({ body }) =>
          expect(body).toMatchObject({ readThroughSequence: '2' }),
        );
      expect(initial.headers['x-audit-request-id']).toBeUndefined();
    });

    it('preserves one owner and gates each membership version, including concurrent send + removal', async () => {
      const { id } = await group(member);
      const timeline = `/conversations/${id}`;
      await action(member, 'patch', timeline)
        .send({ name: 'Not owner' })
        .expect(403);
      await action(owner, 'patch', timeline)
        .send({ name: 'Renamed' })
        .expect(200);
      await action(owner, 'delete', `${timeline}/members/${owner.id}`).expect(
        409,
      );
      await send(owner, id, 'Before third joined').expect(200);
      await action(owner, 'post', `${timeline}/members`)
        .send({ userIds: [third.id] })
        .expect(200);
      await action(third, 'get', messages(id)).expect(200, {
        items: [],
        nextCursor: null,
      });
      const [raced] = await Promise.all([
        send(third, id, 'Concurrent message'),
        action(owner, 'delete', `${timeline}/members/${third.id}`).expect(204),
      ]);
      expect([200, 404]).toContain(raced.status);
      await action(third, 'get', messages(id)).expect(404);
      await send(third, id, 'After removal').expect(404);
      await send(owner, id, 'Between visits').expect(200);
      await action(owner, 'post', `${timeline}/members`)
        .send({ userIds: [third.id] })
        .expect(200);
      await action(third, 'get', timeline)
        .expect(200)
        .expect(({ body }) =>
          expect(body).toMatchObject({
            membershipVersion: 2,
            unreadCount: 0,
            lastMessage: null,
          }),
        );
      const after = await send(owner, id, 'After rejoin').expect(200);
      await action(third, 'get', messages(id)).expect(200, {
        items: [after.body],
        nextCursor: null,
      });

      await action(owner, 'post', `${timeline}/transfer-ownership`)
        .send({ userId: member.id })
        .expect(200)
        .expect(({ body }) =>
          expect(body).toMatchObject({
            items: [
              { id: member.id, role: 'OWNER' },
              { id: owner.id, role: 'MEMBER' },
              { id: third.id, role: 'MEMBER' },
            ],
          }),
        );
      await action(owner, 'delete', `${timeline}/members/${owner.id}`).expect(
        204,
      );
      await action(third, 'delete', `${timeline}/members/${third.id}`).expect(
        204,
      );
      await action(member, 'delete', `${timeline}/members/${member.id}`).expect(
        204,
      );
      await action(member, 'get', timeline).expect(404);
    });

    it('rolls back the message and sequence if outbox enqueue cannot commit', async () => {
      const { id } = await group(member);
      // This is a disposable verification DB. Installation of this temporary
      // check fails any new message notification without changing existing rows.
      await db.data.query(`
        ALTER TABLE chat_outbox ADD CONSTRAINT chat_test_reject_message_event
          CHECK (event_type <> 'message.created') NOT VALID
      `);
      try {
        await send(owner, id, 'Not committed').expect(503);
        await action(member, 'get', messages(id)).expect(200, {
          items: [],
          nextCursor: null,
        });
      } finally {
        await db.data.query(
          'ALTER TABLE chat_outbox DROP CONSTRAINT chat_test_reject_message_event',
        );
      }
      await send(owner, id, 'First committed message')
        .expect(200)
        .expect(({ body }) => expect(body).toMatchObject({ sequence: '1' }));
    });

    it('keeps commits across transient publish failure but never retries stale message events after rejoin', async () => {
      const { id } = await group(member);
      while (await outbox.processOne()) {
        /* drain previous events */
      }
      const saved = await send(owner, id, 'Persisted, not broadcast').expect(
        200,
      );
      const realtime = app.get(ChatRealtime);
      const publish = vi.spyOn(realtime, 'publish');
      const normal = publish.getMockImplementation();
      publish.mockImplementation((recipient, payload) => {
        if (recipient === member.id)
          return Promise.reject(new Error('Transient transport failure'));
        return normal?.(recipient, payload) ?? Promise.resolve();
      });
      while (await outbox.processOne()) {
        /* push failed row to backoff */
      }
      const [pending] = await db.data.query<{ retries: number }[]>(
        `
      SELECT retry_count AS retries FROM chat_outbox
      WHERE conversation_id=$1 AND recipient_id=$2 AND event_type='message.created'
        AND published_at IS NULL
    `,
        [id, member.id],
      );
      expect(pending).toEqual({ retries: 1 });
      await action(member, 'get', messages(id)).expect(200, {
        items: [saved.body],
        nextCursor: null,
      });
      await action(
        owner,
        'delete',
        `/conversations/${id}/members/${member.id}`,
      ).expect(204);
      await action(owner, 'post', `/conversations/${id}/members`)
        .send({ userIds: [member.id] })
        .expect(200);
      if (!normal) throw new Error('No publish spy');
      publish.mockImplementation(normal);
      await db.data.query(
        'UPDATE chat_outbox SET next_attempt_at=now() WHERE conversation_id=$1',
        [id],
      );
      while (await outbox.processOne()) {
        /* retry after rejoin */
      }
      expect(
        delivered.filter(
          (event) =>
            event.recipient === member.id &&
            event.payload.conversationId === id &&
            event.payload.type === 'message.created',
        ),
      ).toEqual([]);
      expect(JSON.stringify(delivered)).not.toContain(
        'Persisted, not broadcast',
      );
      const allowed = await send(owner, id, 'Allowed next message').expect(200);
      while (await outbox.processOne()) {
        /* now eligible */
      }
      expect(delivered).toContainEqual({
        recipient: member.id,
        payload: expect.objectContaining({
          type: 'message.created',
          conversationId: id,
          payload: { sequence: (allowed.body as Message).sequence },
        }),
      });
    });
  },
);
