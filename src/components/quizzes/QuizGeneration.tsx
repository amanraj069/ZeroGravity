"use client";

import type { CSSProperties } from "react";
import { Check } from "lucide-react";
import { AnswerSheetArt, AnswerTileArt, PencilArt, sheetLayout } from "@/components/quizzes/QuizArt";
import type { QuizProgress } from "@/services/practiceQuizService";

/**
 * The whole content area while a practice quiz is generated, and the moment before it opens.
 *
 *   artwork   an answer sheet that fills in as the questions are written, a pencil at the row
 *             being written; agent mode then ticks each answer as it is checked
 *   words     what is happening now, which quiz it is, a bar, and in agent mode the steps
 *
 * Everything shown is what the server reported (QuizProgress). When the AI answers in one go
 * there is no count to show, so the bar only says "working" and the sheet fills at the end.
 */

const STEPS = [
  { label: "Plan", stages: ["plan"] },
  { label: "Write", stages: ["write"] },
  { label: "Check", stages: ["check", "fix"] },
];

function titleFor({ stage, done, total }: QuizProgress) {
  switch (stage) {
    case "plan":
      return "Planning your topic";
    case "write":
      return done > 0 ? `Writing question ${Math.min(done + 1, total)} of ${total}` : "Writing your questions";
    case "check":
      return `Checking answer ${Math.min(done + 1, total)} of ${total}`;
    case "fix":
      return `Fixing ${total} ${total === 1 ? "question" : "questions"}`;
    case "save":
      return "Saving your quiz";
  }
}

/** 0–100 for the bar, or null when there is nothing to measure yet */
function percentFor({ stage, done, total }: QuizProgress, agent: boolean) {
  const share = total > 0 ? done / total : 0;
  if (stage === "plan") return null;
  if (stage === "write") {
    const writeShare = agent ? 60 : 95;
    return done > 0 ? share * writeShare : null;
  }
  if (stage === "check") return 60 + share * 35;
  if (stage === "fix") return 90;
  return 100;
}

export default function QuizGeneration({
  name,
  difficulty,
  questions,
  agent,
  progress,
  ready,
}: {
  name: string;
  difficulty: string;
  questions: number;
  agent: boolean;
  progress: QuizProgress;
  /** Saved: say so while the quiz's page opens */
  ready: boolean;
}) {
  const options = difficulty === "god" ? 5 : 4;
  const sheet = sheetLayout(questions, options);
  const { stage, done } = progress;
  const allWritten = ready || stage === "check" || stage === "fix" || stage === "save";
  let written = 0;
  if (allWritten) written = questions;
  else if (stage === "write") written = done;
  let checked = 0;
  if (agent) {
    if (ready || stage === "save") checked = questions;
    else if (stage === "check") checked = done;
  }
  const shownChecked = stage === "fix" && !ready ? questions - progress.total : checked;

  // The pencil's tip, as a share of the sheet, so it holds at any size
  const tip = sheet.at(Math.min(written, questions - 1));
  const title = ready ? "Your quiz is ready" : titleFor(progress);
  const percent = ready ? 100 : percentFor(progress, agent);
  const step = STEPS.findIndex((s) => s.stages.includes(stage));
  const activeStep = ready || stage === "save" ? STEPS.length : step;
  const stepClass = (i: number) => {
    if (i === activeStep) return "font-medium text-gray-900 dark:text-white";
    if (i < activeStep) return "text-gray-500 dark:text-gray-400";
    return "text-gray-400 dark:text-gray-500";
  };

  return (
    <div className="flex min-h-0 flex-1 overflow-x-clip px-4 py-10 sm:px-6">
      <div className="m-auto flex w-full max-w-lg flex-col items-center text-center">
        <div
          className="zg-prop relative max-w-full"
          style={{ width: Math.round(sheet.w * 1.12), "--r": "0deg" } as CSSProperties}
          aria-hidden="true"
        >
          <AnswerSheetArt questions={questions} options={options} written={written} checked={shownChecked} />

          {/* Moves in whole rows: the layer is as big as the sheet, so % of itself is % of the sheet */}
          <div
            className="pointer-events-none absolute inset-0 transition-[transform,opacity] duration-500 ease-out"
            style={{
              transform: `translate(${(tip.x / sheet.w) * 100}%, ${(tip.y / sheet.viewH) * 100}%)`,
              opacity: allWritten ? 0 : 1,
            }}
          >
            <div className={stage === "write" && !allWritten ? "zg-writing" : undefined}>
              <div
                className="origin-[5.5%_42.6%] [&>svg]:block"
                style={{ width: `${(118 / sheet.w) * 100}%`, transform: "translate(-5.5%, -42.6%) rotate(32deg)" }}
              >
                <PencilArt />
              </div>
            </div>
          </div>

          {ready && (
            <div
              className="zg-prop absolute -bottom-4 -right-3 w-[52px] sm:-bottom-6 sm:-right-7 sm:w-[72px]"
              style={{ "--r": "8deg", animationDelay: "260ms" } as CSSProperties}
            >
              <AnswerTileArt checked />
            </div>
          )}
        </div>

        <h1 className="mt-7 text-lg font-medium tabular-nums text-gray-900 dark:text-white sm:text-xl">{title}</h1>
        <p className="mt-1 max-w-full truncate text-sm text-gray-500 dark:text-gray-400">
          {ready ? (
            <>Taking you to {name}</>
          ) : (
            <>
              {name} · <span className={difficulty === "god" ? "uppercase" : "capitalize"}>{difficulty}</span> ·{" "}
              {questions} questions
            </>
          )}
        </p>

        <div
          role="progressbar"
          aria-label="Generating your quiz"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent === null ? undefined : Math.round(percent)}
          aria-valuetext={title}
          className="mt-5 h-1.5 w-60 max-w-full overflow-hidden rounded-full bg-gray-200 dark:bg-white/10"
        >
          {percent === null ? (
            <div className="nav-progress h-full w-1/3 rounded-full bg-gray-900 dark:bg-white" />
          ) : (
            <div
              className="h-full w-full origin-left rounded-full bg-gray-900 transition-transform duration-500 ease-out dark:bg-white"
              style={{ transform: `scaleX(${percent / 100})` }}
            />
          )}
        </div>

        {agent && (
          <ol className="mt-5 flex items-center gap-2.5 text-[13px]">
            {STEPS.map((s, i) => (
              <li key={s.label} className="flex items-center gap-2.5" aria-current={i === activeStep ? "step" : undefined}>
                {i > 0 && <span className="h-px w-5 bg-gray-200 dark:bg-white/10" aria-hidden />}
                <span
                  className={`flex items-center gap-1 transition-colors ${stepClass(i)}`}
                >
                  {i < activeStep && <Check className="h-3.5 w-3.5 text-emerald-500" strokeWidth={2.5} aria-label="Done" />}
                  {s.label}
                </span>
              </li>
            ))}
          </ol>
        )}

        {/* Kept in place when ready, so nothing above it shifts */}
        <p className={`mt-6 text-balance text-xs text-gray-500 dark:text-gray-400 ${ready ? "invisible" : ""}`}>
          You can leave this page. The quiz will be in Quizzes when it&apos;s done.
        </p>

        {/* Each stage once; the counts would talk over everything else */}
        <p className="sr-only" role="status">
          {ready ? `${title}. Opening ${name}.` : titleFor({ ...progress, done: 0 })}
        </p>
      </div>
    </div>
  );
}
