import { label } from '../../lib/api.js';
export default function StatusBadge({ value }) {
  const tone = ['COMPLETED','VERIFIED','CONFIRMED','RESOLVED','ACTIVE','ACCEPTED','APPROVED'].includes(value) ? 'good' : ['CANCELLED','REJECTED','SUSPENDED','DISPUTED'].includes(value) ? 'bad' : 'pending';
  return <span className={`badge ${tone}`}>{label(value)}</span>;
}
