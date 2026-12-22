"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { Check, ChevronDown, ChevronUp, Clock, ListOrdered, Target, Trophy, X, type LucideIcon } from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import { btnSm, card, cardPad, chip, chipTone, metaText } from "@/lib/ui";

/**
 * The results of a live quiz, shared by the live leaderboard (/leaderboard/<quiz>) and a past
 * session (/dashboard/quizzes/sessions/<quiz>/<session>). Each page turns its own data into rows;
 * this file only draws them:
 *
 *   <ResultsSummary>  the bento: top three | average accuracy ring | the quiz's numbers as rows
 *   <ResultsList>     one card, a row per player (rank, avatar, answer strip, accuracy, score);
 *                     a row opens, one at a time, into that player's answers question by question
 */

export interface ResultQuestion {
  questionId?: string;
  text: string;
  options: { key: string; text: string; isCorrect?: boolean }[];
}

export interface ResultAnswer {
  key: string;
  isCorrect: boolean;
  /** How long they took, when the server sends it */
  seconds?: number;
}

export type ResultMark = "right" | "wrong" | "none";

export interface ResultRow {
  id: string;
  name: string;
  avatar?: string;
  score: number;
  correct: number;
  incorrect: number;
  /** 0–100 */
  accuracy: number;
  /** Left or was removed: shown faded and can't be opened */
  deleted?: boolean;
  /** One per question: the coloured strip */
  marks: ResultMark[];
  /** One per question, for the opened report: the answer given, or null */
  answers: (ResultAnswer | null)[];
}

/** The accuracy scale the practice pages use: green from 70%, amber from 40%, red below */
const toneOf = (pct: number) => {
  if (pct >= 70) return { text: "text-emerald-600 dark:text-emerald-400", stroke: "text-emerald-500" };
  if (pct >= 40) return { text: "text-amber-600 dark:text-amber-400", stroke: "text-amber-500" };
  return { text: "text-red-600 dark:text-red-400", stroke: "text-red-500" };
};

const MARK_BG: Record<ResultMark, string> = {
  right: "bg-emerald-500",
  wrong: "bg-red-400 dark:bg-red-500/80",
  none: "bg-gray-200 dark:bg-white/10",
};

const MARK_CHIP: Record<ResultMark, string> = {
  right: chipTone.green,
  wrong: chipTone.red,
  none: chipTone.neutral,
};

const MARK_TEXT: Record<ResultMark, string> = {
  right: "text-emerald-600 dark:text-emerald-400",
  wrong: "text-red-600 dark:text-red-400",
  none: "",
};

const MARK_LABEL: Record<ResultMark, string> = {
  right: "Correct",
  wrong: "Wrong",
  none: "Skipped",
};

function TileLabel({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <p className={`${metaText} flex items-center gap-1.5`}>
      <Icon className="h-3.5 w-3.5 shrink-0 text-gray-400" />
      {children}
    </p>
  );
}

function Avatar({ row, size }: { row: Pick<ResultRow, "name" | "avatar" | "deleted">; size: number }) {
  const style = { width: size, height: size };
  if (row.avatar) {
    return (
      <Image
        src={`/quiz/avatars/${row.avatar}`}
        alt=""
        width={size}
        height={size}
        style={style}
        className={`shrink-0 rounded-full border border-gray-200 object-cover dark:border-white/10 ${row.deleted ? "grayscale" : ""}`}
      />
    );
  }
  return (
    <span
      style={style}
      className="flex shrink-0 items-center justify-center rounded-full border border-gray-200 bg-gray-100 text-sm font-medium text-gray-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-gray-300"
      aria-hidden="true"
    >
      {row.name?.charAt(0)?.toUpperCase() || "?"}
    </span>
  );
}

// ─── Summary ─────────────────────────────────────────────────────────────────

export interface ResultFact {
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
}

/**
 * The top of a results page as a bento:
 *
 *   desktop   [ top three, side by side            ][ average accuracy ][ numbers as rows ]
 *   phones    the top three across, then the ring and the numbers side by side
 */
