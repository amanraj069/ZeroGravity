/**
 * The app's one size scale. Every page inside the shell takes its control heights, text sizes,
 * radii and paddings from here, so Quizzes, Notes, Tasks and the rest read as one product.
 *
 * The scale (CSS pixels):
 *
 *   Page title            22 / 30 light        <PageHeader>
 *   Section heading       16 medium            sectionTitle
 *   Card title            15 / 16 medium       cardTitle     (dense grid tiles: 14, tileTitle)
 *   Body text             14                   bodyText      (dense grid tiles: 12)
 *   Meta, captions        12                   metaText      (never below 11)
 *   Chips, status pills   11-12, 20-22 high    chip
 *
 *   Header buttons        32 / 36 high, 13 / 14 text     btnPrimary / btnSecondary / btnDanger / btnGhost
 *   Buttons inside cards  32 high, 13 text     btnSm
 *   Icon buttons          32 square, 16 icon   btnIcon
 *   Toolbar controls      36 / 40 high, 14 text     field, <SlidingTabs>   (tabs, search, selects, dates)
 *                         40 / 44 on Quizzes         toolbarTall, <SlidingTabs size="md">
 *
 *   Controls              rounded-lg (8)
 *   Cards, dialogs        rounded-xl (12)
 *   Card padding          14 / 20              cardPad       (two-a-row quiz tiles: 12 / 20, quizCard)
 *   Page frame            max-w-6xl, 16 / 24 side padding     pageMain + pageContainer
 *                         paged lists: pager at the page's foot  pageMainPaged + pageContainerPaged
 *   Title row to content  16 / 24 below        <PageHeader> (hand-rolled title rows: mb-4 sm:mb-6)
 *
 * Colours stay with each page; these strings are about size and shape. Where a control is a plain
 * button or field, use the full token. Where it has its own colours, copy only the size part
 * (btnSize, btnSmSize, fieldSize).
 */

// ─── Page frame ──────────────────────────────────────────────────────────────

export const pageMain = "flex-1 py-4 pb-16 sm:py-8 sm:pb-24";
export const pageContainer = "mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-4";
/**
 * A paged list's frame (Quizzes, its Trash): fills the panel's height so the <Pagination> footer
 * rests at the foot of the page however few cards a page holds, with a short gap under it.
 */
export const pageMainPaged = "flex flex-1 flex-col py-4 pb-6 sm:py-8 sm:pb-8";
export const pageContainerPaged = `${pageContainer} flex flex-1 flex-col`;
/** Space between the toolbar row (tabs, search) and the content under it */
export const toolbarRow = "mb-4 flex flex-col gap-2 sm:mb-6 md:flex-row md:items-center";

/** Quizzes and its Trash run their toolbar row one step taller: add to searchBox / square buttons there */
export const toolbarTall = "!h-10 sm:!h-11";

// ─── Buttons ─────────────────────────────────────────────────────────────────

/** Size and shape of a header or form button, without colours */
export const btnSize =
  "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[13px] font-medium sm:h-9 sm:px-3.5 sm:text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60";

export const btnPrimary = `${btnSize} bg-gray-900 text-white hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200`;

export const btnSecondary = `${btnSize} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:text-gray-900 dark:border-white/10 dark:bg-surface dark:text-gray-200 dark:hover:bg-raised dark:hover:text-white`;

export const btnDanger = `${btnSize} border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900/40 dark:text-red-400 dark:hover:bg-red-900/10`;

export const btnGhost = `${btnSize} text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/[0.06] dark:hover:text-white`;

/** Size and shape of a button that sits inside a card or a table row */
export const btnSmSize =
  "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60";

export const btnSm = `${btnSmSize} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:text-gray-900 dark:border-white/10 dark:bg-surface dark:text-gray-200 dark:hover:bg-raised dark:hover:text-white`;

/** A 32px square button holding one 16px icon */
export const btnIcon =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-50 dark:text-gray-500 dark:hover:bg-white/[0.06] dark:hover:text-gray-200";

