import Link from './ui/Link.jsx';
import { ShieldCheck, Building2, House, Wrench, ArrowRight } from 'lucide-react';
import { roles, roleSlugs } from '../constants/roles.js';

const roleIcons = { 'super-admin': ShieldCheck, 'society-admin': Building2, resident: House, provider: Wrench };
const workspaceLabels = { 'society-admin': 'Community team', resident: 'For your home', provider: 'For your business' };

export default function RoleAccess({ slugs = roleSlugs, workspace = false }) {
    return <div className={`role-access-grid${workspace ? ' workspace-role-grid' : ''}`}>{slugs.map(slug => {
        const role = roles[slug];
        const Icon = roleIcons[slug];
        return <Link key={slug} href={`/login/${slug}`} className={`role-access-card role-${slug}`}>
            <span className="round-icon green dimensional-icon role-card-icon"><Icon size={34} strokeWidth={1.7}/></span>
            {workspace && <span className="role-card-tag">{workspaceLabels[slug]}</span>}
            <div className="role-card-copy"><h3>{role.name}</h3><p>{role.description}</p></div>
            <span className="role-access-link">{role.shortName} sign in <ArrowRight size={17}/></span>
        </Link>;
    })}</div>;
}
