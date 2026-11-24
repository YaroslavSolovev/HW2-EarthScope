import { useState } from "react";
import { validateHistoryDates } from "../utils/filters.js";

const dateAt = (timestamp) => new Date(timestamp).toISOString().slice(0, 10);

export default function PeriodPicker({
  mode,
  onMode,
  days,
  onDays,
  range,
  onRange,
}) {
  const [start, setStart] = useState(() => dateAt(Date.now() - 6 * 86_400_000));
  const [end, setEnd] = useState(() => dateAt(Date.now()));
  const [error, setError] = useState(null);
  const today = dateAt(Date.now());

  function submit(event) {
    event.preventDefault();
    const message = validateHistoryDates(start, end);
    setError(message);
    if (!message) onRange({ start, end });
  }

  return (
    <>
      <div className="modeTabs" role="group" aria-label="View mode">
        <button
          type="button"
          className={mode === "live" ? "active" : ""}
          aria-pressed={mode === "live"}
          onClick={() => onMode("live")}
        >
          Live
        </button>
        <button
          type="button"
          className={mode === "history" ? "active" : ""}
          aria-pressed={mode === "history"}
          onClick={() => onMode("history")}
        >
          History
        </button>
      </div>
      {mode === "live" ? (
        <label className="field">
          Period
          <select
            value={days}
            onChange={(event) => onDays(Number(event.target.value))}
          >
            <option value={1}>Last 24 hours</option>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
          </select>
        </label>
      ) : (
        <form className="historyForm" onSubmit={submit} noValidate>
          <div className="dateFields">
            <label className="field">
              From UTC
              <input
                type="date"
                required
                value={start}
                max={today}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "date-error" : undefined}
                onChange={(event) => {
                  setStart(event.target.value);
                  setError(null);
                }}
              />
            </label>
            <label className="field">
              To UTC
              <input
                type="date"
                required
                value={end}
                max={today}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "date-error" : undefined}
                onChange={(event) => {
                  setEnd(event.target.value);
                  setError(null);
                }}
              />
            </label>
          </div>
          <p className="muted">
            Up to 90 calendar days. NASA history may be incomplete.
          </p>
          {error && (
            <p id="date-error" className="error" role="alert">
              {error}
            </p>
          )}
          <button className="retry" type="submit">
            Find events
          </button>
          {range && (
            <p className="muted">
              Period {range.start} – {range.end} UTC
            </p>
          )}
        </form>
      )}
    </>
  );
}
