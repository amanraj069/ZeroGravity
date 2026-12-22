/**
 * Holds the page inside the layout's own elements. Keep it: with `{children}` straight inside a
 * <main> or <div>, React can fail hydration at random. If the page's code arrives while React is on
 * that element, React retries it without stepping back in the server's HTML, compares the element
 * with its own first child, and redraws the whole page. A component in between is retried safely.
 */
export default function PageSlot({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
