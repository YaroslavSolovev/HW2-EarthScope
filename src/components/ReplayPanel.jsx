import { useState } from "react";

const formatTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default function ReplayPanel({ replay, stats, hasEvents }) {
  const [draft, setDraft] = useState(null);
  const { time, start, end, playing, atEnd, seconds, minimum } = replay;
  const timeLabel = `${formatTime.format(time)} UTC`;
  const progress = Math.round(((time - start) / (end - start)) * 1000);
  return (
    <section className="replayPanel" aria-label="Historical event replay">
      <div className="replayTopline">
        <strong>Replay</strong>
        <time dateTime={new Date(time).toISOString()}>{timeLabel}</time>
        <span className="replayStats">
          On map {stats.total} · USGS {stats.usgs} · NASA {stats.eonet}
        </span>
      </div>
      <div className="replayControls">
        <button
          type="button"
          className="replayButton"
          onClick={replay.toggle}
          disabled={!hasEvents && !playing}
        >
          {playing ? "Pause" : atEnd ? "Restart" : "Play"}
        </button>
        <button
          type="button"
          className="replayReset"
          onClick={replay.reset}
          disabled={!hasEvents && time === start}
        >
          Reset
        </button>
        <input
          className="replaySlider"
          type="range"
          min="0"
          max="1000"
          value={progress}
          onChange={(event) =>
            replay.seek(
              start +
                Math.round(((end - start) * Number(event.target.value)) / 1000),
            )
          }
          aria-label="Current replay moment"
          aria-valuetext={timeLabel}
        />
        <label className="replayDuration">
          Seconds
          <input
            type="number"
            min={minimum}
            max="600"
            value={draft ?? seconds}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => {
              if (draft !== null) replay.changeDuration(draft);
              setDraft(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
          />
        </label>
      </div>
      <small>Replay duration {minimum}–600 seconds</small>
    </section>
  );
}
