import { apiCallWithAuth, API_ENDPOINTS } from "@/config/api";
import { unreadStore } from "@/lib/unreadStore";

export interface Notification {
  _id: string;
  userId: string;
  type: "leaderboard_reward" | "message" | "system";
  title: string;
  message: string;
  points: number;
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

  async claimPoints(notificationId: string): Promise<{
    notification: Notification;
    pointsAdded: number;
    newTotalPoints: number;
  }> {
    const response = await apiCallWithAuth(
      API_ENDPOINTS.NOTIFICATIONS.CLAIM(notificationId),
      {
        method: "POST",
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

    // The server marks a claimed notification as read
    unreadStore.markRead(notificationId);
    this.confirmUnread();
    return data.data;
  }
}

export const notificationService = new NotificationService();
