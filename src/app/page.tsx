"use client";

import HeroSection from "@/components/landing/HeroSection";
import HighlightsSection from "@/components/landing/HighlightsSection";
import FeaturesSection from "@/components/landing/FeaturesSection";
import FAQSection from "@/components/landing/FAQSection";
import LoginCTASection from "@/components/landing/LoginCTASection";
import { useAuth } from "@/contexts/AuthContext";

export default function Home() {
  const { isLoggedIn, isLoading } = useAuth();

  return (
    <div className="bg-[#f7f7f8] dark:bg-[#0a0a0a]">
      <div className="relative">
        <HeroSection />
        <HighlightsSection />
        <FeaturesSection />
        <FAQSection />
        {!isLoading && !isLoggedIn && <LoginCTASection />}
      </div>
    </div>
  );
}
