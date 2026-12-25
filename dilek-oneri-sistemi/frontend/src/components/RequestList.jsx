import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge.jsx';
import { TYPE, fmtDate } from '../labels.js';

export default function RequestList({ items, showRequester = false, empty }) {
  if (!items.length) return empty;
  return (
    <ul className="req-list">
      {items.map((r) => (
        <li key={r.id}>
          <Link to={`/basvuru/${r.id}`} className="req-row">
            <div className="req-main">
              <span className="req-ref">{r.ref}</span>
              <strong>{r.title}</strong>
              <span className="muted">
                {TYPE[r.type]} · {r.category.name} · {r.unit.name}
                {showRequester && <> · {r.requester.fullName}</>}
              </span>
            </div>
            <div className="req-side">
              <StatusBadge status={r.status} />
              <time className="muted" dateTime={r.createdAt}>{fmtDate(r.createdAt)}</time>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
