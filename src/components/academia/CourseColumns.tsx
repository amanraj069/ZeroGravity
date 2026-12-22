"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

/** Where the add tile goes: under the shorter column, or below both when they end level */
type Spot = "left" | "right" | "below";

/** The slimmest the tile gets in a column (min-h-10), with the gap above it (gap-4) */
const TILE_ROOM = 40 + 16;

/**
 * The spot where both columns end level with the least change. A tile fills any room of TILE_ROOM or
 * more by itself. With less than that, an open card stretches by the few pixels missing, so spots
 * that would need a closed card to stretch come last.
 */
function bestSpot(left: number, right: number, leftOpen: boolean, rightOpen: boolean): Spot {
  const spots: { spot: Spot; stretch: number; possible: boolean }[] = [
    { spot: "below", stretch: Math.abs(left - right), possible: left < right ? leftOpen : rightOpen },
    { spot: "right", stretch: Math.max(0, right + TILE_ROOM - left), possible: leftOpen },
    { spot: "left", stretch: Math.max(0, left + TILE_ROOM - right), possible: rightOpen },
  ];
  const cost = (s: (typeof spots)[number]) => {
    if (s.stretch < 1) return 0;
    return s.stretch + (s.possible ? 0 : 1000);
  };
  return spots.reduce((best, s) => (cost(s) < cost(best) ? s : best)).spot;
}

export interface CourseCard {
  id: string;
  /** Showing its details or its form */
  open: boolean;
  card: ReactNode;
}

/**
 * A semester's courses, two columns from md up. Each column grows on its own, so opening a course
 * only pushes down the ones under it: the course beside it keeps its size and leaves no gap. The add
 * tile takes the room left at the end, so both columns finish on one line.
 */
export default function CourseColumns({
  courses,
  tile,
}: {
  courses: CourseCard[];
  /** The add tile, given the classes that size it; left out while the add form is open */
  tile?: (className: string) => ReactNode;
}) {
  const [twoColumns, setTwoColumns] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches,
  );
  const [spot, setSpot] = useState<Spot>(courses.length % 2 ? "right" : "below");
  const gridRef = useRef<HTMLDivElement>(null);
  const stackRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setTwoColumns(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const columns = [courses.filter((_, i) => i % 2 === 0), courses.filter((_, i) => i % 2 === 1)];
  const leftOpen = columns[0].some((c) => c.open);
  const rightOpen = columns[1].some((c) => c.open);

  const place = useCallback(() => {
    const grid = gridRef.current;
    if (!grid) return;
    // Their own heights, before either is stretched to match the other
    grid.style.alignItems = "start";
    const [left, right] = stackRefs.current.map((el) => el?.getBoundingClientRect().height ?? 0);
    grid.style.alignItems = "";
    setSpot(bestSpot(left, right, leftOpen, rightOpen));
  }, [leftOpen, rightOpen]);

  // Before every paint, so the tile is never seen in the wrong place
  useLayoutEffect(place);

  // Text wrapping differently in a resized window, or the form's text box dragged taller
  useEffect(() => {
    if (!twoColumns || !gridRef.current) return;
    const observer = new ResizeObserver(place);
    observer.observe(gridRef.current);
    return () => observer.disconnect();
  }, [twoColumns, place]);

  if (!twoColumns) {
    return (
      <div className="flex flex-col gap-3 sm:gap-4">
        {courses.map((c) => (
          <div key={c.id}>{c.card}</div>
        ))}
        {tile?.("h-[104px] shrink-0")}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div ref={gridRef} className="grid grid-cols-2 gap-4">
        {columns.map((column, i) => {
          const hasTile = !!tile && spot === (i === 0 ? "left" : "right");
          return (
            <div key={i} className="flex min-w-0 flex-col gap-4">
              <div
                ref={(el) => {
                  stackRefs.current[i] = el;
                }}
                className={`flex flex-col gap-4 ${tile && !hasTile ? "flex-1" : ""}`}
              >
                {column.map((c) => (
                  <div key={c.id} className={c.open ? "grid grow" : ""}>
                    {c.card}
                  </div>
                ))}
              </div>
              {hasTile && tile("min-h-10 flex-1")}
            </div>
          );
        })}
      </div>
      {spot === "below" && tile?.("h-14")}
    </div>
  );
}
