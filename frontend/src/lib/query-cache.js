const entries = new Map();
let generation = 0;
export function clearQueryCache() { generation++; entries.clear(); }
export async function cachedQuery(key, fetcher, force = false) {
    const existing = entries.get(key);
    if (!force && existing && existing.generation === generation) {
        if (existing.pending)
            return existing.pending;
        if (existing.expires > Date.now())
            return existing.value;
    }
    const entry = { expires: 0, generation };
    entry.pending = fetcher().then(value => {
        if (entry.generation === generation && entries.get(key) === entry) {
            entry.value = value;
            entry.pending = undefined;
            entry.expires = Date.now() + 15000;
        }
        return value;
    }).catch(error => { if (entries.get(key) === entry)
        entries.delete(key); throw error; });
    entries.set(key, entry);
    return entry.pending;
}
