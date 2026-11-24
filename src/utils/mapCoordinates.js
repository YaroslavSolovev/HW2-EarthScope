export function pointNearLongitude([longitude, latitude], reference) {
  const offset = 360 * Math.round((reference - longitude) / 360);
  return [latitude, longitude + offset];
}

export function polygonNearLongitude(rings, reference) {
  const [, outerLongitude] = pointNearLongitude(rings[0][0], reference);
  return rings.map((ring) => {
    // Keep each edge short when it crosses the antimeridian.
    let previousLongitude = outerLongitude;
    return ring.map((point) => {
      const position = pointNearLongitude(point, previousLongitude);
      previousLongitude = position[1];
      return position;
    });
  });
}