export const btnIconDanger =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-red-500 transition-colors hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-500/10 dark:hover:text-red-300";

/** Icon size inside buttons and toolbar controls */
export const iconSize = "h-4 w-4";

// ─── Fields ──────────────────────────────────────────────────────────────────

/** Size and shape of a text field, select or date input, without colours */
export const fieldSize = "h-9 rounded-lg px-3 text-sm sm:h-10";

export const field = `${fieldSize} w-full border border-gray-200 bg-white text-gray-900 outline-none transition-colors placeholder:text-gray-400 focus:border-gray-400 dark:border-white/10 dark:bg-surface dark:text-white dark:focus:border-white/25`;

/** The search box of a toolbar: a label wrapping a 15px icon and a bare input */
export const searchBox =
  "flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg sm:h-10 border border-gray-200 bg-white px-3 transition-colors focus-within:border-gray-400 dark:border-white/10 dark:bg-surface dark:focus-within:border-white/25";
export const searchInput =
  "min-w-0 flex-1 !bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400 dark:text-white";

/** Multi-line fields keep the same text and radius; height is theirs */
export const textareaSize = "rounded-lg px-3 py-2 text-sm";

/** The label above a field */
export const fieldLabel = "mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300";

// ─── Cards and text ──────────────────────────────────────────────────────────

export const card = "rounded-xl border border-gray-200 bg-white dark:border-white/10 dark:bg-surface";
export const cardPad = "p-3.5 sm:p-5";
/** Quiet hover for a card that can be clicked: border and a 2px lift, nothing else */
export const cardHover =
  "transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-gray-400 dark:hover:border-white/25";

/**
 * Quiz cards (Practice, Hosted, their Trash and the loading states). Two a row on phones, like
 * Notes: the title gets the card's full width, so the delete / restore buttons move to the bottom
 * right corner, and the foot keeps clear of them (its right padding is the page's).
 */
export const quizGrid = "grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3";
export const quizCard = "min-h-[160px] p-3 max-[345px]:p-2.5 sm:min-h-[192px] sm:p-5";
export const quizCardAction =
  "flex shrink-0 items-end max-sm:absolute max-sm:bottom-1.5 max-sm:right-1 sm:-mr-1.5 sm:-mt-1.5";
export const quizCardFoot =
  "flex items-center justify-between gap-1.5 border-t border-gray-100 pt-3 dark:border-white/10";

export const sectionTitle = "text-[15px] sm:text-base font-medium text-gray-900 dark:text-white";
export const cardTitle = "text-sm font-medium leading-snug text-gray-900 dark:text-white sm:text-base";
/** Title of a small tile in a dense grid (four or more across) */
export const tileTitle = "text-sm font-medium leading-tight text-gray-900 dark:text-white";
export const bodyText = "text-[13px] sm:text-sm leading-relaxed text-gray-600 dark:text-gray-400";
export const metaText = "text-xs text-gray-500 dark:text-gray-400";

/** Size and shape of a status pill or tag, without colours */
export const chip = "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium";

/** Tints for chips that carry a level (priority, difficulty, state): pair with `chip` */
export const chipTone = {
  red: "border border-transparent bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  amber: "border border-transparent bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  yellow: "border border-transparent bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  green: "border border-transparent bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  neutral: "border border-gray-200 bg-gray-50 text-gray-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-gray-300",
};
export const priorityChip: Record<string, string> = { high: chipTone.red, medium: chipTone.amber, low: chipTone.green };

/** The colours of a destructive confirm button (tinted, never solid red); add the size */
export const dangerTint =
  "border border-red-200 bg-red-50 text-red-700 hover:border-red-300 hover:bg-red-100 dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-300 dark:hover:border-red-500/40 dark:hover:bg-red-500/20";

/** Heading and line of an empty state */
export const emptyTitle = "text-base sm:text-lg font-medium text-gray-900 dark:text-white";
export const emptyText = "text-sm leading-relaxed text-gray-500 dark:text-gray-400";
