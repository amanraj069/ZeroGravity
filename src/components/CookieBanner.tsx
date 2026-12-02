"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Cookie, X } from "lucide-react";

export default function CookieBanner() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Check if the user has already set a preference
    const preference = localStorage.getItem("cookie-preference");
    if (!preference) {
      setIsVisible(true);
    }
  }, []);

  const handleAcceptAll = () => {
    localStorage.setItem("cookie-preference", "all");
    setIsVisible(false);
  };

  const handleAcceptNecessary = () => {
    localStorage.setItem("cookie-preference", "necessary");
    setIsVisible(false);
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ y: 200, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 200, opacity: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="fixed bottom-4 left-[calc(var(--shell-left)+1rem)] right-4 z-50 flex justify-center pointer-events-none"
        >
          <div className="pointer-events-auto relative w-full max-w-2xl rounded-2xl border border-gray-200 bg-white p-4 shadow-2xl dark:border-white/10 dark:bg-[#18181b] sm:p-5">
            <button
              onClick={handleAcceptNecessary}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/10 dark:hover:text-white"
              aria-label="Close and accept necessary"
            >
              <X size={16} />
            </button>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
              <div className="flex items-start gap-3 pr-8 sm:pr-0">
                <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-700 dark:bg-white/[0.06] dark:text-gray-300 sm:flex">
                  <Cookie size={17} strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white">We value your privacy</h3>
                  <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-400">
                    We use cookies to improve your experience.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2 sm:mr-8">
                <button
                  onClick={handleAcceptNecessary}
                  className="h-9 flex-1 rounded-lg border border-gray-200 px-4 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/[0.05] sm:flex-none"
                >
                  Necessary
                </button>
                <button
                  onClick={handleAcceptAll}
                  className="h-9 flex-1 rounded-lg bg-gray-900 px-4 text-sm font-medium text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100 sm:flex-none"
                >
                  Accept all
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
