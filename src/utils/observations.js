export function getLatestObservation(event) {
  return event.observations.reduce(
    (latest, observation) =>
      !latest || observation.time > latest.time ? observation : latest,
    null,
  );
}
