import { useEffect, useState } from 'react';
import { workspaceApi } from '../../workspace/api.js';
import { localDate } from '../../../lib/api.js';
import RatingStars from './RatingStars.jsx';
export default function ProviderFeedback({ providerId, societyId, expanded=false, title='Customer ratings and reviews' }) {
    const [open,setOpen]=useState(expanded);const [page,setPage]=useState(1);const [result,setResult]=useState();const [error,setError]=useState('');const [loading,setLoading]=useState(false);const [retry,setRetry]=useState(0);
    const active=expanded||open;
    const path=`/providers/${encodeURIComponent(providerId)}/reviews?page=${page}${societyId?'&societyId='+encodeURIComponent(societyId):''}`;
    useEffect(()=>{if(!active)return;let current=true;setLoading(true);setError('');workspaceApi.read(path,true).then(data=>{if(current)setResult({path,item:data.item});}).catch(error=>{if(current)setError(error.message);}).finally(()=>{if(current)setLoading(false);});return()=>{current=false;};},[active,path,retry]);
    const item=result?.path===path?result.item:undefined;
    const content=active&&<>{error?<div className="alert error" role="alert">{error}<button className="text-link" onClick={()=>setRetry(value=>value+1)}>Retry reviews</button></div>:loading||!item?<p role="status">Loading reviews…</p>:<><RatingStars value={item.rating.average} count={item.rating.count}/>{item.reviews.length?<div className="provider-review-list">{item.reviews.map(review=><article key={review.id}><RatingStars value={review.rating}/><p>{review.comment}</p><small>{review.booking.request.title} · {review.booking.request.society.name} · {localDate(review.createdAt)}</small></article>)}</div>:<p className="fine-print">Ratings appear after residents review completed jobs.</p>}{item.total>item.pageSize&&<div className="pagination"><button className="button small secondary" disabled={page===1} onClick={()=>setPage(value=>value-1)}>Previous reviews</button><span>Page {page}</span><button className="button small secondary" disabled={page*item.pageSize>=item.total} onClick={()=>setPage(value=>value+1)}>Next reviews</button></div>}</>}</>;
    return expanded?<section className="panel provider-feedback"><h3>{title}</h3>{content}</section>:<details className="provider-feedback" open={open} onToggle={event=>setOpen(event.currentTarget.open)}><summary>{title}</summary>{content}</details>;
}
