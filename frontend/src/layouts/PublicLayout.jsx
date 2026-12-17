import { Outlet } from 'react-router-dom';
import { House } from 'lucide-react';
import Link from '../components/ui/Link.jsx';
import PublicHeader from '../features/public/components/PublicHeader.jsx';

export default function PublicLayout() {
    return <div className="public-shell information-shell">
        <PublicHeader/>
        <Outlet/>
        <footer className="container footer public-footer"><Link className="brand" href="/"><span className="brand-icon"><House size={22}/></span>Society<span>OS</span></Link><div><Link href="/#services">Services</Link><Link href="/#help">Help</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></div></footer>
    </div>;
}
