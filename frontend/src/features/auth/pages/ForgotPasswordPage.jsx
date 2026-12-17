import Link from '../../../components/ui/Link.jsx';
import { ArrowLeft, ArrowRight, KeyRound, ShieldCheck, LockKeyhole } from 'lucide-react';
import { AuthIntro, AuthPage } from '../../../layouts/AuthLayout.jsx';

export default function Forgot() {
    return <AuthPage className="auth-recovery auth-support">
        <AuthIntro eyebrow="ACCOUNT SUPPORT" title={<>Back to your<br />community.</>} description="Get help returning to your SocietyOS workspace." />
        <div className="auth-form-wrap"><section className="auth-form auth-recovery-card" aria-labelledby="recovery-title">
            <Link href="/login" className="text-link role-back"><ArrowLeft size={18} aria-hidden="true"/> Back to sign in</Link>
            <div className="auth-form-heading"><p className="section-kicker"><KeyRound size={23} aria-hidden="true"/>ACCOUNT SUPPORT</p><h2 id="recovery-title">Let’s get you <br/>back in.</h2><p>Recover access to your SocietyOS account with help from your platform administrator.</p></div>
            <ol className="auth-recovery-steps">
                <li><span className="auth-step-icon"><ShieldCheck size={20} aria-hidden="true"/></span><div><h3>Confirm your account</h3><p>Contact your platform administrator to verify your identity.</p></div></li>
                <li><span className="auth-step-icon"><KeyRound size={20} aria-hidden="true"/></span><div><h3>Get a recovery token</h3><p>Your administrator issues a one-time token, valid for 15 minutes.</p></div></li>
                <li><span className="auth-step-icon"><LockKeyhole size={20} aria-hidden="true"/></span><div><h3>Choose a new password</h3><p>Use your token on the next page to return to your workspace.</p></div></li>
            </ol>
            <div className="actions"><Link href="/reset-password" className="button">I have a recovery token<ArrowRight size={18} aria-hidden="true"/></Link></div>
            <p className="auth-security"><ShieldCheck size={16} aria-hidden="true"/>Administrator-assisted account recovery</p>
        </section></div>
    </AuthPage>;
}
