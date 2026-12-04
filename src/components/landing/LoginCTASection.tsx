"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { AnimatedCTA } from "@/components/AnimatedSection";
import { PlanetHorizon, StarField } from "@/components/space/SpaceScene";
import { PromoGiftButton, PromoModal, usePromo } from "./PromoModal";
import { buttonArrow, primaryButton, spaceCard } from "./HeroSection";

export default function LoginCTASection() {
  const promo = usePromo();
  const [showPromo, setShowPromo] = useState(false);

  return (
    <section className="bg-[#f7f7f8] px-3 pb-3 dark:bg-[#0a0a0a]">
      <AnimatedCTA className={`${spaceCard} px-6 pt-20 pb-44 text-center sm:pt-28 sm:pb-52`}>
        <StarField count={80} maxTop={70} seed={2} />

        <div className="relative z-10 mx-auto max-w-2xl">
          <h2 className="text-4xl font-light tracking-tight sm:text-5xl md:text-6xl">Ready to break free?</h2>
          <p className="mx-auto mt-5 max-w-lg text-base leading-relaxed text-white/60 sm:text-lg">
            Transcend the ordinary and reach extraordinary goals. ZeroGravity is live and waiting for you.
          </p>

          <div className="mt-10 flex items-center justify-center gap-4">
            {promo.available && (
              <PromoGiftButton onClick={() => setShowPromo(true)} className="h-9 w-9 text-white" />
            )}
            <Link href="/signup" className={primaryButton}>
              Start for free
              <ArrowRight size={16} className={buttonArrow} />
            </Link>
          </div>
          <p className="mt-4 text-xs text-white/40">Free to use. No credit card needed.</p>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-48" aria-hidden>
          <PlanetHorizon />
        </div>
      </AnimatedCTA>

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
