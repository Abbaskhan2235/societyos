import { useState } from 'react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useSociety } from '../../../context/SocietyContext.jsx';
import { workspaceApi } from '../../workspace/api.js';

export default function ResidentHouse({ options }) {
  const { user, refresh } = useAuth();
  const { societyId } = useSociety();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const membership = user.memberships.find(member => member.societyId === societyId && member.approved && member.status === 'APPROVED' && member.society.active);
  const units = options.societies.find(society => society.id === membership?.societyId)?.units || [];
  async function save(event) {
    event.preventDefault();
    const unitId = new FormData(event.currentTarget).get('unitId');
    setBusy(true); setError(''); setNotice('');
    try {
      await workspaceApi.mutate('/profile/house', 'PATCH', { societyId: membership.societyId, unitId });
      await refresh(); setNotice('Your house / unit has been saved.');
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  return <section className="panel form-panel resident-house"><h3>Your house / unit</h3>
    {membership ? <><p>Select a house or unit created by your Society Admin in {membership.society.name}.</p>
      {error && <div className="alert error" role="alert">{error}</div>}
      {notice && <div className="alert success" role="status">{notice}</div>}
      {units.length ? <form key={`${membership.id}:${membership.unitId || ''}`} onSubmit={save}>
        <label>House / unit<select name="unitId" required defaultValue={membership.unitId || ''} disabled={busy}><option value="">Choose house / unit</option>{units.map(unit => <option key={unit.id} value={unit.id}>{unit.label}</option>)}</select></label>
        <button className="button" disabled={busy}>{busy ? 'Saving...' : 'Save house / unit'}</button>
      </form> : <p>Your Society Admin has not added any houses or units yet.</p>}
    </> : <p>Once your Society Admin approves your membership, choose your house / unit here.</p>}
  </section>;
}
