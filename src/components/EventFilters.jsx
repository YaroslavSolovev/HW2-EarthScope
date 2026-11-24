import EventIcon from "./EventIcon.jsx";

const EMPTY = new Set();
export const INITIAL_FILTERS = {
  query: "",
  minMagnitude: "",
  status: "all",
  categories: { all: true, exceptions: EMPTY },
};

export function categoryChecked(selection, id) {
  return selection.all !== selection.exceptions.has(id);
}

export default function EventFilters({ categories, filters, onChange }) {
  const { query, minMagnitude, status, categories: selection } = filters;
  function changeCategory(id) {
    const exceptions = new Set(selection.exceptions);
    if (exceptions.has(id)) exceptions.delete(id);
    else exceptions.add(id);
    onChange({ categories: { ...selection, exceptions } });
  }

  return (
    <section aria-labelledby="filters-heading">
      <h2 id="filters-heading" className="sectionHeading">
        Filters
      </h2>
      <label className="field">
        Search by title or region
        <input
          type="search"
          value={query}
          placeholder="For example, Japan"
          onChange={(event) => onChange({ query: event.target.value })}
        />
      </label>
      <div className="filterGrid">
        <label className="field">
          USGS magnitude from (M4.5+)
          <input
            type="number"
            min="4.5"
            max="10"
            step="0.1"
            value={minMagnitude}
            placeholder="4.5+"
            onChange={(event) => onChange({ minMagnitude: event.target.value })}
          />
        </label>
        <label className="field">
          NASA catalog status
          <select
            value={status}
            onChange={(event) => onChange({ status: event.target.value })}
          >
            <option value="all">Any</option>
            <option value="open">Open</option>
            <option value="closed">Closed</option>
          </select>
        </label>
      </div>
      <div className="categoryHeader">
        <span id="categories-label">Categories</span>
        <button
          type="button"
          onClick={() =>
            onChange({ categories: { all: true, exceptions: EMPTY } })
          }
        >
          All
        </button>
        <button
          type="button"
          onClick={() =>
            onChange({ categories: { all: false, exceptions: EMPTY } })
          }
        >
          Clear all
        </button>
      </div>
      <div
        className="categoryList"
        role="group"
        aria-labelledby="categories-label"
      >
        {categories.map(({ id, title }) => (
          <label key={id} className="categoryItem">
            <input
              type="checkbox"
              checked={categoryChecked(selection, id)}
              onChange={() => changeCategory(id)}
            />
            <EventIcon event={{ categoryIds: [id] }} size={24} decorative />
            <span>{title}</span>
          </label>
        ))}
      </div>
    </section>
  );
}
