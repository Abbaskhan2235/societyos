import Link from 'next/link';
import { House } from 'lucide-react';
import RoleAccess from '../../components/role-access';
export default function Login() {
  return <main className="container access-page">
    <Link href="/" className="brand"><span className="brand-icon"><House size={22}/></span>Society<span>OS</span></Link>
    <div className="access-heading"><p className="section-kicker">ONE PLATFORM. FOUR DISTINCT WORKSPACES.</p><h1>Choose your workspace.</h1><p>Sign in with the account assigned to your role. Your permissions follow your account.</p></div>
    <RoleAccess/>
    <div className="access-notes"><p><strong>New resident or provider?</strong> <Link href="/register">Create an account</Link>.</p><p><strong>Administrator access:</strong> Society Admins are assigned by the Platform Super Admin. Platform Super Admin accounts are created through secure setup.</p></div>
  </main>;
}
