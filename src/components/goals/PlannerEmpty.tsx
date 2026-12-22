import type { ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { btnPrimary, btnSecondary, emptyTitle } from "@/lib/ui";

/**
 * The illustrated "nothing here" panel of Tasks & goals. Both tabs use it, so they always offer the
 * same two ways to start: add one by hand, or have AI plan it.
 */
export default function PlannerEmpty({
  image,
  title,
  createLabel,
  onCreate,
  onPlan,
  formOpen,
  children,
}: {
  image: string;
  title: string;
  createLabel: string;
  onCreate: () => void;
  onPlan: () => void;
  /** The add form is already on screen above: no need to offer it again */
  formOpen: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="relative flex min-h-[calc(100dvh-320px)] flex-col items-center justify-center rounded-xl bg-white px-4 py-12 text-center shadow-sm dark:bg-surface">
      {children}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image}
        alt=""
        draggable={false}
        className="mx-auto mb-4 h-auto w-full max-w-[240px] object-contain sm:max-w-[320px]"
      />
      <h3 className={emptyTitle}>{title}</h3>
      {!formOpen && (
        <div data-tour="empty-actions" className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button onClick={onCreate} className={btnPrimary}>
            {createLabel}
          </button>
          <button onClick={onPlan} className={btnSecondary}>
            <Sparkles className="h-4 w-4" />
            Plan with AI
          </button>
        </div>
      )}
    </div>
  );
}
