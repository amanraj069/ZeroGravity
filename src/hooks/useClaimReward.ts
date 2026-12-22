"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

const CLAIMED_EVENT = "zg:reward-claimed";

/**
 * Claim a reward from the inbox, the same way from the bell and the Inbox page. When the credits
 * won't all fit in the bank it asks first, saying how many fit and how many are lost; an expired
 * reward says so.
 *
 * `claiming` is the reward being claimed, until both balances on screen include it; only then does
 * the "+N" pop-up show and `onClaimed` run. `onClaimed` also runs for rewards claimed elsewhere on
 * the page (the bell, while the Inbox is open), so no list keeps offering one that is gone.
 */
export function useClaimReward(onClaimed: (id: string) => void) {
  const { refreshPoints } = useAuth();
  const { showToast, showDialog, showErrorToast } = useToast();
  const refreshCredits = useRefreshCredits();
  const [claiming, setClaiming] = useState<string | null>(null);

  const latest = useRef(onClaimed);
  latest.current = onClaimed;
  useEffect(() => {
    const listener = (e: Event) => latest.current((e as CustomEvent<string>).detail);
    window.addEventListener(CLAIMED_EVENT, listener);
    return () => window.removeEventListener(CLAIMED_EVENT, listener);
  }, []);

  const claim = useCallback(
    async (n: Pick<Notification, "_id" | "points" | "credits">): Promise<ClaimOutcome> => {
      setClaiming(n._id);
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
                ? `Your bank holds ${e.cap} AI credits. Claiming adds ${e.fits} of these ${e.credits} and the other ${e.lost} are lost.`
                : `Your bank is full at ${e.cap} AI credits, so these ${e.credits} would be lost. Use some first, then claim.`,
            confirmLabel: e.fits > 0 ? `Claim ${e.fits}, lose ${e.lost}` : "Claim anyway",
            cancelLabel: "Not now",
            icon: "warning",
          });
          if (!ok) return "cancelled";
          res = await run(true);
        }

        await Promise.all([refreshCredits(), refreshPoints()]);
        showPointsPopup(res.pointsAdded, { credits: res.creditsAdded });
        window.dispatchEvent(new CustomEvent(CLAIMED_EVENT, { detail: n._id }));
        if ((n.credits ?? 0) > 0 && !(res.creditsAdded > 0)) {
          showToast("Your bank was full, so no AI credits were added", "info");
        }
        return "claimed";
      } catch (e) {
        if (e instanceof RewardExpiredError) {
          showToast("This reward has expired", "error");
          return "expired";
        }
        showErrorToast(e);
        return "failed";
      } finally {
        setClaiming(null);
      }
    },
    [refreshPoints, showDialog, showToast, showErrorToast, refreshCredits],
  );

  return { claim, claiming };
}
