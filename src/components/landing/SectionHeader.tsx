import { AnimatedSection } from "@/components/AnimatedSection";

interface SectionHeaderProps {
  title: React.ReactNode;
  description: string;
}

/** Title on the left, a short description on the right (stacked on mobile). */
export default function SectionHeader({ title, description }: SectionHeaderProps) {
  return (
    <AnimatedSection className="mb-10 sm:mb-14 flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-8">
      <h2 className="text-2xl leading-tight sm:text-4xl font-light tracking-tight text-gray-900 dark:text-white">{title}</h2>
      <p className="max-w-sm text-sm sm:text-base leading-relaxed text-gray-500 dark:text-gray-400">{description}</p>
    </AnimatedSection>
  );
}
