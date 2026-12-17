import { useState } from 'react';
import { Camera, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import UserAvatar, { profileImageUrl } from '../../../components/ui/UserAvatar.jsx';
import { mediaApi } from '../../media/api.js';

function ImageUpload({ kind, user, refresh }) {
    const [busy, setBusy] = useState(false); const [progress, setProgress] = useState(0);
    const [error, setError] = useState(''); const [notice, setNotice] = useState('');
    const photo = kind === 'PROFILE'; const image = user.images?.find(item => item.kind === kind);
    async function upload(event) {
        event.preventDefault(); const form = event.currentTarget; const file = form.elements.file.files[0];
        setError(''); setNotice('');
        if (!file) return;
        if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 5 * 1024 * 1024) { setError('Choose a JPEG or PNG image up to 5 MB.'); return; }
        setBusy(true); setProgress(0);
        try {
            await mediaApi.upload(`/profile/images/${kind}`, file, setProgress);
            await refresh(); form.reset(); setNotice(photo ? 'Profile photo updated.' : 'CNIC image saved privately.');
        } catch (error) { setError(error.message); }
        finally { setBusy(false); }
    }
    return <section className="panel profile-image-card" aria-labelledby={`image-heading-${kind}`}>
        <div className="profile-image-heading">{photo ? <UserAvatar user={user} className="profile-photo-preview"/> : <span className="round-icon"><ShieldCheck size={26}/></span>}<div><h3 id={`image-heading-${kind}`}>{photo ? 'Profile photo' : 'Private CNIC image'}</h3><p>{photo ? 'Your photo appears in the top-right profile shortcut.' : 'Only you can view this image. Uploading does not verify your identity.'}</p></div></div>
        {error && <div className="alert error" role="alert">{error}</div>}
        {notice && <p className="profile-upload-success" role="status">{notice}</p>}
        {!photo && image && <p><a className="text-link" href={profileImageUrl(image)} target="_blank" rel="noreferrer">View uploaded CNIC image</a></p>}
        <form onSubmit={upload}>
            <label htmlFor={`image-file-${kind}`}>{image ? 'Choose replacement image' : photo ? 'Choose profile photo' : 'Choose CNIC image'}<input id={`image-file-${kind}`} type="file" name="file" accept="image/jpeg,image/png" required disabled={busy}/></label>
            <p className="fine-print">JPEG or PNG, up to 5 MB. A new upload replaces your previous image.</p>
            {busy && <div className="profile-upload-progress" role="status"><progress aria-label="Image upload progress" max={100} value={progress}/><span>{progress === 100 ? 'Saving image…' : `${progress}% uploaded`}</span></div>}
            <button className="button small" disabled={busy}><Camera size={17}/>{busy ? 'Uploading…' : photo ? 'Upload profile photo' : 'Upload CNIC image'}</button>
        </form>
    </section>;
}
export default function ProfileImages() {
    const { user, refresh } = useAuth();
    return <div className="profile-images-grid"><ImageUpload kind="PROFILE" user={user} refresh={refresh}/>{['SOCIETY_ADMIN','PROVIDER'].includes(user.role) && <ImageUpload kind="CNIC" user={user} refresh={refresh}/>}</div>;
}
