import { apiCallWithAuth, API_ENDPOINTS } from "@/config/api";
import { unreadStore } from "@/lib/unreadStore";

export interface Notification {
  _id: string;
  userId: string;
  type: "leaderboard_reward" | "credit_reward" | "message" | "system";
  title: string;
  message: string;
  points: number;
  /** AI credits for the bank, added on claim */
  credits?: number;
  /** After this the reward can't be claimed; null or missing: never expires */
  expiresAt?: string | null;
  isRead: boolean;
  isClaimed: boolean;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

/** The Inbox's tabs. The server filters and counts each one over the whole inbox. */
export type InboxFilter = "all" | "unread" | "rewards" | "updates";

export interface NotificationResponse {
  /** One page, newest first */
  notifications: Notification[];
  /** Whether older notifications exist beyond this page */
  hasMore: boolean;
  /** Pass back as `cursor` to get the next page; null on the last one */
  nextCursor: string | null;
  /** How many notifications each tab holds in total (absent from an older server) */
  counts?: Record<InboxFilter, number>;
  unreadCount: number;
  unclaimedCount: number;
  hasNewNotifications: boolean;
}

export interface NotificationQuery {
  filter?: InboxFilter;
  /** Page size, 1 to 50 */
  limit?: number;
  /** `nextCursor` of the page before the one wanted */
  cursor?: string;
}

export interface NotificationCountResponse {
  unreadCount: number;
  unclaimedCount: number;
  hasNewNotifications: boolean;
}

class NotificationService {
  // Every method keeps unreadStore current, so the bell and Inbox dots follow whatever a screen
  // does here: they clear on the click, and the count is confirmed with the server afterwards.
  private confirmUnread() {
    this.getNotificationCount().catch(() => {});
  }

  /** One page of notifications, newest first. Without a cursor it is the first page. */
  async getNotifications({ filter, limit, cursor }: NotificationQuery = {}): Promise<NotificationResponse> {
    const requestedAt = unreadStore.version();
    const params = new URLSearchParams();
    if (filter) params.set("filter", filter);
    if (limit) params.set("limit", String(limit));
    if (cursor) params.set("cursor", cursor);
    const query = params.toString();
    const response = await apiCallWithAuth(
      query ? `${API_ENDPOINTS.NOTIFICATIONS.GET}?${query}` : API_ENDPOINTS.NOTIFICATIONS.GET,
    );
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.message || `Request failed with status ${response.status}`
      );
    }

    if (!data.success) {
      throw new Error(data.message || "Request was not successful");
    }

    const list: Notification[] = Array.isArray(data.data?.notifications) ? data.data.notifications : [];
    unreadStore.setFromServer(requestedAt, data.data?.unreadCount ?? 0, list);
    return {
      ...data.data,
      notifications: list,
      // An older server sends neither: everything it has is in this one answer
      hasMore: data.data?.hasMore === true,
      nextCursor: typeof data.data?.nextCursor === "string" ? data.data.nextCursor : null,
    };
  }

  async getNotificationCount(): Promise<NotificationCountResponse> {
    const requestedAt = unreadStore.version();
    const response = await apiCallWithAuth(API_ENDPOINTS.NOTIFICATIONS.COUNT);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || `Request failed with status ${response.status}`
      );
    }

    if (!data.success) {
      throw new Error(data.message || "Request was not successful");
    }

    unreadStore.setFromServer(requestedAt, data.data?.unreadCount ?? 0);
    return data.data;
  }

  async markAsRead(notificationId: string): Promise<Notification> {
    unreadStore.markRead(notificationId);
    try {
      const response = await apiCallWithAuth(
        API_ENDPOINTS.NOTIFICATIONS.MARK_READ(notificationId),
        {
          method: "PUT",
        }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || `Request failed with status ${response.status}`
        );
      }

      if (!data.success) {
        throw new Error(data.message || "Request was not successful");
      }

      return data.data;
    } finally {
      // Also puts the dot back if the request failed
      this.confirmUnread();
    }
  }

  async markAllAsRead(): Promise<void> {
    unreadStore.markAllRead();
    try {
      const response = await apiCallWithAuth(
        API_ENDPOINTS.NOTIFICATIONS.MARK_ALL_READ,
        {
          method: "PUT",
        }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || `Request failed with status ${response.status}`
        );
      }

      if (!data.success) {
        throw new Error(data.message || "Request was not successful");
      }
    } finally {
      this.confirmUnread();
    }
  }

  /**
   * Claim a reward's coins and/or AI credits. Throws CreditOverflowError when the credits don't
   * all fit in the bank (call again with acceptOverflow to take what fits), and
   * RewardExpiredError when it's past its expiry.
   */
  async claimPoints(
    notificationId: string,
    { acceptOverflow = false }: { acceptOverflow?: boolean } = {},
  ): Promise<{
    notification: Notification;
    pointsAdded: number;
    creditsAdded: number;
    creditsLost: number;
    newTotalPoints?: number;
  }> {
    const response = await apiCallWithAuth(
      API_ENDPOINTS.NOTIFICATIONS.CLAIM(notificationId),
      {
        method: "POST",
        body: JSON.stringify(acceptOverflow ? { acceptOverflow: true } : {}),
      }
    );
    const data = await response.json().catch(() => ({}));

    if (response.status === 409 && data.code === "CREDIT_OVERFLOW") {
      throw new CreditOverflowError(data.message, data.credits, data.fits, data.lost, data.bank?.cap);
    }
    if (response.status === 410) {
      throw new RewardExpiredError(data.message || "This reward has expired.");
    }
    if (!response.ok) {
      throw new Error(
        data.message || `Request failed with status ${response.status}`
      );
    }

    if (!data.success) {
      throw new Error(data.message || "Request was not successful");
    }

    // The server marks a claimed notification as read
    unreadStore.markRead(notificationId);
    this.confirmUnread();
    return data.data;
  }
}

export const notificationService = new NotificationService();

/** The reward's credits don't all fit in the bank; claiming anyway loses `lost` of them */
export class CreditOverflowError extends Error {
  constructor(
    message: string,
    public credits: number,
    public fits: number,
    public lost: number,
    public cap: number,
  ) {
    super(message);
    this.name = "CreditOverflowError";
  }
}

export class RewardExpiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RewardExpiredError";
  }
}

/** True once a reward can no longer be claimed */
export const isExpired = (n: Pick<Notification, "expiresAt">, now = Date.now()) =>
  !!n.expiresAt && new Date(n.expiresAt).getTime() <= now;
