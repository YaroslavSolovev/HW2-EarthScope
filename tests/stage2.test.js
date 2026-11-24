import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  eventsInPeriod,
  filterEvents,
  validateHistoryDates,
} from "../src/utils/filters.js";
import { mergeEvents } from "../src/utils/mergeEvents.js";
import { fetchUsgsHistory } from "../src/api/usgs.js";
import { normalizeUsgsResponse } from "../src/utils/normalizeUsgs.js";
import { normalizeEonetResponse } from "../src/utils/normalizeEonet.js";
import {
  pointNearLongitude,
  polygonNearLongitude,
} from "../src/utils/mapCoordinates.js";
import {
  eventIconLabel,
  eventIconSrc,
  eventKind,
} from "../src/utils/eventIcons.js";
import {
  eventsAtReplayTime,
  minimumReplaySeconds,
  latestReplayCheckpoint,
  periodDays,
  replayCheckpoints,
  replayStats,
} from "../src/utils/replay.js";

const observation = (time, lon = 10) => ({
  time,
  geometry: { type: "Point", coordinates: [lon, 20] },
});

test("History accepts 90 days and rejects future dates", () => {
  const now = new Date("2026-11-05T12:00:00Z");
  assert.equal(validateHistoryDates("2026-08-08", "2026-11-05", now), null);
  assert.match(validateHistoryDates("2026-08-07", "2026-11-05", now), /90/);
  assert.match(validateHistoryDates("2026-11-06", "2026-11-06", now), /future/);
});

test("History keeps observations inside the selected dates", () => {
  const event = {
    id: "eonet:1",
    observations: [
      observation("2026-10-31T23:59:59.000Z"),
      observation("2026-11-01T00:00:00.000Z"),
      observation("2026-11-02T00:00:00.000Z"),
    ],
  };
  const result = eventsInPeriod([event], "history", 7, {
    start: "2026-11-01",
    end: "2026-11-01",
  });
  assert.equal(result.length, 1);
  assert.equal(result[0].observations.length, 1);
  assert.equal(result[0].firstObservedAt, "2026-11-01T00:00:00.000Z");
});

test("Multi-category events and filters work together", () => {
  const events = [
    {
      source: "usgs",
      categoryIds: ["earthquake"],
      title: "Japan",
      metadata: {},
      intensity: { value: 5.1 },
    },
    {
      source: "eonet",
      categoryIds: ["wildfires", "drought"],
      title: "Fire",
      metadata: {},
      status: "closed",
    },
  ];
  assert.deepEqual(
    filterEvents(events, {
      categoryIds: new Set(["drought"]),
      query: "fire",
      minMagnitude: "6",
      status: "closed",
    }),
    [events[1]],
  );
  assert.equal(
    filterEvents(events, {
      categoryIds: new Set(),
      query: "",
      minMagnitude: "",
      status: "all",
    }).length,
    0,
  );
});

test("Repeated events preserve different observations", () => {
  const first = {
    id: "eonet:1",
    categoryIds: ["wildfires"],
    observations: [observation("2026-11-01T00:00:00Z")],
  };
  const second = {
    ...first,
    categoryIds: ["drought"],
    observations: [
      observation("2026-11-01T00:00:00Z"),
      observation("2026-11-02T00:00:00Z", 11),
    ],
  };
  const result = mergeEvents([first, second]);
  assert.equal(result.length, 1);
  assert.equal(result[0].observations.length, 2);
  assert.deepEqual(result[0].categoryIds, ["wildfires", "drought"]);
});

test("USGS HTTP 204 returns an empty history result", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url) => {
    requests.push(url.searchParams);
    return { status: 204 };
  };
  try {
    const result = await fetchUsgsHistory({
      start: "2024-01-01",
      end: "2024-01-16",
    });
    assert.deepEqual(result, []);
    assert.equal(requests.length, 2);
    assert.equal(requests[0].get("endtime"), "2024-01-15T23:59:59.999Z");
    assert.equal(requests[1].get("starttime"), "2024-01-16T00:00:00.000Z");
    assert.equal(requests[1].get("endtime"), "2024-01-16T23:59:59.999Z");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Invalid records are ignored without losing other source results", () => {
  const valid = {
    geometry: { type: "Point", coordinates: [10, 20, 30] },
    properties: { time: 1704067200000, place: "Japan" },
  };
  const usgs = normalizeUsgsResponse({
    features: [
      { ...valid, geometry: { type: "Point", coordinates: {} } },
      { ...valid, properties: { time: "invalid" } },
      valid,
      { ...valid, properties: { time: 1704067200001 } },
    ],
  });
  assert.equal(usgs.length, 2);
  assert.notEqual(usgs[0].id, usgs[1].id);
  assert.equal(usgs[0].title, "Japan");

  const nasa = normalizeEonetResponse({
    events: [
      {
        id: "invalid",
        geometry: [{ type: "Point", coordinates: [10, 20], date: false }],
      },
      {
        id: "valid",
        categories: [{ id: "wildfires" }],
        geometry: [
          { type: "Point", coordinates: [10, 20], date: "2024-01-01" },
        ],
      },
    ],
  });
  assert.deepEqual(
    nasa.map(({ id }) => id),
    ["eonet:valid"],
  );
});

