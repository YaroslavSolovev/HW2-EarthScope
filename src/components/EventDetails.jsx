import { getLatestObservation } from "../utils/observations.js";
import { SOURCE_LABELS } from "../utils/sourceLabels.js";
import EventIcon from "./EventIcon.jsx";
import styles from "./EventDetails.module.css";

function dateText(value) {
  if (!value) return "Unknown date";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Unknown date"
    : date.toLocaleString("en-GB", { timeZone: "UTC" }) + " UTC";
}

function sourceRecordUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export default function EventDetails({
  event,
  categories,
  onClose,
  detailsRef,
  replaying,
}) {
  if (!event) return null;

  const names = event.categoryIds.map((id) =>
    id === "earthquake"
      ? "Earthquake"
      : categories.find((item) => item.id === id)?.title || id,
  );
  const latest = getLatestObservation(event);
  const sourceUrl = sourceRecordUrl(event.sourceUrl);

  return (
    <section
      className={styles.card}
      ref={detailsRef}
      tabIndex={-1}
      aria-label="Event details"
    >
      <div className={styles.top}>
        <span className={styles.source}>{SOURCE_LABELS[event.source]}</span>
        <button
          type="button"
          className={styles.close}
          onClick={onClose}
          aria-label="Close event details"
        >
          ×
        </button>
      </div>
      <div className={styles.titleRow}>
        <EventIcon event={event} size={46} active />
        <h2>{event.title}</h2>
      </div>
      <p className={styles.categories}>
        {names.join(" · ") || "Unknown category"}
      </p>
      <dl className={styles.fields}>
        <div>
          <dt>First observation</dt>
          <dd>{dateText(event.firstObservedAt)}</dd>
        </div>
        <div>
          <dt>Latest observation</dt>
          <dd>{dateText(latest?.time)}</dd>
        </div>
        <div>
          <dt>
            {replaying && event.source === "eonet"
              ? "Status at replay time"
              : "Status"}
          </dt>
          <dd>
            {event.status === "unknown"
              ? "Unknown"
              : event.status === "open"
                ? "Open"
                : "Closed"}
          </dd>
        </div>
        {event.intensity?.value != null && (
          <div>
            <dt>Magnitude</dt>
            <dd>
              {event.intensity.value} {event.intensity.scale || ""}
            </dd>
          </div>
        )}
        {event.metadata?.depthKm != null && (
          <div>
            <dt>Depth</dt>
            <dd>{event.metadata.depthKm} km</dd>
          </div>
        )}
      </dl>
      <p className={styles.note}>
        Dated geometries:{" "}
        {event.observations.filter((item) => item.time).length}
      </p>
      {event.source === "eonet" && (
        <p className={styles.note}>
          00:00 UTC may mean that the source provided a date without an exact
          time.
        </p>
      )}
      {sourceUrl && (
        <a
          className={styles.link}
          href={sourceUrl}
          target="_blank"
          rel="noreferrer"
        >
          Open source record ↗
        </a>
      )}
    </section>
  );
}
