// Permit the equivalent loopback hostname only for local HTTP development.
// Production and non-local origins remain restricted to the configured exact origin.
export function frontendOrigins(origin: string, production: boolean) {
  const origins = new Set([origin]);
  const url = new URL(origin);
  if (!production && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)) {
    url.hostname = url.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
    origins.add(url.origin);
  }
  return origins;
}
