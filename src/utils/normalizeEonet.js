function validPoint(point) {
  return (
    Array.isArray(point) &&
    Number.isFinite(point[0]) &&
    Number.isFinite(point[1]) &&
    Math.abs(point[0]) <= 180 &&
    Math.abs(point[1]) <= 90
  );
}

function validGeometry(geometry) {
  if (geometry?.type === "Point") return validPoint(geometry.coordinates);
  if (geometry?.type === "Polygon") {
    return (
      Array.isArray(geometry.coordinates) &&
      geometry.coordinates.length > 0 &&
      geometry.coordinates.every(
        (ring) =>
          Array.isArray(ring) && ring.length >= 4 && ring.every(validPoint),
      )
    );
  }
  return false;
}

function categoryId(value) {
  if (typeof value === "string") return value.trim();
  return Number.isInteger(value) ? String(value) : "";
}

export function normalizeEonetResponse(d) {
  return (Array.isArray(d?.events) ? d.events : [])
    .filter(
      (e) =>
        e?.id &&
        !(
          Array.isArray(e.categories) &&
          e.categories.some(
            (c) => c?.id === "earthquakes" || c?.id === "earthquake",
          )
        ),
    )
    .flatMap((e) => {
      const observations = (Array.isArray(e.geometry) ? e.geometry : [])
        .filter(
          (g) =>
            validGeometry(g) &&
            typeof g.date === "string" &&
            !Number.isNaN(new Date(g.date).getTime()),
        )
        .map((g) => ({
          time: new Date(g.date).toISOString(),
          geometry: { type: g.type, coordinates: g.coordinates },
        }));
      if (!observations.length) return [];
      const firstObservedAt = observations.reduce(
        (first, item) => (item.time < first ? item.time : first),
        observations[0].time,
      );
      const closedAt =
        typeof e.closed === "string" && Number.isFinite(Date.parse(e.closed))
          ? new Date(e.closed).toISOString()
          : null;
      return [
        {
          id: "eonet:" + e.id,
          source: "eonet",
          categoryIds: (Array.isArray(e.categories) ? e.categories : [])
            .map((c) => categoryId(c?.id))
            .filter(Boolean),
          title:
            typeof e.title === "string" && e.title ? e.title : "Unnamed event",
          firstObservedAt,
          closedAt,
          observations,
          intensity: { value: null, unit: null, kind: null, scale: null },
          metadata: { place: null, depthKm: null },
          status: closedAt ? "closed" : "open",
          sourceUrl: e.link || e.sources?.[0]?.url || null,
        },
      ];
    });
}
export function normalizeEonetCategories(d) {
  return (Array.isArray(d?.categories) ? d.categories : []).flatMap(
    (category) => {
      const id = categoryId(category?.id);
      if (!id) return [];
      return [
        {
          id,
          title:
            typeof category.title === "string" && category.title
              ? category.title
              : id,
        },
      ];
    },
  );
}
