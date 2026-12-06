import type { Metadata } from "next";

/** The one public address of the site. Canonical links, the sitemap and robots.txt all use it. */
export const SITE_URL = "https://zerogravity.aman-raj.me";
export const SITE_NAME = "zeroGravity";

type PageMetaOptions = {
  title: string;
  description: string;
  /** Route path, e.g. "/about". Used as the canonical URL for public pages. */
  path: string;
  /** Public pages anyone can open. Signed-in pages stay out of search results. */
  indexable?: boolean;
};

/**
 * Metadata for a route's layout.
 *
 * The title is an object with its own template on purpose: in Next.js a plain
 * string title drops the parent's "%s | zeroGravity" template for every child
 * route, which is why pages under /dashboard showed bare titles like "Quizzes".
 */
export function pageMetadata({
  title,
  description,
  path,
  indexable = false,
}: PageMetaOptions): Metadata {
  const base: Metadata = {
    title: { default: title, template: `%s | ${SITE_NAME}` },
    description,
  };

  if (!indexable) {
    return {
      ...base,
      robots: { index: false, follow: false },
      alternates: { canonical: null },
    };
  }

  const fullTitle = `${title} | ${SITE_NAME}`;
  return {
    ...base,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "en_US",
      siteName: SITE_NAME,
      url: path,
      title: fullTitle,
      description,
      images: ["/opengraph-image"],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
    },
  };
}
