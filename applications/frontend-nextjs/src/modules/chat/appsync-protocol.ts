export type AppSyncTicket = {
  mode: "appsync";
  endpoint: string;
  host: string;
  token: string;
  channel: string;
  expiresAt: string;
};
export type ChatTicket = AppSyncTicket | { mode: "local" };

export function appSyncHeaders(ticket: AppSyncTicket) {
  return { host: ticket.host, Authorization: ticket.token };
}

export function appSyncProtocols(ticket: AppSyncTicket) {
  const encoded = btoa(JSON.stringify(appSyncHeaders(ticket)))
    .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  return ["aws-appsync-event-ws", `header-${encoded}`];
}

export function subscribeFrame(ticket: AppSyncTicket, id: string) {
  return {
    type: "subscribe",
    id,
    channel: ticket.channel,
    authorization: appSyncHeaders(ticket),
  };
}

export function parseSocketFrame(data: unknown): Record<string, unknown> | undefined {
  if (typeof data !== "string") return;
  try {
    const frame: unknown = JSON.parse(data);
    if (frame && typeof frame === "object" && !Array.isArray(frame)) return frame as Record<string, unknown>;
  } catch {
    // Ignore malformed frames.
  }
}

export function invalidationIds(payload: unknown): string[] {
  if (!Array.isArray(payload)) return [];
  return payload.flatMap((entry: unknown) => {
    const event = parseSocketFrame(entry);
    return typeof event?.eventId === "string" ? [event.eventId] : [];
  });
}
