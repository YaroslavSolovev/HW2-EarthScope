export function normalizeUsgsResponse(data) {
  const features = Array.isArray(data?.features) ? data.features : [];
  const events = [];
  for (const feature of features) {
    const coordinates = feature?.geometry?.coordinates;
    if (feature?.geometry?.type !== "Point" || !Array.isArray(coordinates))
      continue;
    const [lon, lat, depth] = coordinates;
    if (
      !Number.isFinite(lon) ||
      !Number.isFinite(lat) ||
      Math.abs(lon) > 180 ||
      Math.abs(lat) > 90
    )
      continue;

    const p = feature.properties || {};
    if (!Number.isFinite(p.time)) continue;
    const date = new Date(p.time);
    if (Number.isNaN(date.getTime())) continue;
    const time = date.toISOString();
    const place = typeof p.place === "string" ? p.place : null;
    events.push({
      id: `usgs:${feature.id || (p.code && `${p.net || ""}:${p.code}`) || `${time}:${lon}:${lat}`}`,
      source: "usgs",
      categoryIds: ["earthquake"],
      title: place || "Earthquake",
      firstObservedAt: time,
      closedAt: null,
      observations: [
        { time, geometry: { type: "Point", coordinates: [lon, lat] } },
      ],
      intensity: {
        value: Number.isFinite(p.mag) ? p.mag : null,
        unit: null,
        kind: "earthquake-magnitude",
        scale: typeof p.magType === "string" ? p.magType : null,
      },
      metadata: {
        depthKm: Number.isFinite(depth) ? depth : null,
        place,
      },
      status: "unknown",
      sourceUrl: p.url || null,
    });
  }
  return events;
}
