import { Star } from 'lucide-react';
export default function RatingStars({ value, count }) {
    if (value == null || count === 0) return <p className="rating-empty">No reviews yet</p>;
    const rating=Math.max(0,Math.min(5,Number(value)));
    return <div className="rating-display" role="img" aria-label={`${rating} out of 5 stars${count===undefined?'':`, ${count} reviews`}`}>
        <span className="rating-stars" aria-hidden="true">{[0,1,2,3,4].map(index=><span className="rating-star" key={index}><Star size={18}/><span className="rating-star-fill" style={{width:`${Math.max(0,Math.min(1,rating-index))*100}%`}}><Star size={18}/></span></span>)}</span>
        <strong>{rating.toFixed(count===undefined?0:1)} / 5</strong>{count!==undefined&&<span>({count} {count===1?'review':'reviews'})</span>}
    </div>;
}
