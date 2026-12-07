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

interface Options<T> {
  fetchPage: (request: PageRequest) => Promise<PageResult<T>>;
  getKey: (item: T) => string;
  pageSize?: number;
  /** Raw text of the search box. It is trimmed and debounced here. */
  search?: string;
  /** False while the page is not ready to load (auth still resolving, for example) */
  enabled?: boolean;
  /** A different value means a different list (another tab): start again from an empty one */
  resetKey?: string;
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

const SEARCH_DELAY_MS = 300;
const GENERIC_ERROR = "Could not load this list. Check your connection and try again.";

const messageOf = (error: unknown) =>
  error instanceof Error && error.message ? error.message : GENERIC_ERROR;

/**
 * A server-paged list with "Load more" and server-side search.
 *
 * What it takes care of, so no page has to:
 * - Only the latest request counts. An answer to an older search, tab or page is dropped.
 * - A row is never listed twice, whatever the server sends.
 * - Removing a row (delete, restore) shifts every later row up by one on the server. The next
 *   page is therefore worked out from how many rows are held, not from a page counter, so the
 *   row that slid into the gap is not skipped.
 * - When every loaded row has been removed but the server has more, the next ones are fetched,
 *   so "nothing here" is only shown when it is true.
 * - A failed first page and a failed "Load more" are separate errors: the second keeps the
 *   rows already on screen.
 */
export function usePagedList<T>({
  fetchPage,
  getKey,
  pageSize = 20,
  search = "",
  enabled = true,
  resetKey = "",
}: Options<T>) {
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moreError, setMoreError] = useState<string | null>(null);
  const [appliedSearch, setAppliedSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState(search.trim());
  const [reloadTick, setReloadTick] = useState(0);

  // Callers pass inline functions; reading them through refs keeps the effects below from
  // re-running on every render.
  const fetchRef = useRef(fetchPage);
  const keyRef = useRef(getKey);
  useEffect(() => {
    fetchRef.current = fetchPage;
    keyRef.current = getKey;
  });

  const itemsRef = useRef<T[]>([]);
  const latestRequest = useRef(0);
  const busyMore = useRef(false);
  const appliedRef = useRef("");
  // Pages to step past when a "Load more" brought back only rows that are already held
  const pageBump = useRef(0);
  const loadedKey = useRef<string | null>(null);

  const commit = useCallback((next: T[]) => {
    itemsRef.current = next;
    setItems(next);
  }, []);

  const unique = useCallback((rows: T[], held: T[] = []) => {
    const seen = new Set(held.map((row) => keyRef.current(row)));
    return rows.filter((row) => {
      const key = keyRef.current(row);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, []);

  const trimmed = search.trim();
  useEffect(() => {
    if (trimmed === debouncedSearch) return;
    const timer = setTimeout(() => setDebouncedSearch(trimmed), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [trimmed, debouncedSearch]);

  // First page: on mount, on a new search, on another tab, on reload()
  useEffect(() => {
    if (!enabled) return;
    const request = ++latestRequest.current;
    const freshList = loadedKey.current !== resetKey;
    busyMore.current = false;
    pageBump.current = 0;
    setLoadingMore(false);
    setMoreError(null);
    setError(null);
    if (freshList) {
      // Another list entirely: its rows must not show under the new tab while it loads
      commit([]);
      setTotal(0);
      setHasMore(false);
      setLoading(true);
    } else {
      setSearching(true);
    }

    fetchRef
      .current({ page: 1, limit: pageSize, search: debouncedSearch })
      .then((result) => {
        if (request !== latestRequest.current) return;
        const rows = unique(result.items);
        commit(rows);
        setTotal(Math.max(result.total, rows.length));
        setHasMore(result.hasNext && rows.length > 0);
        appliedRef.current = debouncedSearch;
        setAppliedSearch(debouncedSearch);
        loadedKey.current = resetKey;
      })
      .catch((err) => {
        if (request !== latestRequest.current) return;
        commit([]);
        setTotal(0);
        setHasMore(false);
        appliedRef.current = debouncedSearch;
        setAppliedSearch(debouncedSearch);
        setError(messageOf(err));
      })
      .finally(() => {
        if (request !== latestRequest.current) return;
        setLoading(false);
        setSearching(false);
      });
  }, [enabled, debouncedSearch, resetKey, reloadTick, pageSize, commit, unique]);

  const loadMore = useCallback(async () => {
    if (busyMore.current) return;
    // Not bumped: a new search or tab bumps it, and that is what cancels this request
    const request = latestRequest.current;
    busyMore.current = true;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const page = Math.floor(itemsRef.current.length / pageSize) + 1 + pageBump.current;
      const result = await fetchRef.current({ page, limit: pageSize, search: appliedRef.current });
      if (request !== latestRequest.current) return;
      const fresh = unique(result.items, itemsRef.current);
      // Rows were added on the server since the list was opened, so this page was all repeats
      if (fresh.length === 0 && result.hasNext) pageBump.current += 1;
      const next = [...itemsRef.current, ...fresh];
      commit(next);
      setTotal(Math.max(result.total, next.length));
      setHasMore(result.hasNext && result.items.length > 0);
    } catch (err) {
      if (request !== latestRequest.current) return;
      setMoreError(messageOf(err));
    } finally {
      if (request === latestRequest.current) {
        busyMore.current = false;
        setLoadingMore(false);
      }
    }
  }, [pageSize, commit, unique]);

  // Everything loaded was removed, but the server has more
  useEffect(() => {
    if (enabled && !loading && !searching && !loadingMore && !error && !moreError && items.length === 0 && hasMore) {
      loadMore();
    }
  }, [enabled, loading, searching, loadingMore, error, moreError, items.length, hasMore, loadMore]);

  /** Take a row out after the server confirmed it is gone from this list. */
  const removeItem = useCallback(
    (key: string) => {
      const next = itemsRef.current.filter((row) => keyRef.current(row) !== key);
      if (next.length === itemsRef.current.length) return;
      commit(next);
      setTotal((count) => Math.max(count - 1, next.length));
    },
    [commit],
  );

  const reload = useCallback(() => setReloadTick((tick) => tick + 1), []);

  return {
    items,
    total,
    hasMore,
    /** No rows to show yet: first load, or another tab */
    loading,
    /** A search is waiting to run or running; the previous rows stay on screen */
    searching: searching || trimmed !== debouncedSearch,
    loadingMore,
    error,
    moreError,
    /** The search the rows on screen answer */
    appliedSearch,
    loadMore,
    removeItem,
    reload,
  };
}
