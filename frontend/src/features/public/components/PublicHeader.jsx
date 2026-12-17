import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { House, ArrowRight } from 'lucide-react';
import Link from '../../../components/ui/Link.jsx';

const sections = [['services', 'Services'], ['how', 'How it works'], ['about', 'About'], ['help', 'Help']];

export default function PublicHeader() {
    const location = useLocation();
    const home = location.pathname === '/';
    const [active, setActive] = useState('');
    useEffect(() => {
        setActive(home ? location.hash.slice(1) : '');
        if (!home || !window.IntersectionObserver) return;
        const observer = new window.IntersectionObserver(entries => {
            const visible = entries.filter(entry => entry.isIntersecting);
            if (visible.length) setActive(visible[0].target.id);
        }, { rootMargin: '-20% 0px -65% 0px', threshold: 0 });
        sections.forEach(([id]) => { const section = document.getElementById(id); if (section) observer.observe(section); });
        return () => observer.disconnect();
    }, [home, location.hash]);
    return <header className="landing-nav public-header container site-header">
        <Link href="/" className="brand"><span className="brand-icon"><House size={22} aria-hidden="true"/></span>Society<span>OS</span></Link>
        <nav className="public-nav" aria-label="Main navigation">{sections.map(([id, title]) => <Link key={id} href={`${home ? '' : '/'}#${id}`} aria-current={home && active === id ? 'location' : undefined} onClick={() => { if (home) setActive(id); }}>{title}</Link>)}</nav>
        <div className="actions"><Link href="/login" className="button small">Log in<ArrowRight size={16} aria-hidden="true"/></Link></div>
    </header>;
}
