import type { Metadata } from 'next';
import './globals.css';
import './roles.css';
export const metadata: Metadata = { title: 'SocietyOS | Trusted services. Stronger communities.', description: 'Find verified local service providers, compare quotations and organize community service campaigns.' };
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
