import Link from '../../../components/ui/Link.jsx';
import MotionArtwork from '../../../components/ui/MotionArtwork.jsx';
import { Building2, Users, ShieldCheck, ClipboardList, CalendarDays, MessageSquare, FileClock, BarChart3, Settings, Wrench, ArrowUpRight } from 'lucide-react';
const platformModules = [
    { path: 'societies', title: 'Societies & Society Admins', detail: 'Create and manage societies. Assign the administrator responsible for each community.', icon: Building2 },
    { path: 'users', title: 'Platform accounts', detail: 'Review the four account roles, manage account status and issue recovery tokens.', icon: Users },
    { path: 'providers', title: 'Provider governance', detail: 'Oversee provider eligibility and verification decisions across societies.', icon: ShieldCheck },
    { path: 'categories', title: 'Service categories', detail: 'Create and activate the standard service categories available on the platform.', icon: Wrench },
    { path: 'complaints', title: 'Escalated complaints', detail: 'Review concerns escalated by Society Admins and record responses.', icon: MessageSquare },
    { path: 'audit', title: 'Audit history', detail: 'Inspect recorded administrative decisions and sensitive platform access.', icon: FileClock },
    { path: 'reports', title: 'Platform reports', detail: 'View live request, booking and cash-record summaries across the platform.', icon: BarChart3 },
    { path: 'bookings', title: 'Service oversight', detail: 'Monitor booking histories and cash status without selecting a resident’s quotation.', icon: CalendarDays },
];
const societyModules = [
    { path: 'societies', title: 'Society & units', detail: 'View your assigned society and maintain its house and unit list.', icon: Building2 },
    { path: 'users', title: 'Residents', detail: 'View resident accounts belonging to your assigned society.', icon: Users },
    { path: 'providers', title: 'Provider verification', detail: 'Review pending providers and record approval, rejection or information requests.', icon: ShieldCheck },
    { path: 'requests', title: 'Requests & quotations', detail: 'Monitor local service activity while residents keep control of their provider selection.', icon: ClipboardList },
    { path: 'bookings', title: 'Bookings & cash records', detail: 'View society jobs, progress histories and reported cash-payment status.', icon: CalendarDays },
    { path: 'campaigns', title: 'Bulk service campaigns', detail: 'Create voluntary society campaigns and review participation and provider offers.', icon: Users },
    { path: 'complaints', title: 'Complaints & escalation', detail: 'Respond to residents, preserve the history and escalate to the platform when needed.', icon: MessageSquare },
    { path: 'reports', title: 'Society reports', detail: 'View live request, booking and cash-record summaries for your society.', icon: BarChart3 },
];
const metrics = [
    { key: 'societies', platform: 'Societies', society: 'Assigned societies', icon: Building2 },
    { key: 'users', platform: 'Accounts', society: 'Residents', icon: Users },
    { key: 'providers', platform: 'Providers', society: 'Society providers', icon: Wrench },
    { key: 'requests', platform: 'Service requests', society: 'Society requests', icon: ClipboardList },
    { key: 'bookings', platform: 'Bookings', society: 'Society bookings', icon: CalendarDays },
    { key: 'complaints', platform: 'Escalated complaints', society: 'Society complaints', icon: MessageSquare },
    { key: 'campaigns', platform: 'Active campaigns', society: 'Active campaigns', icon: Users },
    { key: 'notifications', platform: 'Unread notifications', society: 'Unread notifications', icon: Settings },
];
export default function AdminOverview({ user, stats }) {
    const platform = user.role === 'SUPER_ADMIN';
    const base = `/${platform ? 'super-admin' : 'society-admin'}`;
    return <><section className={`admin-banner ${platform ? 'platform-banner' : ''}`}>
    <span className="round-icon blue">{platform ? <ShieldCheck size={27}/> : <Building2 size={27}/>}</span>
    <div><p className="section-kicker">{platform ? 'PLATFORM SUPER ADMIN' : 'SOCIETY ADMIN'}</p>
      <h2>{platform ? 'Your platform control centre.' : 'Your society management workspace.'}</h2>
      <p>{platform ? 'Manage platform governance and society administration. Every community keeps its own Society Admin.' : `Access is limited to your assigned society: ${user.memberships.map(m => m.society.name).join(', ') || 'No society assigned yet'}.`}</p>
    </div><MotionArtwork className="admin-banner-art" aria-hidden="true"><img src="/theme/neighbourhood.png" alt="" draggable={false}/></MotionArtwork></section>
    <div className="stats-grid admin-stats">{metrics.map(metric => {
            const Icon = metric.icon;
            return <Link href={`${base}/${metric.key}`} className="stat-card" key={metric.key}>
      <span className="round-icon blue"><Icon size={21}/></span><span className="stat-label">{platform ? metric.platform : metric.society}</span>
      <strong>{stats[metric.key] ?? 0}</strong><small>View records <ArrowUpRight size={14}/></small>
    </Link>;
        })}</div>
    <h2 className="admin-section-title">{platform ? 'Platform administration' : 'Society administration'}</h2>
    <div className="admin-modules">{(platform ? platformModules : societyModules).map(module => {
            const Icon = module.icon;
            return <Link href={`${base}/${module.path}`} className="panel admin-module" key={module.path}>
      <span className="round-icon blue"><Icon size={23}/></span><div><h3>{module.title}</h3><p>{module.detail}</p></div><ArrowUpRight size={18}/>
    </Link>;
        })}</div>
  </>;
}
