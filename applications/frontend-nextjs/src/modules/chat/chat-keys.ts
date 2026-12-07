export const chatKeys = (userId: string) => ({
  all: ["chat", userId] as const,
  inbox: ["chat", userId, "inbox"] as const,
  detail: (id: string) => ["chat", userId, "conversation", id] as const,
  users: (q: string, page: number) => ["chat", userId, "users", q, page] as const,
});
