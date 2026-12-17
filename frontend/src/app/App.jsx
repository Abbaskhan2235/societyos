import { Routes, Route, Navigate, useParams, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import PublicLayout from '../layouts/PublicLayout.jsx';
import AuthLayout from '../layouts/AuthLayout.jsx';
import RouteGuard from './RouteGuard.jsx';
import HomePage from '../features/public/pages/HomePage.jsx';
import InformationPage from '../features/public/pages/InformationPage.jsx';
import WorkspaceChoicePage from '../features/auth/pages/WorkspaceChoicePage.jsx';
import LoginPage from '../features/auth/pages/LoginPage.jsx';
import RegisterPage from '../features/auth/pages/RegisterPage.jsx';
import ForgotPasswordPage from '../features/auth/pages/ForgotPasswordPage.jsx';
import ResetPasswordPage from '../features/auth/pages/ResetPasswordPage.jsx';
import WorkspacePage from '../features/workspace/pages/WorkspacePage.jsx';
import { roles, roleSlugs, isRoleSlug } from '../constants/roles.js';
import { useAuth } from '../context/AuthContext.jsx';
import Link from '../components/ui/Link.jsx';

function LoginRoute() { const { role } = useParams(); return isRoleSlug(role) ? <LoginPage key={role} roleSlug={role}/> : <NotFound/>; }
function RegisterAlias() { const location = useLocation(); return <Navigate replace to={new URLSearchParams(location.search).get('role') === 'PROVIDER' ? '/register/provider' : '/register/resident'}/>; }
function LegacyRoute() { const { user } = useAuth(); const { '*': path = '' } = useParams(); const [role, ...rest] = path.split('/').filter(Boolean); const destination = role || roleSlugs.find(slug => roles[slug].value === user.role); return isRoleSlug(destination) ? <Navigate replace to={`/${destination}${rest.length ? '/' + rest.join('/') : ''}`}/> : <NotFound/>; }
export function NotFound() { return <main className="container section"><div className="panel narrow"><p className="section-kicker">404</p><h1>Page not found</h1><p>The page may have moved, or the address may be incorrect.</p><Link className="button" href="/">Go home</Link></div></main>; }
function Forbidden() { return <main className="container section"><div className="panel narrow"><p className="section-kicker">403</p><h1>Access denied</h1><p>This page belongs to another account role. Choose the workspace assigned to your account.</p><Link href="/login" className="button">Choose workspace</Link></div></main>; }
export default function App() {
  const location = useLocation();
  useEffect(() => {
    document.title = 'SocietyOS | ' + (location.pathname.split('/').filter(Boolean).at(-1)?.replaceAll('-', ' ') || 'Home');
    if (!location.hash) { window.scrollTo(0,0); return; }
    const frame = window.requestAnimationFrame(() => {
      let id; try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
      document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'auto' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location.pathname, location.hash]);
  return <Routes>
    <Route path="/" element={<HomePage/>}/>
    {Object.entries({ services: 'services', 'how-it-works': 'how', about: 'about', help: 'help' }).map(([path, section]) => <Route key={path} path={`/${path}`} element={<Navigate replace to={`/#${section}`}/>}/>)}
    <Route element={<PublicLayout/>}>{['privacy','terms'].map(kind => <Route key={kind} path={`/${kind}`} element={<InformationPage key={kind} kind={kind}/>}/>)}</Route>
    <Route element={<AuthLayout/>}><Route path="/login" element={<WorkspaceChoicePage/>}/><Route path="/login/:role" element={<LoginRoute/>}/><Route path="/register" element={<RegisterAlias/>}/><Route path="/register/resident" element={<RegisterPage key="resident" initialRole="RESIDENT"/>}/><Route path="/register/provider" element={<RegisterPage key="provider" initialRole="PROVIDER"/>}/><Route path="/forgot-password" element={<ForgotPasswordPage/>}/><Route path="/reset-password" element={<ResetPasswordPage/>}/></Route>
    {roleSlugs.map(slug => <Route key={slug} element={<RouteGuard role={roles[slug].value}/>}><Route path={`/${slug}/*`} element={<WorkspacePage roleSlug={slug}/>}/></Route>)}
    <Route element={<RouteGuard/>}><Route path="/notifications" element={<WorkspacePage notifications/>}/><Route path="/dashboard/*" element={<LegacyRoute/>}/></Route>
    <Route path="/403" element={<Forbidden/>}/><Route path="*" element={<NotFound/>}/>
  </Routes>;
}
