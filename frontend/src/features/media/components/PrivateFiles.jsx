import { useCallback,useEffect,useRef,useState } from 'react';
import { API } from '../../../lib/http.js';
import { mediaApi } from '../api.js';
export default function PrivateFiles({requestId,providerId,societyId,canUpload=false}) {
  const request=!!requestId;
  const path=request?`/requests/${encodeURIComponent(requestId)}/media`:`/providers/${encodeURIComponent(providerId)}/societies/${encodeURIComponent(societyId)}/documents`;
  const uploadPath=request?path:`/providers/me/societies/${encodeURIComponent(societyId)}/documents`;
  const [files,setFiles]=useState([]);const [error,setError]=useState('');const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);const [progress,setProgress]=useState(0);const [notice,setNotice]=useState('');const version=useRef(0);
  const load=useCallback(async()=>{const current=++version.current;setError('');setLoading(true);setFiles([]);try{const result=await mediaApi.list(path);if(current===version.current)setFiles(result.items);}catch(e){if(current===version.current)setError(e.message);}finally{if(current===version.current)setLoading(false);}},[path]);
  useEffect(()=>{void load();return()=>{version.current++;};},[load]);
  async function upload(event){event.preventDefault();const form=event.currentTarget;const file=form.elements.file.files[0];if(!file)return;setNotice('');setError('');const video=request&&['video/mp4','video/webm'].includes(file.type);const limit=video?25:5;if(file.size>limit*1024*1024){setError(`Choose a ${video?'video':'file'} of ${limit} MB or smaller.`);return;}setBusy(true);setProgress(0);try{await mediaApi.upload(uploadPath,file,setProgress);form.reset();await load();setNotice('File uploaded privately.');}catch(e){setError(e.message);}finally{setBusy(false);}}
  return <section className="private-files"><h3>{request?'Private request photos and videos':'Private verification documents'}</h3>
    {request&&<p className="fine-print">Shared with you and verified, eligible providers preparing a quotation. After booking, only your selected verified provider retains access. Society administrators cannot view these files.</p>}
    {error&&<div className="alert error" role="alert">{error}<button className="text-link" onClick={load}>Retry</button></div>}{notice&&<p role="status">{notice}</p>}
    {loading?<p role="status">Loading private files...</p>:files.length?<div className={request?'request-media-grid':'private-file-list'}>{files.map(file=>{
      const preview=`${API}/media/${encodeURIComponent(file.id)}/preview`;
      return <article className="private-file-item" key={file.id}>
        {request&&['image/jpeg','image/png'].includes(file.mimeType)&&<a href={preview} target="_blank" rel="noreferrer" aria-label={`Open image ${file.originalName}`}><img src={preview} alt={`Request attachment: ${file.originalName}`} loading="lazy"/></a>}
        {request&&['video/mp4','video/webm'].includes(file.mimeType)&&<video controls preload="metadata" playsInline src={preview} aria-label={`Request video: ${file.originalName}`}/>}
        <a className="text-link" href={`${API}/media/${encodeURIComponent(file.id)}/content`}>Download {file.originalName}</a><small> · {Math.ceil(file.sizeBytes/1024)} KB</small>
      </article>;
    })}</div>:<p>No private files uploaded.</p>}
    {canUpload&&<form onSubmit={upload}><label>{request?'Add photo, video or document':'Upload verification document'}<input name="file" type="file" accept={request?'image/jpeg,image/png,application/pdf,video/mp4,video/webm':'image/jpeg,image/png,application/pdf'} required disabled={busy}/></label><p className="fine-print">{request?'JPEG, PNG or PDF up to 5 MB; MP4 or WebM video up to 25 MB.':'JPEG, PNG or PDF; up to 5 MB per file.'}</p>{busy&&<div role="status"><progress max={100} value={progress}/><span> {progress===100?'Saving…':`${progress}% uploaded`}</span></div>}<button className="button small secondary" disabled={busy||loading}>{busy?'Uploading...':'Upload private file'}</button></form>}
  </section>;
}
