import Link from '../../../components/ui/Link.jsx';
import { useState } from 'react';
import { ArrowRight, ArrowLeft, House, Wrench, UserRound, Mail, LockKeyhole, Building2, Briefcase, IdCard, CircleCheck, LoaderCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../api.js';
import { usePublicOptions } from '../../public/hooks.js';
import { AuthIntro, AuthPage } from '../../../layouts/AuthLayout.jsx';
export default function Register({ initialRole = 'RESIDENT' }) {
    const navigate = useNavigate();
    const role = initialRole;
    const { options,error:optionsError,refresh:reloadOptions } = usePublicOptions(role === 'RESIDENT');
    const setRole = value => navigate(value === 'PROVIDER' ? '/register/provider' : '/register/resident');
    const [society, setSociety] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const [busy, setBusy] = useState(false);
    async function submit(e) { e.preventDefault(); const form = new FormData(e.currentTarget); setBusy(true); setError(''); try {
        const values = Object.fromEntries(form); const cnic = e.currentTarget.elements.namedItem('cnic')?.files?.[0]; delete values.cnic;
        if (role === 'PROVIDER' && (!cnic?.size || !['image/png','image/jpeg'].includes(cnic.type) || cnic.size > 5 * 1024 * 1024)) throw new Error('A JPEG or PNG CNIC image up to 5 MB is required to register as a provider.');
        await authApi.register({ ...values, role, ...(role === 'RESIDENT' ? { societyId: society } : {}) }, role === 'PROVIDER' ? cnic : undefined);
        setSuccess(true);
    }
    catch (e) {
        setError(e.message);
    }
    finally {
        setBusy(false);
    } }
    const RoleIcon = role === 'PROVIDER' ? Wrench : House;
    return <AuthPage className={`auth-registration auth-registration-${role.toLowerCase()}`}>
        <AuthIntro eyebrow="YOUR COMMUNITY STARTS HERE" title={<>Good neighbours.<br />New possibilities.</>} description="Find the services you need, or bring your skills to the people around you." />
        <div className="auth-form-wrap registration-form-wrap"><section className="auth-form registration-panel" aria-labelledby="registration-title">
            <Link href="/login" className="text-link role-back"><ArrowLeft size={18} aria-hidden="true"/> All four workspaces</Link>
            <div className="auth-form-heading"><p className="section-kicker"><RoleIcon size={23} aria-hidden="true"/>{role === 'PROVIDER' ? 'PROVIDER SIGNUP' : 'RESIDENT SIGNUP'}</p><h2 id="registration-title">Create your account.</h2><p>{role === 'PROVIDER' ? 'Bring your skills to the communities around you.' : 'Join your society and find a helping hand close to home.'}</p></div>
            {role === 'RESIDENT' && optionsError && <div className="alert error" role="alert">{optionsError}<button type="button" className="text-link" onClick={reloadOptions}>Retry loading societies</button></div>}
            {role === 'RESIDENT' && !options && !optionsError && <p className="registration-loading" role="status"><LoaderCircle className="auth-submit-spinner" size={16} aria-hidden="true"/>Loading societies...</p>}
            {error && <div className="alert error" role="alert">{error}</div>}
            {success ? <div className="auth-reset-success registration-success" role="status"><span className="auth-success-icon"><CircleCheck size={32} aria-hidden="true"/></span><h3>Account created.</h3><p>{role === 'PROVIDER' ? 'Please sign in, select your service categories in Profile, and request registration with a society from Coverage & verification. Society administrator approval is required before you can receive requests.' : 'Your membership request is pending. After your Society Admin approves it, choose your house / unit in Profile.'}</p><Link href={role === 'PROVIDER' ? '/login/provider' : '/login'} className="button">Sign in<ArrowRight size={18} aria-hidden="true"/></Link></div> : <form className="registration-fields" onSubmit={submit} aria-busy={busy}>
                <div className="segmented"><button type="button" onClick={() => setRole('RESIDENT')} aria-pressed={role === 'RESIDENT'}><House size={17} aria-hidden="true"/>I’m a resident</button><button type="button" onClick={() => setRole('PROVIDER')} aria-pressed={role === 'PROVIDER'}><Wrench size={17} aria-hidden="true"/>I’m a provider</button></div>
                <div className="form-grid">
                    <label>Full name<span className="auth-input"><UserRound size={18} aria-hidden="true"/><input name="name" required minLength={3} maxLength={100} autoComplete="name" placeholder="Your full name"/></span></label>
                    <label>Email<span className="auth-input"><Mail size={18} aria-hidden="true"/><input type="email" name="email" required autoComplete="email" placeholder="you@example.com"/></span></label>
                    <label>Password (12+ characters)<span className="auth-input"><LockKeyhole size={18} aria-hidden="true"/><input type="password" name="password" required minLength={12} maxLength={72} autoComplete="new-password" placeholder="Create a password"/></span></label>
                    {role === 'RESIDENT' && <label>Society<span className="auth-input"><Building2 size={18} aria-hidden="true"/><select name="societyId" required value={society} onChange={e => setSociety(e.target.value)}><option value="">Choose society</option>{options?.societies.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></span></label>}
                    {role === 'PROVIDER' && <>
                        <label>Business name<span className="auth-input"><Briefcase size={18} aria-hidden="true"/><input name="businessName" required minLength={3} autoComplete="organization" placeholder="Your business name"/></span></label>
                        <label className="full-width registration-cnic"><span className="registration-cnic-heading"><span className="auth-step-icon"><IdCard size={20} aria-hidden="true"/></span><span>CNIC image (required)<small>Private identity document</small></span></span><input type="file" name="cnic" accept="image/jpeg,image/png" required disabled={busy}/><span className="fine-print">Private JPEG or PNG, up to 5 MB. Required to create your provider account.</span></label>
                    </>}
                </div>
                <button className="button auth-submit" disabled={busy || (role === 'RESIDENT' && !options)}>{busy ? 'Creating account…' : 'Create account'}{busy ? <LoaderCircle className="auth-submit-spinner" size={18} aria-hidden="true"/> : <ArrowRight size={18} aria-hidden="true"/>}</button>
            </form>}
            <p className="auth-switch">Already a neighbour? <Link href="/login">Sign in</Link></p>
            <p className="registration-admin-note">Already a Super Admin or Society Admin? <Link href="/login">Use your administrator sign in</Link>. Society Admin accounts are assigned by the Platform Super Admin.</p>
        </section></div>
    </AuthPage>;
}
