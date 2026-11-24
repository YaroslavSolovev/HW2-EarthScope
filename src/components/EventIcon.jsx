import { eventIconMeta, eventIconSrc } from "../utils/eventIcons.js";

export default function EventIcon({
  event,
  size = 34,
  active = false,
  decorative = false,
}) {
  const meta = eventIconMeta(event);
  return (
    <span
      className={`eventIcon${active ? " eventIconActive" : ""}`}
      title={decorative ? undefined : meta.label}
      style={{ "--icon-size": `${size}px` }}
    >
      <img
        src={eventIconSrc(event)}
        alt={decorative ? "" : meta.label}
        draggable={false}
      />
    </span>
  );
}
