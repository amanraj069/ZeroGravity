"use client";

import "@theme-toggles/react/css/Classic.css";
import { Classic } from "@theme-toggles/react";
import { useTheme } from "@/contexts/ThemeContext";
import type { ComponentType } from "react";

interface ClassicProps {
  duration: number;
  toggled: boolean;
  toggle: () => void;
  className?: string;
  style?: React.CSSProperties;
}

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  // Type assertion to work around React 19 type incompatibility with @theme-toggles/react
  const ClassicComponent = Classic as unknown as ComponentType<ClassicProps>;

  return (
    <div className="flex items-center" suppressHydrationWarning>
      <ClassicComponent
        duration={750}
        toggled={isDark}
        toggle={toggleTheme}
        // A touch larger on phones, to match the rest of the phone top bar
        className="text-[1.75rem] text-black dark:text-white sm:text-[1.5rem]"
      />
    </div>
  );
}

