"use client";

import { useEffect, useState } from "react";

import { appSyncProtocols, invalidationIds, parseSocketFrame, subscribeFrame } from "./appsync-protocol";
import { ChatRequestError, type ChatApi } from "./chat-api";

type RealtimeStatus = "connecting" | "live" | "local" | "retrying";
const localPollMs = 1_250;
const fallbackPollMs = 8_000;
const handshakeTimeoutMs = 8_000;
const refreshEarlyMs = 5_000;
type Timer = ReturnType<typeof setTimeout>;

export function useChatRealtime(ticket: ChatApi["ticket"], reconcile: () => void, userId: string, enabled: boolean) {
  const [status, updateStatus] = useState<RealtimeStatus>("connecting");

  useEffect(() => {
    if (!enabled) return;
    const life = new AbortController();
    let socket: WebSocket | undefined;
    let keepAlive: Timer | undefined;
    let refresh: Timer | undefined;
    let retry: Timer | undefined;
    let fallback: Timer | undefined;
    let reconcileTimer: Timer | undefined;
    let attempts = 0;
    let local = false;
    let opening = false;
    const seen = new Set<string>();

    function queueReconcile() {
      if (life.signal.aborted || reconcileTimer !== undefined) return;
      reconcileTimer = setTimeout(() => {
        reconcileTimer = undefined;
        reconcile();
      }, 30);
    }

    function poll() {
      if (life.signal.aborted) return;
      if (document.visibilityState === "visible") queueReconcile();
      fallback = setTimeout(poll, local ? localPollMs : fallbackPollMs);
    }

    function clearSocket() {
      clearTimeout(keepAlive);
      clearTimeout(refresh);
      if (socket) {
        const current = socket;
        socket = undefined;
        current.onopen = current.onmessage = current.onclose = current.onerror = null;
        current.close();
      }
    }

    function recover() {
      clearSocket();
      if (life.signal.aborted || retry !== undefined) return;
      updateStatus("retrying");
      const delay = Math.min(12_000, 500 * 2 ** Math.min(attempts++, 5)) + Math.random() * 250;
      retry = setTimeout(() => {
        retry = undefined;
        void connect();
      }, delay);
    }

    function armWatchdog(ms: number) {
      clearTimeout(keepAlive);
      keepAlive = setTimeout(recover, ms);
    }

    async function connect() {
      if (life.signal.aborted || opening || socket) return;
      opening = true;
      try {
        const credentials = await ticket(life.signal);
        if (life.signal.aborted) return;
        if (credentials.mode === "local") {
          local = true;
          updateStatus("local");
          clearTimeout(fallback);
          poll();
          return;
        }

        if (credentials.channel !== `/chat/${userId}`) {
          // A ticket for a different account means the cookie changed in another tab.
          window.location.reload();
          return;
        }
        if (new URL(credentials.endpoint).protocol !== "wss:") throw new Error("Expected a secure AppSync endpoint");
        const expiryDelay = Date.parse(credentials.expiresAt) - Date.now() - refreshEarlyMs;
        if (!Number.isFinite(expiryDelay) || expiryDelay < 1_000) {
          recover();
          return;
        }
        const current = new WebSocket(credentials.endpoint, appSyncProtocols(credentials));
        const id = crypto.randomUUID();
        socket = current;
        let subscribed = false;
        let ack = false;
        let heartbeatMs = handshakeTimeoutMs;
        armWatchdog(handshakeTimeoutMs);
        refresh = setTimeout(() => {
          clearSocket();
          void connect();
        }, expiryDelay);
        current.onopen = () => current.send(JSON.stringify({ type: "connection_init" }));
        current.onclose = recover;
        current.onerror = recover;
        current.onmessage = ({ data }) => {
          if (current !== socket || life.signal.aborted) return;
          const frame = parseSocketFrame(data);
          if (!frame) return;

          if (frame.type === "connection_ack" && !ack) {
            ack = true;
            const timeout = frame.connectionTimeoutMs;
            if (typeof timeout === "number" && Number.isFinite(timeout) && timeout > 0) {
              heartbeatMs = Math.max(heartbeatMs, Math.min(300_000, timeout) + 500);
            }
            current.send(JSON.stringify(subscribeFrame(credentials, id)));
          } else if (frame.type === "subscribe_success" && ack && frame.id === id) {
            subscribed = true;
            attempts = 0;
            updateStatus("live");
            armWatchdog(heartbeatMs);
            queueReconcile(); // Re-read after every fresh subscription, not only on an event.
          } else if (frame.type === "ka" && subscribed) {
            armWatchdog(heartbeatMs);
          } else if (frame.type === "data" && subscribed && frame.id === id) {
            const fresh = invalidationIds(frame.event).filter((eventId) => !seen.has(eventId));
            for (const eventId of fresh) {
              seen.add(eventId);
              if (seen.size > 256) {
                const oldest = seen.values().next().value;
                if (oldest) seen.delete(oldest);
              }
            }
            if (fresh.length > 0) queueReconcile(); // AppSync is metadata-only; REST remains authoritative.
          } else if (["connection_error", "subscribe_error", "broadcast_error", "error"].includes(String(frame.type))) {
            recover();
          }
        };
      } catch (error) {
        if (error instanceof ChatRequestError && error.status === 401) return;
        recover();
      } finally {
        opening = false;
      }
    }

    function onOnline() {
      queueReconcile();
      if (retry !== undefined) {
        clearTimeout(retry);
        retry = undefined;
      }
      if (!local) void connect();
    }
    function onVisibility() {
      if (document.visibilityState === "visible") onOnline();
    }

    poll();
    void connect();
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      life.abort();
      clearSocket();
      clearTimeout(retry);
      clearTimeout(fallback);
      clearTimeout(reconcileTimer);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [ticket, reconcile, userId, enabled]);

  return status;
}
