import { redirect } from "next/navigation";
import { Suspense } from "react";

import { readGuestLocale } from "@/lib/i18n/server";
import { SessionUnavailableAlert } from "@/modules/auth/components/session-unavailable-alert";
import { readSession } from "@/modules/auth/services/session";
import { authRoutes } from "@/modules/auth/utils/auth-routes";
import { ChatView } from "@/modules/chat/chat-view";
import Loading from "../loading";

async function AuthorizedChatView() {
  const session = await readSession();
  if (session.kind === "unauthenticated") redirect(authRoutes.login);
  if (session.kind === "unavailable") return <SessionUnavailableAlert locale={await readGuestLocale()} />;

  return <ChatView key={session.user.id} userId={session.user.id} />;
}

export default function ChatPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AuthorizedChatView />
    </Suspense>
  );
}
