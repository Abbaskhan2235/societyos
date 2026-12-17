import Link from '../../../components/ui/Link.jsx';
import { House, ShieldCheck, ArrowUpRight, ArrowRight, UserRoundPlus } from 'lucide-react';
import RoleAccess from '../../../components/role-access.jsx';
import MotionArtwork from '../../../components/ui/MotionArtwork.jsx';
import useLandingReveal from '../../public/hooks/useLandingReveal.js';
export default function Login() {
    const reveal = useLandingReveal('.access-heading, .role-access-card, .access-notes, .access-footer');
    return <main ref={reveal} className="access-page-shell workspace-choice-page"><div className="container access-page">
    <header className="workspace-access-header"><Link href="/" className="brand access-brand"><span className="brand-icon"><House size={22} aria-hidden="true"/></span>Society<span>OS</span></Link><Link href="/login/super-admin" className="button small secondary super-admin-access"><ShieldCheck size={16} aria-hidden="true"/>Super Admin</Link></header>
    <div className="access-heading"><div><p className="section-kicker">YOUR COMMUNITY. YOUR WORKSPACE.</p><h1>Choose your <span>workspace.</span></h1><p>Sign in with the account assigned to your role and keep your community moving.</p></div><MotionArtwork className="access-heading-art" aria-hidden="true"><img src="/theme/neighbourhood.png" alt="" draggable={false}/></MotionArtwork></div>
    <div className="workspace-choice-caption"><span>Choose your workspace</span><ArrowUpRight size={17} aria-hidden="true"/></div>
    <RoleAccess slugs={['society-admin','resident','provider']} workspace/>
    <div className="access-notes"><div className="access-signup"><div className="access-signup-copy"><span className="access-signup-icon" aria-hidden="true"><UserRoundPlus size={24}/></span><div><h2>New to SocietyOS?</h2><p>Create a resident or provider account.</p></div></div><Link href="/register" className="button access-signup-button">Create an account<ArrowRight size={18} aria-hidden="true"/></Link></div><p className="access-admin-note"><strong>Administrator access:</strong> Society Admins are assigned by the Platform Super Admin. Platform Super Admin accounts are created through secure setup.</p></div>
    <p className="access-footer"><ShieldCheck size={17} aria-hidden="true"/>Trusted services. Stronger communities.</p>
  </div></main>;
}
