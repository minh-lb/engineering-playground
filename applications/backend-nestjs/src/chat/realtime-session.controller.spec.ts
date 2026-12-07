import { describe, it, expect, vi } from 'vitest';
import type { DatabaseService } from '../database/services/database.service.js';
import type { ChatRealtime } from './realtime-provider.js';
import { ChatRealtimeSessionController } from './realtime-session.controller.js';

const userId = 'f10592a9-7204-4d61-8ce0-378a76bf4a27';
const sessionHash = 'a'.repeat(64);

function fixtures() {
  const introspect = vi.fn<ChatRealtime['introspect']>();
  const existsBy = vi.fn<() => Promise<boolean>>();
  const database = {
    data: { getRepository: () => ({ existsBy }) },
  } as unknown as DatabaseService;
  const controller = new ChatRealtimeSessionController(
    { introspect } as unknown as ChatRealtime,
    database,
  );
  return { controller, introspect, existsBy };
}

describe('AppSync authorizer session callback', () => {
  it('requires trusted introspection and only returns the active subject', async () => {
    const { controller, introspect, existsBy } = fixtures();
    await expect(controller.session(undefined, null)).rejects.toMatchObject({
      status: 401,
    });
    expect(existsBy).not.toHaveBeenCalled();
    introspect.mockResolvedValueOnce({ userId, sessionHash });
    existsBy.mockResolvedValueOnce(true);
    await expect(
      controller.session('Bearer secret', { token: 'jwt' }),
    ).resolves.toEqual({ userId });
    expect(existsBy).toHaveBeenCalledWith({
      userId,
      tokenHash: sessionHash,
      expiresAt: expect.objectContaining({ _value: expect.any(Date) }),
    });
  });

  it('denies revoked sessions and suppresses internal storage details', async () => {
    const { controller, introspect, existsBy } = fixtures();
    introspect.mockResolvedValue({ userId, sessionHash });
    existsBy.mockResolvedValueOnce(false);
    existsBy.mockRejectedValueOnce(new Error(sessionHash));
    await expect(
      controller.session('Bearer secret', { token: 'jwt' }),
    ).rejects.toMatchObject({ status: 401 });
    await expect(
      controller.session('Bearer secret', { token: 'jwt' }),
    ).rejects.toMatchObject({ status: 503, message: 'Service Unavailable' });
  });
});
