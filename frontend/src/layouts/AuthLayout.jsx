import { Outlet } from 'react-router-dom';
import { House, ShieldCheck } from 'lucide-react';
import Link from '../components/ui/Link.jsx';
import MotionArtwork from '../components/ui/MotionArtwork.jsx';
import useLandingReveal from '../features/public/hooks/useLandingReveal.js';

export function AuthPage({ className = '', children }) {
    const reveal = useLandingReveal('.auth-form, .auth-intro-copy, .auth-intro-footer');
    return <main ref={reveal} className={`auth-page auth-polished ${className}`}>{children}</main>;
}

export function AuthIntro({ eyebrow, title, description }) {
    return <aside className="auth-intro">
        <Link href="/" className="brand"><span className="brand-icon"><House size={24} aria-hidden="true" /></span>Society<span>OS</span></Link>
        <div className="auth-intro-copy">
            <p className="eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
            <p>{description}</p>
        </div>
        <MotionArtwork className="auth-art" aria-hidden="true"><img src="/theme/neighbourhood.png" alt="" draggable={false}/></MotionArtwork>
        <div className="auth-intro-footer"><span className="auth-footer-rule" /><small>Trusted services. Stronger communities.</small><ShieldCheck size={20} aria-hidden="true" /></div>
    </aside>;
}

export default function AuthLayout() { return <div className="auth-layout"><Outlet/></div>; }
