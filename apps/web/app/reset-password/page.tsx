'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { api } from '../../lib/api';
export default function ResetPassword() {
  const [error, setError] = useState(''); const [success, setSuccess] = useState(false); const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) { e.preventDefault(); setBusy(true); setError(''); try { await api('/auth/reset-password', 'POST', Object.fromEntries(new FormData(e.currentTarget))); setSuccess(true); } catch(e) { setError((e as Error).message); } finally { setBusy(false); } }
  return <main className="container section"><div className="panel narrow"><h2>Reset your password</h2><p>Your platform administrator can issue a one-time recovery token after checking your identity. It expires after 15 minutes.</p>{error && <div role="alert" className="alert error">{error}</div>}{success ? <div className="alert success">Password changed. <Link href="/login">Sign in</Link></div> : <form onSubmit={submit}><label>Recovery token<input name="token" required minLength={32} autoComplete="off"/></label><label>New password<input name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password"/></label><button className="button" disabled={busy}>Reset password</button></form>}</div></main>;
}
