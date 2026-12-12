"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** One page of a list, in the shape every paged list on the platform is read as. */
export interface PageResult<T> {
  items: T[];
  /** How many rows match on the server, across all pages */
  total: number;
  hasNext: boolean;
}

export interface PageRequest {
  /** 1-based */
  page: number;
  limit: number;
  /** Trimmed search text, "" for none. The server searches every page, not just the loaded ones. */
  search: string;
}

interface ListResponse<T> {
  success?: boolean;
  data?: T[];
  message?: string;
  pagination?: { total?: number; hasNext?: boolean };
}

/**
 * Reads a `{ success, data, pagination }` answer as a page. A failed answer throws its message,
 * so the list shows it. A server that does not page yet sends everything and no `pagination`:
 * that is one complete page, and the search it ignored is applied here with `matches`.
 */
export function pageFromResponse<T>(
  response: ListResponse<T>,
  search = "",
  matches?: (item: T, term: string) => boolean,
): PageResult<T> {
  if (!response?.success) throw new Error(response?.message || "Could not load this list.");
  const rows = Array.isArray(response.data) ? response.data : [];
  if (response.pagination) {
    return {
      items: rows,
      total: response.pagination.total ?? rows.length,
      hasNext: response.pagination.hasNext === true,
    };
  }
  const term = search.toLowerCase();
  const items = term && matches ? rows.filter((row) => matches(row, term)) : rows;
  return { items, total: items.length, hasNext: false };
}

interface Options<T> {
  fetchPage: (request: PageRequest) => Promise<PageResult<T>>;
  getKey: (item: T) => string;
  pageSize: number;
  /** Raw text of the search box. It is trimmed and debounced here. */
  search?: string;
  /** False while the page is not ready to load (auth still resolving, for example) */
  enabled?: boolean;
  /** A different value means a different list (another tab): start again at page 1 */
  resetKey?: string;
  /**
   * Query parameter that keeps the page number in the address bar, so going back from a quiz
   * returns to the same page. Leave out for lists that should always open on page 1.
   */
  urlParam?: string;
}

const SEARCH_DELAY_MS = 300;
// A prefetched or visited page is shown straight away for this long, without asking again
const FRESH_MS = 30_000;
const GENERIC_ERROR = "Could not load this list. Check your connection and try again.";

const messageOf = (error: unknown) =>
  error instanceof Error && error.message ? error.message : GENERIC_ERROR;

const pageFromUrl = (param?: string) => {
  if (!param || typeof window === "undefined") return 1;
  const n = Number.parseInt(new URLSearchParams(window.location.search).get(param) || "", 10);
  return Number.isFinite(n) && n > 1 ? n : 1;
};

/**
 * A server-paged list with page numbers: one page of rows is held at a time, never the whole
 * list, so a long list costs the same to show as a short one.
 *
 * What it takes care of, so no page has to:
 * - Only the latest request counts. An answer to an older page, search or tab is dropped.
 * - The page after the one on screen is fetched in the background, so "Next" shows at once.
 * - Removing a row (delete, restore) takes it out at once, then refetches the page so the
 *   first row of the next page moves up into the gap. Emptying the last page steps back one.
 * - A page number past the end (an old link, rows deleted elsewhere) lands on the last page.
 * - A failed page keeps its error separate, with the rows of the last good page gone, so
 *   nothing on screen claims to be a page it is not.
 */
