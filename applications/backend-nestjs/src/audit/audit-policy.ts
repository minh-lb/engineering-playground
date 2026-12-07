import type { AuditAction, AuditEvent, AuditResource } from './audit-record.js';

type Classified = Omit<AuditEvent, 'resourceId'>;
type Decision =
  | { kind: 'skip' }
  | { kind: 'unclassified' }
  | { kind: 'record'; event: Classified };

const readOnly = new Set(['GET', 'HEAD', 'OPTIONS']);
// Private chat operations are explicitly exempt: no chat payload, routing
// identifier or realtime credential belongs in the general audit trail.
const privateChat = new Set([
  'POST /api/chat/conversations',
  'PATCH /api/chat/conversations/:id',
  'POST /api/chat/conversations/:id/members',
  'DELETE /api/chat/conversations/:id/members/:userId',
  'POST /api/chat/conversations/:id/transfer-ownership',
  'POST /api/chat/conversations/:id/messages',
  'POST /api/chat/conversations/:id/read',
  'POST /api/chat/realtime/token',
  'POST /api/chat/realtime/internal/session',
]);
const auth = new Map<string, Classified>([
  [
    'POST /api/auth/login',
    {
      module: 'AUTH',
      action: 'LOGIN',
      eventName: 'PasswordLogin',
      resourceType: 'SESSION',
    },
  ],
  [
    'POST /api/auth/logout',
    {
      module: 'AUTH',
      action: 'LOGOUT',
      eventName: 'Logout',
      resourceType: 'SESSION',
    },
  ],
  [
    'PATCH /api/auth/preferences',
    {
      module: 'AUTH',
      action: 'UPDATE',
      eventName: 'UpdateUserPreferences',
      resourceType: 'USER',
    },
  ],
  [
    'GET /api/auth/sso/start',
    {
      module: 'AUTH',
      action: 'LOGIN',
      eventName: 'StartSso',
      resourceType: 'SESSION',
    },
  ],
  [
    'GET /api/auth/sso/callback',
    {
      module: 'AUTH',
      action: 'LOGIN',
      eventName: 'CompleteSso',
      resourceType: 'SESSION',
    },
  ],
]);

function catalog(
  action: AuditAction,
  resourceType: AuditResource,
  eventName: string,
): Decision {
  return {
    kind: 'record',
    event: { action, module: 'CATALOG', resourceType, eventName },
  };
}

// The path comes from Express's registered route template, not the client URL.
export function auditPolicy(method: string, path?: string): Decision {
  const endpoint = method === 'HEAD' ? 'GET' : method;
  const authEvent = auth.get(`${endpoint} ${path ?? ''}`);
  if (authEvent) return { kind: 'record', event: authEvent };
  if (privateChat.has(`${method} ${path ?? ''}`)) return { kind: 'skip' };
  if (readOnly.has(method)) return { kind: 'skip' };

  const collection = /^\/api\/catalog\/(categories|products)(\/:[\w]+)?$/.exec(
    path ?? '',
  );
  if (collection) {
    const product = collection[1] === 'products';
    const type = product ? 'PRODUCT' : 'CATEGORY';
    const noun = product ? 'Product' : 'Category';
    if (!collection[2] && method === 'POST')
      return catalog('CREATE', type, `Create${noun}`);
    if (collection[2] && (method === 'PATCH' || method === 'PUT'))
      return catalog('UPDATE', type, `Update${noun}`);
    if (collection[2] && method === 'DELETE')
      return catalog('DELETE', type, `Delete${noun}`);
  }

  if (method === 'POST' && path === '/api/catalog/products/:id/images')
    return catalog('CREATE', 'PRODUCT_IMAGE', 'UploadProductImages');
  if (
    method === 'PATCH' &&
    path === '/api/catalog/products/:id/images/:imageId/primary'
  )
    return catalog('UPDATE', 'PRODUCT_IMAGE', 'SetPrimaryProductImage');
  if (
    method === 'DELETE' &&
    path === '/api/catalog/products/:id/images/:imageId'
  )
    return catalog('DELETE', 'PRODUCT_IMAGE', 'DeleteProductImage');
  return { kind: 'unclassified' };
}
