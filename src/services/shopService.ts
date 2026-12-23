import { API_ENDPOINTS, apiCallWithAuth, idempotencyHeaders } from "@/config/api";
import { CSSProperties } from "react";

export interface Border {
  id: string;
  name: string;
  price: number;
  color: string;
  description: string;
  tier: "free" | "common" | "rare" | "epic" | "legendary" | "mythic";
  animated?: boolean;
  owned?: boolean;
  equipped?: boolean;
}

// Border style configuration - defines how each border should be rendered. How wide a border is
// drawn depends only on the picture's size (see frameWidth), never on which border it is.
export interface BorderStyleConfig {
  color: string; // Border color ("transparent" when the edge is painted by `extra` or a CSS class)
  glowIntensity?: number; // Box shadow blur radius (0 = no glow)
  extra?: CSSProperties; // Backgrounds and shadows for special cases
}

// Border configuration map - centralized definition of all border styles
const BORDER_STYLES: Record<string, BorderStyleConfig> = {
  bronze: { color: "#CD7F32" },
  silver: { color: "#C0C0C0" },
  gold: { color: "#FFD700", glowIntensity: 8 },
  crimson: { color: "#DC143C", glowIntensity: 6 },
  purple: { color: "#9B59B6", glowIntensity: 8 },
  emerald: { color: "#50C878", glowIntensity: 8 },
  sakura: { color: "#FFB7C5", glowIntensity: 10 },
  diamond: { color: "#B9F2FF", glowIntensity: 12 },
  // Gradient-edge set: drawn with the padding-box / border-box trick
  platinum: {
    color: "transparent",
    extra: {
      background:
        "linear-gradient(#131313, #131313) padding-box, linear-gradient(135deg, #ffffff, #71717a 25%, #f4f4f5 45%, #52525b 70%, #e4e4e7 90%, #a1a1aa) border-box",
      boxShadow: "0 0 0 1px rgba(113, 113, 122, 0.5), 0 0 12px rgba(255, 255, 255, 0.35), 0 0 24px rgba(212, 212, 216, 0.15)",
    },
  },
  midnight: {
    color: "transparent",
    extra: {
      background:
        "linear-gradient(#0b0b14, #0b0b14) padding-box, linear-gradient(160deg, #c7d2fe, #6366f1 25%, #312e81 55%, #1e1b4b 75%, #818cf8) border-box",
      boxShadow: "0 0 10px rgba(99, 102, 241, 0.55), 0 0 26px rgba(79, 70, 229, 0.3)",
    },
  },
  // Animated ones are drawn by CSS classes (see ANIMATION_CLASSES / globals.css)
  aurora: { color: "#00ff88" },
  quantum: { color: "#001f3f" },
  nebula: { color: "transparent" },
  titan: { color: "#c4b5fd" },
};

export interface ShopItemsResponse {
  success: boolean;
  data: {
    borders: Border[];
    userPoints: number;
  };
}

export interface PurchaseResponse {
  success: boolean;
  message: string;
  data?: {
    newPoints: number;
    pointsDeducted?: number;
    unlockedBorders: string[];
  };
}

export interface EquipResponse {
  success: boolean;
  message: string;
  data?: {
    equippedBorder: string;
  };
}

export interface UserBordersResponse {
  success: boolean;
  data: {
    borders: Border[];
    equippedBorder: string;
  };
}

export interface PointsResponse {
  success: boolean;
  data: {
    points: number;
    totalPointsEarned: number;
    equippedBorder: string;
  };
}

// Get all shop items
export const getShopItems = async (): Promise<ShopItemsResponse | null> => {
  try {
    const response = await apiCallWithAuth(API_ENDPOINTS.SHOP.ITEMS);
    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error fetching shop items:", error);
    return null;
  }
};

// Purchase a border
export const purchaseBorder = async (
  borderId: string
): Promise<PurchaseResponse | null> => {
  try {
    const response = await apiCallWithAuth(API_ENDPOINTS.SHOP.PURCHASE, {
      method: "POST",
      headers: idempotencyHeaders(),
      body: JSON.stringify({ borderId }),
    });
    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error purchasing border:", error);
    return null;
  }
};

// Equip a border
export const equipBorder = async (
  borderId: string
): Promise<EquipResponse | null> => {
  try {
    const response = await apiCallWithAuth(API_ENDPOINTS.SHOP.EQUIP, {
      method: "POST",
      body: JSON.stringify({ borderId }),
    });
    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error equipping border:", error);
    return null;
  }
};

// Get user's unlocked borders
export const getUserBorders = async (): Promise<UserBordersResponse | null> => {
  try {
    const response = await apiCallWithAuth(API_ENDPOINTS.SHOP.MY_BORDERS);
    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error fetching user borders:", error);
    return null;
  }
};

// Get user points
export const getUserPoints = async (): Promise<PointsResponse | null> => {
  try {
    const response = await apiCallWithAuth(API_ENDPOINTS.SHOP.POINTS);
    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error fetching user points:", error);
    return null;
  }
};

// ─── Power-Up Types & API ───────────────────────────────────────────────────

export interface PowerUpItem {
  owned: number;
  max: number;
  price: number;
  monthlyPurchased?: number;
  monthlyLimit?: number;
  /** Future Voyager only: how many days ahead it reaches */
  daysAhead?: number;
}