test("Live excludes future observations and enforces the rolling cutoff", () => {
  const now = Date.parse("2024-01-02T00:00:00.000Z");
  const events = [
    { observations: [observation("2023-12-31T23:59:59.999Z")] },
    { observations: [observation("2024-01-01T00:00:00.000Z")] },
    { observations: [observation("2024-01-02T00:00:00.001Z")] },
  ];
  assert.deepEqual(eventsInPeriod(events, "live", 1, null, now), [events[1]]);
});

test("Replay uses real observations and enforces minimum duration", () => {
  const range = { start: "2026-11-01", end: "2026-11-10" };
  const event = {
    id: "eonet:2",
    source: "eonet",
    observations: [
      observation("2026-11-02T00:00:00Z"),
      observation("2026-11-06T00:00:00Z", 12),
    ],
  };
  assert.equal(periodDays(range), 10);
  assert.equal(minimumReplaySeconds(range), 20);
  const visible = eventsAtReplayTime([event], new Date("2026-11-03T00:00:00Z"));
  assert.equal(visible.length, 1);
  assert.equal(visible[0].observations.length, 1);
  assert.deepEqual(replayStats(visible), { total: 1, usgs: 0, eonet: 1 });
});

test("Replay crosses observation boundaries in both directions", () => {
  const first = "2024-01-01T00:00:00.000Z";
  const next = "2024-01-01T12:00:00.000Z";
  const timestamps = replayCheckpoints([
    {
      observations: [
        observation(next),
        observation(first),
        observation(first, 11),
      ],
    },
  ]);
  assert.deepEqual(timestamps, [Date.parse(first), Date.parse(next)]);
  assert.equal(
    latestReplayCheckpoint(timestamps, Date.parse(next)),
    Date.parse(next),
  );
  assert.equal(
    latestReplayCheckpoint(timestamps, Date.parse(next) - 1),
    Date.parse(first),
  );
  assert.equal(
    latestReplayCheckpoint(timestamps, Date.parse(first) - 1),
    undefined,
  );
});

test("Replay updates the NASA status at closure even without a new observation", () => {
  const first = "2024-01-01T00:00:00.000Z";
  const closedAt = "2024-01-01T12:00:00.000Z";
  const event = {
    source: "eonet",
    status: "closed",
    closedAt,
    observations: [observation(first)],
  };
  const checkpoints = replayCheckpoints([event]);
  assert.deepEqual(checkpoints, [Date.parse(first), Date.parse(closedAt)]);
  assert.equal(
    eventsAtReplayTime([event], new Date(Date.parse(closedAt) - 1))[0].status,
    "open",
  );
  assert.equal(
    eventsAtReplayTime([event], new Date(closedAt))[0].status,
    "closed",
  );
});

test("Map keeps points and polygon rings together across the antimeridian", () => {
  const outer = [
    [179, 50],
    [-179, 50],
    [-179, 52],
    [179, 52],
    [179, 50],
  ];
  const hole = [
    [-179.5, 50.5],
    [179.5, 50.5],
    [179.5, 51.5],
    [-179.5, 51.5],
    [-179.5, 50.5],
  ];
  assert.deepEqual(pointNearLongitude([-179, 51], 179), [51, 181]);
  assert.deepEqual(pointNearLongitude([179, 51], -179), [51, -181]);
  const [outerEast, holeEast] = polygonNearLongitude([outer, hole], 178);
  assert.deepEqual(
    outerEast.map(([, lon]) => lon),
    [179, 181, 181, 179, 179],
  );
  assert.deepEqual(
    holeEast.map(([, lon]) => lon),
    [180.5, 179.5, 179.5, 180.5, 180.5],
  );
  const [outerWest] = polygonNearLongitude([outer, hole], -178);
  assert.deepEqual(
    outerWest.map(([, lon]) => lon),
    [-181, -179, -179, -181, -181],
  );
});

test("Categories receive clear icon types and labels", () => {
  assert.equal(
    eventKind({ source: "eonet", categoryIds: ["wildfires"] }),
    "fire",
  );
  assert.equal(
    eventIconLabel({ source: "eonet", categoryIds: ["floods"] }),
    "Flood",
  );
  assert.equal(
    eventIconLabel({ source: "usgs", categoryIds: ["earthquake"] }),
    "Earthquake",
  );
});

test("Each event category has its own transparent sticker, including the fallback", () => {
  const categories = [
    "earthquake",
    "wildfires",
    "volcanoes",
    "severeStorms",
    "floods",
    "landslides",
    "drought",
    "snow",
    "seaLakeIce",
    "tempExtremes",
    "dustHaze",
    "manmade",
    "waterColor",
  ];
  const sources = categories.map((id) => eventIconSrc({ categoryIds: [id] }));
  const fallback = eventIconSrc({
    categoryIds: ["constructor", "new-category"],
  });
  assert.equal(fallback, eventIconSrc({}));
  sources.push(fallback);
  assert.equal(new Set(sources).size, categories.length + 1);
  for (const src of sources) {
    const image = readFileSync(new URL(src));
    assert.equal(image.toString("ascii", 8, 16), "WEBPVP8X", src);
    assert.equal(image[20] & 0x10, 0x10, `${src} must have an alpha channel`);
  }
});
