"use client";

import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { creditsService, type CreditBalance, type CreditsInfo } from "@/services/creditsService";
import { useAuth } from "@/contexts/AuthContext";
import { showCreditsPopup } from "@/components/PointsPopup";

export const creditsKey = ["credits"] as const;

/**
 * The user's AI credits (balance, prices, settings), shared by every screen that shows them:
 * the top bar, Settings, and each AI feature's cost line. Off while signed out.
 */
export function useCredits() {
  const { isLoggedIn } = useAuth();
  return useQuery<CreditsInfo>({
    queryKey: creditsKey,
    queryFn: () => creditsService.getCredits(),
    enabled: isLoggedIn,
    staleTime: 30_000,
    // The daily allowance resets at midnight UTC; a slow refresh catches that
    refetchInterval: 10 * 60_000,
    refetchOnWindowFocus: true,
  });
}

/**
 * Keep the shared balance current after something spent or added credits. Pass the balance an
 * AI response came back with to show it at once; with nothing, it is fetched again. `spent` is
 * what the server charged: it shows as a red "-N". Resolves once the new balance is on screen.
 */
export function useRefreshCredits() {
  const queryClient = useQueryClient();
  return useCallback(
    (balance?: CreditBalance | null, spent?: number) => {
      showCreditsPopup(spent, { deduction: true });
      if (balance) {
        queryClient.setQueryData<CreditsInfo>(creditsKey, (old) => (old ? { ...old, ...balance } : old));
      }
      return queryClient.invalidateQueries({ queryKey: creditsKey });
    },
    [queryClient],
  );
}
