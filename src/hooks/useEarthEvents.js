import { useEffect, useState } from "react";
import { fetchUsgsEarthquakes, fetchUsgsHistory } from "../api/usgs.js";
import {
  fetchEonetCategories,
  fetchEonetEvents,
  fetchEonetHistory,
} from "../api/eonet.js";

const REFRESH_MS = 120_000;
const TIMEOUT_MS = 45_000;
const EMPTY = [];
const PENDING = { loading: true, events: EMPTY, error: null, updatedAt: null };
const IDLE = { ...PENDING, loading: false };

async function withTimeout(load, signal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener("abort", abort, { once: true });
  const timeout = setTimeout(abort, TIMEOUT_MS);
  try {
    return await load({ signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted && !signal.aborted) {
      throw new Error("The request timed out.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", abort);
  }
}

export function useEarthEvents(mode, days, range) {
  const start = range?.start;
  const end = range?.end;
  const key =
    mode === "live" ? `live:${days}` : start && `history:${start}:${end}`;
  const [{ key: loadedKey, sources }, setResult] = useState({ sources: {} });
  const [categoryResult, setCategoryResult] = useState({
    data: null,
    error: null,
  });
  const [revision, setRevision] = useState(0);
  const categoriesLoaded = categoryResult.data !== null;

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const { signal } = controller;
    const readers =
      mode === "live"
        ? {
            usgs: (options) => fetchUsgsEarthquakes({ ...options, days }),
            nasa: (options) => fetchEonetEvents({ ...options, days }),
          }
        : {
            usgs: (options) => fetchUsgsHistory({ ...options, start, end }),
            nasa: (options) => fetchEonetHistory({ ...options, start, end }),
          };
    let refreshing = false;

    async function refresh() {
      if (refreshing) return;
      refreshing = true;
      // Keep the previous results during a refresh of the same period.
      setResult((previous) => {
        const old = previous.key === key ? previous.sources : {};
        return {
          key,
          sources: {
            usgs: { ...PENDING, ...old.usgs, loading: true, error: null },
            nasa: { ...PENDING, ...old.nasa, loading: true, error: null },
          },
        };
      });

      await Promise.all(
        Object.entries(readers).map(async ([source, read]) => {
          let result;
          try {
            const events = await withTimeout(read, signal);
            result = { events, updatedAt: new Date(), error: null };
          } catch (error) {
            result = { error: error.message };
          }
          if (signal.aborted) return;
          setResult((previous) => ({
            key,
            sources: {
              ...previous.sources,
              [source]: {
                ...previous.sources[source],
                ...result,
                loading: false,
              },
            },
          }));
        }),
      );
      refreshing = false;
    }

    refresh();
    const timer = mode === "live" ? setInterval(refresh, REFRESH_MS) : null;
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [key, mode, days, start, end, revision]);

  useEffect(() => {
    if (categoriesLoaded) return;
    const controller = new AbortController();
    const { signal } = controller;
    setCategoryResult({ data: null, error: null });
    withTimeout(fetchEonetCategories, signal).then(
      (data) => {
        if (!signal.aborted) setCategoryResult({ data, error: null });
      },
      (error) => {
        if (!signal.aborted)
          setCategoryResult({ data: null, error: error.message });
      },
    );
    return () => controller.abort();
  }, [categoriesLoaded, revision]);

  const current = key && loadedKey === key ? sources : {};
  const initial = key ? PENDING : IDLE;
  return {
    usgs: current.usgs ?? initial,
    nasa: current.nasa ?? initial,
    categories: categoryResult.data ?? EMPTY,
    categoryError: categoryResult.error,
    reload: () => setRevision((value) => value + 1),
  };
}
