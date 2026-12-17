import { useState } from 'react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { workspaceApi } from '../../workspace/api.js';
export default function CoverageRequest({ options, onSaved }) {
  const { user, refresh } = useAuth(); const [busy,setBusy] = useState(false); const [error,setError] = useState(''); const [notice,setNotice] = useState('');
  const available = options.societies.filter(s => !user.provider.eligibility.some(e => e.societyId === s.id));
  async function submit(event) { event.preventDefault(); const input = Object.fromEntries(new FormData(event.currentTarget)); setBusy(true); setError(''); try { await workspaceApi.mutate('/profile/coverage','POST',input); await refresh(); await onSaved(); setNotice('Coverage requested. A society administrator will review your eligibility.'); } catch(e) { setError(e.message); } finally { setBusy(false); } }
  return <section className="panel form-panel"><h3>Request coverage in another society</h3>{error && <div className="alert error" role="alert">{error}</div>}{notice && <div className="alert success" role="status">{notice}</div>}{available.length ? <form onSubmit={submit}><label>Society<select name="societyId" required>{available.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label><button className="button small" disabled={busy}>Request review</button></form> : <p>You already have a coverage record for every available society.</p>}</section>;
}
