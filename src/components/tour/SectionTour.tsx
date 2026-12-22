"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useOverlayTurn } from "@/lib/overlayLock";
import { useNavigateTo } from "@/lib/useNavigateTo";
import Spotlight, { findTarget } from "./Spotlight";
import { afterTour, clearTourRequest, TOURS, type SectionTour as Section, type Stop } from "./tours";

/*
 * A section's own tour, on the section's own page. Asked for by the address (?tour=1), from Help &
 * support or from the end of another tour. Lives in the app shell, so every page has it.
 * The dashboard's is part of WelcomeTour.
 */

const LOOK_MS = 100;
const GIVE_UP_MS = 8000; // the page didn't load: show what there is, or nothing
const SETTLE_MS = 350; // the page's entrance finishes first

const sectionAt = (pathname: string) => TOURS.find((t) => t.id !== "dashboard" && t.href.split("?")[0] === pathname);

function SectionTourInner() {
  const pathname = usePathname() || "";
  const params = useSearchParams();
  const { isLoggedIn } = useAuth();
  const { navigate, navigatingTo } = useNavigateTo();
  const [section, setSection] = useState<Section | null>(null);
  const [stops, setStops] = useState<Stop[] | null>(null);

  const wanted = params.get("tour") === "1" && isLoggedIn ? sectionAt(pathname) : undefined;
  // One tour leads to the next: the turn is kept while the next page opens, so no other pop-up
  // comes between them
  const onTheWay = !!navigatingTo && /[?&]tour=1/.test(navigatingTo);
  const turn = useOverlayTurn("section-tour", !!section || !!wanted || onTheWay);

  useEffect(() => {
    if (!wanted) return;
    clearTourRequest();
    setStops(null);
    setSection(wanted);
  }, [wanted]);

  // Another page was opened (the back button, say): this tour was about the old one
  const here = useRef(pathname);
  useEffect(() => {
    if (here.current === pathname) return;
    here.current = pathname;
    setSection((s) => (s && s === sectionAt(pathname) ? s : null));
    setStops(null);
  }, [pathname]);

  // Starts once the page's content is there, so nothing moves under the light
  useEffect(() => {
    if (!section || stops || !turn) return;
    const since = Date.now();
    let settle: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      const firstTab = section.stops[0].tab;
      // Stops on another tab can't be checked yet; the spotlight passes over what it doesn't find
      const found = section.stops.filter((stop) => (stop.tab && stop.tab !== firstTab) || findTarget(stop));
      if (found.length > 0) setStops(found);
      else setSection(null);
    };
    const look = setInterval(() => {
      if (!document.querySelector(section.ready) && Date.now() - since < GIVE_UP_MS) return;
      clearInterval(look);
      settle = setTimeout(start, SETTLE_MS);
    }, LOOK_MS);
    return () => {
      clearInterval(look);
      clearTimeout(settle);
    };
  }, [section, stops, turn]);

  if (!section || !stops) return null;
  return (
    <Spotlight
      key={section.id}
      stops={stops}
      onward={afterTour(section.id)}
      onEnd={(goTo) => {
        setSection(null);
        setStops(null);
        if (goTo) navigate(goTo);
      }}
    />
  );
}

export default function SectionTour() {
  // Reading the address needs this boundary on pages that are built ahead of time
  return (
    <Suspense fallback={null}>
      <SectionTourInner />
    </Suspense>
  );
}
