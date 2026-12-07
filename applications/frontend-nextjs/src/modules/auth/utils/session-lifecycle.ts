export const logoutSignal = "playground:logout";

export function announceLogout() {
  // Only an invalidation signal: no session or user data is shared via storage.
  window.dispatchEvent(new Event(logoutSignal));
  try {
    localStorage.setItem(logoutSignal, crypto.randomUUID());
  } catch {
    // A storage-disabled tab will still see 401 on its next REST sync.
  }
}