export function usePagination<T>({
  fetchPage,
  getKey,
  pageSize,
  search = "",
  enabled = true,
  resetKey = "",
  urlParam,
}: Options<T>) {
  const [page, setPageState] = useState(() => pageFromUrl(urlParam));
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [pageLoading, setPageLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appliedSearch, setAppliedSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState(search.trim());
  const [reloadTick, setReloadTick] = useState(0);

  const fetchRef = useRef(fetchPage);
  const keyRef = useRef(getKey);
  useEffect(() => {
    fetchRef.current = fetchPage;
    keyRef.current = getKey;
  });

  const latestRequest = useRef(0);
  const cache = useRef(new Map<string, { result: PageResult<T>; at: number }>());
  const itemsRef = useRef<T[]>([]);
  const listKey = useRef<string | null>(null);

  const trimmed = search.trim();
  useEffect(() => {
    if (trimmed === debouncedSearch) return;
    const timer = setTimeout(() => setDebouncedSearch(trimmed), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [trimmed, debouncedSearch]);

  // A new search or another tab starts again at page 1
  const scope = `${resetKey}\u0000${debouncedSearch}`;
  const scopeRef = useRef(scope);
  if (scopeRef.current !== scope) {
    scopeRef.current = scope;
    if (page !== 1) setPageState(1);
  }

  const cacheKey = (p: number) => `${scope}\u0000${p}\u0000${pageSize}`;

  // Keep the page number in the address bar without a navigation
  useEffect(() => {
    if (!urlParam || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (page > 1) url.searchParams.set(urlParam, String(page));
    else url.searchParams.delete(urlParam);
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [page, urlParam]);

  const show = useCallback((result: PageResult<T>) => {
    const seen = new Set<string>();
    const rows = result.items.filter((row) => {
      const key = keyRef.current(row);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    itemsRef.current = rows;
    setItems(rows);
    setTotal(Math.max(result.total, rows.length));
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const request = ++latestRequest.current;
    const fresh = listKey.current !== resetKey;
    const searchNow = debouncedSearch;
    const key = cacheKey(page);
    const hit = cache.current.get(key);

    setError(null);
    if (hit && Date.now() - hit.at < FRESH_MS) {
      show(hit.result);
      setAppliedSearch(searchNow);
      setLoading(false);
      setPageLoading(false);
      listKey.current = resetKey;
      return;
    }
    if (fresh) {
      itemsRef.current = [];
      setItems([]);
      setTotal(0);
      setLoading(true);
    } else {
      // The rows of the previous page stay on screen, dimmed, until this one arrives
      setPageLoading(true);
    }

    fetchRef
      .current({ page, limit: pageSize, search: searchNow })
      .then((result) => {
        if (request !== latestRequest.current) return;
        const lastPage = Math.max(Math.ceil(result.total / pageSize), 1);
        if (result.items.length === 0 && page > lastPage) {
          // Past the end: go to the last page that has rows
          setPageState(lastPage);
          return;
        }
        cache.current.set(key, { result, at: Date.now() });
        show(result);
        setAppliedSearch(searchNow);
        listKey.current = resetKey;
        setLoading(false);
        setPageLoading(false);

        // Fetch the next page now, so "Next" doesn't wait
        if (result.hasNext && !cache.current.has(cacheKey(page + 1))) {
          const nextKey = cacheKey(page + 1);
          fetchRef
            .current({ page: page + 1, limit: pageSize, search: searchNow })
            .then((next) => cache.current.set(nextKey, { result: next, at: Date.now() }))
            .catch(() => {});
        }
      })
      .catch((err) => {
        if (request !== latestRequest.current) return;
        itemsRef.current = [];
        setItems([]);
        setAppliedSearch(searchNow);
        setError(messageOf(err));
        setLoading(false);
        setPageLoading(false);
      });
    // cacheKey is derived from scope, page and pageSize, which are all listed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, page, debouncedSearch, resetKey, reloadTick, pageSize, show]);

  const setPage = useCallback((next: number) => {
    setPageState((current) => (next >= 1 && next !== current ? next : current));
  }, []);

  /** Take a row out after the server confirmed it is gone from this list, then refill the page. */
  const removeItem = useCallback((key: string) => {
    const next = itemsRef.current.filter((row) => keyRef.current(row) !== key);
    if (next.length === itemsRef.current.length) return;
    itemsRef.current = next;
    setItems(next);
    setTotal((count) => Math.max(count - 1, next.length));
    // Every later page has shifted by one row
    cache.current.clear();
    if (next.length === 0) setPageState((p) => (p > 1 ? p - 1 : p));
    setReloadTick((tick) => tick + 1);
  }, []);

  const reload = useCallback(() => {
    cache.current.clear();
    setReloadTick((tick) => tick + 1);
  }, []);

  return {
    items,
    total,
    page,
    totalPages: Math.max(Math.ceil(total / pageSize), 1),
    setPage,
    /** No rows to show yet: first load, or another tab */
    loading,
    /** Another page is loading; the previous page's rows are still on screen */
    pageLoading,
    /** A search is waiting to run or running */
    searching: trimmed !== debouncedSearch || (pageLoading && appliedSearch !== debouncedSearch),
    error,
    /** The search the rows on screen answer */
    appliedSearch,
    removeItem,
    reload,
  };
}
