/**
 * How many notifications are unread, shared by everything that shows it (the bell's dot, the
 * Inbox nav dot). notificationService writes here on every call it makes, so a screen that
 * reads, claims or clears a notification never has to remember to update the dots itself.
 */
let count = 0;
// Unread ids from every list page loaded so far; null until one has been loaded
let unreadIds: Set<string> | null = null;
// Bumped on every local change, so a server answer requested before it can't undo it
let version = 0;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

export const unreadStore = {
  hasUnread: () => count > 0,
  version: () => version,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  /**
   * The server's answer. Ignored when something changed here after the request was sent.
   * `page` is the notifications that came with it: lists arrive a page at a time (and the bell
   * loads its own short one), so their unread ids are added to what is known, not swapped in.
   */
  setFromServer(requestedAt: number, unreadCount: number, page?: { _id: string; isRead: boolean }[]) {
    if (requestedAt !== version) return;
    count = unreadCount;
    if (page) {
      unreadIds ??= new Set();
      for (const n of page) {
        if (n.isRead) unreadIds.delete(n._id);
        else unreadIds.add(n._id);
      }
    }
    emit();
  },
  /** One notification was read (or claimed, which reads it), ahead of the server confirming */
  markRead(id: string) {
    version++;
    if (unreadIds?.delete(id)) count = Math.max(0, count - 1);
    emit();
  },
  /** Someone signed out: the next person starts from what the server says about them */
  reset() {
    version++;
    count = 0;
    unreadIds = null;
    emit();
  },
  markAllRead() {
    version++;
    count = 0;
    unreadIds = new Set();
    emit();
  },
};
