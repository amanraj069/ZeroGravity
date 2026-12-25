"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardLayout } from "@/components/dashboard";
import TimeTravelModal from "@/components/shop/TimeTravelModal";
import FutureVoyagerModal from "@/components/shop/FutureVoyagerModal";
import type { PowerUpUseResult } from "@/components/shop/PowerUpUsed";
import { FutureVoyagerArt, TimeTravelTicketArt } from "@/components/shop/PowerUpArt";
import {
  Border, getShopItems, purchaseBorder, equipBorder,
  getPowerUpInventory, buyPowerUp, consumeTimeTravelTicket, consumeFutureVoyager,
  PowerUpInventory,
} from "@/services/shopService";
import { BorderPreview } from "@/components/borders";
import PageHeader from "@/components/PageHeader";
import { Check, ShoppingBag } from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import { btnPrimary } from "@/lib/ui";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import { showPointsPopup } from "@/components/PointsPopup";
import { useToast } from "@/contexts/ToastContext";
import ShopSkeleton, { ShopItemsSkeleton } from "./ShopSkeleton";

type PowerUpType = "timeTravelTicket" | "futureVoyager";

// "Dec 5" from a YYYY-MM-DD calendar day, read in UTC so no time zone moves it to the day before
const shortDay = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
};
const INVENTORY_FIELD = { timeTravelTicket: "timeTravelTickets", futureVoyager: "futureVoyagers" } as const;

/** The owned count. With `roll`, a change slides the old number out upwards and the new one in. */
function OwnedCount({ value, roll }: { value: number; roll: boolean }) {
  const [shown, setShown] = useState<{ value: number; previous: number | null }>({ value, previous: null });
  if (shown.value !== value) setShown({ value, previous: roll ? shown.value : null });
  return (
    <span className="pu-count">
      <span key={value} className={shown.previous !== null ? "pu-count-in" : "block"}>{value}</span>
      {shown.previous !== null && <span key={`was-${shown.previous}`} aria-hidden className="pu-count-out">{shown.previous}</span>}
    </span>
  );
}

