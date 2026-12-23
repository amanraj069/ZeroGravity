"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { AnimatedCTA } from "@/components/AnimatedSection";
import { PlanetHorizon, StarField } from "@/components/space/SpaceScene";
import { useFinePointer } from "@/hooks/useFinePointer";
import { PromoGiftButton, PromoModal, usePromo } from "./PromoModal";
import { buttonArrow, landingContainer, primaryButton, spaceCard } from "./styles";

/**
 * The space card again, closing the page the way the hero opens it. As it scrolls through the
 * view the stars drift one way and the planet rises the other, so the card has depth.
 */
export default function LoginCTASection() {
  const promo = usePromo();
  const [showPromo, setShowPromo] = useState(false);
  const reduce = useReducedMotion();
  // Scroll-linked movement only with a mouse or trackpad; under a finger it trails the page
  // and shakes (see HeroSection)
  const fine = useFinePointer();
  const parallax = fine && !reduce;
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const starsY = useTransform(scrollYProgress, [0, 1], [-40, 40]);
  const planetY = useTransform(scrollYProgress, [0, 0.6], [70, 0]);

  return (
    <section className="px-3 pb-3">
      <div ref={ref}>
        <AnimatedCTA className={`${spaceCard} px-6 pt-20 pb-44 text-center sm:pt-28 sm:pb-52`}>
          <motion.div className="absolute inset-0" style={parallax ? { y: starsY } : undefined}>
            <StarField count={80} maxTop={70} seed={2} />
          </motion.div>

          <div className={`${landingContainer} relative z-10 max-w-2xl`}>
            <h2 className="text-[26px] font-light tracking-tight sm:text-5xl md:text-6xl">Ready to break free?</h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-white/60 sm:mt-5 sm:text-lg">
              Your first streak is one task away. Make an account, plan today and tick something off.
            </p>

            <div className="mt-7 flex items-center sm:mt-10 justify-center gap-4">
              {promo.available && <PromoGiftButton onClick={() => setShowPromo(true)} className="h-9 w-9 text-white" />}
              <Link href="/signup" className={primaryButton}>
                Start for free
                <ArrowRight size={16} className={buttonArrow} />
              </Link>
            </div>
            <p className="mt-4 text-xs text-white/40">Free to use. No credit card needed.</p>
          </div>

          <motion.div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-48"
            style={parallax ? { y: planetY } : undefined}
            aria-hidden
          >
            <PlanetHorizon />
          </motion.div>
        </AnimatedCTA>
      </div>

      <PromoModal
        open={showPromo}
        onClose={() => setShowPromo(false)}
        count={promo.count}
        claiming={promo.claiming}
        onClaim={promo.claim}
        lifetime
      />
    </section>
  );
}
