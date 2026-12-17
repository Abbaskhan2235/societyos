import { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { useAuth } from './AuthContext.jsx';
import { publicApi } from '../features/public/api.js';
import { clearQueryCache } from '../lib/query-cache.js';
const SocietyContext = createContext(null);
export function SocietyProvider({ children }) {
    const { user } = useAuth();
    const [selected, setSelected] = useState('');
    const [options, setOptions] = useState([]);
    useEffect(() => { let active = true; setOptions([]); setSelected(''); clearQueryCache(); if (user)
        publicApi.options().then(result => { if (active)
            setOptions(result.societies); }).catch(() => { }); return () => { active = false; }; }, [user?.id]);
    const societies = useMemo(() => options.filter(s => user?.role === 'SUPER_ADMIN' || user?.memberships.some(m => m.societyId === s.id && m.approved && m.status==='APPROVED' && m.society.active) || (user?.role === 'PROVIDER' && user.provider?.eligibility.some(e => e.societyId === s.id && e.status === 'VERIFIED'))), [options, user]);
    const societyId = user?.role === 'SUPER_ADMIN' && !selected ? '' : societies.some(s => s.id === selected) ? selected : societies[0]?.id || '';
    function selectSociety(id) { if ((user?.role === 'SUPER_ADMIN' && !id) || societies.some(s => s.id === id)) {
        clearQueryCache();
        setSelected(id);
    } }
    return <SocietyContext.Provider value={{ societyId, societies, selectSociety }}>{children}</SocietyContext.Provider>;
}
export function useSociety() { const context = useContext(SocietyContext); if (!context)
    throw new Error('SocietyProvider is required'); return context; }
