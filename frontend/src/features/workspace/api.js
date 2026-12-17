import { http } from '../../lib/http.js';
import { cachedQuery, clearQueryCache } from '../../lib/query-cache.js';
export const workspaceApi = {
    read: (path, force = false) => cachedQuery(path, () => http(path), force),
    async mutate(path, method, input) {
        const result = await http(path, method, input);
        clearQueryCache();
        return result;
    },
};
export function workspaceRequest(path, method = 'GET', body) {
    return method === 'GET' ? workspaceApi.read(path) : workspaceApi.mutate(path, method, body);
}
