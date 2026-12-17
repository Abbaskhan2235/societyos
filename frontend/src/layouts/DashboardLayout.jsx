import Link from '../components/ui/Link.jsx';
import UserAvatar from '../components/ui/UserAvatar.jsx';
import { House, Building2, ShieldCheck, LogOut, Menu, ChevronRight, Bell } from 'lucide-react';
import { label } from '../lib/api.js';
import { navigation, moduleTitles } from '../constants/workspaces.js';
import { useLocation } from 'react-router-dom';
import useWorkspaceMotion from '../hooks/useWorkspaceMotion.js';
export default function DashboardLayout({ children, mobile, setMobile, superAdmin, user, societyId, societies, selectSociety, setPage, module, base, icons, data, logout, router, setError, heading }) {
  const location = useLocation();
  const motion = useWorkspaceMotion(`${user.id}:${societyId}:${module}:${location.pathname}:${location.search}`);
  return <div ref={motion} className={`workspace workspace-effects workspace-${user.role.toLowerCase().replaceAll('_','-')}`}><aside id="workspace-navigation" className={`sidebar ${mobile ? 'mobile-open' : ''}`}><Link href="/" className="brand"><span className="brand-icon"><House size={22}/></span>Society<span>OS</span></Link><div className="society-context"><span className="round-icon blue"><Building2 size={18}/></span><div><strong>{superAdmin ? 'Platform workspace' : user.memberships[0]?.society.name || user.provider?.businessName || 'Provider workspace'}</strong><small>{label(user.role)}</small></div></div><label className="society-selector">Selected society<select value={societyId} onChange={event => { selectSociety(event.target.value); setPage(1); }}>{superAdmin && <option value="">All societies</option>}{!societies.length && !superAdmin && <option value="">No approved society</option>}{societies.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label><p className="menu-label">WORKSPACE</p><nav>{navigation[user.role].map(key => { const Icon = icons[key] || House; return <Link onClick={() => setMobile(false)} className={module === key ? 'active' : ''} key={key} href={`${base}/${key === 'overview' ? '' : key}`}><Icon size={19}/>{moduleTitles[key] || label(key)}{key === 'notifications' && data?.stats?.notifications > 0 && <span className="nav-count">{data?.stats?.notifications}</span>}</Link>; })}</nav><div className="sidebar-note"><ShieldCheck size={22}/><strong>Your community, connected.</strong><p>Clear choices for the services you need.</p></div><button className="logout" onClick={async () => { try {
        await logout();
        router.push('/login');
    }
    catch (e) {
        setError(e.message);
    } }}><LogOut size={18}/>Sign out</button></aside>
  <div className="workspace-main"><header className="topbar"><button aria-label="Toggle navigation" aria-expanded={mobile} aria-controls="workspace-navigation" className="mobile-menu icon-button" onClick={() => setMobile(!mobile)}><Menu /></button><div className="breadcrumb">Workspace <ChevronRight size={14}/><strong>{heading}</strong></div><div className="topbar-right"><Link aria-label="Notifications" className="icon-button" href={`${base}/notifications`}><Bell size={20}/></Link><Link className="profile-shortcut" href={`${base}/profile`} aria-label={`Open profile for ${user.name}`} aria-current={module === 'profile' ? 'page' : undefined}><UserAvatar user={user}/><span className="user-name"><strong>{user.name}</strong><small>{label(user.role)}</small></span></Link></div></header>
{children}<footer className="workspace-footer">SocietyOS <span>Trusted services. Stronger communities.</span></footer></div>
</div>; }
