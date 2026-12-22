"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import BadgeArt from "@/components/badges/BadgeArt";
import {
  BadgeProgress,
  getDefaultSelectedBadges,
  getSelectedBadges,
  saveSelectedBadges,
} from "@/services/badgeService";

type SlotUser = { userId: string; selectedBadges?: string[] } | null | undefined;

/** The three profile slots as the profile page shows them (saved choice, else the default picks) */
export function profileSlots(user: SlotUser, allBadges: BadgeProgress[], excludeId?: string): string[] {
  if (!user) return ["", "", ""];
  const saved = getSelectedBadges(user.userId, user.selectedBadges);
  const base = saved.length ? saved : getDefaultSelectedBadges(allBadges.filter((b) => b.id !== excludeId));
  return [0, 1, 2].map((i) => base[i] || "");
}

/** "Pick a slot on your profile" grid: puts `badgeId` into the chosen slot (moving it if already shown) */
export default function BadgeSlotPicker({
  badgeId,
  allBadges,
  onPlaced,
}: {
  badgeId: string;
  allBadges: BadgeProgress[];
  onPlaced?: (slot: number) => void;
}) {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();
  const [placedSlot, setPlacedSlot] = useState<number | null>(null);
  const slots = profileSlots(user, allBadges, badgeId);

  const placeIn = async (slot: number) => {
    if (!user) return;
    const next = slots.map((id) => (id === badgeId ? "" : id));
    next[slot] = badgeId;
    setPlacedSlot(slot);
    if (!(await saveSelectedBadges(user.userId, next))) {
      setPlacedSlot(null);
      showToast("Couldn't add the badge to your profile. Try again.", "error");
      return;
    }
    setUser((now) => now && { ...now, selectedBadges: next });
    onPlaced?.(slot);
  };

  return (
    <div className="relative">
      <p className="text-xs text-gray-500 dark:text-gray-400">
        {placedSlot === null ? "Pick a slot on your profile" : "Added to your profile"}
      </p>
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        {slots.map((id, i) => {
          const placed = placedSlot === i;
          const showId = placed ? badgeId : id;
          let slotLabel = `Slot ${i + 1}`;
          if (id === badgeId) {
            slotLabel = `Here now (${i + 1})`;
          } else if (id) {
            slotLabel = `Replace ${i + 1}`;
          }
          return (
            <button
              key={i}
              disabled={placedSlot !== null}
              onClick={() => placeIn(i)}
              className={`group flex h-24 flex-col items-center justify-center gap-1 rounded-xl transition-colors disabled:cursor-default ${
                placed
                  ? "bg-emerald-500/10 ring-1 ring-emerald-500/40"
                  : "bg-gray-50 hover:bg-gray-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
              }`}
            >
              {showId ? (
                <BadgeArt badgeId={showId} className="h-12 w-12" />
              ) : (
                <span className="flex h-12 w-12 items-center justify-center text-xs text-gray-400">Empty</span>
              )}
              <span className="flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400">
                {placed ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-500" strokeWidth={3} /> Slot {i + 1}
                  </>
                ) : (
                  slotLabel
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
