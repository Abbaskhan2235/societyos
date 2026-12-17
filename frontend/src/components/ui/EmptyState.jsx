import { ClipboardList } from 'lucide-react';
export default function EmptyState({ title = 'Nothing here yet', body = 'New activity will appear here when it is available.' }) { return <div className="empty"><ClipboardList size={32}/><h3>{title}</h3><p>{body}</p></div>; }
