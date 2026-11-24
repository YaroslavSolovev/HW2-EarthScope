import { memo, useCallback, useEffect, useMemo, useState } from "react";
import L from "leaflet";
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polygon,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import styles from "./WorldMap.module.css";
import {
  eventIconMeta,
  eventIconSrc,
  eventKind,
} from "../../utils/eventIcons.js";
import { getLatestObservation } from "../../utils/observations.js";
import {
  pointNearLongitude,
  polygonNearLongitude,
} from "../../utils/mapCoordinates.js";

const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const MAP_STYLES = {
  terrain: {
    name: "Terrain",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution: `Map data ${OSM_ATTRIBUTION}, SRTM | Map style &copy; <a href="https://opentopomap.org/">OpenTopoMap</a>`,
  },
  openstreetmap: {
    name: "OpenStreetMap",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: OSM_ATTRIBUTION,
  },
};

const iconCache = new Map();
const STICKER_SIZE = 44;

function eventMarkerIcon(event, active = false) {
  const key = `${eventKind(event)}:${active}`;
  if (!iconCache.has(key)) {
    const meta = eventIconMeta(event);
    iconCache.set(
      key,
      L.divIcon({
        className: active
          ? `${styles.eventMarker} ${styles.eventMarkerActive}`
          : styles.eventMarker,
        html: `<img src="${eventIconSrc(event)}" title="${meta.label}" alt="" draggable="false" />`,
        iconSize: [STICKER_SIZE, STICKER_SIZE],
        iconAnchor: [STICKER_SIZE / 2, STICKER_SIZE / 2],
        tooltipAnchor: [0, -STICKER_SIZE / 2],
        popupAnchor: [0, -STICKER_SIZE / 2],
      }),
    );
  }
  return iconCache.get(key);
}

function activateOnKey(event, activate) {
  const key = event.originalEvent;
  if (key.key !== "Enter" && key.key !== " ") return;
  key.preventDefault();
  if (!key.repeat) activate();
}

function markerHandlers(activate) {
  return {
    click: activate,
    keydown: (event) => activateOnKey(event, activate),
  };
}

function FocusEvent({ focus }) {
  const map = useMap();
  useEffect(() => {
    const geometry = focus?.geometry;
    if (!geometry) return;
    const longitude = map.getCenter().lng;
    if (geometry.type === "Point") {
      map.flyTo(
        pointNearLongitude(geometry.coordinates, longitude),
        Math.max(map.getZoom(), 6),
        { duration: 0.7 },
      );
    } else {
      const bounds = L.latLngBounds(
        polygonNearLongitude(geometry.coordinates, longitude).flat(),
      );
      map.flyToBounds(bounds.pad(0.8), { maxZoom: 6, duration: 0.7 });
    }
  }, [focus, map]);
  return null;
}