export function ResultsSummary({ rows, facts }: { rows: ResultRow[]; facts: ResultFact[] }) {
  const ranked = rows.filter((r) => !r.deleted);
  const top = ranked.slice(0, 3);
  const answered = ranked.reduce((n, r) => n + r.correct + r.incorrect, 0);
  const right = ranked.reduce((n, r) => n + r.correct, 0);
  const average = ranked.length ? Math.round(ranked.reduce((n, r) => n + r.accuracy, 0) / ranked.length) : null;

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {/* Top three */}
      <div className={`${card} ${cardPad} zg-rise col-span-2 flex flex-col`}>
        <TileLabel icon={Trophy}>Top scorers</TileLabel>
        {top.length ? (
          <ol className="grid flex-1 grid-cols-3 items-center gap-2 pt-4 sm:gap-3">
            {top.map((r, i) => (
              <li key={r.id} className="flex min-w-0 flex-col items-center text-center">
                <div className="relative">
                  <Avatar row={r} size={i === 0 ? 56 : 48} />
                  <span
                    className={`absolute -bottom-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border px-1 text-[11px] font-semibold tabular-nums ${
                      i === 0
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950 dark:text-emerald-300"
                        : "border-gray-200 bg-white text-gray-600 dark:border-white/15 dark:bg-[#1a1a1a] dark:text-gray-300"
                    }`}
                  >
                    {i + 1}
                  </span>
                </div>
                <p className="mt-2.5 w-full truncate text-sm font-medium text-gray-900 dark:text-white" title={r.name}>
                  {r.name}
                </p>
                <p className={`${metaText} tabular-nums`}>{Math.round(r.score)} pts</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="flex flex-1 items-center pt-4 text-sm text-gray-500 dark:text-gray-400">
            The top three show here once people answer.
          </p>
        )}
      </div>

      {/* Average accuracy */}
      <div className={`${card} ${cardPad} zg-rise flex min-w-0 flex-col`} style={{ animationDelay: "60ms" }}>
        <TileLabel icon={Target}>Average accuracy</TileLabel>
        <div className="flex flex-1 flex-col items-center justify-center gap-2 pt-3">
          <div className={`relative h-20 w-20 ${average === null ? "text-gray-300" : toneOf(average).stroke}`}>
            <svg viewBox="0 0 80 80" className="absolute inset-0 -rotate-90" aria-hidden="true">
              <circle cx="40" cy="40" r="35" fill="none" strokeWidth="5" className="stroke-gray-100 dark:stroke-white/[0.06]" />
              {average !== null && average > 0 && (
                <motion.circle
                  cx="40"
                  cy="40"
                  r="35"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: average / 100 }}
                  transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                />
              )}
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-lg font-semibold tabular-nums text-gray-900 dark:text-white">
              {average === null ? <span className="text-gray-300 dark:text-gray-600">—</span> : `${average}%`}
            </span>
          </div>
          <p className={`${metaText} text-center tabular-nums`}>
            {answered ? `${right} of ${answered} right` : "No answers yet"}
          </p>
        </div>
      </div>

      {/* The quiz's numbers, as rows (label left, value right) */}
      <div className={`${card} zg-rise flex min-w-0 flex-col py-1`} style={{ animationDelay: "90ms" }}>
        <dl className="flex flex-1 flex-col divide-y divide-gray-100 dark:divide-white/[0.06]">
          {facts.map((f) => (
            <div key={f.label} className="flex flex-1 items-center justify-between gap-2 px-3.5 py-2.5 sm:gap-3 sm:px-5 lg:px-4 xl:px-5">
              <dt className="flex min-w-0 items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                <f.icon className="hidden h-4 w-4 shrink-0 text-gray-400 sm:block lg:hidden xl:block" />
                <span className="truncate">{f.label}</span>
              </dt>
              <dd className="shrink-0 text-base font-semibold tabular-nums text-gray-900 dark:text-white">{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

// ─── List ────────────────────────────────────────────────────────────────────

/** Scrolls just enough for an opened row to be fully in view, never pushing its top under the bar */
function reveal(el: HTMLElement) {
  requestAnimationFrame(() => {
    const rect = el.getBoundingClientRect();
    const header = document.querySelector("header[data-app-chrome]");
    const barBottom = header ? header.getBoundingClientRect().bottom : 64;
    const overflow = rect.bottom - (window.innerHeight - 16);
    if (overflow <= 0) return;
    const by = Math.min(overflow, rect.top - barBottom - 12);
    if (by <= 0) return;
    const reduce =
      document.documentElement.classList.contains("reduce-motion") ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollBy({ top: by, behavior: reduce ? "auto" : "smooth" });
  });
}

function AnswerStrip({ marks, className = "" }: { marks: ResultMark[]; className?: string }) {
  return (
    <div className={`flex gap-1 ${className}`} aria-hidden="true">
      {marks.map((m, i) => (
        <span key={i} className={`h-1.5 min-w-0 flex-1 rounded-full ${MARK_BG[m]}`} />
      ))}
    </div>
  );
}

export function ResultsList({
  rows,
  questions,
  emptyText = "Participants show up here once they answer a question.",
}: {
  rows: ResultRow[];
  questions: ResultQuestion[];
  emptyText?: string;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const rowRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const justOpened = useRef<string | null>(null);

  useEffect(() => {
    if (openId && justOpened.current === openId) {
      const el = rowRefs.current[openId];
      if (el) reveal(el);
      justOpened.current = null;
    }
  }, [openId]);

  const toggle = (id: string) => {
    if (openId === id) {
      setOpenId(null);
      return;
    }
    justOpened.current = id;
    setOpenId(id);
  };

  if (!rows.length) {
    return (
      <div className={card}>
        <EmptyState compact icon={ListOrdered} title="No scores yet" description={emptyText} />
      </div>
    );
  }

  return (
    <div className={`${card} zg-rise overflow-hidden`} style={{ animationDelay: "120ms" }}>
      {/* Column names, where the row is a table line */}
      <div
        className={`${metaText} hidden items-center gap-4 border-b border-gray-100 px-5 py-2.5 dark:border-white/[0.06] md:flex`}
        aria-hidden="true"
      >
        <span className="w-[15.5rem] shrink-0 pl-10">Participant</span>
        <span className="flex-1">Answers</span>
        <span className="w-14 shrink-0 text-right">Accuracy</span>
        <span className="w-20 shrink-0 text-right">Score</span>
        <span className="w-4 shrink-0" />
      </div>

      <ol className="divide-y divide-gray-100 dark:divide-white/[0.06]">
        {rows.map((r, idx) => {
          const open = openId === r.id;
          const skipped = Math.max(0, r.marks.length - r.correct - r.incorrect);
          const counts = `${r.correct} right · ${r.incorrect} wrong${skipped ? " · " + skipped + " skipped" : ""}`;
          return (
            <li
              key={r.id}
              ref={(el) => {
                rowRefs.current[r.id] = el;
              }}
              className={open ? "bg-gray-50/70 dark:bg-white/[0.02]" : ""}
            >
              <button
                type="button"
                onClick={() => !r.deleted && toggle(r.id)}
                disabled={r.deleted}
                aria-expanded={r.deleted ? undefined : open}
                title={r.deleted ? `${r.name} left the quiz` : undefined}
                className={`group flex w-full flex-col gap-2.5 px-4 py-3 text-left transition-colors sm:px-5 md:flex-row md:items-center md:gap-4 ${
                  r.deleted ? "cursor-not-allowed opacity-60" : "hover:bg-gray-50 dark:hover:bg-white/[0.02]"
                }`}
              >
                <div className="flex min-w-0 items-center gap-3 md:w-[15.5rem] md:shrink-0">
                  <span className="w-5 shrink-0 text-right text-sm tabular-nums text-gray-400 dark:text-gray-500">
                    {idx + 1}
                  </span>
                  <Avatar row={r} size={36} />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm font-medium ${
                        r.deleted ? "text-gray-500 line-through dark:text-gray-400" : "text-gray-900 dark:text-white"
                      }`}
                    >
                      {r.name}
                    </p>
                    <p className={`${metaText} truncate tabular-nums`}>{counts}</p>
                  </div>
                  {/* Phones: score, accuracy under it, and the chevron stay beside the name */}
                  <div className="flex shrink-0 items-center gap-2 md:hidden">
                    <span className="flex flex-col items-end">
                      <span className="text-sm font-semibold tabular-nums text-gray-900 dark:text-white">
                        {Math.round(r.score)}
                        <span className="ml-1 text-xs font-normal text-gray-500 dark:text-gray-400">pts</span>
                      </span>
                      <span className={`text-xs tabular-nums ${toneOf(r.accuracy).text}`}>{r.accuracy}%</span>
                    </span>
                    {!r.deleted && (
                      <ChevronDown
                        className={`h-4 w-4 text-gray-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
                      />
                    )}
                  </div>
                </div>

                <AnswerStrip marks={r.marks} className="pl-8 md:flex-1 md:pl-0" />

                <span className={`hidden w-14 shrink-0 text-right text-sm font-medium tabular-nums md:block ${toneOf(r.accuracy).text}`}>
                  {r.accuracy}%
                </span>
                <span className="hidden w-20 shrink-0 text-right text-sm font-semibold tabular-nums text-gray-900 dark:text-white md:block">
                  {Math.round(r.score)}
                  <span className="ml-1 text-xs font-normal text-gray-500 dark:text-gray-400">pts</span>
                </span>
                <span className="hidden w-4 shrink-0 md:block">
                  {!r.deleted && (
                    <ChevronDown
                      className={`h-4 w-4 text-gray-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
                    />
                  )}
                </span>
              </button>

              {open && <AnswerReport row={r} questions={questions} onClose={() => setOpenId(null)} />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** One player's answers, question by question: what they picked against the right answer */
function AnswerReport({ row, questions, onClose }: { row: ResultRow; questions: ResultQuestion[]; onClose: () => void }) {
  return (
    <div className="zg-rise px-4 pb-4 sm:px-5 sm:pb-5">
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
        {questions.map((q, idx) => {
          const answer = row.answers[idx] ?? null;
          let state: ResultMark = "none";
          if (answer) state = answer.isCorrect ? "right" : "wrong";
          return (
            <div
              key={q.questionId || idx}
              // An odd last question takes the whole row
              className="flex flex-col rounded-lg border border-gray-200 bg-white p-3 dark:border-white/10 dark:bg-[#131313] sm:p-4 md:last:odd:col-span-2"
            >
              <div className="flex items-start gap-2.5">
                <span
                  className={`${chip} shrink-0 tabular-nums ${MARK_CHIP[state]}`}
                >
                  {idx + 1}
                </span>
                <p className="min-w-0 text-sm font-medium leading-snug text-gray-900 dark:text-white">{q.text}</p>
              </div>

              <ul className="mt-3 space-y-1">
                {q.options.map((opt) => {
                  const picked = answer?.key === opt.key;
                  const missedRight = !!opt.isCorrect && !!answer && !answer.isCorrect;
                  let tone = "border-transparent text-gray-500 dark:text-gray-400";
                  if (picked) {
                    tone = answer!.isCorrect
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300"
                      : "border-red-200 bg-red-50 text-red-700 dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-300";
                  } else if (missedRight) {
                    tone = "border-emerald-200/70 text-emerald-700 dark:border-emerald-500/20 dark:text-emerald-400";
                  }
                  return (
                    <li
                      key={opt.key}
                      className={`flex items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-[13px] ${tone}`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="w-4 shrink-0 text-center text-xs font-semibold opacity-70">{opt.key}</span>
                        <span className="truncate">{opt.text}</span>
                      </span>
                      {picked && answer!.isCorrect && <Check className="h-3.5 w-3.5 shrink-0" />}
                      {picked && !answer!.isCorrect && <X className="h-3.5 w-3.5 shrink-0" />}
                      {!picked && missedRight && <Check className="h-3.5 w-3.5 shrink-0 opacity-60" />}
                    </li>
                  );
                })}
              </ul>

              <p className={`${metaText} mt-auto flex items-center gap-3 pl-0.5 pt-2.5`}>
                <span className={MARK_TEXT[state]}>
                  {MARK_LABEL[state]}
                </span>
                {answer?.seconds ? (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="h-3 w-3" />
                    {answer.seconds.toFixed(1)}s
                  </span>
                ) : null}
              </p>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex justify-center">
        <button type="button" onClick={onClose} className={btnSm}>
          <ChevronUp className="h-3.5 w-3.5" />
          Collapse
        </button>
      </div>
    </div>
  );
}

// ─── Loading ─────────────────────────────────────────────────────────────────

/** The bento and list while results load (the page draws its own title row around it) */
export function ResultsSkeleton() {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className={`${card} ${cardPad} col-span-2`}>
          <div className="skeleton h-3.5 w-24 rounded" />
          <div className="grid grid-cols-3 gap-3 pt-4">
            {[56, 48, 48].map((s, i) => (
              <div key={i} className="flex flex-col items-center gap-2">
                <div className="skeleton rounded-full" style={{ width: s, height: s }} />
                <div className="skeleton h-3.5 w-16 rounded" />
                <div className="skeleton h-3 w-10 rounded" />
              </div>
            ))}
          </div>
        </div>
        <div className={`${card} ${cardPad} flex flex-col items-center`}>
          <div className="skeleton h-3.5 w-28 self-start rounded" />
          <div className="skeleton mt-4 h-20 w-20 rounded-full" />
          <div className="skeleton mt-3 h-3 w-24 rounded" />
        </div>
        <div className={`${card} flex flex-col divide-y divide-gray-100 py-1 dark:divide-white/[0.06]`}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-1 items-center justify-between gap-3 px-4 py-3 sm:px-5">
              <div className="skeleton h-3.5 w-20 rounded" />
              <div className="skeleton h-4 w-8 rounded" />
            </div>
          ))}
        </div>
      </div>
      <div className="skeleton mb-3 mt-6 h-4 w-20 rounded sm:mt-8" />
      <div className={`${card} divide-y divide-gray-100 dark:divide-white/[0.06]`}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
            <div className="skeleton h-9 w-9 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="skeleton h-3.5 w-32 rounded" />
              <div className="skeleton h-1.5 w-full rounded-full" />
            </div>
            <div className="skeleton h-4 w-12 shrink-0 rounded" />
          </div>
        ))}
      </div>
    </>
  );
}
