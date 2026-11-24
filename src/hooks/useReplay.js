import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { minimumReplaySeconds, replayTime } from "../utils/replay.js";

export function useReplay(range) {
  const [cursor, setCursor] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(20);
  const latestCursor = useRef(null);
  const start = useMemo(() => replayTime(range, 0)?.getTime(), [range]);
  const end = useMemo(() => replayTime(range, 1)?.getTime(), [range]);
  const minimum = minimumReplaySeconds(range);
  const seconds = Math.max(minimum, duration);

  const updateCursor = useCallback((value) => {
    latestCursor.current = value;
    setCursor(value);
  }, []);

  useEffect(() => {
    if (!playing || start === undefined) return;
    const initial = latestCursor.current ?? start;
    const startedAt = performance.now();
    let frame = requestAnimationFrame(advance);

    function advance(now) {
      const elapsed = (now - startedAt) / (seconds * 1000);
      const next = Math.min(end, initial + Math.floor(elapsed * (end - start)));
      updateCursor(next);
      if (next === end) setPlaying(false);
      else frame = requestAnimationFrame(advance);
    }

    return () => cancelAnimationFrame(frame);
  }, [start, end, playing, seconds, updateCursor]);

  const seek = useCallback(
    (value) => {
      setPlaying(false);
      updateCursor(value);
    },
    [updateCursor],
  );

  const revealObservation = useCallback(
    (timestamp) => {
      if (start === undefined) return null;
      const current = latestCursor.current ?? start;
      if (timestamp <= current) return current;
      seek(timestamp);
      return timestamp;
    },
    [start, seek],
  );

  const time = cursor ?? start;
  const atEnd = time === end;
  return {
    time,
    playing,
    atEnd,
    seconds,
    minimum,
    start,
    end,
    reset: () => seek(null),
    seek,
    revealObservation,
    toggle() {
      if (atEnd) updateCursor(start);
      setPlaying(!playing);
    },
    changeDuration(value) {
      const seconds = Number(value);
      if (!value.trim() || !Number.isFinite(seconds)) return;
      setDuration(Math.min(600, Math.max(minimum, Math.round(seconds))));
    },
  };
}
