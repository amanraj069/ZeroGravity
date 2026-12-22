import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Providers from "@/components/Providers";
import AppLayout from "@/components/AppLayout";
import ScrollRestoration from "@/components/ScrollRestoration";
import ChunkErrorRecovery from "@/components/ChunkErrorRecovery";
import { SITE_NAME, SITE_URL } from "@/config/site";
import { SIDEBAR_BOOT_SCRIPT } from "@/lib/sidebarBoot";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: "zeroGravity - Goals without gravity",
    template: `%s | ${SITE_NAME}`,
  },
  description: "zeroGravity helps students plan goals, track daily tasks, keep study streaks and practise with quizzes, all in one place.",
  alternates: { canonical: "/" },
  keywords: ["education", "goals", "quizzes", "students", "learning", "zeroGravity", "academic", "study planner"],
  authors: [{ name: "Aman Raj" }],
  creator: "Aman Raj",
  publisher: "Aman Raj",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    title: "zeroGravity - Goals without gravity",
    description: "Plan goals, track daily tasks, keep study streaks and practise with quizzes, all in one place.",
    url: "/",
    siteName: SITE_NAME,
  },
  twitter: {
    card: "summary_large_image",
    title: "zeroGravity - Goals without gravity",
    description: "Plan goals, track daily tasks, keep study streaks and practise with quizzes, all in one place.",
    creator: "@zeroGravity",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Get Google Client ID from environment variables
const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

if (!googleClientId) {
  console.error(
    "WARNING: NEXT_PUBLIC_GOOGLE_CLIENT_ID is not set in environment variables. Google OAuth will not work.",
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* The app has its own dark mode. This tells the Dark Reader extension to leave the page
            alone: it rewrites icon attributes before React loads, which breaks hydration (and
            would theme an already dark page twice). It must be in the first HTML, so not metadata. */}
        <meta name="darkreader-lock" />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
        suppressHydrationWarning
      >
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  const savedTheme = localStorage.getItem('theme');
                  if (savedTheme === 'light' || savedTheme === 'dark') {
                    if (savedTheme === 'dark') {
                      document.documentElement.classList.add('dark');
                      document.documentElement.style.colorScheme = 'dark';
                      document.documentElement.style.backgroundColor = '#0a0a0a';
                      document.body.style.backgroundColor = '#0a0a0a';
                      document.documentElement.style.setProperty('--scrollbar-thumb', 'rgba(75, 85, 99, 0.4)');
                    } else {
                      document.documentElement.classList.remove('dark');
                      document.documentElement.style.colorScheme = 'light';
                      document.documentElement.style.backgroundColor = '#f9fafb';
                      document.body.style.backgroundColor = '#f9fafb';
                      document.documentElement.style.setProperty('--scrollbar-thumb', 'rgba(156, 163, 175, 0.3)');
                    }
                  } else {
                    // Default to dark theme if nothing is stored
                    document.documentElement.classList.add('dark');
                    document.documentElement.style.colorScheme = 'dark';
                    document.documentElement.style.backgroundColor = '#0a0a0a';
                    document.body.style.backgroundColor = '#0a0a0a';
                    document.documentElement.style.setProperty('--scrollbar-thumb', 'rgba(75, 85, 99, 0.4)');
                    localStorage.setItem('theme', 'dark');
                  }
                } catch (e) {
                  // If localStorage fails, default to dark
                  document.documentElement.classList.add('dark');
                  document.documentElement.style.colorScheme = 'dark';
                  document.documentElement.style.backgroundColor = '#0a0a0a';
                  document.body.style.backgroundColor = '#0a0a0a';
                  document.documentElement.style.setProperty('--scrollbar-thumb', 'rgba(75, 85, 99, 0.4)');
                }
              })();
            `,
          }}
        />
        <script dangerouslySetInnerHTML={{ __html: SIDEBAR_BOOT_SCRIPT }} />
        <Providers googleClientId={googleClientId}>
          <ScrollRestoration />
          <ChunkErrorRecovery />
          <AppLayout>{children}</AppLayout>
        </Providers>
      </body>
    </html>
  );
}
