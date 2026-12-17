import Link from 'next/link';
import { ShieldCheck, Building2, House, Wrench, ArrowUpRight } from 'lucide-react';
import { roles, roleSlugs } from '../lib/roles';
const roleIcons = { 'super-admin': ShieldCheck, 'society-admin': Building2, resident: House, provider: Wrench };
export default function RoleAccess() {
  return <div className="role-access-grid">{roleSlugs.map(slug => {
    const role = roles[slug]; const Icon = roleIcons[slug];
    return <Link key={slug} href={`/login/${slug}`} className={`role-access-card role-${slug}`}>
      <span className="round-icon blue"><Icon size={24}/></span><h3>{role.name}</h3>
      <p>{role.description}</p><span className="role-access-link">{role.shortName} sign in <ArrowUpRight size={17}/></span>
    </Link>;
  })}</div>;
}
