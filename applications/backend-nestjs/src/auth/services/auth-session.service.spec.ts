import { AuditWriter } from '../../audit/audit-writer.js';
import { DatabaseService } from '../../database/services/database.service.js';
import { describe, expect, it, vi } from 'vitest';
import type { SessionRepository } from '../repositories/auth-repositories.js';
import { newToken, tokenHash } from '../utils/auth-crypto.js';
import { AuthSessionService, sessionMaxAge } from './auth-session.service.js';

function setup() {
  const repository = {
    rotate: vi.fn<SessionRepository['rotate']>(),
    findActiveUser: vi.fn<SessionRepository['findActiveUser']>(),
    revoke: vi.fn<SessionRepository['revoke']>(),
  };
  return {
    repository,
    service: new AuthSessionService(
      repository,
      new AuditWriter(new DatabaseService()),
    ),
  };
}

describe('AuthSessionService', () => {
  it('sends only token hashes to the injected repository when rotating a session', async () => {
    const { repository, service } = setup();
    const previous = newToken();
    const token = await service.issue('user-1', previous);
    const [[candidate, previousHash]] = repository.rotate.mock.calls;
    expect(token).not.toBe(previous);
    expect(candidate).toMatchObject({
      tokenHash: tokenHash(token),
      userId: 'user-1',
    });
    expect(candidate.expiresAt.getTime() - candidate.createdAt.getTime()).toBe(
      sessionMaxAge,
    );
    expect(previousHash).toBe(tokenHash(previous));
  });

  it('does not access storage for an invalid token', async () => {
    const { repository, service } = setup();
    await expect(service.current('invalid-token')).rejects.toThrow();
    await service.revoke('invalid-token');
    expect(repository.findActiveUser).not.toHaveBeenCalled();
    expect(repository.revoke).not.toHaveBeenCalled();
  });
});
