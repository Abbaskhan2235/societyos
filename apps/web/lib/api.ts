export const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';
export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let response: Response;
  try { response = await fetch(`${API}${path}`, { method, credentials: 'include', headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' }); }
  catch { throw new Error('Unable to reach SocietyOS. Check that the API server is running.'); }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Request failed');
  return result as T;
}
export const label = (value: string) => value.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase());
export const money = (minor: number) => new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR' }).format(minor / 100);
export const localDate = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
export interface User { id: string; name: string; email: string; role: string; memberships: { societyId: string; society: { name: string }; unit?: { label: string } }[]; provider?: { businessName: string; description: string; available: boolean } }
