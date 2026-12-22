import { useCallback, useEffect, useRef, useState } from "react";
import { dailyTasksService, type CoveredDay } from "@/services/dailyTasksService";

/**
 * The days, from today on, that a Future Voyager covers. Kept up to date with the user's tasks:
 * anything that changes them fires `streak-updated`. Empty until loaded, and when loading fails.
 */
export function useCoveredDays(enabled: boolean): CoveredDay[] {
  const [days, setDays] = useState<CoveredDay[]>([]);
  const request = useRef(0);

  const load = useCallback(async () => {
    const id = ++request.current;
    try {
      const loaded = await dailyTasksService.getCoveredDays();
      if (id === request.current) setDays(loaded);
    } catch {
      // Without them the page works as before, and new tasks still join the pass on the server
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    load();
    window.addEventListener("streak-updated", load);
    return () => window.removeEventListener("streak-updated", load);
  }, [enabled, load]);

  return days;
}
