import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageMetadata } from "@/config/site";
import GuideView from "@/components/help/GuideView";
import { GUIDES, guideBySlug } from "@/components/help/guides";

type Props = { params: Promise<{ guide: string }> };

export const generateStaticParams = () => GUIDES.map((g) => ({ guide: g.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = guideBySlug((await params).guide);
  if (!guide) return {};
  return pageMetadata({
    title: `${guide.title} guide`,
    description: `${guide.summary}. ${guide.steps.map((s) => s.title).join(", ")}.`,
    path: `/help/${guide.slug}`,
    indexable: true,
  });
}

export default async function GuidePage({ params }: Props) {
  const { guide } = await params;
  if (!guideBySlug(guide)) notFound();
  return <GuideView slug={guide} />;
}
