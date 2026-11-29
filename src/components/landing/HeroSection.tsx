"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, ChevronDown } from "lucide-react";
import { AnimatedHero, AnimatedHeroElement } from "@/components/AnimatedSection";
import { PlanetHorizon, StarField } from "@/components/space/SpaceScene";
import { useAuth } from "@/contexts/AuthContext";
import AppWindow, { type WindowMode } from "./AppWindow";

// The space card is dark in both themes (same as the login brand panel), so these never change with the theme.
// `group` lets the arrow inside nudge on hover; active:scale gives a small press.
export const primaryButton =
  "group inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-white px-6 text-sm font-medium text-gray-900 transition-all hover:bg-gray-100 active:scale-[0.98]";
const secondaryButton =
  "inline-flex h-11 items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-6 text-sm font-medium text-white transition-all hover:bg-white/[0.08] active:scale-[0.98]";
export const buttonArrow = "transition-transform group-hover:translate-x-0.5";

export const spaceCard = "relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#07080c] text-white";

export default function HeroSection() {
  const { isLoggedIn, isLoading } = useAuth();
  const [quizCode, setQuizCode] = useState("");
  const router = useRouter();
  const reduceMotion = useReducedMotion();

  // Scroll effects: the copy drifts up and fades, the stars drift slower (parallax)
  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const contentY = useTransform(scrollYProgress, [0, 1], [0, -120]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.55], [1, 0]);
  const starsY = useTransform(scrollYProgress, [0, 1], [0, 90]);

  // The dashboard window waits (invisible, space reserved) at the bottom of the hero and pops up
  // on the first scroll. Once tucked away it only comes back when asked, never on its own.
  const [windowMode, setWindowMode] = useState<WindowMode>("waiting");
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (y) => {
    if (y > 24) setWindowMode((m) => (m === "waiting" ? "open" : m));
  });
  const tuckedAway = windowMode === "minimized" || windowMode === "closed";

  const handleQuizJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (quizCode.trim()) router.push(`/joinQuiz?code=${quizCode.trim().toUpperCase()}`);
  };


  return (
    <section className="bg-white px-3 pt-3 dark:bg-[#0a0a0a]">
      <div ref={heroRef} className={`${spaceCard} flex min-h-[calc(100dvh-4.75rem)] flex-col`}>
        <motion.div className="absolute inset-0" style={reduceMotion ? undefined : { y: starsY }}>
          <StarField count={120} maxTop={78} seed={1} />
        </motion.div>

        <motion.div
          className="relative z-10 flex flex-1 flex-col"
          style={reduceMotion ? undefined : { y: contentY, opacity: contentOpacity }}
        >
          {/* Bottom padding keeps the copy clear of the window that rises over the hero's bottom edge */}
          <AnimatedHero className="flex flex-1 flex-col items-center justify-center px-6 pt-16 pb-[210px] text-center sm:pb-[250px]">
            <AnimatedHeroElement>
              {/* Value statement as the headline; the navbar already carries the brand name */}
              <h1 className="mx-auto max-w-4xl text-5xl font-light leading-[1.05] tracking-tight sm:text-6xl md:text-7xl">
                Break free from
                <br />
                the ordinary.
              </h1>
            </AnimatedHeroElement>

            <AnimatedHeroElement>
              <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-white/60 sm:text-lg">
                Plan your day, finish your tasks and keep your streak alive. ZeroGravity brings your goals,
                quizzes and courses into one place.
              </p>
            </AnimatedHeroElement>

            <AnimatedHeroElement>
              <div className="mt-10 flex min-h-11 w-full flex-col items-center justify-center gap-3 sm:flex-row">
                {!isLoading &&
                  (isLoggedIn ? (
                    <>
                      <Link href="/dashboard" className={`${primaryButton} w-full sm:w-auto`}>
                        Go to dashboard
                        <ArrowRight size={16} className={buttonArrow} />
                      </Link>
                      <Link href="/profile" className={`${secondaryButton} w-full sm:w-auto`}>
                        My profile
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link href="/signup" className={`${primaryButton} w-full sm:w-auto`}>
                        Start for free
                        <ArrowRight size={16} className={buttonArrow} />
                      </Link>
                      <Link href="/login" className={`${secondaryButton} w-full sm:w-auto`}>
                        Log in
                      </Link>
                    </>
                  ))}
              </div>
              {!isLoading && !isLoggedIn && (
                <p className="mt-4 text-xs text-white/40">Free to use. No credit card needed.</p>
              )}
            </AnimatedHeroElement>

            <AnimatedHeroElement>
              <form onSubmit={handleQuizJoin} className="mt-8 flex items-center gap-3 text-sm">
                <label htmlFor="quiz-code" className="text-white/50">
                  Joining a quiz?
                </label>
                <div className="flex h-9 items-center rounded-lg border border-white/15 bg-white/[0.04] pl-3 pr-1 transition-colors focus-within:border-white/40">
                  <input
                    id="quiz-code"
                    type="text"
                    placeholder="Code"
                    value={quizCode}
                    onChange={(e) => setQuizCode(e.target.value.toUpperCase())}
                    maxLength={6}
                    className="w-20 !bg-transparent text-sm uppercase tracking-widest !text-white placeholder:normal-case placeholder:tracking-normal placeholder:!text-white/40 outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!quizCode.trim()}
                    aria-label="Join quiz"
                    className="flex h-7 w-7 items-center justify-center rounded-md bg-white text-gray-900 transition-all active:scale-90 disabled:opacity-30"
                  >
                    <ArrowRight size={14} />
                  </button>
                </div>
              </form>
            </AnimatedHeroElement>
          </AnimatedHero>
        </motion.div>

        {/* Planet rising at the bottom of the hero */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-48" aria-hidden>
          <PlanetHorizon />
        </div>

        {/* On the planet's surface: a scroll cue before the window pops up, a button to bring it back after */}
        <div className="absolute inset-x-0 bottom-8 z-10 flex justify-center sm:bottom-10">
          <AnimatePresence mode="wait">
            {windowMode === "waiting" && (
              <motion.button
                key="cue"
                type="button"
                onClick={() => setWindowMode("open")}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, y: 8 }}
                className="flex flex-col items-center gap-1 text-sm text-white/60 transition-colors hover:text-white"
              >
                Scroll to see how
                <motion.span
                  animate={reduceMotion ? undefined : { y: [0, 5, 0] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                >
                  <ChevronDown size={18} />
                </motion.span>
              </motion.button>
            )}
            {tuckedAway && (
              <motion.button
                key="reopen"
                type="button"
                onClick={() => setWindowMode("open")}
                initial={{ opacity: 0, y: 12, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ type: "spring", stiffness: 400, damping: 28, delay: 0.15 }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.96 }}
                className="flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-gray-900 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)] transition-colors hover:bg-gray-100"
              >
                {/* favicon.ico is a white glyph; invert makes it dark on the white button */}
                {/* eslint-disable-next-line @next/next/no-img-element -- tiny static icon; next/image adds nothing */}
                <img src="/favicon.ico" alt="" width={16} height={16} className="h-4 w-4 invert" />
                See how
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* The dashboard window, rising over the bottom of the hero */}
      <AppWindow mode={windowMode} onModeChange={setWindowMode} />
    </section>
  );
}