export default function ShopPage() {
  const { user, isLoggedIn, isLoading: authLoading, refreshPoints } = useAuth();
  const router = useRouter();
  const [borders, setBorders] = useState<Border[]>([]);
  const [userPoints, setUserPoints] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [purchasing, setPurchasing] = useState<string | null>(null);
  const [equipping, setEquipping] = useState<string | null>(null);
  const [purchasedBorderId, setPurchasedBorderId] = useState<string | null>(null);
  // Frame preview that just got bought or equipped (plays a short pop)
  const [poppedBorderId, setPoppedBorderId] = useState<string | null>(null);
  // Buying a power-up: the rim light runs (`bought`), a copy flies to the owned count, which keeps
  // showing the old number (`heldCount`) until the copy lands and then rolls up (`received`)
  const [bought, setBought] = useState<PowerUpType | null>(null);
  const [heldCount, setHeldCount] = useState<{ type: PowerUpType; owned: number } | null>(null);
  const [received, setReceived] = useState<PowerUpType | null>(null);
  const artRefs = useRef<Record<PowerUpType, HTMLDivElement | null>>({ timeTravelTicket: null, futureVoyager: null });
  const chipRefs = useRef<Record<PowerUpType, HTMLDivElement | null>>({ timeTravelTicket: null, futureVoyager: null });
  const { showToast } = useToast();
  // Purchase / equip / use results show as toasts, so the page never shifts
  const notify = (m: { type: "success" | "error"; text: string }) => showToast(m.text, m.type);

  // Power-ups
  const [inventory, setInventory] = useState<PowerUpInventory | null>(null);
  const [buying, setBuying] = useState<string | null>(null);
  const [usingTicket, setUsingTicket] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [showVoyager, setShowVoyager] = useState(false);
  // What the last use did; while set, that popup shows its "used" moment instead of the picker
  const [ticketResult, setTicketResult] = useState<PowerUpUseResult | null>(null);
  const [voyagerResult, setVoyagerResult] = useState<PowerUpUseResult | null>(null);
  const [usingVoyager, setUsingVoyager] = useState(false);

  useEffect(() => {
    if (!authLoading && !isLoggedIn) router.push("/login");
    else if (isLoggedIn) { fetchShopItems(); fetchInventory(); }
  }, [isLoggedIn, authLoading, router]);


  const fetchShopItems = async () => {
    setLoading(true);
    setFailed(false);
    try {
      const d = await getShopItems();
      if (!d?.success) throw new Error();
      setBorders([...d.data.borders].sort((a, b) => a.price - b.price));
      setUserPoints(d.data.userPoints);
    } catch { setFailed(true); }
    finally { setLoading(false); }
  };
  const fetchInventory = async () => {
    const d = await getPowerUpInventory().catch(() => null);
    if (d?.success) {
      setInventory(d.data);
      setUserPoints(d.data.userPoints);
    }
  };

  const handlePurchase = async (borderId: string) => {
    setPurchasing(borderId);
    try {
      const r = await purchaseBorder(borderId);
      if (r?.success) { notify({ type: "success", text: r.message }); showPointsPopup(r.data?.pointsDeducted, { deduction: true }); setUserPoints(r.data?.newPoints ?? userPoints); setBorders(p => p.map(b => b.id === borderId ? { ...b, owned: true } : b)); setPurchasedBorderId(borderId); setPoppedBorderId(borderId); setTimeout(() => { setPurchasedBorderId(null); setPoppedBorderId(null); }, 2000); await refreshPoints(); }
      else notify({ type: "error", text: r?.message || "That didn't go through. Please try again." });
    } catch { notify({ type: "error", text: "Something went wrong. Please try again." }); } finally { setPurchasing(null); }
  };
  const handleEquip = async (borderId: string) => {
    setEquipping(borderId);
    try {
      const r = await equipBorder(borderId);
      if (r?.success) {
        setBorders(p => p.map(b => ({ ...b, equipped: b.id === borderId })));
        // Let the frame pop on its card for a moment, then show it on the profile
        setPoppedBorderId(borderId);
        await Promise.all([refreshPoints(), new Promise(res => setTimeout(res, 550))]);
        router.push("/profile");
      }
      else notify({ type: "error", text: r?.message || "That didn't go through. Please try again." });
    } catch { notify({ type: "error", text: "Something went wrong. Please try again." }); } finally { setEquipping(null); }
  };

  // Flies a copy of the artwork to its owned-count chip, which it bumps. Transform and opacity only, so it stays
  // smooth on slow devices; resolves straight away when motion is reduced.
  const flyToCount = (type: PowerUpType) =>
    new Promise<void>((resolve) => {
      const art = artRefs.current[type];
      const chip = chipRefs.current[type];
      const plate = art?.firstElementChild;
      const reduced =
        document.documentElement.classList.contains("reduce-motion") ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!art || !chip || !plate || reduced || typeof art.animate !== "function") return resolve();

      const from = art.getBoundingClientRect();
      const to = chip.getBoundingClientRect();
      const flyer = document.createElement("div");
      flyer.className = "pu-flyer";
      Object.assign(flyer.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
      const inner = document.createElement("div");
      inner.appendChild(plate.cloneNode(true));
      flyer.appendChild(inner);
      document.body.appendChild(flyer);

      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      const scale = Math.max(0.08, (to.height * 1.3) / from.height);
      const dip = from.height * 0.24;
      // A U: the copy sinks first, then swings up into the count. It leaves as the rim light
      // finishes its lap. Sideways travel starts slowly, so the drop reads as a drop.
      const timing = { duration: 640, delay: 220, fill: "both" as const };
      flyer.animate([{ transform: "translateX(0)" }, { transform: `translateX(${dx}px)` }], { ...timing, easing: "cubic-bezier(0.65, 0, 0.5, 1)" });
      const flight = inner.animate(
        [
          { offset: 0, transform: "translateY(0) scale(1)", opacity: 0, easing: "cubic-bezier(0.3, 0, 0.5, 1)" },
          { offset: 0.06, opacity: 1 },
          { offset: 0.36, transform: `translateY(${dip}px) scale(0.86)`, easing: "cubic-bezier(0.5, 0, 0.45, 1)" },
          { offset: 0.88, opacity: 1 },
          { offset: 1, transform: `translateY(${dy}px) scale(${scale})`, opacity: 0 },
        ],
        timing,
      );
      let landed = false;
      const land = () => {
        if (landed) return;
        landed = true;
        flyer.remove();
        resolve();
      };
      flight.onfinish = land;
      flight.oncancel = land;
      setTimeout(land, 1400); // a hidden tab can stall the animation; never leave the count waiting
    });

  const handleBuy = async (type: PowerUpType) => {
    setBuying(type);
    try {
      const field = INVENTORY_FIELD[type];
      const ownedBefore = inventory?.[field].owned ?? 0;
      const r = await buyPowerUp(type);
      if (r?.success) {
        notify({ type: "success", text: r.message });
        showPointsPopup(r.data?.pointsDeducted, { deduction: true });
        setUserPoints(r.data?.newPoints ?? userPoints);
        setHeldCount({ type, owned: ownedBefore });
        // The response already carries the new totals; the refetch below only confirms them
        setInventory((prev) => prev && r.data ? {
          ...prev,
          userPoints: r.data.newPoints,
          [field]: { ...prev[field], owned: r.data.owned, monthlyPurchased: r.data.monthlyPurchased ?? prev[field].monthlyPurchased },
        } : prev);
        refreshPoints();
        fetchInventory();

        setBought(type);
        await flyToCount(type);
        setBought(null);
        setHeldCount(null);
        setReceived(type);
        setTimeout(() => setReceived((current) => (current === type ? null : current)), 600);
      }
      else notify({ type: "error", text: r?.message || "That didn't go through. Please try again." });
    } catch { notify({ type: "error", text: "Something went wrong. Please try again." }); } finally { setBuying(null); }
  };

  // Uses one ticket per date, oldest first so each bridged day can join the streak
  const handleUseTickets = async (dates: string[]) => {
    if (dates.length === 0) return;
    setUsingTicket(true);
    const ownedBefore = inventory?.timeTravelTickets.owned ?? 0;

    const done: string[] = [];
    let coins = 0;
    let lastResult: Awaited<ReturnType<typeof consumeTimeTravelTicket>> = null;
    let error: string | null = null;
    try {
      for (const date of [...dates].sort((a, b) => a.localeCompare(b))) {
        const r = await consumeTimeTravelTicket(date);
        if (!r?.success) {
          // Name the day only when several were picked, e.g. "Apr 25: <reason>"
          const reason = r?.message || "That didn't go through. Please try again.";
          error = dates.length > 1 ? `${shortDay(date)}: ${reason}` : reason;
          break;
        }
        done.push(date);
        coins += r.data?.pointsAwarded || 0;
        lastResult = r;
      }
    } catch { error = "Something went wrong. Please try again."; }
    showPointsPopup(coins);

    if (done.length > 0) {
      // The popup stays open and shows the tickets being used
      const gap = lastResult?.data?.remainingGap || 0;
      const streakNow = lastResult?.data?.currentStreak || 0;
      const left = lastResult?.data?.ticketsRemaining ?? Math.max(0, ownedBefore - done.length);
      let detail: string;
      if (gap > 0) detail = `${gap} day${gap > 1 ? "s" : ""} still missing to connect to today.`;
      else if (streakNow > 0) detail = `Your streak is now ${streakNow} day${streakNow > 1 ? "s" : ""}.`;
      else detail = "Those days now count as complete.";
      setTicketResult({
        count: done.length,
        title: done.length === 1 ? `${shortDay(done[0])} bridged` : `${done.length} days bridged`,
        detail,
        left: `${left} ticket${left !== 1 ? "s" : ""} left`,
      });
      await refreshPoints();
      await fetchInventory();
      // Notify StreakIcon in navbar to refresh after data is up-to-date
      window.dispatchEvent(new Event("streak-updated"));
    }

    if (error) {
      const prefix = done.length > 0 ? `Bridged ${done.length} of ${dates.length} days. ` : "";
      notify({ type: "error", text: prefix + error });
    }
    setUsingTicket(false);
  };

  // Uses one pass per date, nearest first so each day can join the streak
  const handleUseVoyagers = async (dates: string[]) => {
    if (dates.length === 0) return;
    setUsingVoyager(true);
    const ownedBefore = inventory?.futureVoyagers.owned ?? 0;

    const done: string[] = [];
    let tasks = 0;
    let coins = 0;
    let lastResult: Awaited<ReturnType<typeof consumeFutureVoyager>> = null;
    let error: string | null = null;
    try {
      for (const date of [...dates].sort((a, b) => a.localeCompare(b))) {
        const r = await consumeFutureVoyager(date);
        if (!r?.success) {
          const reason = r?.message || "That didn't go through. Please try again.";
          error = dates.length > 1 ? `${shortDay(date)}: ${reason}` : reason;
          break;
        }
        done.push(date);
        tasks += r.data?.tasksMarked || 0;
        coins += r.data?.pointsAwarded || 0;
        lastResult = r;
      }
    } catch { error = "Something went wrong. Please try again."; }
    showPointsPopup(coins);

    if (done.length > 0) {
      const left = lastResult?.data?.voyagersRemaining ?? Math.max(0, ownedBefore - done.length);
      setVoyagerResult({
        count: done.length,
        title: done.length === 1 ? `${shortDay(done[0])} marked done` : `${done.length} days marked done`,
        detail: `${tasks} task${tasks !== 1 ? "s" : ""} completed ahead of time.`,
        left: `${left} pass${left !== 1 ? "es" : ""} left`,
      });
      await refreshPoints();
      await fetchInventory();
      window.dispatchEvent(new Event("streak-updated"));
    }

    if (error) {
      const prefix = done.length > 0 ? `Completed ${done.length} of ${dates.length} days. ` : "";
      notify({ type: "error", text: prefix + error });
    }
    setUsingVoyager(false);
  };

  if (authLoading || !isLoggedIn || !user) {
    return <ShopSkeleton />;
  }

  const tt = inventory?.timeTravelTickets;
  const fv = inventory?.futureVoyagers;
  const ownedShown = (type: PowerUpType) =>
    heldCount?.type === type ? heldCount.owned : inventory?.[INVENTORY_FIELD[type]].owned || 0;
  const buyLabel = (type: PowerUpType, item: typeof tt) => {
    if (buying === type) return "...";
    if ((item?.owned || 0) >= (item?.max || 7)) return `Max (${item?.max})`;
    return (item?.monthlyPurchased || 0) >= (item?.monthlyLimit || 5) ? "Limit reached" : "Buy";
  };
  const purchaseLabel = (border: Border) => {
    if (purchasing === border.id) return "...";
    return userPoints < border.price ? "Insufficient" : "Purchase";
  };
  const ownedBorderAction = (border: Border) => {
    if (border.equipped) return <span className="flex h-8 items-center text-[13px] text-green-600 dark:text-green-400">Equipped</span>;
    return <button onClick={() => handleEquip(border.id)} disabled={equipping === border.id} className="inline-flex h-8 items-center justify-center whitespace-nowrap px-3 text-[13px] font-medium bg-black dark:bg-white text-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors disabled:opacity-50 w-full md:w-auto rounded-lg">{equipping === border.id ? "..." : "Equip"}</button>;
  };

  const pointsAction = () => {
    if (loading) return <div className="h-8 w-20 rounded-lg skeleton sm:h-9" />;
    if (failed) return undefined;
    return (
      <div className="flex h-8 items-center px-3 border sm:h-9 border-gray-300 dark:border-white/10 bg-gray-50 dark:bg-surface rounded-lg">
        <span className="text-sm font-semibold text-black dark:text-white">{userPoints.toLocaleString()}</span>
        <CurrencyIcon size={12} className="text-gray-500 dark:text-gray-400" />
      </div>
    );
  };

  return (
    <DashboardLayout>
      <div className="mt-2 mb-8 sm:mt-4 md:mb-12">
        {/* Header: the points balance sits where other pages keep their buttons, at the same 36px */}
        <PageHeader
          title="Shop"
          actions={pointsAction()}
        />

        <div className="space-y-5 md:space-y-6">
        {loading && <ShopItemsSkeleton />}
        {!loading && (failed ? (
          <EmptyState
            icon={ShoppingBag}
            title="Couldn't load the shop"
            description="Your coins and items are safe. Check your connection and try again."
            action={
              <button type="button" onClick={() => { fetchShopItems(); fetchInventory(); }} className={btnPrimary}>
                Try again
              </button>
            }
          />
        ) : (
          <>
            {/* ─── POWER-UPS ─── */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                {/* <Zap className="w-4 h-4 text-amber-500" /> */}
                <h2 className="text-base font-medium text-gray-900 dark:text-white">Power-ups</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 md:gap-5">

                {/* ── Time Travel Ticket ── */}
                <div className="powerup-card bg-white dark:bg-surface rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden hover:border-gray-300 dark:hover:border-white/20 transition-colors">
                  {/* Card inner — dark area with icon and description */}
                  <div className="mx-3 mt-3 rounded-lg border border-gray-100 bg-gray-50 dark:border-white/[0.06] dark:bg-white/[0.03] px-5 pb-5 pt-9 md:px-6 md:pb-6 text-center relative overflow-hidden">
                    {/* Artwork; the top padding leaves the corner chips a row of their own */}
                    <div ref={(el) => { artRefs.current.timeTravelTicket = el; }} className={`mx-auto mb-2 w-[230px] max-w-full md:w-[280px] ${bought === "timeTravelTicket" ? "pu-bought" : ""}`}>
                      <TimeTravelTicketArt className="h-auto w-full" />
                    </div>
                    {/* Description */}
                    <p className="text-gray-700 dark:text-gray-200 text-sm font-medium leading-relaxed">
                      Travel Back in Time to<br />
                      Bridge <span className="font-semibold text-gray-900 dark:text-white text-base">1</span> Missing Streak Day
                    </p>

                    {/* Monthly Limit badge */}
                    <div className="absolute top-2.5 left-2.5 border border-gray-200 bg-white text-gray-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-gray-300 text-xs font-medium px-2 py-0.5 rounded-md">
                      {Math.max(0, (tt?.monthlyLimit || 5) - (tt?.monthlyPurchased || 0))} left/mo
                    </div>
                    {/* Inventory badge */}
                    <div ref={(el) => { chipRefs.current.timeTravelTicket = el; }} className={`absolute top-2.5 right-2.5 flex items-center border border-gray-200 bg-white text-gray-900 dark:border-white/10 dark:bg-white/[0.06] dark:text-white text-xs font-semibold tabular-nums px-2 py-0.5 rounded-md ${received === "timeTravelTicket" ? "pu-chip-received" : ""}`}>
                      <OwnedCount value={ownedShown("timeTravelTicket")} roll={received === "timeTravelTicket"} />/{tt?.max || 7}
                    </div>
                  </div>
                  {/* Card footer — name, price, actions */}
                  <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2.5 px-3 py-3">
                    <div className="contents">
                      <div className="max-sm:col-span-2">
                        <h3 className="text-[15px] sm:text-base font-medium leading-snug text-black dark:text-white">Time Travel Ticket</h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400">For daily task streak</p>
                      </div>
                      <div className="flex items-center">
                        <span className="text-sm font-bold text-black dark:text-white">{tt?.price || 500}</span>
                        <CurrencyIcon size={8} />
                      </div>
                    </div>

                    {/* Actions: beside the price on phones, a row of their own from there up */}
                    <div className="flex gap-2 sm:col-span-2">
                      <button
                        onClick={() => handleBuy("timeTravelTicket")}
                        disabled={buying === "timeTravelTicket" || (tt?.owned || 0) >= (tt?.max || 7) || userPoints < (tt?.price || 500) || (tt?.monthlyPurchased || 0) >= (tt?.monthlyLimit || 5)}
                        className="flex-1 h-8 px-3 max-sm:min-w-20 whitespace-nowrap text-[13px] font-medium rounded-lg border border-gray-200 dark:border-white/10 text-black dark:text-white hover:bg-gray-50 dark:hover:bg-white/[0.04] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {buyLabel("timeTravelTicket", tt)}
                      </button>
                      {(tt?.owned || 0) > 0 && (
                        <button onClick={() => setShowCalendar(true)} className="flex-1 h-8 px-3 max-sm:min-w-20 whitespace-nowrap text-[13px] font-medium rounded-lg bg-black text-white hover:bg-gray-800 dark:bg-white dark:text-black dark:hover:bg-gray-200 transition-colors">
                          View & use
                        </button>
                      )}
                    </div>

                  </div>
                </div>

                {/* ── Future Voyager ── */}
                <div className="powerup-card bg-white dark:bg-surface rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden hover:border-gray-300 dark:hover:border-white/20 transition-colors">
                  <div className="mx-3 mt-3 rounded-lg border border-gray-100 bg-gray-50 dark:border-white/[0.06] dark:bg-white/[0.03] px-5 pb-5 pt-9 md:px-6 md:pb-6 text-center relative overflow-hidden">
                    <div ref={(el) => { artRefs.current.futureVoyager = el; }} className={`mx-auto mb-2 w-[230px] max-w-full md:w-[280px] ${bought === "futureVoyager" ? "pu-bought" : ""}`}>
                      <FutureVoyagerArt className="h-auto w-full" />
                    </div>
                    <p className="text-gray-700 dark:text-gray-200 text-sm font-medium leading-relaxed">
                      Voyage to the Future and<br />
                      Pre-Complete <span className="font-semibold text-gray-900 dark:text-white text-base">1</span> Day&apos;s Tasks
                    </p>

                    {/* Monthly Limit badge */}
                    <div className="absolute top-2.5 left-2.5 border border-gray-200 bg-white text-gray-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-gray-300 text-xs font-medium px-2 py-0.5 rounded-md">
                      {Math.max(0, (fv?.monthlyLimit || 5) - (fv?.monthlyPurchased || 0))} left/mo
                    </div>
                    {/* Inventory badge */}
                    <div ref={(el) => { chipRefs.current.futureVoyager = el; }} className={`absolute top-2.5 right-2.5 flex items-center border border-gray-200 bg-white text-gray-900 dark:border-white/10 dark:bg-white/[0.06] dark:text-white text-xs font-semibold tabular-nums px-2 py-0.5 rounded-md ${received === "futureVoyager" ? "pu-chip-received" : ""}`}>
                      <OwnedCount value={ownedShown("futureVoyager")} roll={received === "futureVoyager"} />/{fv?.max || 7}
                    </div>
                  </div>
                  <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2.5 px-3 py-3">
                    <div className="contents">
                      <div className="max-sm:col-span-2">
                        <h3 className="text-[15px] sm:text-base font-medium leading-snug text-black dark:text-white">Future Voyager</h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400">For daily tasks · Up to {fv?.daysAhead || 7} days ahead</p>
                      </div>
                      <div className="flex items-center">
                        <span className="text-sm font-bold text-black dark:text-white">{fv?.price || 400}</span>
                        <CurrencyIcon size={8} />
                      </div>
                    </div>
                    {/* Actions: beside the price on phones, a row of their own from there up */}
                      <div className="flex gap-2 sm:col-span-2">
                        <button
                          onClick={() => handleBuy("futureVoyager")}
                          disabled={buying === "futureVoyager" || (fv?.owned || 0) >= (fv?.max || 7) || userPoints < (fv?.price || 400) || (fv?.monthlyPurchased || 0) >= (fv?.monthlyLimit || 5)}
                          className="flex-1 h-8 px-3 max-sm:min-w-20 whitespace-nowrap text-[13px] font-medium rounded-lg border border-gray-200 dark:border-white/10 text-black dark:text-white hover:bg-gray-50 dark:hover:bg-white/[0.04] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          {buyLabel("futureVoyager", fv)}
                        </button>
                        {(fv?.owned || 0) > 0 && (
                          <button onClick={() => setShowVoyager(true)} className="flex-1 h-8 px-3 max-sm:min-w-20 whitespace-nowrap text-[13px] font-medium rounded-lg bg-black text-white hover:bg-gray-800 dark:bg-white dark:text-black dark:hover:bg-gray-200 transition-colors">
                            View & use
                          </button>
                        )}
                      </div>

                  </div>
                </div>
              </div>
            </div>

            {/* ─── PROFILE BORDERS ─── */}
            <div className="space-y-3">
              <h2 className="text-base font-medium text-gray-900 dark:text-white">Profile borders</h2>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                {borders.map(border => (
                  <div key={border.id} className={`relative border p-4 sm:p-5 bg-white dark:bg-surface flex flex-col min-h-[260px] md:min-h-[360px] rounded-xl transition-all hover:shadow-lg hover:-translate-y-0.5 ${purchasedBorderId === border.id ? "animate-purchase-premium" : ""} ${border.equipped ? "border-green-500 dark:border-green-400 shadow-md shadow-green-500/20" : "border-gray-200 dark:border-white/10"}`}>
                    <div className="absolute top-2.5 right-2.5 md:hidden flex items-center">
                      <span className="text-xs font-medium text-gray-600 dark:text-gray-400">{border.price.toLocaleString()}</span>
                      <CurrencyIcon size={8} className="text-gray-500" />
                    </div>
                    {border.owned && (
                      <div className={`absolute top-2 left-2 md:top-3 md:left-3 flex items-center gap-1 px-2 py-0.5 rounded-md bg-green-50 dark:bg-green-900/20 text-xs font-medium text-green-600 dark:text-green-400 ${border.equipped ? "hidden md:flex" : ""}`}>
                        {border.equipped && <Check className="w-3 h-3" />}
                        <span>{border.equipped ? "Equipped" : "Owned"}</span>
                      </div>
                    )}
                    <div className={`flex justify-center mb-3 md:mb-6 mt-6 md:mt-8 ${poppedBorderId === border.id ? "animate-frame-pop" : ""}`}>
                      <BorderPreview border={border} profilePicture={user.profilePicture} firstName={user.firstName} lastName={user.lastName} size="sm" className="w-20 h-20 sm:w-28 sm:h-28 md:w-36 md:h-36" />
                    </div>
                    <div className="text-center flex-grow">
                      <h3 className="text-[15px] sm:text-base font-medium leading-snug text-black dark:text-white mb-1 md:mb-2">{border.name}</h3>
                      <p className="text-xs md:text-sm text-gray-600 dark:text-gray-400 line-clamp-2 px-2">{border.description}</p>
                    </div>
                    <div className="flex items-center justify-between pt-3 md:pt-4 border-t border-gray-200 dark:border-white/10">
                      <div className="hidden md:flex items-center">
                        <span className="text-sm font-medium text-black dark:text-white">{border.price.toLocaleString()}</span>
                        <CurrencyIcon size={10} className="text-gray-400" />
                      </div>
                      <div className="w-full md:w-auto flex justify-center md:justify-end">
                        {border.owned ? ownedBorderAction(border) : (
                          <button onClick={() => handlePurchase(border.id)} disabled={purchasing === border.id || userPoints < border.price} className={`inline-flex h-8 items-center justify-center whitespace-nowrap px-3 text-[13px] font-medium transition-colors disabled:opacity-50 w-full md:w-auto rounded-lg ${userPoints >= border.price ? "bg-black dark:bg-white text-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200" : "bg-gray-200 dark:bg-white/10 text-gray-400 cursor-not-allowed"}`}>
                            {purchaseLabel(border)}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        ))}
        </div>
      </div>

      {/* ─── Activity Calendar Modal ─── */}
      {showVoyager && (
        <FutureVoyagerModal
          passesOwned={fv?.owned || 0}
          using={usingVoyager}
          result={voyagerResult}
          onClose={() => { setShowVoyager(false); setVoyagerResult(null); }}
          onUse={handleUseVoyagers}
        />
      )}

      {showCalendar && (
        <TimeTravelModal
          ticketsOwned={tt?.owned || 0}
          using={usingTicket}
          result={ticketResult}
          onClose={() => { setShowCalendar(false); setTicketResult(null); }}
          onUse={handleUseTickets}
        />
      )}
    </DashboardLayout>
  );
}
