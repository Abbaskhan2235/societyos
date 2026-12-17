import { useState } from 'react';
import Link from '../../../components/ui/Link.jsx';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowRight, ArrowLeft, Mail, LockKeyhole, ShieldCheck, House, Building2, Wrench, KeyRound, LoaderCircle } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { roles, roleSlugs } from '../../../constants/roles.js';
import { AuthIntro, AuthPage } from '../../../layouts/AuthLayout.jsx';
export default function LoginForm({ roleSlug }) {
    const role = roles[roleSlug];
    const admin = roleSlug === 'super-admin' || roleSlug === 'society-admin';
    const navigate = useNavigate(); const location = useLocation(); const { login } = useAuth();
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    async function submit(e) {
        e.preventDefault();
        setError('');
        setBusy(true);
        const data = new FormData(e.currentTarget);
        try {
            const result = await login({ ...Object.fromEntries(data), email: String(data.get('email')).trim(), expectedRole: role.value });
            const destination = roleSlugs.find(slug => roles[slug].value === result.role);
            if (!destination)
                throw new Error('This account does not have a supported workspace.');
            const from = location.state?.from;
            navigate(from && (from === `/${destination}` || from.startsWith(`/${destination}/`)) ? from : `/${destination}`, { replace: true });
        }
        catch (e) {
            setError(e.message);
        }
        finally {
            setBusy(false);
        }
    }
    const AccessIcon = { 'super-admin': ShieldCheck, 'society-admin': Building2, resident: House, provider: Wrench }[roleSlug];
    return <AuthPage className={`auth-login auth-${roleSlug}`}>
    <AuthIntro eyebrow={`${role.name.toUpperCase()} WORKSPACE`} title={roleSlug === 'super-admin' ? <>Stronger societies.<br />One shared platform.</> : roleSlug === 'society-admin' ? <>Your society.<br />Your community.</> : <>A helping hand,<br />closer to home.</>} description={role.description} />
    <div className="auth-form-wrap"><form className="auth-form auth-signin-card" onSubmit={submit} aria-labelledby="signin-title" aria-busy={busy}>
    <Link href="/login" className="text-link role-back"><ArrowLeft size={18} aria-hidden="true"/> All four workspaces</Link>
    <div className="auth-form-heading"><p className="section-kicker"><AccessIcon size={23} aria-hidden="true"/>{role.shortName} access</p><h2 id="signin-title">{role.name}{' '}<span className="auth-heading-detail">Sign in to your workspace.</span></h2><p>{role.access}</p></div>
    {error && <div role="alert" className="alert error">{error}</div>}
    <label>Email address<span className="auth-input"><Mail size={20} aria-hidden="true"/><input type="email" name="email" autoComplete="username" required placeholder="you@example.com"/></span></label>
    <label>Password<span className="auth-input"><LockKeyhole size={20} aria-hidden="true"/><input type="password" name="password" autoComplete="current-password" required placeholder="Enter your password"/></span></label>
    <Link href="/forgot-password" className="text-link auth-help-link"><KeyRound size={15} aria-hidden="true"/>Need help signing in?</Link>
    <button disabled={busy} className="button auth-submit">{busy ? 'Signing in…' : `Sign in as ${role.shortName}`}{busy ? <LoaderCircle className="auth-submit-spinner" size={18} aria-hidden="true"/> : <ArrowRight size={18} aria-hidden="true"/>}</button>
    {!admin && <p className="auth-switch">New here? <Link href={roleSlug === 'provider' ? '/register?role=PROVIDER' : '/register'}>Create an account</Link></p>}
    <p className="auth-security"><LockKeyhole size={16} aria-hidden="true"/>{admin ? 'Protected administrator access' : 'Your community workspace'}</p>
  </form></div></AuthPage>;
}
