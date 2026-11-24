import { memo } from "react";
import { latestTime } from "../utils/filters.js";
import { SOURCE_LABELS } from "../utils/sourceLabels.js";
import EventIcon from "./EventIcon.jsx";

const PAGE_SIZE = 50;

export default memo(function EventList({
  events,
  selectedId,
  limit,
  onMore,
  onSelect,
  emptyMessage,
}) {
  return (
    <section aria-labelledby="events-heading">
      <h2 id="events-heading" className="listHeading">
        Events · {events.length}
      </h2>
      {emptyMessage && <p className="muted">{emptyMessage}</p>}
      {events.slice(0, limit).map((event) => {
        const active = selectedId === event.id;
        const time = latestTime(event);
        return (
          <button
            type="button"
            className="eventButton"
            key={event.id}
            aria-pressed={active}
            onClick={(click) => onSelect(event, click.currentTarget)}
          >
            <EventIcon event={event} active={active} />
            <span className="eventCopy">
              <strong>{event.title}</strong>
              <span className="eventMeta">
                {SOURCE_LABELS[event.source]} ·{" "}
                {time ? (
                  <time dateTime={time}>
                    {new Date(time).toLocaleDateString("en-GB", {
                      timeZone: "UTC",
                    })}
                  </time>
                ) : (
                  "Unknown date"
                )}
              </span>
            </span>
          </button>
        );
      })}
      {limit < events.length && (
        <button
          type="button"
          className="moreButton"
          onClick={() => onMore(limit + PAGE_SIZE)}
        >
          Show {Math.min(events.length - limit, PAGE_SIZE)} more
        </button>
      )}
    </section>
  );
});
