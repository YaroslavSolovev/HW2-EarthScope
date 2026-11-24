import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AppHeader from "./components/AppHeader.jsx";
import DataSources from "./components/DataSources.jsx";
import EventDetails from "./components/EventDetails.jsx";
import EventFilters, {
  INITIAL_FILTERS,
  categoryChecked,
} from "./components/EventFilters.jsx";
import EventList from "./components/EventList.jsx";
import PeriodPicker from "./components/PeriodPicker.jsx";
import ReplayPanel from "./components/ReplayPanel.jsx";
import WorldMap from "./components/Map/WorldMap.jsx";
import { useEarthEvents } from "./hooks/useEarthEvents.js";
import { useReplay } from "./hooks/useReplay.js";
import { eventsInPeriod, filterEvents, latestTime } from "./utils/filters.js";
import { getLatestObservation } from "./utils/observations.js";
import {
  eventsAtReplayTime,
  latestReplayCheckpoint,
  replayCheckpoints,
  replayStats,
} from "./utils/replay.js";

export default function App() {
  const [mode, setMode] = useState("live");
  const [days, setDays] = useState(7);
  const [historyRange, setHistoryRange] = useState(null);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [limit, setLimit] = useState(50);
  const [selection, setSelection] = useState(null);
  const detailsRef = useRef(null);

  const range = mode === "history" ? historyRange : null;
  const { usgs, nasa, categories, categoryError, reload } = useEarthEvents(
    mode,
    days,
    range,
  );
  const replay = useReplay(range);
  const { revealObservation } = replay;

  const availableCategories = useMemo(() => {
    const titles = new Map([["earthquake", "Earthquakes"]]);
    for (const { id, title } of categories) {
      if (id !== "earthquake" && id !== "earthquakes") titles.set(id, title);
    }
    for (const { categoryIds } of nasa.events) {
      for (const id of categoryIds) {
        if (!titles.has(id)) {
          const name = id.replace(/([a-z])([A-Z])/g, "$1 $2");
          titles.set(id, name[0].toUpperCase() + name.slice(1));
        }
      }
    }
    return Array.from(titles, ([id, title]) => ({ id, title }));
  }, [categories, nasa.events]);

  const periodEvents = useMemo(
    () =>
      eventsInPeriod([...usgs.events, ...nasa.events], mode, days, range).sort(
        (a, b) => latestTime(b).localeCompare(latestTime(a)),
      ),
    [usgs, nasa, mode, days, range],
  );
  const events = useMemo(() => {
    const selection = filters.categories;
    const categoryIds =
      selection.all && !selection.exceptions.size
        ? null
        : new Set(
            availableCategories
              .filter(({ id }) => categoryChecked(selection, id))
              .map(({ id }) => id),
          );
    return filterEvents(periodEvents, { ...filters, categoryIds });
  }, [availableCategories, filters, periodEvents]);

  const periodCounts = useMemo(() => replayStats(periodEvents), [periodEvents]);
  const timestamps = useMemo(
    () => (range ? replayCheckpoints(events) : []),
    [events, range],
  );
  const cutoff = latestReplayCheckpoint(timestamps, replay.time);
  const mapEvents = useMemo(() => {
    if (!range) return events;
    return eventsAtReplayTime(
      events,
      cutoff === undefined ? null : new Date(cutoff),
    );
  }, [events, range, cutoff]);
  const stats = useMemo(() => replayStats(mapEvents), [mapEvents]);
  const selectedEvent = selection
    ? mapEvents.find(({ id }) => id === selection.id)
    : null;

  const selectEvent = useCallback(
    (event, trigger = null) => {
      const time = revealObservation(Date.parse(event.firstObservedAt));
      const visibleEvent =
        time === null ? event : eventsAtReplayTime([event], new Date(time))[0];
      const observation = visibleEvent && getLatestObservation(visibleEvent);
      setSelection({ id: event.id, geometry: observation?.geometry, trigger });
    },
    [revealObservation],
  );

  useEffect(() => {
    if (!selection?.trigger) return;
    detailsRef.current?.focus();
  }, [selection]);

  function closeDetails() {
    setSelection(null);
    selection?.trigger?.focus();
  }

  function resetView() {
    setSelection(null);
    setLimit(50);
    replay.reset();
  }

  function changeMode(next) {
    if (next === mode) return;
    resetView();
    setMode(next);
  }

  function changeDays(next) {
    resetView();
    setDays(next);
  }

  function applyRange(next) {
    if (range?.start === next.start && range?.end === next.end) {
      if (!usgs.loading && !nasa.loading) reload();
      return;
    }
    resetView();
    setHistoryRange(next);
  }

  function changeFilters(next) {
    setFilters((previous) => ({ ...previous, ...next }));
    setLimit(50);
  }

  const canReload = mode === "live" || Boolean(range);
  let emptyMessage;
  if (!canReload) emptyMessage = "Choose dates and click Find events.";
  else if (!events.length && !usgs.loading && !nasa.loading) {
    emptyMessage =
      usgs.updatedAt || nasa.updatedAt
        ? "No events match the selected period and filters."
        : "Event data is unavailable. Reload to try again.";
  }

  return (
    <div className="app">
      <AppHeader />
      <div className="body">
        <main className="main" aria-label="Event map">
          <div className="mapwrap">
            <WorldMap
              events={mapEvents}
              selectedEvent={selectedEvent}
              focus={selection}
              onSelectEvent={selectEvent}
            />
            <EventDetails
              event={selectedEvent}
              categories={availableCategories}
              onClose={closeDetails}
              detailsRef={detailsRef}
              replaying={Boolean(range)}
            />
          </div>
          {range && (
            <div className="timeline">
              <ReplayPanel
                key={`${range.start}:${range.end}`}
                replay={replay}
                stats={stats}
                hasEvents={events.length > 0}
              />
            </div>
          )}
        </main>
        <aside className="side" aria-label="Event controls and results">
          <PeriodPicker
            mode={mode}
            onMode={changeMode}
            days={days}
            onDays={changeDays}
            range={range}
            onRange={applyRange}
          />
          <DataSources
            usgs={usgs}
            nasa={nasa}
            counts={periodCounts}
            categoryError={categoryError}
            canReload={canReload}
            onReload={reload}
          />
          <EventFilters
            categories={availableCategories}
            filters={filters}
            onChange={changeFilters}
          />
          <EventList
            events={events}
            selectedId={selectedEvent?.id}
            limit={limit}
            onMore={setLimit}
            onSelect={selectEvent}
            emptyMessage={emptyMessage}
          />
        </aside>
      </div>
    </div>
  );
}
