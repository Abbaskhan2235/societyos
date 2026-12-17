'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { House, ArrowRight, ArrowLeft } from 'lucide-react';
import { api } from '../lib/api';
import { roles, roleSlugs, type RoleSlug } from '../lib/roles';
export default function LoginForm({ roleSlug }: { roleSlug: RoleSlug }) {
  const role = roles[roleSlug];
  const admin = roleSlug === 'super-admin' || roleSlug === 'society-admin';
  const router = useRouter(); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(''); setBusy(true); const data = new FormData(e.currentTarget);
    try {
      const result = await api<{ user: { role: string } }>('/auth/login', 'POST', { ...Object.fromEntries(data), expectedRole: role.value });
      const destination = roleSlugs.find(slug => roles[slug].value === result.user.role);
      if (!destination) throw new Error('This account does not have a supported workspace.');
      router.replace(`/dashboard/${destination}`);
    } catch(e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <main className="auth-page"><div className="auth-intro">
    <Link href="/" className="brand"><House/>SocietyOS</Link>
    <div><p className="eyebrow">{role.name.toUpperCase()} WORKSPACE</p>
      <h1>{roleSlug === 'super-admin' ? <>Stronger societies.<br/>One shared platform.</> : roleSlug === 'society-admin' ? <>Your society.<br/>Your community.</> : <>A helping hand,<br/>closer to home.</>}</h1><p>{role.description}</p>
    </div><small>Trusted services. Stronger communities.</small>
  </div><div className="auth-form-wrap"><form className="auth-form" onSubmit={submit}>
    <Link href="/login" className="text-link role-back"><ArrowLeft size={15}/> All four workspaces</Link>
    <p className="section-kicker">{admin ? 'ADMINISTRATOR ACCESS' : 'WELCOME BACK'}</p><h2>{role.name} sign in</h2><p>{role.access}</p>
    {error && <div role="alert" className="alert error">{error}</div>}
    <label>Email address<input type="email" name="email" autoComplete="username" required placeholder="you@example.com"/></label>
    <label>Password<input type="password" name="password" autoComplete="current-password" required/></label>
    <Link href="/forgot-password" className="text-link">Need help signing in?</Link>
    <button disabled={busy} className="button">{busy ? 'Signing in…' : `Sign in as ${role.shortName}`}<ArrowRight size={18}/></button>
    {!admin && <p className="auth-switch">New here? <Link href={roleSlug === 'provider' ? '/register?role=PROVIDER' : '/register'}>Create an account</Link></p>}
  </form></div></main>;
}
