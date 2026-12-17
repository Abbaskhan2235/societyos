import { useState } from 'react';
import { Star } from 'lucide-react';
export default function ReviewForm({ booking, busy, onSubmit }) {
    const [rating,setRating]=useState(0);
    return <section className="booking-review-form" aria-label="Rate your completed service"><h3>How was your service?</h3><p>Your job is complete. Rate {booking.provider.businessName} and share your experience.</p>
        <form onSubmit={async event=>{event.preventDefault();const form=new FormData(event.currentTarget);await onSubmit({rating:Number(form.get('rating')),comment:String(form.get('comment'))});}}>
            <fieldset className="star-picker"><legend>Your rating</legend><div className="star-picker-options">{[1,2,3,4,5].map(value=><label key={value} title={`${value} out of 5`}><input type="radio" name="rating" value={value} required checked={rating===value} onChange={()=>setRating(value)} disabled={busy} aria-label={`${value} ${value===1?'star':'stars'}`}/><Star size={30} fill={value<=rating?'currentColor':'none'}/></label>)}</div><output aria-live="polite">{rating?`${rating} out of 5 stars`:'Choose 1 to 5 stars'}</output></fieldset>
            <label>Your experience<textarea name="comment" required minLength={3} maxLength={4000} rows={3} disabled={busy}/></label>
            <button className="button small" disabled={busy||!rating}>{busy?'Submitting…':'Submit review'}</button>
        </form>
    </section>;
}