function ResizeMap() {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

function ClusteredPoints({ points, viewport, onSelectEvent }) {
  const map = useMap();
  const groups = useMemo(() => {
    const cells = new Map();
    const { bounds, longitude, zoom } = viewport;
    for (const { event, observation } of points) {
      const position = pointNearLongitude(
        observation.geometry.coordinates,
        longitude,
      );
      if (!bounds.contains(position)) continue;
      const pixel = map.project(position, zoom);
      // At the maximum zoom, the map shows individual events.
      const key =
        zoom === map.getMaxZoom()
          ? event.id
          : `${Math.floor(pixel.x / 70)}:${Math.floor(pixel.y / 70)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push({ event, position });
    }
    return cells;
  }, [points, map, viewport]);

  return Array.from(groups, ([key, group]) => {
    const [{ event, position }] = group;
    if (group.length === 1) {
      return (
        <Marker
          key={event.id}
          position={position}
          title={event.title}
          icon={eventMarkerIcon(event)}
          eventHandlers={markerHandlers(() => onSelectEvent(event))}
        >
          <Tooltip direction="top">{event.title}</Tooltip>
        </Marker>
      );
    }
    const center = L.latLngBounds(
      group.map((item) => item.position),
    ).getCenter();
    const size = Math.min(52, 24 + Math.log2(group.length) * 6);
    const icon = L.divIcon({
      className: styles.clusterCount,
      html: String(group.length),
      iconSize: [size, size],
    });
    return (
      <Marker
        key={key}
        position={center}
        icon={icon}
        title={`${group.length} events, zoom in`}
        eventHandlers={markerHandlers(() =>
          map.setView(center, Math.min(map.getZoom() + 2, map.getMaxZoom())),
        )}
      />
    );
  });
}

function EventShape({
  event,
  observation,
  selected,
  previous,
  longitude,
  onSelectEvent,
}) {
  const { geometry, time } = observation;
  const date = new Date(time).toLocaleDateString("en-GB", { timeZone: "UTC" });
  const popup = (
    <Popup>
      {previous ? (
        `Previous observation · ${date} UTC`
      ) : (
        <>
          <strong>{event.title}</strong>
          <br />
          {date} UTC
        </>
      )}
    </Popup>
  );

  if (geometry.type === "Point") {
    const position = pointNearLongitude(geometry.coordinates, longitude);
    if (previous) {
      return (
        <CircleMarker
          center={position}
          radius={4}
          pathOptions={{
            color: "#f1f5f9",
            fillColor: "#94a3b8",
            fillOpacity: 0.7,
          }}
        >
          {popup}
        </CircleMarker>
      );
    }
    return (
      <Marker
        position={position}
        title={event.title}
        icon={eventMarkerIcon(event, true)}
        zIndexOffset={1000}
        eventHandlers={{
          keydown: (event) =>
            activateOnKey(event, () => event.target.openPopup()),
        }}
      >
        {popup}
      </Marker>
    );
  }

  const color = eventIconMeta(event).color;
  const positions = polygonNearLongitude(geometry.coordinates, longitude);
  const pathOptions = previous
    ? { color: "#f1f5f9", weight: 1, dashArray: "4 4", fillOpacity: 0.08 }
    : { color, weight: selected ? 3 : 2, fillOpacity: selected ? 0.4 : 0.2 };
  return (
    <Polygon
      positions={positions}
      pathOptions={pathOptions}
      eventHandlers={
        previous || selected ? undefined : { click: () => onSelectEvent(event) }
      }
    >
      {popup}
    </Polygon>
  );
}

function EventLayers({ events, selectedEvent, onSelectEvent }) {
  const map = useMap();
  const readViewport = () => ({
    bounds: map.getBounds().pad(0.2),
    longitude: map.getCenter().lng,
    zoom: map.getZoom(),
  });
  const [viewport, setViewport] = useState(readViewport);
  useMapEvents({ moveend: () => setViewport(readViewport()) });
  const selectOnMap = useCallback(
    (event) => onSelectEvent(event, map.getContainer()),
    [map, onSelectEvent],
  );

  const drawable = useMemo(
    () =>
      events
        .map((event) => ({ event, observation: getLatestObservation(event) }))
        .filter(({ observation }) => observation),
    [events],
  );
  const selectedId = selectedEvent?.id;
  const selectedObservation =
    selectedEvent && getLatestObservation(selectedEvent);
  const points = useMemo(
    () =>
      drawable.filter(
        ({ event, observation }) =>
          observation.geometry.type === "Point" && event.id !== selectedId,
      ),
    [drawable, selectedId],
  );

  return (
    <>
      <ClusteredPoints
        points={points}
        viewport={viewport}
        onSelectEvent={selectOnMap}
      />
      {selectedEvent?.observations.map((observation, index) =>
        observation === selectedObservation ? null : (
          <EventShape
            key={`${selectedId}:previous:${observation.time}:${index}`}
            event={selectedEvent}
            observation={observation}
            longitude={viewport.longitude}
            previous
          />
        ),
      )}
      {drawable.map(({ event, observation }) =>
        observation.geometry.type === "Polygon" || event.id === selectedId ? (
          <EventShape
            key={event.id}
            event={event}
            observation={observation}
            longitude={viewport.longitude}
            selected={event.id === selectedId}
            onSelectEvent={selectOnMap}
          />
        ) : null,
      )}
    </>
  );
}

export default memo(function WorldMap({
  events,
  selectedEvent,
  focus,
  onSelectEvent,
}) {
  const [styleId, setStyleId] = useState("terrain");
  const [tileNotice, setTileNotice] = useState("");

  function handleTileError() {
    if (styleId !== "openstreetmap") {
      setTileNotice(
        `${MAP_STYLES[styleId].name} is unavailable. Switched to OpenStreetMap.`,
      );
      setStyleId("openstreetmap");
    } else {
      setTileNotice("Some OpenStreetMap tiles could not load.");
    }
  }

  return (
    <div className={styles.map}>
      <MapContainer
        center={[18, 8]}
        zoom={2}
        minZoom={2}
        maxZoom={16}
        worldCopyJump
        className={styles.leaflet}
      >
        <TileLayer
          key={styleId}
          {...MAP_STYLES[styleId]}
          eventHandlers={{ tileerror: handleTileError }}
        />
        <ResizeMap />
        <EventLayers
          events={events}
          selectedEvent={selectedEvent}
          onSelectEvent={onSelectEvent}
        />
        <FocusEvent focus={focus} />
      </MapContainer>
      <label className={styles.stylePicker}>
        Map style
        <select
          value={styleId}
          onChange={(event) => {
            setTileNotice("");
            setStyleId(event.target.value);
          }}
        >
          {Object.entries(MAP_STYLES).map(([id, style]) => (
            <option key={id} value={id}>
              {style.name}
            </option>
          ))}
        </select>
      </label>
      {tileNotice && (
        <p className={styles.tileNotice} role="status">
          {tileNotice}
        </p>
      )}
    </div>
  );
});
