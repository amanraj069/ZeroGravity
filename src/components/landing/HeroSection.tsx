"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { ArrowRight, ChevronDown } from "lucide-react";
import { AnimatedHero, AnimatedHeroElement } from "@/components/AnimatedSection";
import { PlanetHorizon, StarField } from "@/components/space/SpaceScene";
import { useAuth } from "@/contexts/AuthContext";
import { useFinePointer } from "@/hooks/useFinePointer";
import { buttonArrow, primaryButton, spaceCard } from "./styles";

// The space card is dark in both themes (same as the login brand panel), so these never change with the theme.
const secondaryButton =
  "inline-flex h-10 items-center justify-center whitespace-nowrap rounded-lg border border-white/15 bg-white/[0.04] px-4 text-[13px] font-medium sm:h-11 sm:px-6 sm:text-sm text-white transition-all hover:bg-white/[0.08] active:scale-[0.98]";
// Phones: both buttons are 44px tall for a thumb, and the main one takes the room that is left,
// so the pair spans the same width as the quiz field under it
const phonePrimary = "max-sm:h-11 max-sm:flex-1 max-sm:text-sm";
const phoneSecondary = "max-sm:h-11 max-sm:px-5 max-sm:text-sm";

export default function HeroSection() {
  const { isLoggedIn, isLoading } = useAuth();
  const [quizCode, setQuizCode] = useState("");
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  // The scroll effects below are worked out in script, a frame behind the page. With a mouse
  // or trackpad that reads as depth; under a finger the page moves first and the layers catch
  // up, which shows as a shake. So touch screens get the scene still.
  const fine = useFinePointer();
  const parallax = fine && !reduceMotion;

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
    <section className="bg-panel px-3 pt-3 dark:bg-[#0a0a0a]">
      {/* svh, not dvh: the card must not change height when a phone's address bar slides away
          mid-scroll. Phones leave 12px under it too, so the whole card shows on the first screen. */}
      <div
        ref={heroRef}
        onPointerMove={onPointerMove}
        onPointerLeave={() => {
          px.set(0);
          py.set(0);
        }}
        className={`${spaceCard} flex min-h-[calc(100svh-5rem)] flex-col sm:min-h-[calc(100svh-4.75rem)]`}
      >
        {/* Far stars, then near stars: each layer drifts at its own pace */}
        {/* Phones keep about a third of the stars: the card is narrow, and more would crowd the words */}
        <motion.div className="absolute inset-0" style={parallax ? { y: farY } : undefined}>
          <motion.div className="absolute inset-0" style={parallax ? { x: farX, y: farShiftY } : undefined}>
            <StarField count={110} maxTop={80} seed={1} className="max-sm:[&>span:nth-child(n+40)]:hidden" />
          </motion.div>
        </motion.div>
        <motion.div className="absolute inset-0" style={parallax ? { y: nearY } : undefined}>
          <motion.div className="absolute inset-0" style={parallax ? { x: nearX, y: nearShiftY } : undefined}>
            <StarField count={28} maxTop={72} seed={7} className="max-sm:[&>span:nth-child(n+11)]:hidden" />
          </motion.div>
        </motion.div>

        <motion.div
          className="relative z-10 flex flex-1 flex-col"
          style={parallax ? { y: contentY, opacity: contentOpacity } : undefined}
        >
          {/* Bottom padding keeps the copy above the planet */}
          <AnimatedHero className="flex flex-1 flex-col items-center justify-center px-5 pb-44 pt-12 text-center sm:px-6 sm:pt-16">
            <div className="flex w-full flex-col items-center">
              <AnimatedHeroElement>
                {/* Value statement as the headline; the navbar already carries the brand name */}
                <h1 className="mx-auto max-w-4xl text-[clamp(2.25rem,10.4vw,2.75rem)] font-light leading-[1.05] tracking-tight sm:text-6xl md:text-7xl">
                  Break free from
                  <br />
                  the ordinary.
                </h1>
              </AnimatedHeroElement>

              <AnimatedHeroElement>
                <p className="mx-auto mt-4 max-w-[21rem] text-[15px] leading-relaxed text-white/60 sm:mt-6 sm:max-w-xl sm:text-lg">
                  Plan your day, finish your tasks and keep your streak alive. ZeroGravity brings your goals, quizzes
                  and courses into one place.
                </p>
              </AnimatedHeroElement>

              <AnimatedHeroElement className="w-full">
                <div className="mx-auto mt-7 flex min-h-11 w-full max-w-[21rem] flex-row items-center justify-center gap-2.5 sm:mt-10 sm:max-w-none sm:gap-3">
                  {!isLoading &&
                    (isLoggedIn ? (
                      <>
                        <Link href="/dashboard" className={`${primaryButton} ${phonePrimary}`}>
                          Go to dashboard
                          <ArrowRight size={16} className={buttonArrow} />
                        </Link>
                        <Link href="/profile" className={`${secondaryButton} ${phoneSecondary}`}>
                          My profile
                        </Link>
                      </>
                    ) : (
                      <>
                        <Link href="/signup" className={`${primaryButton} ${phonePrimary}`}>
                          Start for free
                          <ArrowRight size={16} className={buttonArrow} />
                        </Link>
                        <Link href="/login" className={`${secondaryButton} ${phoneSecondary}`}>
                          Log in
                        </Link>
                      </>
                    ))}
                </div>
                {!isLoading && !isLoggedIn && (
                  <p className="mt-4 text-xs text-white/40">Free to use. No credit card needed.</p>
                )}
              </AnimatedHeroElement>

              <AnimatedHeroElement className="w-full">
                {/* Phones: the same width as the buttons, so the right edges line up */}
                <form
                  onSubmit={handleQuizJoin}
                  className="mx-auto mt-7 flex w-full max-w-[21rem] items-center justify-center gap-3 text-[13px] sm:mt-8 sm:max-w-none sm:text-sm"
                >
                  <label htmlFor="quiz-code" className="shrink-0 text-white/50">
                    Joining a quiz?
                  </label>
                  <div className="flex h-11 min-w-0 flex-1 items-center rounded-lg border border-white/15 bg-white/[0.04] pl-3.5 pr-1.5 transition-colors focus-within:border-white/40 sm:h-9 sm:flex-none sm:pl-3 sm:pr-1">
                    <input
                      id="quiz-code"
                      type="text"
                      placeholder="Code"
                      value={quizCode}
                      onChange={(e) => setQuizCode(e.target.value.toUpperCase())}
                      maxLength={6}
                      // 16px on phones: iPhones zoom the page in when a smaller field takes focus
                      className="w-full min-w-0 flex-1 !bg-transparent text-base uppercase tracking-widest !text-white placeholder:normal-case placeholder:tracking-normal placeholder:!text-white/40 outline-none sm:w-20 sm:flex-none sm:text-sm"
                    />
                    <button
                      type="submit"
                      disabled={!quizCode.trim()}
                      aria-label="Join quiz"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white text-gray-900 transition-all active:scale-90 disabled:opacity-30 sm:h-7 sm:w-7"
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
          style={parallax ? { y: planetY } : undefined}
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
