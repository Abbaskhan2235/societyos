import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useSociety } from '../../../context/SocietyContext.jsx';
import { requestsApi } from '../api.js';
const empty = { title: '', description: '', categoryId: '', preferredAt: '' };
export default function RequestForm({ options }) {
  const { user } = useAuth(); const { societyId, societies } = useSociety(); const navigate = useNavigate();
  const draftKey = `societyos:draft:${user.id}:${societyId}`;
  const [fields,setFields] = useState(empty); const [busy,setBusy] = useState(false); const [error,setError] = useState(''); const [advice,setAdvice] = useState(''); const [suggesting,setSuggesting] = useState(false);
  useEffect(() => { try { setFields({ ...empty, ...JSON.parse(sessionStorage.getItem(draftKey) || '{}') }); } catch { setFields(empty); } }, [draftKey]);
  function change(event) { const next = { ...fields, [event.target.name]: event.target.value }; setFields(next); try { sessionStorage.setItem(draftKey,JSON.stringify(next)); } catch { /* Draft storage is optional. */ } }
  async function suggest() { setSuggesting(true); setAdvice(''); try { const result = await requestsApi.suggestCategory(fields.description); setAdvice(result.message || 'Review the suggestion before selecting your category.'); } catch(e) { setAdvice(e.message + ' You can continue by choosing a category manually.'); } finally { setSuggesting(false); } }
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try { const result = await requestsApi.create({ ...fields, societyId, preferredAt: fields.preferredAt ? new Date(fields.preferredAt).toISOString() : undefined }); try { sessionStorage.removeItem(draftKey); } catch { /* Optional storage. */ } navigate(`/resident/requests/${result.item.id}`, { replace: true }); }
    catch(e) { setError(e.message); } finally { setBusy(false); }
  }
  return <section className="panel form-panel"><h2>What needs a helping hand?</h2><p>Request a service in {societies.find(s => s.id === societyId)?.name || 'your approved society'}.</p>{error && <div className="alert error" role="alert">{error}</div>}<form onSubmit={submit}><div className="form-grid"><label className="full-width">Title<input name="title" value={fields.title} onChange={change} required minLength={3} maxLength={150}/></label><label className="full-width">Description<textarea name="description" value={fields.description} onChange={change} rows={5} required minLength={3} maxLength={4000}/></label><div className="full-width request-advisory"><button className="button small secondary" type="button" disabled={suggesting || fields.description.trim().length < 3} onClick={suggest}>{suggesting ? 'Checking...' : 'Suggest a category (advisory)'}</button>{advice && <p role="status">{advice}</p>}</div><label>Service category<select name="categoryId" value={fields.categoryId} onChange={change} required><option value="">Choose a category</option>{options.categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><label>Preferred date and time (optional)<input name="preferredAt" type="datetime-local" value={fields.preferredAt} onChange={change}/></label></div><p className="upload-note">Publish your request first, then add optional private JPEG, PNG or PDF attachments on its detail page. MP4 and WebM videos up to 25 MB are also supported.</p><button className="button" disabled={busy || !societyId}>{busy ? 'Publishing...' : 'Publish service request'}</button><p className="fine-print">Unsaved text is kept in this browser tab until you publish or sign out.</p></form></section>;
}
