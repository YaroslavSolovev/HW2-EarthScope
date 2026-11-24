function SourceStatus({ name, source, count }) {
  const { loading, error, updatedAt } = source;
  return (
    <div>
      <span className="pill">
        {name} · {updatedAt ? count : loading ? "…" : "—"}
      </span>
      {error && (
        <p className="error" role="alert">
          {name} · {error}
        </p>
      )}
      {updatedAt && (
        <p className="muted sourceTime">
          {error ? "Last available data" : "Updated"}{" "}
          <time dateTime={updatedAt.toISOString()}>
            {updatedAt.toLocaleTimeString("en-GB", {
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "UTC",
            })}{" "}
            UTC
          </time>
        </p>
      )}
    </div>
  );
}

export default function DataSources({
  usgs,
  nasa,
  counts,
  categoryError,
  canReload,
  onReload,
}) {
  const loading = usgs.loading || nasa.loading;
  const partial =
    (!usgs.updatedAt && usgs.error && nasa.updatedAt) ||
    (!nasa.updatedAt && nasa.error && usgs.updatedAt);
  return (
    <section aria-labelledby="sources-heading">
      <h2 id="sources-heading" className="sectionHeading">
        Data sources
      </h2>
      <div className="status">
        <SourceStatus name="USGS" source={usgs} count={counts.usgs} />
        <SourceStatus name="NASA" source={nasa} count={counts.eonet} />
      </div>
      {loading && (
        <p className="muted" role="status">
          Loading events…
        </p>
      )}
      {partial && (
        <p className="partial" role="status">
          Only one source is available. Reload to try again.
        </p>
      )}
      {categoryError && (
        <p className="muted" role="status">
          Could not load NASA category names. Categories from events are still
          available.
        </p>
      )}
      <button
        className="retry"
        type="button"
        onClick={onReload}
        disabled={loading || !canReload}
      >
        Reload data
      </button>
    </section>
  );
}
