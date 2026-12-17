import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { authApi } from '../features/auth/api.js';
import { ApiError } from '../lib/http.js';
import { clearQueryCache } from '../lib/query-cache.js';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
    const [user, setUser] = useState();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const revision = useRef(0);
    const refresh = useCallback(async () => {
        const request = ++revision.current;
        try {
            const result = await authApi.me();
            if (request === revision.current) {
                setUser(result.user);
                setError('');
            }
            return result.user;
        }
        catch (e) {
            if (request === revision.current) {
                setUser(undefined);
                if (!(e instanceof ApiError && e.status === 401))
                    setError(e.message);
                else
                    setError('');
            }
            return undefined;
        }
        finally {
            if (request === revision.current)
                setLoading(false);
        }
    }, []);
    useEffect(() => {
        void refresh();
        const expired = () => { revision.current++; setUser(undefined); setError(''); clearQueryCache(); };
        window.addEventListener('societyos:session-expired', expired);
        return () => window.removeEventListener('societyos:session-expired', expired);
    }, [refresh]);
    async function login(input) {
        await authApi.login(input);
        clearQueryCache();
        const current = await refresh();
        if (!current)
            throw new Error('Your session could not be loaded. Please retry.');
        return current;
    }
    async function logout() { await authApi.logout(); revision.current++; clearQueryCache(); try { Object.keys(sessionStorage).filter(key => key.startsWith('societyos:draft:')).forEach(key => sessionStorage.removeItem(key)); } catch { /* Optional draft storage. */ } setUser(undefined); setError(''); }
    return <AuthContext.Provider value={{ user, loading, error, refresh, login, logout }}>{children}</AuthContext.Provider>;
}
export function useAuth() { const auth = useContext(AuthContext); if (!auth)
    throw new Error('AuthProvider is required'); return auth; }
