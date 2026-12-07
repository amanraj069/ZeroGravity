"use client";

import { useEffect } from "react";
import { MotionConfig } from "framer-motion";
import { usePreferences } from "@/lib/preferences";
import { isLowEndDevice } from "@/lib/badgeMotion";

/** Applies app-wide preferences from Settings (currently: reduce motion) and marks weak devices. */
export default function PreferenceEffects({ children }: { children: React.ReactNode }) {
  const { reduceMotion } = usePreferences();

  // CSS transitions and keyframe animations; framer-motion is handled by MotionConfig below
  useEffect(() => {
    document.documentElement.classList.toggle("reduce-motion", reduceMotion);
    // Badges read this class too; tell them to re-check
    window.dispatchEvent(new Event("zg:badge-lite-change"));
  }, [reduceMotion]);

  // Lets CSS drop its costlier effects (e.g. the blur behind pop-ups) on weak devices
  useEffect(() => {
    document.documentElement.classList.toggle("low-end", isLowEndDevice());
  }, []);

  return <MotionConfig reducedMotion={reduceMotion ? "always" : "user"}>{children}</MotionConfig>;
}
