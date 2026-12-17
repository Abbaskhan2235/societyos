import DashboardLayout from '../../../layouts/DashboardLayout.jsx';
import MotionArtwork from '../../../components/ui/MotionArtwork.jsx';
import Link from '../../../components/ui/Link.jsx';
import AdminOverview from '../components/admin-overview.jsx';
import { useEffect, useState, useCallback, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { House, LayoutDashboard, ClipboardList, Wrench, CalendarDays, Users, Bell, MessageSquare, Building2, ShieldCheck, Settings, ArrowUpRight, Plus, Search, FileClock, RefreshCw } from 'lucide-react';
import { label, money, localDate } from '../../../lib/api.js';
import { workspaceRequest as api } from '../api.js';
import { usePublicOptions } from '../../public/hooks.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useSociety } from '../../../context/SocietyContext.jsx';
import { aliases, moduleTitles } from '../../../constants/workspaces.js';
import RequestForm from '../../requests/components/RequestForm.jsx';
import ProviderSettings from '../../providers/components/ProviderSettings.jsx';
import CoverageRequest from '../../providers/components/CoverageRequest.jsx';
import Badge from '../../../components/ui/StatusBadge.jsx';
import Empty from '../../../components/ui/EmptyState.jsx';
import CommunityPage from '../../community/pages/CommunityPage.jsx';
import ResidentHouse from '../../community/components/ResidentHouse.jsx';
import PrivateFiles from '../../media/components/PrivateFiles.jsx';
import ProfileImages from '../../auth/components/ProfileImages.jsx';
import ReviewForm from '../../reviews/components/ReviewForm.jsx';
import RatingStars from '../../reviews/components/RatingStars.jsx';
import ProviderFeedback from '../../reviews/components/ProviderFeedback.jsx';
const menus = {
    RESIDENT: ['overview', 'providers', 'requests', 'bookings', 'campaigns', 'reviews', 'complaints', 'notifications', 'profile'],
    PROVIDER: ['overview', 'requests', 'quotes', 'reviews', 'bookings', 'providers', 'provider-settings', 'campaigns', 'notifications', 'profile'],
    SOCIETY_ADMIN: ['overview', 'reviews', 'users', 'providers', 'requests', 'bookings', 'campaigns', 'complaints', 'societies', 'reports', 'notifications', 'profile'],
    SUPER_ADMIN: ['overview', 'societies', 'users', 'providers', 'requests', 'bookings', 'campaigns', 'complaints', 'categories', 'reports', 'audit', 'notifications', 'profile'],
};
const rolePath = { RESIDENT: 'resident', PROVIDER: 'provider', SOCIETY_ADMIN: 'society-admin', SUPER_ADMIN: 'super-admin' };
const icons = { quotes: FileClock, jobs: CalendarDays, categories: LayoutDashboard, coverage: ShieldCheck, availability: CalendarDays, feedback: MessageSquare, blocks: Building2, houses: House, memberships: Users, residents: Users, 'society-settings': Settings, 'provider-verification': ShieldCheck, 'provider-oversight': ShieldCheck, 'admin-assignments': Building2, 'provider-reviews': MessageSquare, reports: FileClock, overview: LayoutDashboard, requests: ClipboardList, providers: Wrench, bookings: CalendarDays, campaigns: Users, complaints: MessageSquare, notifications: Bell, users: Users, societies: Building2, audit: FileClock, profile: Settings };
const viewName = (key, role) => key === 'users' && role === 'SOCIETY_ADMIN' ? 'Residents' : key === 'providers' && role === 'PROVIDER' ? 'Verification' : label(key);
export default function Dashboard({ roleSlug, notifications = false }) {
    const navigate = useNavigate(); const location = useLocation(); const [searchParams,setSearchParams] = useSearchParams();
    const { user, logout, refresh: refreshAuth } = useAuth(); const { societyId, societies, selectSociety } = useSociety();
    const segments = notifications ? [rolePath[user.role], 'notifications'] : location.pathname.split('/').filter(Boolean);
    const module = segments[1] || 'overview'; const detailId = segments[2];
    const router = { push: path => navigate(path), replace: path => navigate(path,{ replace: true }) };
    const requestVersion = useRef(0);
    const [data, setData] = useState();
    const [dataScope,setDataScope] = useState('');
    const { options:loadedOptions,error:optionsError,refresh:reloadOptions } = usePublicOptions();
    const options = loadedOptions || { categories: [], societies: [] };
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const page = Math.min(100000,Math.max(1,Number.parseInt(searchParams.get('page') || '1',10) || 1));
    const setPage = value => setSearchParams(current => { const next = new URLSearchParams(current); next.set('page',String(value)); return next; });
    const [search, setSearch] = useState('');
    const query = searchParams.get('q') || '';
    const setQuery = value => setSearchParams(current => { const next = new URLSearchParams(current); if(value) next.set('q',value); else next.delete('q'); next.set('page','1'); return next; });
    const [mobile, setMobile] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [detail, setDetail] = useState();
    const view = user.role === 'PROVIDER' && module === 'categories' ? 'provider-settings' : Object.hasOwn(aliases,module) ? aliases[module] : module;
    const base = `/${roleSlug || rolePath[user.role]}`;
    const heading = Object.hasOwn(moduleTitles,module) ? moduleTitles[module] : viewName(view,user.role);
    const scopeKey = `${user.id}:${societyId}:${module}:${page}:${query}:${detailId || ''}`;
    function closeDetail() { setDetail(undefined); if (detailId) navigate(base + '/requests'); }
    useEffect(() => { setSearch(query); }, [query]);
    const refresh = useCallback(async () => {
        if (!user)
            return;
        if (segments[0] && segments[0] !== rolePath[user.role]) {
            setError('This dashboard belongs to a different role.');
            setLoading(false);
            return;
        }
        if (!menus[user.role].includes(view)) {
            setError('This page is not available for your role.');
            setLoading(false);
            return;
        }
        const version = ++requestVersion.current;
        setLoading(true); setData(undefined);
        setError('');
        try {
            const filter = societyId && !['notifications','audit'].includes(view) && module !== 'coverage' ? `&societyId=${encodeURIComponent(societyId)}` : '';
            const suffix = `?page=${page}&q=${encodeURIComponent(query)}${filter}`;
            const isDetail = detailId && detailId !== 'new';
            const resource=view==='categories' && user.role==='SUPER_ADMIN'?'admin/categories':view;
            const result = ['profile','provider-settings'].includes(view) ? {} : await api((view === 'overview' ? '/dashboard' : `/${resource}${isDetail ? '/' + encodeURIComponent(detailId) : ''}`) + suffix);
            if (version !== requestVersion.current) return;
            setData(isDetail ? { items: [result.item], total: 1 } : result); setDataScope(scopeKey);
            if (isDetail && view === 'requests') setDetail(result.item);
        }
        catch (e) {
            if (version === requestVersion.current) setError(e.message);
        }
        finally {
            if (version === requestVersion.current) setLoading(false);
        }
    }, [user, view, page, query, segments[0], detailId, societyId, module, scopeKey]);
    useEffect(() => { void refresh(); return () => { requestVersion.current++; }; }, [refresh]);
    useEffect(() => { setShowForm(detailId === 'new'); setDetail(undefined); setNotice(''); }, [module, detailId, societyId]);
    async function mutate(path, method, body) { setBusy(true); setError(''); setNotice(''); try {
        await api(path, method, body);
        await reloadOptions();
        if (path === '/profile') await refreshAuth();
        setNotice('Saved successfully.');
        await refresh();
        return true;
    }
    catch (e) {
        setError(e.message);
        return false;
    }
    finally {
        setBusy(false);
    } }
    async function formSubmit(e, path, convert, method = 'POST') { e.preventDefault(); const form = e.currentTarget; const values = Object.fromEntries(new FormData(form)); if (await mutate(path, method, convert ? convert(values) : values)) {
        setShowForm(false);
        form.reset();
        return true;
    } return false; }
    const admin = user?.role === 'SOCIETY_ADMIN';
    const superAdmin = user?.role === 'SUPER_ADMIN';
    const resident = user?.role === 'RESIDENT';
    const provider = user?.role === 'PROVIDER';
    const items = data?.items || [];
    const societyField = <label>Society<select name="societyId" required defaultValue={societyId}>{user?.memberships.filter(s => s.approved && s.society.active && (!societyId || s.societyId === societyId)).map(s => <option key={s.societyId} value={s.societyId}>{s.society.name}</option>)}</select></label>;
    const categoryField = <label>Service category<select name="categoryId" required><option value="">Choose category</option>{options.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>;
    if (!user)
        return <main className="container section"><p>Opening your workspace…</p></main>;
    if (!menus[user.role].includes(view) || segments.length > 4 || (detailId && !['requests','bookings','campaigns'].includes(view)) || (detailId === 'new' && !(resident && view === 'requests')) || (segments[3] && !(view === 'requests' && segments[3] === 'quotes'))) return <main className="container section"><h1>Page not found</h1><Link className="button" href={base}>Return to your workspace</Link></main>;
    return <><DashboardLayout mobile={mobile} setMobile={setMobile} superAdmin={superAdmin} user={user} societyId={societyId} societies={societies} selectSociety={selectSociety} setPage={setPage} module={module} base={base} icons={icons} data={data} logout={logout} router={router} setError={setError} heading={heading}>
  <main className="dashboard-content"><div className="page-heading"><div><p className="section-kicker">{view === 'overview' ? 'YOUR COMMUNITY AT A GLANCE' : 'SOCIETYOS WORKSPACE'}</p><h1>{view === 'overview' ? `Welcome back, ${user.name.split(' ')[0]}.` : heading}</h1><p>{view === 'overview' ? 'A little less admin. A little more getting things done.' : 'Manage your community services in one place.'}</p></div>{((resident && ['requests', 'complaints'].includes(view)) || (admin && view === 'campaigns') || (superAdmin && ['societies', 'categories'].includes(view))) && <button className="button" onClick={() => view === 'requests' ? navigate(showForm ? base + '/requests' : base + '/requests/new') : setShowForm(!showForm)}><Plus size={18}/>{showForm ? 'Close form' : `New ${view === 'societies' ? 'society' : view.slice(0, -1)}`}</button>}</div>
  {resident && user.memberships.some(m=>m.status==='PENDING') && <div className="architecture-note" role="status">Your society membership is awaiting administrator approval. You can use services after your membership is approved. <button className="text-link" onClick={refreshAuth}>Refresh membership</button></div>}{optionsError && <div className="alert error" role="alert">{optionsError}<button className="text-link" onClick={reloadOptions}>Reload choices</button></div>}{error && <div className="alert error" role="alert">{error}<button className="text-link" onClick={() => void refresh()}>Retry</button></div>}{notice && <div className="alert success" role="status">{notice}</div>}
  {provider && user.provider && (!user.provider.categories.length || !user.provider.eligibility.length) && <div className="architecture-note" role="status">Complete your provider setup: select your service categories in <Link className="text-link" href={base + '/profile'}>Profile</Link> and request registration with a society from <Link className="text-link" href={base + '/coverage'}>Coverage &amp; verification</Link>. Society administrator approval is required before you can receive requests.</div>}
  {showForm && view === 'requests' ? <RequestForm key={societyId} options={options}/> : showForm && <section className="panel form-panel"><h3>{view === 'requests' ? 'What can we help with?' : `Create ${view.slice(0, -1)}`}</h3><form onSubmit={e => void formSubmit(e, `/${view}`, v => { if (v.preferredAt)
        v.preferredAt = new Date(v.preferredAt).toISOString();
    else
        delete v.preferredAt; if (v.deadline)
        v.deadline = new Date(v.deadline).toISOString(); return v; })}><div className="form-grid">{view === 'categories' ? <label>Category name<input name="name" required minLength={3} maxLength={100}/></label> : view === 'societies' ? <><label>Society name<input name="name" required minLength={3}/></label><label>Address<input name="address" required minLength={3}/></label></> : <>{societyField}{view !== 'complaints' && categoryField}<label>{view === 'complaints' ? 'Subject' : 'Title'}<input name={view === 'complaints' ? 'subject' : 'title'} required minLength={3} maxLength={150}/></label><label className="full-width">Description<textarea name="description" required minLength={3} maxLength={4000} rows={4}/></label>{view === 'requests' && <label>Preferred date and time (optional)<input name="preferredAt" type="datetime-local"/></label>}{view === 'campaigns' && <label>Participation deadline<input name="deadline" type="datetime-local" required/></label>}</>}</div><button className="button" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></form></section>}
  {(loading || dataScope !== scopeKey) && !error ? <div className="panel loading"><RefreshCw className="spin" size={22}/>Loading your latest activity…</div> : !error && <>
  {view === 'overview' && (admin || superAdmin) ? <AdminOverview user={user} stats={data?.stats || {}}/> : view === 'overview' && <><div className="welcome-banner"><div><span className="eyebrow">GOOD THINGS START CLOSE TO HOME</span><h2>{resident ? 'What needs a helping hand today?' : provider ? 'Your next opportunity starts here.' : 'Help your community run smoothly.'}</h2><p>{resident ? 'Describe the job. Compare quotations. Choose with confidence.' : 'Keep up with service activity and the people who make it happen.'}</p><Link className="button" href={`${base}/${resident ? 'requests' : 'bookings'}`}>{resident ? 'Create a service request' : 'View service activity'}<ArrowUpRight size={17}/></Link></div><MotionArtwork className="banner-art" aria-hidden="true"><img src={provider ? "/theme/provider-tools.png" : "/theme/neighbourhood.png"} alt="" draggable={false}/></MotionArtwork></div><div className="stats-grid">{Object.entries(data?.stats || {}).map(([key, count]) => { const Icon = icons[key] || ClipboardList; return <Link href={`${base}/${key}`} className="stat-card" key={key}><span className="round-icon blue"><Icon size={21}/></span><span className="stat-label">{label(key)}</span><strong>{String(count)}</strong><small>View {key}<ArrowUpRight size={14}/></small></Link>; })}</div><div className="overview-grid"><section className="panel"><div className="panel-heading"><h3>Recent requests</h3><Link href={`${base}/requests`}>View all <ArrowUpRight size={15}/></Link></div>{data?.recent?.length ? data.recent.map((r) => <Link href={`${base}/requests`} className="activity-row" key={r.id}><span className="round-icon blue"><Wrench size={19}/></span><div><strong>{r.title}</strong><small>{r.category.name} · {localDate(r.createdAt)}</small></div><Badge value={r.status}/></Link>) : <Empty title="A fresh start" body="Your service requests will appear here."/>}</section><section className="community-tip"><MotionArtwork className="community-tip-art" aria-hidden="true"><img src="/theme/neighbourhood.png" alt="" draggable={false}/></MotionArtwork><span className="round-icon blue"><Users size={26}/></span><p className="section-kicker">BETTER TOGETHER</p><h3>Shared needs.<br />Community possibilities.</h3><p>Explore voluntary service campaigns in your society. Compare actual offers before making a decision.</p><Link href={`${base}/campaigns`}>Explore campaigns <ArrowRightIcon /></Link></section></div></>}
  {view === 'reports' && <div className="resource-grid">{['requests', 'bookings', 'cash'].map(kind => <section className="panel" key={kind}><h3>{label(kind)} by status</h3>{data?.[kind]?.length ? data[kind].map((row) => <div className="report-row" key={row.status}><Badge value={row.status}/><strong>{row._count._all}</strong>{kind === 'cash' && <span>{money(row._sum.amountMinor || 0)}</span>}</div>) : <Empty />}</section>)}</div>}
        {(view === 'provider-settings' || module === 'availability') && <ProviderSettings options={options} availability={module === 'availability'}/>}
  {module === 'coverage' && <CoverageRequest options={options} onSaved={refresh}/>}
  {resident && view === 'reviews' && <div className="architecture-note">You can rate a provider as soon as your booking is completed. <Link className="text-link" href={base + '/bookings'}>Rate a completed job</Link></div>}
  {['blocks','houses','memberships'].includes(module) && <CommunityPage key={societyId + module} mode={module}/>}
  {detailId && detailId !== 'new' && <Link className="text-link detail-back" href={base + '/' + module}>Back to {heading.toLowerCase()}</Link>}
  {provider && view === 'profile' && module !== 'availability' && user.provider && <ProviderFeedback providerId={user.provider.id} expanded title="Your customer rating and reviews"/>}
  {view === 'profile' && module !== 'availability' && <ProfileImages/>}
  {view === 'profile' && module !== 'availability' && <section className="panel form-panel"><h3>Your profile</h3><form onSubmit={e => void formSubmit(e, '/profile', v => ({ ...v, available: v.available === 'on' }), 'PATCH')}><div className="form-grid"><label>Full name<input name="name" defaultValue={user.name} required minLength={3}/></label><label>Email<input value={user.email} disabled/></label>{provider && <><label>Business name<input name="businessName" defaultValue={user.provider?.businessName} required/></label><label>Description<textarea name="description" defaultValue={user.provider?.description} required/></label><label className="checkbox"><input type="checkbox" name="available" defaultChecked={user.provider?.available}/>Available for new requests</label></>}</div><button className="button" disabled={busy}>Save profile</button></form></section>}
  {provider && view === 'profile' && module !== 'availability' && <ProviderSettings options={options}/>}
  {resident && view === 'profile' && <ResidentHouse options={options}/>}
  {!['overview', 'profile', 'provider-settings', 'reports'].includes(view) && !['blocks','houses','memberships'].includes(module) && detailId !== 'new' && !(view === 'requests' && detailId) && <><div className="list-tools"><form onSubmit={e => { e.preventDefault(); setQuery(search); }}><Search size={18}/><input aria-label="Search records" placeholder="Search by name or title…" value={search} onChange={e => setSearch(e.target.value)}/><button type="submit" className="button small secondary">Search</button></form><span>{data?.total ?? items.length} records</span></div>
  {!items.length ? <section className="panel"><Empty /></section> : <div className={['providers', 'campaigns', 'societies'].includes(view) ? 'resource-grid' : 'resource-list'}>{items.map(item => <article className="panel resource-card" key={item.id || item.email}>
    {view === 'requests' && <><div className="resource-heading"><div><small>{item.category?.name}</small><h3>{item.title}</h3></div><Badge value={item.status}/></div><p>{item.description}</p><small>{localDate(item.createdAt)} · {item._count?.quotations || 0} quotations</small><button className="button small secondary" onClick={() => navigate(base + '/requests/' + item.id)}>View request & quotations <ArrowUpRight size={15}/></button></>}
    {view === 'reviews' && <><div className="resource-heading"><div><h3>{item.booking.request.title}</h3><small>{item.booking.provider.businessName} ? {item.booking.request.society.name}</small></div><RatingStars value={item.rating}/></div><p>{item.comment}</p><small>{localDate(item.createdAt)}</small><Link className="text-link" href={base + (provider ? '/jobs/' : '/bookings/') + item.bookingId}>View booking</Link></>}
    {view === 'quotes' && <><div className="resource-heading"><h3>{item.request.title}</h3><strong>{money(item.amountMinor)}</strong></div><Badge value={item.status}/><p>{item.scope}</p><small>Exclusions: {item.exclusions}</small><Link className="button small secondary" href={base + '/requests/' + item.request.id}>View or manage quotation</Link></>}
    {view === 'bookings' && <><div className="resource-heading"><div><small>{item.provider.businessName}</small><h3>{item.request.title}</h3>{!detailId && <Link className="text-link" href={base + (provider ? '/jobs/' : '/bookings/') + item.id}>View booking details</Link>}</div><Badge value={item.status}/></div><p>{money(item.quotation.amountMinor)} · Proposed: {localDate(item.quotation.proposedAt)}</p><div className="timeline">{item.history.map((h) => <div key={h.id}><span className="dot"/><strong>{label(h.status)}</strong><small>{localDate(h.createdAt)}</small></div>)}</div>{detailId && (resident || provider) && <PrivateFiles requestId={item.requestId}/>}<div className="cash-line"><strong>Cash payment</strong><Badge value={item.cash.status}/><span>{money(item.cash.amountMinor)} · paid outside SocietyOS</span></div><div className="actions wrap">{resident && ['AWAITING_CONFIRMATION', 'ACCEPTED', 'SCHEDULED'].includes(item.status) && <button disabled={busy} className="button small secondary" onClick={() => { if (confirm('Cancel this booking?'))
                        void mutate(`/bookings/${item.id}/status`, 'PATCH', { status: 'CANCELLED' }); }}>Cancel booking</button>}{provider && (item.status === 'AWAITING_CONFIRMATION' ? ['ACCEPTED', 'CANCELLED'] : item.status === 'ACCEPTED' ? ['SCHEDULED', 'IN_PROGRESS', 'CANCELLED'] : item.status === 'SCHEDULED' ? ['IN_PROGRESS', 'CANCELLED'] : item.status === 'IN_PROGRESS' ? ['COMPLETED', 'DISPUTED'] : []).map(status => <button disabled={busy} className="button small secondary" key={status} onClick={() => { if (confirm(`Change booking to ${label(status)}?`))
                        void mutate(`/bookings/${item.id}/status`, 'PATCH', { status }); }}>{label(status)}</button>)}{item.status === 'COMPLETED' && resident && item.cash.status === 'UNRECORDED' && <button disabled={busy} className="button small" onClick={() => void mutate(`/bookings/${item.id}/cash`, 'PATCH', { status: 'REPORTED' })}>Report cash paid</button>}{item.status === 'COMPLETED' && provider && item.cash.status === 'REPORTED' && <button disabled={busy} className="button small" onClick={() => void mutate(`/bookings/${item.id}/cash`, 'PATCH', { status: 'CONFIRMED' })}>Confirm cash received</button>}</div>{resident && item.status === 'COMPLETED' && !item.review && <ReviewForm booking={item} busy={busy} onSubmit={input=>mutate(`/bookings/${item.id}/review`, 'POST', input)}/>} {item.review && <section className="submitted-review"><h3>{resident?'Your review':'Resident review'}</h3><RatingStars value={item.review.rating}/><p>{item.review.comment}</p></section>}</>}
    {view === 'providers' && <><span className="round-icon blue"><Wrench size={24}/></span><h3>{item.businessName}</h3><RatingStars value={item.rating?.average} count={item.rating?.count}/><p>{item.description}</p>{(provider || superAdmin || item.eligibility.some(e=>e.status==='VERIFIED' && (!societyId || e.societyId===societyId))) && <ProviderFeedback providerId={item.id} societyId={societyId} title={admin?'Reviews from your society':'Customer ratings and reviews'}/>}<div className="tags">{item.categories.map((c) => <span key={c.categoryId}>{c.category.name}</span>)}</div><p>{item.available ? 'Available for requests' : 'Not taking new requests'}</p>{item.eligibility.map((e) => <div className="verification-line" key={e.id}><small>{e.society.name}</small><Badge value={e.status}/>{(admin || superAdmin || provider) && <PrivateFiles providerId={item.id} societyId={e.societyId} canUpload={provider}/>}{(admin || superAdmin) && <form onSubmit={event => void formSubmit(event, `/providers/eligibility/${e.id}`, undefined, 'PATCH')}><label>Decision<select name="status" defaultValue={e.status}>{['PENDING', 'VERIFIED', 'NEEDS_INFORMATION', 'REJECTED', 'SUSPENDED'].map(s => <option key={s}>{s}</option>)}</select></label><label>Review reason<textarea name="reason" required minLength={3}/></label><button className="button small" disabled={busy}>Record decision</button></form>}</div>)}</>}
    {view === 'campaigns' && <><div className="resource-heading"><span className="round-icon blue"><Users size={24}/></span><Badge value={item.status === 'ACTIVE' && new Date(item.deadline) < new Date() ? 'CLOSED' : item.status}/></div><h3>{item.title}</h3>{!detailId && <Link className="text-link" href={base + '/campaigns/' + item.id}>View campaign details</Link>}<p>{item.description}</p><small>{item.society.name} · {item.category.name}</small><p><strong>{item._count.participants}</strong> residents opted in</p><small>Deadline: {localDate(item.deadline)}</small>{resident && item.status === 'ACTIVE' && new Date(item.deadline) > new Date() && <button disabled={busy} className="button small" onClick={() => void mutate(`/campaigns/${item.id}/participation`, 'POST', { join: !item.participants.length })}>{item.participants.length ? 'Withdraw participation' : 'Join campaign'}</button>}{admin && item.status === 'ACTIVE' && <button disabled={busy} className="button small secondary" onClick={() => { if (confirm('Close campaign participation?'))
                        void mutate(`/campaigns/${item.id}/status`, 'PATCH', { status: 'CLOSED' }); }}>Close campaign</button>}<details><summary>{item.offers.length} provider offers</summary>{item.offers.map((o) => <div className="offer" key={o.id}><strong>{o.provider.businessName}</strong><p>{money(o.amountMinor)} {o.perHome ? 'per home' : 'total'}</p><p>{o.scope}</p><small>Valid until {localDate(o.validUntil)}</small></div>)}{provider && !item.offers.length && item.status === 'ACTIVE' && <form onSubmit={e => void formSubmit(e, `/campaigns/${item.id}/offers`, v => ({ ...v, amount: Number(v.amount), perHome: v.perHome === 'true', validUntil: new Date(v.validUntil).toISOString() }))}><label>PKR amount<input name="amount" type="number" min="1" required/></label><label>Pricing basis<select name="perHome"><option value="true">Per home</option><option value="false">Total</option></select></label><label>Scope and assumptions<textarea name="scope" required minLength={3}/></label><label>Valid until<input name="validUntil" type="datetime-local" required/></label><button className="button small" disabled={busy}>Submit offer</button></form>}</details><p className="fine-print">Joining is voluntary. Offers do not create a booking or transfer payment.</p></>}
    {view === 'complaints' && <><div className="resource-heading"><h3>{item.subject}</h3><Badge value={item.status}/></div><p>{item.description}</p><div className="timeline">{item.history.map((h) => <div key={h.id}><span className="dot"/><strong>{label(h.status)}</strong><p>{h.message}</p><small>{localDate(h.createdAt)}</small></div>)}</div>{!['CLOSED', 'RESOLVED'].includes(item.status) && <form onSubmit={e => void formSubmit(e, `/complaints/${item.id}/responses`)}><label>Response<textarea name="message" required minLength={3}/></label>{resident ? <input type="hidden" name="status" value={item.status}/> : <label>Status<select name="status" defaultValue={item.status}>{['OPEN', 'UNDER_REVIEW', 'WAITING_FOR_RESIDENT', 'RESOLVED', 'ESCALATED', 'CLOSED'].map(s => <option key={s}>{s}</option>)}</select></label>}<button className="button small" disabled={busy}>Save response</button></form>}</>}
    {view === 'notifications' && <div className="notification-row"><span className="round-icon blue"><Bell size={21}/></span><div><h3>{item.message}</h3><small>{localDate(item.createdAt)}</small></div>{!item.readAt ? <button className="button small secondary" disabled={busy} onClick={() => void mutate(`/notifications/${item.id}/read`, 'PATCH')}>Mark read</button> : <Badge value="READ"/>}</div>}
    {view === 'societies' && <><span className="round-icon blue"><Building2 size={24}/></span><h3>{item.name}</h3><p>{item.address}</p><details><summary>Edit society profile</summary><form onSubmit={e => void formSubmit(e, `/societies/${item.id}`, undefined, 'PATCH')}><label>Society name<input name="name" defaultValue={item.name} required minLength={3} maxLength={150}/></label><label>Address<input name="address" defaultValue={item.address} required minLength={3} maxLength={255}/></label><button className="button small" disabled={busy}>Save society profile</button></form></details><Badge value={item.active ? 'ACTIVE' : 'SUSPENDED'}/><p>{item._count.memberships} memberships · {item._count.requests} requests</p><p>{item.units.map((u) => u.label).join(', ') || 'No units configured'}</p>{superAdmin && <button disabled={busy} className="button small secondary" onClick={() => { if (confirm(`${item.active ? 'Suspend' : 'Activate'} ${item.name}?`))
                        void mutate(`/societies/${item.id}`, 'PATCH', { active: !item.active }); }}>{item.active ? 'Suspend society' : 'Activate society'}</button>}{admin && <details><summary>Add unit</summary><form onSubmit={e => void formSubmit(e, `/societies/${item.id}/units`)}><label>Unit label<input name="label" required maxLength={80}/></label><button disabled={busy} className="button small">Add unit</button></form></details>}{superAdmin && <details><summary>Assign Society Admin</summary><form onSubmit={e => void formSubmit(e, `/societies/${item.id}/admins`)}><label>Name<input name="name" required minLength={3}/></label><label>Email<input name="email" type="email" required/></label><label>Initial password (new accounts)<input name="password" type="password" minLength={12} required autoComplete="new-password"/></label><p className="fine-print">Existing Society Admin accounts can be assigned by email; existing passwords stay unchanged.</p><button disabled={busy} className="button small">Assign administrator</button></form></details>}</>}
    {view === 'categories' && <><div className="resource-heading"><h3>{item.name}</h3><Badge value={item.active ? 'ACTIVE' : 'SUSPENDED'}/></div><button className="button small secondary" disabled={busy} onClick={() => void mutate(`/categories/${item.id}`, 'PATCH', { active: !item.active })}>{item.active ? 'Deactivate' : 'Activate'}</button></>}
                    {view === 'users' && <div className="resource-heading"><div><h3>{item.name}</h3><p>{item.email}</p></div>{admin && item.memberships?.map((membership) => <details key={membership.id}><summary>{membership.society.name} - {membership.unit?.label || 'Unit unassigned'} - {membership.status ? label(membership.status) : membership.approved ? 'Active membership' : 'Suspended membership'}</summary><form onSubmit={e => void formSubmit(e, `/memberships/${membership.id}`, v => ({ ...v, unitId: v.unitId || undefined, approved: v.approved === 'true' }), 'PATCH')}><label>Unit (optional)<select name="unitId" defaultValue={membership.unitId || ''}><option value="">Resident chooses after approval</option>{options.societies.find((society) => society.id === membership.societyId)?.units.map((unit) => <option key={unit.id} value={unit.id}>{unit.label}</option>)}</select></label><label>Membership status<select name="approved" defaultValue={String(membership.approved)}><option value="true">Active</option><option value="false">Suspended in this society</option></select></label><button className="button small" disabled={busy}>Save resident membership</button></form></details>)}<Badge value={item.role}/><Badge value={item.active ? 'ACTIVE' : 'SUSPENDED'}/>{superAdmin && <div className="actions wrap"><button disabled={busy || item.id === user.id} className="button small secondary" onClick={() => { if (confirm('Change this account status?'))
                        void mutate(`/users/${item.id}`, 'PATCH', { active: !item.active }); }}>{item.active ? 'Suspend' : 'Activate'}</button><button className="button small secondary" onClick={async () => { if (!confirm('Issue recovery token after checking account owner identity?'))
                        return; try {
                        const r = await api(`/users/${item.id}/recovery-token`, 'POST');
                        setNotice(`Recovery token (15 minutes): ${r.token}. Share privately after identity verification.`);
                    }
                    catch (e) {
                        setError(e.message);
                    } }}>Issue recovery token</button></div>}</div>}
    {view === 'audit' && <><div className="resource-heading"><h3>{label(item.action)}</h3><small>{localDate(item.createdAt)}</small></div><p>{item.actor.name}</p><code>{item.entityId}</code></>}
  </article>)}</div>}{(data?.total || 0) > 20 && <div className="pagination"><button className="button small secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page}</span><button className="button small secondary" disabled={page * 20 >= data.total} onClick={() => setPage(page + 1)}>Next</button></div>}</>}
  </>}
    {detail && dataScope === scopeKey && !loading && !error && <div className="request-detail-route"><section className="panel request-detail-panel" aria-label="Request details"><button className="modal-close button small secondary" onClick={closeDetail}>Back to requests</button><p className="section-kicker">{detail.category.name}</p><h2>{detail.title}</h2><p>{detail.description}</p><Badge value={detail.status}/>{(resident || (provider && (detail.booking ? detail.booking.providerId === user.provider?.id : ['MATCHING','QUOTES_RECEIVED'].includes(detail.status)))) && <PrivateFiles requestId={detail.id} canUpload={resident && !detail.booking && ['MATCHING','QUOTES_RECEIVED'].includes(detail.status)}/>}{resident && ['MATCHING', 'QUOTES_RECEIVED'].includes(detail.status) && <button disabled={busy} className="button small secondary" onClick={async () => { if (confirm('Cancel this service request?') && await mutate(`/requests/${detail.id}/cancel`, 'POST'))
        closeDetail(); }}>Cancel request</button>}<h3>Quotations</h3>{!detail.quotations.length && <p>No quotations yet.</p>}{detail.quotations.map((q) => <div className="quote-card" key={q.id}><div className="resource-heading"><h3>{q.provider.businessName}</h3><strong>{money(q.amountMinor)}</strong></div><Badge value={q.status}/><p>{q.scope}</p><p>Exclusions: {q.exclusions}</p>{provider && q.status === 'SUBMITTED' && <details><summary>Edit or withdraw quotation</summary><form onSubmit={async (e) => { if (await formSubmit(e, `/quotes/${q.id}`, v => ({ ...v, amount: Number(v.amount) }), 'PATCH'))
        closeDetail(); }}><label>Price (PKR)<input name="amount" type="number" min="1" step="0.01" defaultValue={q.amountMinor / 100} required/></label><label>Scope<textarea name="scope" defaultValue={q.scope} required minLength={3}/></label><button className="button small" disabled={busy}>Save quotation</button></form><button className="button small secondary" disabled={busy} onClick={async () => { if (confirm('Withdraw this quotation?') && await mutate(`/quotes/${q.id}`, 'PATCH', { withdraw: true }))
        closeDetail(); }}>Withdraw quotation</button></details>}<small>{q.durationHours} hours · {localDate(q.proposedAt)}</small>{resident && q.status === 'SUBMITTED' && !detail.booking && <button className="button small" disabled={busy} onClick={async () => { if (confirm(`Select this quotation for ${money(q.amountMinor)}?`))
        if (await mutate(`/quotes/${q.id}/select`, 'POST'))
            closeDetail(); }}>Select quotation</button>}</div>)}{provider && ['MATCHING', 'QUOTES_RECEIVED'].includes(detail.status) && !detail.quotations.length && <form onSubmit={async (e) => { const saved = await formSubmit(e, `/requests/${detail.id}/quotes`, v => ({ ...v, amount: Number(v.amount), durationHours: Number(v.durationHours), proposedAt: new Date(v.proposedAt).toISOString() })); if (saved)
        closeDetail(); }}><h3>Submit your quotation</h3><div className="form-grid"><label>Price (PKR)<input name="amount" type="number" min="1" step="0.01" required/></label><label>Duration (hours)<input name="durationHours" type="number" min="1" required/></label><label>Scope<textarea name="scope" minLength={3} required/></label><label>Exclusions<textarea name="exclusions" defaultValue="None"/></label><label>Proposed schedule<input type="datetime-local" name="proposedAt" required/></label></div><button className="button" disabled={busy}>Submit quotation</button></form>}</section></div>}
</main>
</DashboardLayout>

  </>;
}
function ArrowRightIcon() { return <ArrowUpRight size={17}/>; }
