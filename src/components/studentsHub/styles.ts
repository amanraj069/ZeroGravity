// The card surface every Students Hub page uses, the same as the rest of the
// app: 1px border, rounded-xl, border lightens on hover.
export const hubCard =
  "group flex items-center gap-3 sm:gap-4 rounded-xl border border-gray-200 bg-white p-3.5 sm:p-5 transition-colors hover:border-gray-400 hover:bg-gray-50 dark:border-white/10 dark:bg-[#131313] dark:hover:border-white/20 dark:hover:bg-white/[0.03] pressable";

export const hubTileSize =
  "flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center overflow-hidden rounded-[10px]";

// Dark enamel in a thin metal rim, the material of the badges and power-ups
export const hubEnamel =
  "bg-[linear-gradient(145deg,#34343a,#17171a_55%,#09090b)] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),inset_0_0_0_1px_rgba(255,255,255,0.08),0_1px_2px_rgba(0,0,0,0.35)]";

// Icon tile: enamel in both themes
export const hubIconTile = `${hubTileSize} ${hubEnamel} text-zinc-100`;

// The arrow at the right edge of a hub card
export const hubCardArrow =
  "h-4 w-4 shrink-0 text-gray-400 transition-colors group-hover:text-gray-900 dark:text-gray-500 dark:group-hover:text-white";

// ...and for cards that open a page: it moves two pixels the way it points
export const hubCardArrowIn = `${hubCardArrow} !transition-all duration-200 motion-safe:group-hover:translate-x-0.5`;
