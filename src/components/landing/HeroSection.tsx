"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { ArrowRight, ChevronDown } from "lucide-react";
import { AnimatedHero, AnimatedHeroElement } from "@/components/AnimatedSection";
import { PlanetHorizon, StarField } from "@/components/space/SpaceScene";
import { useAuth } from "@/contexts/AuthContext";
import { buttonArrow, primaryButton, spaceCard } from "./styles";

// The space card is dark in both themes (same as the login brand panel), so these never change with the theme.
const secondaryButton =
  "inline-flex h-11 items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] px-6 text-sm font-medium text-white transition-all hover:bg-white/[0.08] active:scale-[0.98]";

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
  // Depth: two star fields at different distances (the near one moves more), the planet rises
  const farY = useTransform(scrollYProgress, [0, 1], [0, 60]);
  const nearY = useTransform(scrollYProgress, [0, 1], [0, 170]);
  const planetY = useTransform(scrollYProgress, [0, 1], [0, -70]);
  // A small answer to the pointer: the near field shifts more than the far one
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 60, damping: 20, mass: 0.8 });
  const sy = useSpring(py, { stiffness: 60, damping: 20, mass: 0.8 });
  const farX = useTransform(sx, (v) => v * 6);
  const nearX = useTransform(sx, (v) => v * 16);
  const farShiftY = useTransform(sy, (v) => v * 4);
  const nearShiftY = useTransform(sy, (v) => v * 10);
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduceMotion || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set(((e.clientX - r.left) / r.width) * 2 - 1);
    py.set(((e.clientY - r.top) / r.height) * 2 - 1);
  };

  const handleQuizJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (quizCode.trim()) router.push(`/joinQuiz?code=${quizCode.trim().toUpperCase()}`);
  };

  return (
    <section className="bg-[#f7f7f8] px-3 pt-3 dark:bg-[#0a0a0a]">
      <div
        ref={heroRef}
        onPointerMove={onPointerMove}
        onPointerLeave={() => {
          px.set(0);
          py.set(0);
        }}
        className={`${spaceCard} flex min-h-[calc(100dvh-4.75rem)] flex-col`}
      >
        {/* Far stars, then near stars: each layer drifts at its own pace */}
        <motion.div className="absolute inset-0" style={reduceMotion ? undefined : { y: farY }}>
          <motion.div className="absolute inset-0" style={reduceMotion ? undefined : { x: farX, y: farShiftY }}>
            <StarField count={110} maxTop={80} seed={1} />
          </motion.div>
        </motion.div>
        <motion.div className="absolute inset-0" style={reduceMotion ? undefined : { y: nearY }}>
          <motion.div className="absolute inset-0" style={reduceMotion ? undefined : { x: nearX, y: nearShiftY }}>
            <StarField count={28} maxTop={72} seed={7} />
          </motion.div>
        </motion.div>

        <motion.div
          className="relative z-10 flex flex-1 flex-col"
          style={reduceMotion ? undefined : { y: contentY, opacity: contentOpacity }}
        >
          {/* Bottom padding keeps the copy above the planet */}
          <AnimatedHero className="flex flex-1 flex-col items-center justify-center px-6 pb-36 pt-16 text-center sm:pb-44">
            <div className="flex flex-col items-center">
              <AnimatedHeroElement>
                {/* Value statement as the headline; the navbar already carries the brand name */}
                <h1 className="mx-auto max-w-4xl text-[2.5rem] font-light leading-[1.05] tracking-tight sm:text-6xl md:text-7xl">
                  Break free from
                  <br />
                  the ordinary.
                </h1>
              </AnimatedHeroElement>

              <AnimatedHeroElement>
                <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-white/60 sm:mt-6 sm:text-lg">
                  Plan your day, finish your tasks and keep your streak alive. ZeroGravity brings your goals, quizzes
                  and courses into one place.
                </p>
              </AnimatedHeroElement>

              <AnimatedHeroElement>
                <div className="mt-8 flex min-h-11 w-full flex-row items-center justify-center gap-2.5 sm:mt-10 sm:gap-3">
                  {!isLoading &&
                    (isLoggedIn ? (
                      <>
                        <Link href="/dashboard" className={`${primaryButton} max-sm:px-4`}>
                          Go to dashboard
                          <ArrowRight size={16} className={buttonArrow} />
                        </Link>
                        <Link href="/profile" className={`${secondaryButton} max-sm:px-4`}>
                          My profile
                        </Link>
                      </>
                    ) : (
                      <>
                        <Link href="/signup" className={`${primaryButton} max-sm:px-4`}>
                          Start for free
                          <ArrowRight size={16} className={buttonArrow} />
                        </Link>
                        <Link href="/login" className={`${secondaryButton} max-sm:px-4`}>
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
                <form onSubmit={handleQuizJoin} className="mt-8 flex items-center gap-3 text-[13px] sm:text-sm">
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
            </div>
          </AnimatedHero>
        </motion.div>

        {/* Planet rising at the bottom of the hero, a little further as you scroll */}
        <motion.div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-48"
          style={reduceMotion ? undefined : { y: planetY }}
          aria-hidden
        >
          <PlanetHorizon />
        </motion.div>

        {/* On the planet's surface: the way down to the product */}
        <div className="absolute inset-x-0 bottom-8 z-10 flex justify-center sm:bottom-10">
          <button
            type="button"
            onClick={() =>
              document.getElementById("features")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" })
            }
            className="flex flex-col items-center gap-1 text-[13px] text-white/60 sm:text-sm transition-colors hover:text-white"
          >
            See how it works
            <motion.span
              animate={reduceMotion ? undefined : { y: [0, 5, 0] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
            >
              <ChevronDown size={18} />
            </motion.span>
          </button>
        </div>
      </div>
    </section>
  );
}
