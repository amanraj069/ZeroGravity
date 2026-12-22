"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Gift, Loader2, X } from "lucide-react";
import { API_ENDPOINTS, apiCall } from "@/config/api";

/** Free-Pro promo: how many spots are left, and claiming one (which sends the user to log in with the code). */
export function usePromo(enabled = true) {
  const router = useRouter();
  const [count, setCount] = useState<number | null>(null);
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const fetchStatus = async () => {
      try {
        const res = await apiCall(API_ENDPOINTS.PROMO.STATUS);
        const data = await res.json();
        if (data.success) setCount(data.availableCount);
      } catch (error) {
        console.error("Failed to fetch promo status:", error);
      }
    };
    fetchStatus();
  }, [enabled]);

  const claim = async () => {
    try {
      setClaiming(true);
      const res = await apiCall(API_ENDPOINTS.PROMO.GET_CODE);
      const data = await res.json();
      if (data.success && data.code) router.push(`/login?luckyCode=${data.code}`);
    } catch (error) {
      console.error("Failed to claim promo code:", error);
    } finally {
      setClaiming(false);
    }
  };

  return { count, available: count !== null && count > 0, claiming, claim };
}

/** Small gift button that gently wiggles to draw attention to the promo. Pass size and colour via className. */
export function PromoGiftButton({ onClick, className = "" }: { onClick: () => void; className?: string }) {
  return (
    <motion.button
      onClick={onClick}
      aria-label="Free Pro subscription offer"
      className={`inline-flex items-center justify-center hover:opacity-80 ${className}`}
      animate={{ rotate: [0, -6, 6, -6, 6, 0] }}
      transition={{ duration: 0.5, repeat: Infinity, repeatDelay: 2.5 }}
    >
      <Gift className="w-full h-full" strokeWidth={1.5} />
    </motion.button>
  );
}

interface PromoModalProps {
  open: boolean;
  onClose: () => void;
  count: number | null;
  claiming: boolean;
  onClaim: () => void;
  lifetime?: boolean; // the CTA section promises a lifetime subscription
}

export function PromoModal({ open, onClose, count, claiming, onClaim, lifetime = false }: PromoModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-scrim backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="promo-title"
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="relative w-full max-w-md rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0e0e0e] p-6 shadow-2xl"
          >
            <button
              onClick={onClose}
              aria-label="Close"
              className="absolute right-4 top-4 text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
            >
              <X size={18} />
            </button>

            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 dark:border-white/10">
              <Gift size={18} className="text-gray-900 dark:text-white" strokeWidth={1.5} />
            </div>
            <h2 id="promo-title" className="mt-5 text-xl font-semibold tracking-tight text-gray-900 dark:text-white">
              Get Pro for free
            </h2>
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
              We&apos;re giving {lifetime ? "lifetime " : ""}Pro subscriptions to the next{" "}
              <span className="font-medium text-gray-900 dark:text-white">{count} people</span> who sign up. Pro unlocks
              the AI study planner, quizzes, achievement badges and personalisation
              {lifetime ? ", free forever." : ", at no cost."}
            </p>
            <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">
              <span className="font-medium text-emerald-600 dark:text-emerald-400">{count} spots left</span>
            </p>

            <button
              onClick={onClaim}
              disabled={claiming}
              className="mt-6 w-full h-10 sm:h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-gray-900 dark:bg-white text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-800 dark:hover:bg-gray-100 transition-colors disabled:opacity-50"
            >
              {claiming && <Loader2 size={16} className="animate-spin" />}
              Claim your Pro account
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
