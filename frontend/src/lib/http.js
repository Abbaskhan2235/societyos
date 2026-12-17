export function resolveApiUrl(configured, location) {
    const base = configured || 'http://localhost:4000/api/v1';
    // localhost and 127.0.0.1 are different cookie sites. Keep local API requests
    // on the hostname used to open the frontend, including images and uploads.
    if (location?.protocol === 'http:' && ['localhost','127.0.0.1'].includes(location.hostname)) {
        try {
            const target = new URL(base);
            if (target.protocol === 'http:' && ['localhost','127.0.0.1'].includes(target.hostname)) {
                target.hostname = location.hostname;
                return target.toString().replace(/\/$/, '');
            }
        } catch { /* Relative URLs already use the current browser host. */ }
    }
    return base;
}
export const API = resolveApiUrl(import.meta.env.VITE_API_URL, typeof window !== 'undefined' ? window.location : undefined);
export class ApiError extends Error {
    status;
    constructor(message, status) {
        super(message);
        this.status = status;
        this.name = 'ApiError';
    }
}
export function readResponse(result,status,path) {
    if(status<200 || status>=300) {
        if(status===401 && typeof window!=='undefined' && !path.startsWith('/auth/')) window.dispatchEvent(new Event('societyos:session-expired'));
        throw new ApiError(typeof result.error==='string' ? result.error : result.error?.message || 'Request failed. Please retry.',status);
    }
    if(result.meta?.shape==='list') return {items:result.data,total:result.meta.total,page:result.meta.page};
    if(result.meta?.shape==='item') return {item:result.data};
    if(result.meta?.shape==='object') return result.data;
    return result;
}
export async function http(path, method = 'GET', body) {
    let response;
    const multipart = typeof FormData !== 'undefined' && body instanceof FormData;
    try {
        response = await fetch(`${API}${path}`, {
            method, credentials: 'include', cache: 'no-store',
            headers: body === undefined || multipart ? {} : { 'Content-Type': 'application/json' },
            body: body === undefined ? undefined : multipart ? body : JSON.stringify(body),
        });
    }
    catch {
        throw new ApiError('Unable to reach SocietyOS. Check that the API server is running.', 0);
    }
    let result;
    try {
        result = response.status === 204 ? {} : await response.json();
    }
    catch {
        throw new ApiError('The server returned an unreadable response. Please retry.', response.status);
    }
    return readResponse(result,response.status,path);
}
