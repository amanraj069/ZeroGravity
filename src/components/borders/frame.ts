/**
 * Corner rounding for a picture inside a frame. The frame's box is `rounded-xl` and its border is
 * `--frame-width` wide (set by getBorderStyle; absent when there is no frame), so the picture's
 * corners are rounded by exactly that much less. Then the frame is the same thickness all the
 * way round: with a fixed, rounder corner the picture cut into the frame at each corner and the
 * frame looked thinner there.
 */
export const framedPicture = "rounded-[calc(0.75rem-var(--frame-width,0px))]";
