import { useState } from 'react';
import { API } from '../../lib/http.js';

export function profileImageUrl(image) {
    return `${API}/profile/images/${image.kind}/content?v=${encodeURIComponent(image.id)}`;
}
export default function UserAvatar({ user, className = '' }) {
    const [failed, setFailed] = useState('');
    const image = user.images?.find(item => item.kind === 'PROFILE');
    const src = image ? profileImageUrl(image) : '';
    return <span className={`avatar ${className}`} aria-hidden="true">{src && failed !== src
        ? <img src={src} alt="" onError={() => setFailed(src)}/>
        : user.name.split(' ').slice(0, 2).map(name => name[0]).join('')}</span>;
}
