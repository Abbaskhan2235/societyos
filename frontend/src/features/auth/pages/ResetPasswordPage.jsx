import { useState } from 'react';
import Link from '../../../components/ui/Link.jsx';
import { ArrowLeft, ArrowRight, KeyRound, LockKeyhole, CircleCheck, LoaderCircle } from 'lucide-react';
import { authApi } from '../api.js';
import { AuthIntro, AuthPage } from '../../../layouts/AuthLayout.jsx';
export default function ResetPassword() {
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const [busy, setBusy] = useState(false);
    async function submit(e) { e.preventDefault(); setBusy(true); setError(''); try {
        await authApi.resetPassword(Object.fromEntries(new FormData(e.currentTarget)));
        setSuccess(true);
    }
    catch (e) {
        setError(e.message);
    }
    finally {
        setBusy(false);
    } }
    return <AuthPage className="auth-recovery auth-reset">
        <AuthIntro eyebrow="ACCOUNT RECOVERY" title={<>A fresh start.<br />The same community.</>} description="Return to the people and services in your SocietyOS workspace." />
        <div className="auth-form-wrap"><section className="auth-form auth-recovery-card" aria-labelledby="reset-title">
            <Link href="/login" className="text-link role-back"><ArrowLeft size={18} aria-hidden="true"/> Back to sign in</Link>
            <div className="auth-form-heading"><p className="section-kicker"><KeyRound size={23} aria-hidden="true"/>ACCOUNT RECOVERY</p><h2 id="reset-title">Reset your password</h2><p>Your platform administrator can issue a one-time recovery token after checking your identity. It expires after 15 minutes.</p></div>
            {error && <div role="alert" className="alert error">{error}</div>}
            {success ? <div className="auth-reset-success" role="status"><span className="auth-success-icon"><CircleCheck size={32} aria-hidden="true"/></span><h3>Password changed.</h3><p>You’re ready to return. Sign in with your new password.</p><Link href="/login" className="button">Sign in<ArrowRight size={18} aria-hidden="true"/></Link></div> : <form onSubmit={submit} aria-busy={busy}>
                <label>Recovery token<span className="auth-input"><KeyRound size={20} aria-hidden="true"/><input name="token" required minLength={32} autoComplete="off"/></span></label>
                <label>New password<span className="auth-input"><LockKeyhole size={20} aria-hidden="true"/><input name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password"/></span></label>
                <button className="button auth-submit" disabled={busy}>{busy ? 'Updating password…' : 'Reset password'}{busy ? <LoaderCircle className="auth-submit-spinner" size={18} aria-hidden="true"/> : <ArrowRight size={18} aria-hidden="true"/>}</button>
            </form>}
            {!success && <p className="auth-security"><LockKeyhole size={16} aria-hidden="true"/>One-time token. A fresh start.</p>}
        </section></div>
    </AuthPage>;
}