export interface StreakStatus {
  canUse: boolean;
  missedDays: number;
  previousStreak: number;
  missedDates?: string[];
}

export interface PowerUpInventory {
  timeTravelTickets: PowerUpItem;
  futureVoyagers: PowerUpItem;
  userPoints: number;
  streakStatus: StreakStatus;
}

export const getPowerUpInventory = async (): Promise<{
  success: boolean;
  data: PowerUpInventory;
} | null> => {
  try {
    const response = await apiCallWithAuth(API_ENDPOINTS.SHOP.POWERUPS);
    return await response.json();
  } catch (error) {
    console.error("Error fetching power-up inventory:", error);
    return null;
  }
};

export const buyPowerUp = async (
  type: "timeTravelTicket" | "futureVoyager"
): Promise<{ success: boolean; message: string; data?: { newPoints: number; pointsDeducted?: number; owned: number; monthlyPurchased?: number } } | null> => {
  try {
    const response = await apiCallWithAuth(API_ENDPOINTS.SHOP.BUY_POWERUP, {
      method: "POST",
      headers: idempotencyHeaders(),
      body: JSON.stringify({ type }),
    });
    return await response.json();
  } catch (error) {
    console.error("Error buying power-up:", error);
    return null;
  }
};

export const consumeTimeTravelTicket = async (date: string): Promise<{
  success: boolean;
  message: string;
  data?: { ticketsRemaining: number; currentStreak: number; remainingGap: number; bridgedDate: string; tasksMarked: number; pointsAwarded?: number; };
} | null> => {
  try {
    const response = await apiCallWithAuth(API_ENDPOINTS.SHOP.USE_TICKET, {
      method: "POST",
      headers: idempotencyHeaders(),
      body: JSON.stringify({ date }),
    });
    return await response.json();
  } catch (error) {
    console.error("Error using time travel ticket:", error);
    return null;
  }
};

/** One of the upcoming days a Future Voyager can be used on */
export interface VoyagerDay {
  /** YYYY-MM-DD, counted from today in IST like the server does */
  date: string;
  daysAhead: number;
  tasks: number;
  completed: number;
  /** Every task on it is already done, so there is nothing for a voyager to do */
  done: boolean;
  /** A voyager was used on it already; tasks added since are marked done from Tasks & goals */
  covered?: boolean;
}

export const getVoyagerDays = async (): Promise<{
  success: boolean;
  message?: string;
  data?: { days: VoyagerDay[] };
} | null> => {
  try {
    const response = await apiCallWithAuth(API_ENDPOINTS.SHOP.VOYAGER_DAYS);
    return await response.json();
  } catch (error) {
    console.error("Error fetching voyager days:", error);
    return null;
  }
};

export const consumeFutureVoyager = async (
  date: string
): Promise<{
  success: boolean;
  message: string;
  data?: { voyagersRemaining: number; date: string; tasksMarked: number; pointsAwarded?: number };
} | null> => {
  try {
    const response = await apiCallWithAuth(API_ENDPOINTS.SHOP.USE_VOYAGER, {
      method: "POST",
      headers: idempotencyHeaders(),
      body: JSON.stringify({ date }),
    });
    return await response.json();
  } catch (error) {
    console.error("Error using future voyager:", error);
    return null;
  }
};


/** How wide a border is drawn on a picture `size` pixels across: the same for every border */
const frameWidth = (size: number) => {
  if (size <= 64) return 2;
  return size < 128 ? 3 : 4;
};

/**
 * CSS for a picture wearing a border. The default look, retired borders (Obsidian, Graphite) and
 * unknown ids have no frame at all, so the picture fills the same outer box as a framed one.
 * @param size - the picture's size in pixels (default: 128px for standard profile pictures)
 */
export const getBorderStyle = (borderId: string, size: number = 128): CSSProperties => {
  const config = BORDER_STYLES[borderId];
  if (!config) return {};

  const width = `${frameWidth(size)}px`;
  return {
    border: `${width} solid ${config.color}`,
    ...(config.glowIntensity ? { boxShadow: `0 0 ${config.glowIntensity}px ${config.color}` } : {}),
    ...config.extra,
    // Read by the animated borders' classes: their edge, and effects drawn around the frame
    // (128px is the size those were designed at)
    ["--frame-width" as string]: width,
    ["--star-scale" as string]: size / 128,
  };
};

// Animation class mapping for animated borders
const ANIMATION_CLASSES: Record<string, string> = {
  titan: "animate-titan-glow",
  aurora: "animate-aurora-glow",
  quantum: "animate-quantum-glow",
  nebula: "animate-nebula-flow",
};

/**
 * Get animation class for animated borders
 * Returns empty string if border doesn't have animation
 */
export const getAnimationClass = (borderId: string): string => {
  return ANIMATION_CLASSES[borderId] || "";
};

// Tier colors for badges
export const getTierColor = (tier: string): string => {
  const tierColors: Record<string, string> = {
    free: "gray",
    common: "green",
    rare: "blue",
    epic: "purple",
    legendary: "yellow",
    mythic: "red",
  };
  return tierColors[tier] || "gray";
};
