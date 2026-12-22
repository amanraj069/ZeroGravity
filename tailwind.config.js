/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  darkMode: "class",
  theme: {
    extend: {
      // The press effect in globals.css animates the standalone `scale` property; add it to the
      // transition presets so buttons using transition / transition-colors / transition-transform ease it too.
      transitionProperty: {
        DEFAULT:
          "color, background-color, border-color, text-decoration-color, fill, stroke, opacity, box-shadow, transform, filter, backdrop-filter, scale",
        colors: "color, background-color, border-color, text-decoration-color, fill, stroke, scale",
        transform: "transform, scale",
      },
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        // What the app is built from, back to front: the frame and sidebar, the page, the cards
        // and pop-ups on it, a control or hover on a card, and the strongest fill. Each theme sets
        // its own values (globals.css), a clear step apart, so sections can be told from each other.
        canvas: "rgb(var(--canvas) / <alpha-value>)",
        panel: "rgb(var(--panel) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        raised: "rgb(var(--raised) / <alpha-value>)",
        high: "rgb(var(--high) / <alpha-value>)",
        // The dim behind a pop-up
        scrim: "var(--scrim)",
        // 50-200 are the light fills and lines. 300-950 are neutral, with no blue cast: they
        // are the text, borders and hovers of dark mode.
        gray: {
          50: "#f7f8fa",
          100: "#eff0f3",
          200: "#e0e2e7",
          300: "#d4d4d4",
          400: "#a3a3a3",
          500: "#737373",
          600: "#525252",
          700: "#333333",
          800: "#262626",
          900: "#131313",
          950: "#0c0c0c",
        },
        light: {
          bg: "#ffffff",
          surface: "#f9fafb",
          card: "#ffffff",
          border: "#e5e7eb",
          hover: "#f3f4f6",
          muted: "#6b7280",
        },
        dark: {
          bg: "#0c0c0c",
          surface: "#131313",
          card: "#1a1a1a",
          border: "#252525",
          hover: "#303030",
          muted: "#a3a3a3",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        chart: {
          1: "hsl(var(--chart-1))",
          2: "hsl(var(--chart-2))",
          3: "hsl(var(--chart-3))",
          4: "hsl(var(--chart-4))",
          5: "hsl(var(--chart-5))",
        },
      },
      // Menus and pop-ups. Deeper in dark mode, where a light shadow can't be seen (globals.css).
      boxShadow: {
        xl: "var(--shadow-menu)",
        "2xl": "var(--shadow-dialog)",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [require("tailwindcss-animate"), require("@tailwindcss/typography")],
};
