const CATEGORY_KINDS = {
  wildfires: "fire",
  fire: "fire",
  volcanoes: "volcano",
  severeStorms: "storm",
  floods: "flood",
  landslides: "landslide",
  drought: "drought",
  snow: "snow",
  seaLakeIce: "ice",
  "sea-and-lake-ice": "ice",
  dustHaze: "dust",
  "dust-and-haze": "dust",
  tempExtremes: "temperature",
  "temperature-extremes": "temperature",
  manmade: "manmade",
  waterColor: "water",
  "water-color": "water",
};

const ICON_DETAILS = {
  earthquake: { label: "Earthquake", color: "#a52f52" },
  fire: { label: "Wildfire", color: "#a83d19" },
  volcano: { label: "Volcanic eruption", color: "#69419b" },
  storm: { label: "Severe storm", color: "#2559a3" },
  flood: { label: "Flood", color: "#096878" },
  landslide: { label: "Landslide", color: "#7e532b" },
  drought: { label: "Drought", color: "#8b5b06" },
  snow: { label: "Snow", color: "#425c9a" },
  ice: { label: "Sea and lake ice", color: "#226a8a" },
  temperature: { label: "Temperature extreme", color: "#a83456" },
  dust: { label: "Dust and haze", color: "#785b3e" },
  manmade: { label: "Manmade event", color: "#4d5e73" },
  water: { label: "Water color", color: "#116d61" },
  event: { label: "Natural event", color: "#365f75" },
};

export const EVENT_ICONS = Object.fromEntries(
  Object.entries(ICON_DETAILS).map(([kind, details]) => [
    kind,
    {
      ...details,
      src: new URL(`../assets/event-icons/${kind}.webp`, import.meta.url).href,
    },
  ]),
);

export function eventKind(event) {
  const ids = event?.categoryIds ?? [];
  if (
    event?.source === "usgs" ||
    ids.includes("earthquake") ||
    ids.includes("earthquakes")
  ) {
    return "earthquake";
  }
  const category = ids.find((id) =>
    Object.prototype.hasOwnProperty.call(CATEGORY_KINDS, id),
  );
  return category ? CATEGORY_KINDS[category] : "event";
}

export function eventIconMeta(event) {
  return EVENT_ICONS[eventKind(event)];
}

export function eventIconLabel(event) {
  return eventIconMeta(event).label;
}

export function eventIconSrc(event) {
  return eventIconMeta(event).src;
}
