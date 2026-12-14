"use client";

import { useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { showPointsPopup } from "@/components/PointsPopup";
import { useRefreshCredits } from "@/hooks/useCredits";
import {
  CreditOverflowError,
  RewardExpiredError,
  notificationService,
  type Notification,
} from "@/services/notificationService";

export type ClaimOutcome = "claimed" | "cancelled" | "expired" | "failed";

/**
 * Claim a reward from the inbox, the same way from the bell and the Inbox page. When the credits
 * won't all fit in the bank it asks first, saying how many fit and how many are lost; an expired
 * reward says so. Coins show the points pop-up, credits a toast, and both balances refresh.
 */
export function useClaimReward() {
  const { refreshPoints } = useAuth();
  const { showToast, showDialog, showErrorToast } = useToast();
  const refreshCredits = useRefreshCredits();

  return useCallback(
    async (n: Pick<Notification, "_id" | "points" | "credits">): Promise<ClaimOutcome> => {
      const run = (acceptOverflow: boolean) => notificationService.claimPoints(n._id, { acceptOverflow });
      try {
        let res;
        try {
          res = await run(false);
        } catch (e) {
          if (!(e instanceof CreditOverflowError)) throw e;
          const ok = await showDialog({
            title: "Your credit bank is almost full",
            message:
              e.fits > 0
                ? `Your bank holds ${e.cap} credits. Claiming adds ${e.fits} of these ${e.credits} credits and the other ${e.lost} are lost.`
                : `Your bank is full at ${e.cap} credits, so these ${e.credits} credits would be lost. Use some first, then claim.`,
            confirmLabel: e.fits > 0 ? `Claim ${e.fits}, lose ${e.lost}` : "Claim anyway",
            cancelLabel: "Not now",
            icon: "warning",
          });
          if (!ok) return "cancelled";
          res = await run(true);
        }

        if (res.pointsAdded > 0) showPointsPopup(res.pointsAdded);
        if (res.creditsAdded > 0) {
          showToast(`${res.creditsAdded} AI credits added to your bank`, "success");
        } else if ((n.credits ?? 0) > 0) {
          showToast("Your bank was full, so no credits were added", "info");
        }
        refreshCredits();
        await refreshPoints();
        return "claimed";
      } catch (e) {
        if (e instanceof RewardExpiredError) {
          showToast("This reward has expired", "error");
          return "expired";
        }
        showErrorToast(e);
        return "failed";
      }
    },
    [refreshPoints, showDialog, showToast, showErrorToast, refreshCredits],
  );
}
