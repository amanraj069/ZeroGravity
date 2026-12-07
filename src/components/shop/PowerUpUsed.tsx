"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { modalButtonPrimary, useModalClose } from "@/components/ui/Modal";
import { FutureVoyagerArt, TimeTravelTicketArt } from "@/components/shop/PowerUpArt";

/** What a popup shows once its power-ups have been used */
export interface PowerUpUseResult {
  /** How many were used (the popup's title says ticket or tickets) */
  count: number;
  /** e.g. "Dec 5 bridged" */
  title: string;
  /** What that did, e.g. "Your streak is now 12 days." */
  detail: string;
  /** e.g. "2 tickets left" */
  left: string;
}

const PICKER_FADE_MS = 160;

/**
 * A popup's body: the picker (`children`) until `result` arrives, then the "used" moment in its
 * place. The change happens inside the same popup: the picker fades out, the box keeps the
 * picker's height so nothing jumps, and the used moment plays where the picker was.
 */
export function PowerUpUseBody({
  kind,
  result,
  onDone,
  children,
}: {
  kind: "timeTravelTicket" | "futureVoyager";
  result?: PowerUpUseResult | null;
  onDone: () => void;
  children: ReactNode;
}) {
  const picker = useRef<HTMLDivElement>(null);
  const pickerHeight = useRef<number | undefined>(undefined);
  // Follows `result` once the picker has faded out
  const [shown, setShown] = useState<PowerUpUseResult | null>(null);

  useLayoutEffect(() => {
    if (picker.current) pickerHeight.current = picker.current.offsetHeight;
  });
  useEffect(() => {
    if (!result) return setShown(null);
    const timer = setTimeout(() => setShown(result), PICKER_FADE_MS);
    return () => clearTimeout(timer);
  }, [result]);

  if (shown) return <PowerUpUsed kind={kind} result={shown} onDone={onDone} minHeight={pickerHeight.current} />;
  return (
    <div ref={picker} className={`transition-opacity duration-150 ${result ? "pointer-events-none opacity-0" : ""}`}>
      {children}
    </div>
  );
}

/**
 * The "used" moment: the plate arrives, a light runs round its rim (as when it was bought), its
 * stub tears off along the perforation and stays torn, then the result fades in. The motion is
 * in globals.css under `.pu-used`.
 */
function PowerUpUsed({
  kind,
  result,
  onDone,
  minHeight,
}: {
  kind: "timeTravelTicket" | "futureVoyager";
  result: PowerUpUseResult;
  onDone: () => void;
  /** The height of the picker this replaces */
  minHeight?: number;
}) {
  const Art = kind === "timeTravelTicket" ? TimeTravelTicketArt : FutureVoyagerArt;
  // Fades the popup out like its X does
  const close = useModalClose() ?? onDone;
  return (
    <div className="flex min-h-[330px] flex-col items-center justify-center px-5 py-8 text-center" style={{ minHeight }} role="status">
      <div className="pu-used w-[250px] max-w-full">
        <Art tearable className="h-auto w-full" />
      </div>
      <div className="pu-used-text">
        <h3 className="mt-5 text-xl font-semibold tracking-tight text-gray-900 dark:text-white">{result.title}</h3>
        <p className="mt-1.5 text-sm text-gray-500 dark:text-gray-400">{result.detail}</p>
        <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">{result.left}</p>
      </div>
      <button type="button" onClick={close} className={`${modalButtonPrimary} mt-6 w-full max-w-xs`}>
        Done
      </button>
    </div>
  );
}
