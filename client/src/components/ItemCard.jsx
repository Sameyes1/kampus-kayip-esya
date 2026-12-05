import { Link } from 'react-router-dom'
import { formatDate, STATUS_LABELS, TYPE_LABELS } from '../format'

export default function ItemCard({ item }) {
  return (
    <li className="item-card">
      <div className="item-tags">
        <span className={`tag tag-${item.type}`}>{TYPE_LABELS[item.type]}</span>
        <span className={`tag tag-${item.status}`}>{STATUS_LABELS[item.status]}</span>
      </div>
      <h2 className="item-title">
        <Link to={`/items/${item.id}`}>{item.title}</Link>
      </h2>
      <dl className="item-meta">
        <div><dt>Kategori</dt><dd>{item.category_name}</dd></div>
        <div><dt>Konum</dt><dd>{item.location}</dd></div>
        <div><dt>Tarih</dt><dd>{formatDate(item.event_date)}</dd></div>
      </dl>
    </li>
  )
}
