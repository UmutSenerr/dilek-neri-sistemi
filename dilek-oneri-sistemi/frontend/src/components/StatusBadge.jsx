import { STATUS } from '../labels.js';

// Renk körlüğü için durum rengine ek olarak bir simge de gösterilir.
export default function StatusBadge({ status }) {
  const s = STATUS[status];
  return (
    <span className={`badge badge-${status}`}>
      <span aria-hidden="true">{s.mark}</span> {s.label}
    </span>
  );
}
