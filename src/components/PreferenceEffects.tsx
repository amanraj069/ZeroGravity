"use client";

import { useEffect } from "react";
import { MotionConfig } from "framer-motion";
import { usePreferences } from "@/lib/preferences";

/** Applies app-wide preferences from Settings (currently: reduce motion). */
export default function PreferenceEffects({ children }: { children: React.ReactNode }) {
  const { reduceMotion } = usePreferences();

  // CSS transitions and keyframe animations; framer-motion is handled by MotionConfig below
  useEffect(() => {
    document.documentElement.classList.toggle("reduce-motion", reduceMotion);
    // Badges read this class too; tell them to re-check
    window.dispatchEvent(new Event("zg:badge-lite-change"));
  }, [reduceMotion]);

  return <MotionConfig reducedMotion={reduceMotion ? "always" : "user"}>{children}</MotionConfig>;
}
